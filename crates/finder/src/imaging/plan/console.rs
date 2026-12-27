//! The console's parts for the imaging plan (US5).

use std::sync::{Arc, Weak};

use serde_json::Value;

use super::{rule, Disk, FrameUp, Plan, PlanSteps, RunEnd, RunReport, RunRequest, StepFuture};
use crate::{
    api,
    goto::{sun_horizontal, WindRecord, REACH_MARGIN_DEG},
    imaging::{
        focus, run, stack, CameraView, Imaging, PlanHold, RoiEdit, RoiView, SettingsEdit,
        SettingsView,
    },
    session::{SessionEdit, Site},
    targets, tube_up, AppState,
};

/// Build before keeping the plan in AppState, so its parts retain no plan.
pub fn steps(state: &AppState) -> Arc<dyn PlanSteps> {
    Arc::new(ConsoleSteps {
        state: state.clone(),
    })
}

/// The plan's camera reservation. Both references are weak: the plan's parts
/// and the runner's camera parts may themselves own this imaging state.
pub fn camera_hold(plan: Weak<Plan>, runner: Weak<run::Runner>) -> PlanHold {
    Arc::new(move |holder| {
        if !plan.upgrade().is_some_and(|plan| plan.active()) || holder == Some(run::console::HOLDER)
        {
            return false;
        }
        let handoff = matches!(holder, Some(focus::run::HOLDER | stack::service::HOLDER));
        !(handoff
            && runner
                .upgrade()
                .and_then(|runner| runner.view())
                .is_some_and(|run| run.ended.is_none()))
    })
}

/// The change that switches the cooler and nothing else.
fn cooler(on: bool) -> SettingsEdit {
    SettingsEdit {
        cooler_on: Some(on),
        ..SettingsEdit::default()
    }
}

/// Whether there is a cooler to switch off, or why the camera that has one is away.
async fn cooler_on(imaging: &Imaging, known: Option<Value>) -> Result<bool, String> {
    let view = imaging.view();
    if let Some((camera, settings)) = view.camera.zip(view.settings) {
        return Ok(camera.cooler && settings.cooler_on);
    }
    let known = known.and_then(|known| serde_json::from_value::<SettingsView>(known).ok());
    let was_on = imaging
        .cooler_last_seen()
        .or(known.map(|known| known.cooler_on));
    match was_on {
        Some(true) => Err(why_away(imaging).await),
        _ => Ok(false),
    }
}

/// Why the camera is not ready: an empty change is refused with that.
async fn why_away(imaging: &Imaging) -> String {
    match imaging.set_own(SettingsEdit::default()).await {
        Err(refusal) => refusal.message,
        Ok(_) => "the imaging camera was not ready".into(),
    }
}

/// The change that takes a camera from the settings in force to the kept ones.
/// The camera is sent only what differs: after a run, or a restart of the console
/// alone, it still has all of it, and is not asked for anything.
fn back_to(kept: SettingsView, camera: &CameraView, now: &SettingsView) -> SettingsEdit {
    let whole = RoiView {
        x: 0,
        y: 0,
        width: camera.width,
        height: camera.height,
    };
    let rebinned = kept.binning != now.binning;
    SettingsEdit {
        exposure_ms: Some(kept.exposure_ms),
        gain: kept.gain.filter(|_| kept.gain != now.gain),
        offset: kept.offset.filter(|_| kept.offset != now.offset),
        binning: rebinned.then_some(kept.binning),
        // A camera moves its region with the binning, so the two go together.
        roi: (rebinned || kept.roi != now.roi).then(|| {
            (kept.roi != whole).then_some(RoiEdit {
                x: kept.roi.x,
                y: kept.roi.y,
                width: kept.roi.width,
                height: kept.roi.height,
            })
        }),
        cooler_on: (camera.cooler && kept.cooler_on != now.cooler_on).then_some(kept.cooler_on),
        set_temp_c: kept
            .set_temp_c
            .filter(|_| camera.cooler && kept.set_temp_c != now.set_temp_c),
        forward_kib_per_s: Some(kept.forward_kib_per_s.map(f64::from)),
        save_at_node: Some(kept.save_at_node),
    }
}

/// The nights within `from..to` at `site`: each from its sunset, the Sun 0.83°
/// below the horizon, to the night's end as `rule::night` has it (101 FR-013).
fn nights(site: Site, from: f64, to: f64) -> Vec<(f64, f64)> {
    let below = |time| -sun_horizontal(site.lat_deg, site.lon_deg, time).0;
    // A night under way at `from` began within the day before it.
    rule::spans(below, from - 86_400.0, to, 0.83)
        .into_iter()
        .filter_map(|(sunset, _)| {
            let end = rule::night(site.lat_deg, site.lon_deg, sunset).ok()?.end;
            let (start, end) = (sunset.max(from), end.min(to));
            (start < end).then_some((start, end))
        })
        .collect()
}

struct ConsoleSteps {
    state: AppState,
}

impl PlanSteps for ConsoleSteps {
    fn night(&self, now: f64) -> Result<rule::Night, String> {
        // The site as it is now: reading the session at a later time, as the
        // mosaic route asks about one, would expire tonight's pointing model.
        let session = self.state.session().snapshot(self.state.clock.now());
        let site = session.site.ok_or("a site is needed")?;
        rule::night(site.lat_deg, site.lon_deg, now)
    }

    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)> {
        let session = self.state.session().snapshot(self.state.clock.now());
        match (targets::lookup(target), session.site) {
            (Some(target), Some(site)) => rule::target_spans(
                &target,
                site,
                session.min_alt_deg + REACH_MARGIN_DEG,
                from,
                to,
            ),
            _ => Vec::new(),
        }
    }

    fn lowest_alt_deg(&self) -> f64 {
        self.state
            .session()
            .snapshot(self.state.clock.now())
            .min_alt_deg
            + REACH_MARGIN_DEG
    }

    fn busy(&self) -> Option<String> {
        if self
            .state
            .imaging_runner()
            .and_then(|runner| runner.view())
            .is_some_and(|run| run.ended.is_none())
        {
            return Some("an imaging run is running: stop it first".into());
        }
        let goto_running = self
            .state
            .goto()
            .and_then(|goto| goto.progress())
            .is_some_and(|goto| matches!(goto.state, "slewing" | "solving" | "correcting"));
        let direct_running = self
            .state
            .axis_move
            .lock()
            .unwrap()
            .as_ref()
            .is_some_and(|motion| motion.state == "moving");
        let second_sync_running = self
            .state
            .second_sync
            .lock()
            .unwrap()
            .watch
            .as_ref()
            .is_some_and(|watch| !watch.is_finished());
        if goto_running || direct_running || second_sync_running {
            return Some("the mount is moving: stop it first".into());
        }
        self.state
            .imaging()
            .and_then(|imaging| imaging.holder())
            .map(|holder| format!("the imaging camera is held by {holder}"))
    }

    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>> {
        let target = target.to_owned();
        Box::pin(async move {
            api::edit_session_unguarded(
                &self.state,
                SessionEdit {
                    target: Some(Some(target)),
                    ..SessionEdit::default()
                },
            )
            .map_err(|error| error.message)?;
            let runner = self
                .state
                .imaging_runner()
                .ok_or("this console runs no imaging runs")?;
            let mut id = None;
            api::start_motion(&self.state, "plan", "imaging_plan", || async {
                let view = runner
                    .start(request, run::By::Plan)
                    .await
                    .map_err(|refusal| api::ApiError::new(refusal.status, refusal.message))?;
                id = Some(view.id);
                Ok(())
            })
            .await
            .map_err(|error| error.message)?;
            Ok(id.expect("a successful run start answers its id"))
        })
    }

    fn run(&self) -> Option<RunReport> {
        let view = self.state.imaging_runner()?.view()?;
        Some(RunReport {
            id: view.id,
            state: view.state.into(),
            stacking_since: view.stacking_since,
            stacked: view.subs.stacked,
            pause_ends_at: view.pause_ends_at,
            ended: view.ended.map(|ended| RunEnd {
                reason: ended.reason.into(),
                at: ended.at,
                saved: ended.saved,
            }),
        })
    }

    fn stop_run(&self) -> StepFuture<'_, ()> {
        Box::pin(async move {
            if let Some(runner) = self.state.imaging_runner() {
                runner.stop().await;
            }
        })
    }

    fn go_anyway(&self) -> Result<(), String> {
        self.state
            .imaging_runner()
            .ok_or("this console runs no imaging runs")?
            .resume(true)
            .map(|_| ())
            .map_err(|refusal| refusal.message)
    }

    fn track_on(&self) -> bool {
        self.state
            .session()
            .snapshot(self.state.clock.now())
            .track
            .is_some_and(|track| track.state != "off")
    }

    fn track_off(&self) -> StepFuture<'_, ()> {
        Box::pin(async move {
            api::halt(&self.state).await;
        })
    }

    fn stop_count(&self) -> u64 {
        self.state.goto().map_or(0, |goto| goto.stop_count())
    }

    fn rest(&self, since: u64, alt_deg: f64, az_deg: f64) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            self.state
                .goto()
                .ok_or("no mount is connected")?
                .rest_since(since, alt_deg, az_deg)
                .await
        })
    }

    fn rest_az_deg(&self) -> f64 {
        if self
            .state
            .session()
            .snapshot(self.state.clock.now())
            .site
            .is_some_and(|site| site.lat_deg < 0.0)
        {
            180.0
        } else {
            0.0
        }
    }

    fn cooler_off(&self, known: Option<Value>) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            let Some(imaging) = self.state.imaging() else {
                return Ok(());
            };
            let answer = match cooler_on(&imaging, known).await {
                Ok(true) => imaging
                    .set_own(cooler(false))
                    .await
                    .map(|_| ())
                    .map_err(|refusal| refusal.message),
                Ok(false) => Ok(()),
                Err(words) => Err(words),
            };
            // Whatever was said of it before that is over; what is said from now on counts.
            imaging.forget_cooler_asked();
            answer
        })
    }

    fn cooler_off_later(&self, known: Option<Value>) -> StepFuture<'_, Result<bool, String>> {
        Box::pin(async move {
            let Some(imaging) = self.state.imaging() else {
                return Ok(true);
            };
            if imaging.cooler_asked() || imaging.holder().is_some() {
                return Ok(false);
            }
            if !cooler_on(&imaging, known).await? {
                return Ok(true);
            }
            // Whatever began while the cooler is switched off would go on uncooled.
            let Ok(lease) = imaging.lease("the imaging plan") else {
                return Ok(false);
            };
            let answer = lease.set(cooler(false)).await;
            answer.map(|_| true).map_err(|refusal| refusal.message)
        })
    }

    fn disk(&self) -> Disk {
        let imaging = self.state.imaging();
        let view = imaging.as_ref().map(|imaging| imaging.view());
        let settings = view.as_ref().and_then(|view| view.settings.as_ref());
        let sensor = view
            .as_ref()
            .and_then(|view| view.camera.as_ref())
            .zip(settings);
        Disk {
            exposure_s: settings.map(|settings| settings.exposure_ms / 1000.0),
            sub_bytes: sensor.map(|(camera, settings)| {
                rule::sub_bytes(camera.width, camera.height, settings.binning)
            }),
            stack_bytes: sensor.map(|(camera, settings)| {
                run::console::reserve_bytes(camera.width, camera.height, settings.binning)
            }),
            free_bytes: imaging
                .and_then(|imaging| rustix::fs::statvfs(imaging.root()).ok())
                .map(|space| space.f_bavail.saturating_mul(space.f_frsize)),
        }
    }

    fn frame_arcmin(&self) -> Option<[f64; 2]> {
        self.state.imaging()?.frame_arcmin()
    }

    fn frame_up(&self, target: &str) -> Option<FrameUp<'_>> {
        // All is read once, here: the answer is asked often and takes no lock.
        let turn = self.state.imaging()?.turn_deg()?;
        let now = self.state.clock.now();
        let session = self.state.session();
        let site = session.snapshot(now).site?;
        let model = session.model(now);
        let target = targets::lookup(target)?;
        Some(Box::new(move |time| {
            let (ra_deg, dec_deg) = target.place(time);
            let tube = tube_up::up_deg(ra_deg, dec_deg, site, Some(&model), time);
            tube_up::in_circle(tube + turn)
        }))
    }

    fn turn_measured_at(&self) -> Option<f64> {
        self.state.imaging()?.turn_measured_at()
    }

    fn nights(&self, from: f64, to: f64) -> Vec<(f64, f64)> {
        let now = self.state.clock.now();
        let site = self.state.session().snapshot(now).site;
        site.map_or_else(Vec::new, |site| nights(site, from, to))
    }

    fn wind(&self) -> Option<Value> {
        self.state
            .goto()
            .and_then(|goto| serde_json::to_value(goto.wind()).ok())
    }

    fn restore_wind(&self, wind: Value) {
        let Ok(record) = serde_json::from_value::<WindRecord>(wind) else {
            return;
        };
        if let Some(goto) = self.state.goto() {
            goto.restore_wind(record);
        }
    }

    fn camera_settings(&self) -> Option<Value> {
        serde_json::to_value(self.state.imaging()?.settings_to_keep()?).ok()
    }

    fn restore_camera_settings(&self, settings: Value) -> StepFuture<'_, Result<(), String>> {
        Box::pin(async move {
            let kept = match serde_json::from_value::<SettingsView>(settings) {
                Ok(kept) => kept,
                // What cannot be read any more must not cost the night.
                Err(error) => {
                    eprintln!("could not read the imaging plan's camera settings: {error}");
                    return Ok(());
                }
            };
            let imaging = self
                .state
                .imaging()
                .ok_or("this console takes no imaging frames")?;
            let view = imaging.view();
            let Some((camera, now)) = view.camera.zip(view.settings) else {
                return Err(why_away(&imaging).await);
            };
            let kept = imaging.with_asked(kept, &now);
            imaging
                .set_own(back_to(kept, &camera, &now))
                .await
                .map(|_| ())
                .map_err(|refusal| refusal.message)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // 101 FR-013: of a later night the time from sunset on counts, to the night's
    // end. Oracle: the Almanac's low-precision solar position and IAU 1982 sidereal
    // time, worked out outside this code, as seconds after T.
    #[test]
    fn a_night_runs_from_sunset_to_astronomical_dawn() {
        const T: f64 = 1_768_528_800.0;
        let site = Site {
            lat_deg: 40.0,
            lon_deg: -75.0,
        };
        let spans = nights(site, T, T + 172_800.0);
        // The night under way at T, the next one, and the one `to` cuts.
        let wanted = [
            (0.0, 31_446.0),
            (72_027.0, 117_829.0),
            (158_494.0, 172_800.0),
        ];
        assert_eq!(spans.len(), wanted.len(), "{spans:?}");
        for ((from, to), (sunset, dawn)) in spans.iter().zip(wanted) {
            assert!((from - T - sunset).abs() <= 120.0, "{spans:?}");
            assert!((to - T - dawn).abs() <= 120.0, "{spans:?}");
        }
        // By day there is none: 09:00 to 15:00 by the site's clock.
        assert_eq!(nights(site, T + 43_200.0, T + 64_800.0), []);
    }
}
