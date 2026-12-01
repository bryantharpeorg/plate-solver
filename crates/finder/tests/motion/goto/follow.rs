//! Oracles: simulator counts (4,500 per degree), true tube direction and 067's
//! failure words. Each scenario states its angular tolerance below.
use crate::support::goto::{Rig, Stars};
use finder::{sky, targets::Target};
use futures_util::FutureExt;
use scope_node::mount::{Axis, Mount};
use serde_json::Value;
use simulator::mount::MountConfig;
use std::sync::Arc;

// Hold a real solve across the owner's model reset. The frame's own mapped
// exposure and the simulator's new direction are independent timing/sky oracles.
struct HeldSolve {
    starts: tokio::sync::mpsc::UnboundedSender<scope_link::proto::StarFrame>,
    release: tokio::sync::Semaphore,
}

impl finder::live::Solver for HeldSolve {
    fn solve(
        &self,
        frame: scope_link::proto::StarFrame,
        options: finder::solve::SolveOptions,
    ) -> finder::live::SolveFuture<'_> {
        self.starts.send(frame.clone()).unwrap();
        Box::pin(async move {
            self.release.acquire().await.unwrap().forget();
            finder::live::Solver::solve(&Stars, frame, options).await
        })
    }
}

#[tokio::test(start_paused = true)]
async fn pre_reset_exposures_cannot_seed_the_new_model_or_pointing() {
    for fixed in [false, true] {
        let (starts, mut started) = tokio::sync::mpsc::unbounded_channel();
        let solver = Arc::new(HeldSolve {
            starts,
            release: tokio::sync::Semaphore::new(0),
        });
        let rig = super::tilt::rig_with(
            MountConfig {
                base_tilt_deg: 0.0,
                base_tilt_toward_deg: 130.0,
                zero_points_deg: [120.0, 50.0],
                backlash_deg: 0.3,
            },
            solver.clone(),
        )
        .await;
        let mut reports = rig.state.live().unwrap().subscribe();
        let first = started.recv().await.unwrap();
        solver.release.add_permits(1);
        let report = crate::support::live::event(&mut reports).await;
        assert_eq!(report.frame_id, first.id);
        assert!(report.pointing_seq.is_some());
        assert!(!rig.state.session().model(rig.now()).syncs.is_empty());
        let previous = rig.state.session().snapshot(rig.now()).pointing.unwrap();

        let stale = started.recv().await.unwrap();
        let offset = rig
            .state
            .link()
            .unwrap()
            .status()
            .borrow()
            .offset_s
            .unwrap();
        let reset = rig.now();
        assert!(stale.start_s - offset < reset);
        rig.mount.push_to(45.0, 150.0);
        rig.state.session().reset_model(fixed, reset).unwrap();
        // A hardware reset keeps the nightly syncs; a nightly reset clears
        // them. Neither may gain a sync from the pending old exposure.
        let retained = rig.state.session().model(rig.now()).syncs.len();
        assert_eq!(retained, usize::from(fixed));
        solver.release.add_permits(1);
        let dropped = crate::support::live::event(&mut reports).await;
        assert_eq!(dropped.frame_id, stale.id);
        assert_eq!(dropped.report.status, finder::solve::Status::MatchFound);
        assert_eq!(dropped.pointing_seq, None);
        let model = rig.state.session().model(rig.now());
        assert_eq!(model.syncs.len(), retained);
        assert!(model.syncs.iter().all(|s| s.time == report.time));
        assert_eq!(
            rig.state
                .session()
                .snapshot(rig.now())
                .pointing
                .unwrap()
                .seq,
            previous.seq
        );
        // A midpoint after the reset is insufficient: the entire exposure
        // must begin in the new model's time, even if it arrives much later.
        assert_eq!(
            rig.state.session().record_exposed_pointing(
                previous.frame,
                reset + 0.05,
                (reset - 0.05, reset + 0.15),
                stale.id,
            ),
            None
        );

        // The first wholly post-reset exposure can seed the model again, and
        // it must describe the pushed tube, within 30 arcseconds of its truth.
        let mut accepted = false;
        for _ in 0..10 {
            let frame = started.recv().await.unwrap();
            solver.release.add_permits(1);
            let report = crate::support::live::event(&mut reports).await;
            if frame.start_s - offset < reset {
                assert_eq!(report.pointing_seq, None);
                continue;
            }
            assert!(report.pointing_seq.is_some());
            let model = rig.state.session().model(rig.now());
            assert_eq!(model.syncs.len(), retained + 1);
            assert_eq!(model.syncs.last().unwrap().time, report.time);
            // Pointing and simulator truth both exclude atmospheric refraction;
            // the model's sync altitude includes it.
            let pointing = rig.state.session().snapshot(rig.now()).pointing.unwrap();
            let truth = rig.mount.true_direction();
            assert!((pointing.alt_deg.unwrap() - truth.alt).abs() * 3600.0 < 30.0);
            assert!(wrap(pointing.az_deg.unwrap() - truth.az).abs() * 3600.0 < 30.0);
            accepted = true;
            break;
        }
        assert!(accepted, "no post-reset exposure was taken");
    }
}

async fn level() -> Rig {
    super::tilt::rig_with(
        MountConfig {
            base_tilt_deg: 0.0,
            base_tilt_toward_deg: 130.0,
            zero_points_deg: [120.0, 50.0],
            backlash_deg: 0.3,
        },
        Arc::new(Stars),
    )
    .await
}

async fn one_sync(tilt: f64, toward: f64) -> Rig {
    // Inverse Rodrigues rotation of the desired true direction. At +4,500
    // counts each axis advances 1 degree less the 0.15 degree half backlash.
    let (az, alt, w) = (
        107.2_f64.to_radians(),
        52.5_f64.to_radians(),
        toward.to_radians(),
    );
    let v = [alt.cos() * az.cos(), alt.cos() * az.sin(), alt.sin()];
    let k = [-w.sin(), w.cos(), 0.0];
    let (s, c) = (-tilt).to_radians().sin_cos();
    let dot = k[0] * v[0] + k[1] * v[1];
    let cross = [k[1] * v[2], -k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
    let v = [0, 1, 2].map(|i| c * v[i] + s * cross[i] + (1.0 - c) * dot * k[i]);
    let rig = super::tilt::rig_with(
        MountConfig {
            base_tilt_deg: tilt,
            base_tilt_toward_deg: toward,
            zero_points_deg: [
                v[1].atan2(v[0]).to_degrees() - 0.85,
                v[2].asin().to_degrees() - 0.85,
            ],
            backlash_deg: 0.3,
        },
        Arc::new(Stars),
    )
    .await;
    rig.move_to([4500, 4500]).await;
    for _ in 0..15 {
        rig.tick().await;
    }
    let truth = rig.mount.true_direction();
    assert!((truth.alt - 52.5).abs() < 0.001);
    assert!(wrap(truth.az - 107.2).abs() < 0.001);
    rig.state.session().reset_model(false, rig.now()).unwrap();
    rig.sync().await;
    let model = rig.state.session().model(rig.now());
    assert_eq!(model.syncs.len(), 1);
    assert!(model.base_tilt.is_none());
    rig
}

fn place(rig: &Rig, alt: f64, az: f64) -> Target {
    let mut target = finder::targets::find("M42").unwrap().clone();
    let date = simulator::sky::horizontal_to_date(alt, az, simulator::Site::default(), rig.now());
    let (ra, dec) = simulator::sky::to_j2000(date, sky::julian_date(rig.now())).to_radec();
    target.ra_deg = ra.to_degrees();
    target.dec_deg = dec.to_degrees();
    target
}

fn wrap(deg: f64) -> f64 {
    (deg + 180.0).rem_euclid(360.0) - 180.0
}

// The simulated mount answers immediately, including inside finish_with's
// synchronous sample closure. Read counts, never the model's prediction.
fn degrees(rig: &Rig, axis: Axis) -> f64 {
    f64::from(rig.mount.state(axis).now_or_never().unwrap().position) / 4500.0
}

fn words(last: &Value) -> (&str, f64, f64) {
    let reason = last["reason"].as_str().unwrap();
    let body = reason
        .strip_prefix("the ")
        .unwrap()
        .strip_suffix(": check the mount for a snag or a slipping clutch")
        .unwrap();
    let (axis, body) = body.split_once(" axis turned ").unwrap();
    assert!(matches!(axis, "azimuth" | "altitude"), "{reason}");
    let (turn, moved) = body.split_once(" but the telescope moved ").unwrap();
    let angle = |text: &str| {
        let (number, scale) = if let Some(number) = text.strip_suffix('°') {
            (number, 1.0)
        } else {
            (text.strip_suffix('′').unwrap(), 1.0 / 60.0)
        };
        assert_eq!(number.split_once('.').unwrap().1.len(), 1, "{reason}");
        number.parse::<f64>().unwrap() * scale
    };
    (axis, angle(turn), angle(moved))
}

fn failed(progress: &[Value], correction: u64) -> &Value {
    let last = progress.last().unwrap();
    assert_eq!(last["state"], "failed", "{progress:?}");
    assert_eq!(last["correction"], correction, "{progress:?}");
    last
}

#[tokio::test(start_paused = true)]
async fn azimuth_snag_fails_the_first_slew_against_counts_and_true_motion() {
    let rig = level().await;
    rig.second().await;
    let before = degrees(&rig, Axis::Azimuth);
    let az = rig.mount.true_direction().az;
    let stops = rig.stops.lock().unwrap().len();
    rig.mount.set_slip_per_move(Axis::Azimuth, 360.0);
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let progress = rig.finish(Some(15.0), true).await;
    let (axis, turn, moved) = words(failed(&progress, 0));
    assert_eq!(axis, "azimuth");
    assert!(turn > 1.0);
    assert!((turn - wrap(degrees(&rig, Axis::Azimuth) - before).abs()).abs() < 0.1);
    assert!(moved.abs() * 60.0 < 0.5, "{moved}");
    assert!(wrap(rig.mount.true_direction().az - az).abs() * 60.0 < 1.0);
    assert!(rig.stops.lock().unwrap().len() > stops);
}

#[tokio::test(start_paused = true)]
async fn correction_snag_is_measured_from_the_arrivals_sync() {
    let rig = level().await;
    rig.second().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let mut snagged = false;
    let mut before = None;
    let progress = rig
        .finish_with(Some(15.0), true, |p| {
            if p["state"] == "solving" && !snagged {
                rig.mount.push_by(0.1, 0.0);
                rig.mount.set_slip_per_move(Axis::Azimuth, 360.0);
                snagged = true;
            }
            if p["state"] == "correcting" && before.is_none() {
                before = Some(degrees(&rig, Axis::Azimuth));
            }
        })
        .await;
    let (axis, turn, moved) = words(failed(&progress, 1));
    assert_eq!(axis, "azimuth");
    assert!(turn * 60.0 > 2.0);
    let counts_turn = wrap(degrees(&rig, Axis::Azimuth) - before.unwrap()).abs();
    assert!(
        (turn - counts_turn).abs() * 60.0 < 0.2,
        "{turn} vs {counts_turn}"
    );
    assert!(moved.abs() * 60.0 < 0.5, "{moved}");
}

#[tokio::test(start_paused = true)]
async fn altitude_snag_names_the_altitude_counts_turn() {
    let rig = level().await;
    rig.second().await;
    let before = degrees(&rig, Axis::Altitude);
    rig.mount.set_slip_per_move(Axis::Altitude, 360.0);
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let progress = rig.finish(Some(15.0), true).await;
    let (axis, turn, moved) = words(failed(&progress, 0));
    assert_eq!(axis, "altitude");
    assert!((turn - (degrees(&rig, Axis::Altitude) - before).abs()).abs() < 0.5);
    assert!(moved.abs() * 60.0 < 0.5, "{moved}");
}

#[tokio::test(start_paused = true)]
async fn second_sync_names_a_partly_followed_azimuth_snag_before_the_slip_result() {
    let rig = level().await;
    rig.sync().await;
    let before = degrees(&rig, Axis::Azimuth);
    let az = rig.mount.true_direction().az;
    rig.mount.set_slip_per_move(Axis::Azimuth, 76.0);
    assert_eq!(rig.call("/api/model/second-sync", false).await.0, 200);
    let progress = rig.finish(Some(15.0), true).await;
    let (axis, turn, moved) = words(failed(&progress, 0));
    assert_eq!(axis, "azimuth");
    assert!(turn >= 90.0, "{turn}");
    assert!((turn - wrap(degrees(&rig, Axis::Azimuth) - before).abs()).abs() < 1.0);
    let truth = wrap(rig.mount.true_direction().az - az).abs();
    assert!((5.0..45.0).contains(&truth), "{truth}");
    assert!((moved - truth).abs() < 0.1, "{moved} vs {truth}");
}

#[tokio::test(start_paused = true)]
async fn followed_moves_still_have_five_corrections() {
    let rig = level().await;
    rig.second().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let mut pushed = None;
    let progress = rig
        .finish_with(Some(15.0), true, |p| {
            let number = p["correction"].as_u64();
            if p["state"] == "solving" && pushed != number {
                if number.unwrap().is_multiple_of(2) {
                    rig.mount.push_by(0.3, 0.0);
                } else {
                    rig.mount.push_by(0.0, 0.3);
                }
                pushed = number;
            }
        })
        .await;
    let last = failed(&progress, 5);
    assert_eq!(last["reason"], "failed after 5 corrections");
    assert!(last["error_arcsec"].as_f64().unwrap() >= 60.0);
    let corrections: Vec<_> = progress
        .iter()
        .filter(|p| p["state"] == "correcting")
        .map(|p| p["correction"].as_u64().unwrap())
        .collect();
    assert_eq!(corrections, [1, 2, 3, 4, 5]);
}

#[tokio::test(start_paused = true)]
async fn sound_one_sync_mounts_with_unfitted_tilt_converge() {
    for (tilt, toward, alt, az) in [
        (2.0, 225.0, 54.0, 180.0),
        (2.0, 225.0, 50.5, 40.0),
        (1.0, 270.0, 54.0, 180.0),
    ] {
        let rig = one_sync(tilt, toward).await;
        rig.state
            .goto()
            .unwrap()
            .start_target(place(&rig, alt, az))
            .await
            .unwrap();
        let progress = rig.finish(Some(15.0), true).await;
        let last = progress.last().unwrap();
        assert_eq!(
            last["state"], "done",
            "tilt {tilt} toward {toward}: {progress:?}"
        );
        assert!(last["correction"].as_u64().unwrap() <= 2, "{progress:?}");
        assert!(rig.state.session().model(rig.now()).base_tilt.is_none());
    }
}

#[tokio::test(start_paused = true)]
async fn one_sync_corrections_still_name_small_azimuth_snags() {
    for (alt, az, push) in [(47.1, 217.8, false), (52.5, 108.5, true)] {
        let rig = one_sync(2.0, 315.0).await;
        rig.state
            .goto()
            .unwrap()
            .start_target(place(&rig, alt, az))
            .await
            .unwrap();
        let mut snagged = false;
        let progress = rig
            .finish_with(Some(15.0), true, |p| {
                if p["state"] == "solving" && !snagged {
                    if push {
                        rig.mount.push_by(0.1, 0.0);
                    }
                    rig.mount.set_slip_per_move(Axis::Azimuth, 360.0);
                    snagged = true;
                }
            })
            .await;
        let (axis, turn, moved) = words(failed(&progress, 1));
        assert_eq!(axis, "azimuth");
        assert!(turn * 60.0 > 2.0, "{turn}");
        assert!(moved < turn / 2.0, "{moved} vs {turn}");
    }
}
