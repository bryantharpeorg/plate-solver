//! The observing session's setup record and computed checklist (062).
//! Only a chosen session kind makes the record durable; reading a fresh
//! checklist leaves the observing session's stored shape unchanged.

use crate::api::{self, ApiError, AppState, SessionWrite};
use crate::imaging::{calibration::library::FrameKey, relation, ChecklistReads, ImagingView};
use crate::session::{PointingSource, SessionView, Site};
use crate::sky::{self, Observer};
use crate::status::{self, State as PartState, StatusView, Viewer};
use axum::{
    extract::{rejection::JsonRejection, Path, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post, put},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::BTreeMap;
use tokio::task::JoinHandle;

/// This console's latest second sync, never persisted in the setup record.
#[derive(Default)]
pub(crate) struct SecondSync {
    pub(crate) reason: Option<String>,
    pub(crate) watch: Option<JoinHandle<()>>,
}

impl Drop for SecondSync {
    fn drop(&mut self) {
        if let Some(watch) = self.watch.take() {
            watch.abort();
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Visual,
    Imaging,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StepId {
    Equipment,
    FinderFocus,
    FirstSolve,
    ImproveGoto,
    ImagingFocus,
    LineUp,
    DarksFlats,
}

/// Tools that start a step's procedure, whether it needs the observer's hands,
/// and the current console path that shows it (FR-028).
pub fn procedure(id: StepId, kind: Kind) -> (&'static [&'static str], bool, &'static str) {
    match id {
        StepId::Equipment => (&["set_session"], true, "/setup"),
        StepId::FinderFocus => (&["set_finder_focus"], true, "/tools"),
        StepId::FirstSolve => (&["get_pointing"], false, "/"),
        StepId::ImproveGoto => (&["start_second_sync"], false, "/setup"),
        StepId::ImagingFocus => (&["set_focus_aid"], true, "/imaging"),
        StepId::LineUp => match kind {
            Kind::Visual => (&["set_aim_point"], true, "/setup"),
            Kind::Imaging => (&["set_finder_alignment"], true, "/tools"),
        },
        StepId::DarksFlats => (&["take_darks", "take_flats"], false, "/imaging"),
    }
}

/// `session.json`'s optional `setup` key (FR-024). Times are console Unix seconds.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Record {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind: Option<Kind>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind_set_at: Option<f64>,
    /// The kind before the last switch, for FR-009's re-opening.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub switched_from: Option<Kind>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub push_to_only: bool,
    #[serde(default, skip_serializing_if = "Times::is_empty")]
    pub times: Times,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub skips: BTreeMap<StepId, f64>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub redos: BTreeMap<StepId, Redo>,
    /// The last *Start setup again*.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub again_at: Option<f64>,
    /// The aim point Redo took out of use, until restored or replaced (075).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub set_aside_aim: Option<SetAside>,
    /// The finder camera's scale when the aim point was set (075 FR-023).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aim_finder_arcsec_per_px: Option<f64>,
}

/// A kept aim point out of use after Redo, with its own marks and time (075).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SetAside {
    /// The spot in the finder camera's frame, in pixels.
    pub x: f64,
    /// The spot in the finder camera's frame, in pixels.
    pub y: f64,
    /// Whether the aim point was measured rather than tapped.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub aim_measured: bool,
    /// Whether the relation, rather than centring, measured the aim point.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub aim_from_relation: bool,
    /// The aim point's original console Unix seconds, when known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub at: Option<f64>,
    /// The finder camera's scale belonging to this aim point.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aim_finder_arcsec_per_px: Option<f64>,
}

/// When each piece of evidence was made or first read; absent until then.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Times {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub site: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aim: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub finder_focus: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub solving: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aligned: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub imaging_focus: Option<f64>,
}

impl Times {
    fn is_empty(&self) -> bool {
        *self == Self::default()
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Redo {
    pub at: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Step {
    pub id: StepId,
    /// `done`, `not_done` or `skipped`.
    pub state: &'static str,
    pub reason: Option<String>,
    pub unavailable: Option<String>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub optional: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub check: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kept: Option<Kept>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub missing: Option<Vec<&'static str>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub checks: Option<Vec<&'static str>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub flats: Option<&'static str>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Kept {
    pub what: &'static str,
    pub from: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Counts {
    pub done: usize,
    pub of: usize,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Reset {
    pub what: &'static str,
    pub name: &'static str,
    pub clears: &'static str,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct SetupView {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kind: Option<Kind>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kind_set_at: Option<f64>,
    pub needs_kind: bool,
    pub simulated: bool,
    pub steps: Vec<Step>,
    pub next: Option<StepId>,
    pub counts: Counts,
    pub resets: Vec<Reset>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub solving_at: Option<f64>,
}

/// The one checklist computation shared by the routes and MCP tools (FR-010).
pub async fn checklist(state: &AppState) -> SetupView {
    // Await the status reader before taking any session guard. Equipment reads
    // only these rows: status remains the one judge of every part of the rig.
    let status = status::read(state, Viewer::default()).await;
    let session = state.session();
    let now = state.clock.now();
    let view = session.snapshot(now);
    let mut record = session.setup_record();
    if record.push_to_only
        && status
            .row("mount")
            .is_some_and(|row| row.state == PartState::Up)
    {
        if let Err(error) = session.update_setup(|record| record.push_to_only = false) {
            eprintln!("could not persist setup's mount choice: {error}");
        }
        record.push_to_only = false;
    }
    let mut steps = Vec::new();
    let mut solving_at = None;
    if let Some(kind) = record.kind {
        let night = tonight(view.site, now);
        let after = record.again_at.filter(|at| *at >= night).unwrap_or(night);
        let moving = view.site.is_none() && record.again_at.is_none_or(|at| at < night);
        // Each reader releases its own guard before the next reader runs.
        let imaging = state.imaging();
        let imaging_view = imaging.as_ref().map(|imaging| imaging.view());
        let imaging_reads = imaging
            .as_ref()
            .map(|imaging| imaging.checklist_reads())
            .unwrap_or_default();
        let (solving_run, failing_since) = session.live_runs();
        let focus = state.finder_focus().view();
        let mut times = record.times;
        let mut redos = record.redos.clone();
        if focus.as_ref().is_some_and(|focus| {
            focus.ended == Some("stopped") && focus.readings > 0 && focus.since >= after
        }) && times.finder_focus.is_none_or(|at| at < after)
        {
            times.finder_focus = Some(now);
        }
        if let Some(at) =
            solving_run.and_then(|run| solving_evidence(run, after, moving, times.solving))
        {
            times.solving = Some(at);
        }
        if let Some(imaging) = &imaging_view {
            if let Some(align) = imaging.align.as_ref().filter(|align| {
                align.since >= after && align.last.as_ref().is_some_and(|last| last.done)
            }) {
                if times.aligned.is_none_or(|at| at < align.since) {
                    times.aligned = Some(now);
                }
            }
            let focus_after = after.max(record.kind_set_at.unwrap_or(after));
            if let Some(aid) = imaging
                .focus
                .as_ref()
                .and_then(|focus| focus.aid.as_ref())
                // A check of longer frames changes nothing here (102 FR-006).
                .filter(|aid| {
                    aid.since >= focus_after
                        && aid.tile.is_none()
                        && !(aid.check
                            && aid.exposure_ms > crate::imaging::focus::run::FOCUS_EXPOSURE_MS)
                })
            {
                match aid.verdict {
                    Some("good" | "slightly_soft") => {
                        if times.imaging_focus.is_none_or(|at| at <= aid.since) {
                            times.imaging_focus = Some(aid.since);
                        }
                    }
                    Some("clearly_out")
                        if times.imaging_focus.is_none_or(|at| at <= aid.since)
                            && redos
                                .get(&StepId::ImagingFocus)
                                .is_none_or(|redo| redo.at < aid.since) =>
                    {
                        redos.insert(
                            StepId::ImagingFocus,
                            Redo {
                                at: aid.since,
                                reason: Some("Focus judged clearly_out tonight".into()),
                            },
                        );
                    }
                    _ => {} // An unmeasurable reading changes no evidence.
                }
            }
        }
        let aim_scale = record.aim_finder_arcsec_per_px.or_else(|| {
            relation::median(
                imaging_reads
                    .aim_readings
                    .iter()
                    .map(|reading| reading.finder_arcsec_per_px)
                    .collect(),
            )
        });
        let finder_scales = aim_scale.zip(
            view.pointing
                .as_ref()
                .filter(|pointing| pointing.source == PointingSource::Live)
                .map(|pointing| pointing.frame.arcsec_per_px()),
        );
        if let Some(aim) = view
            .aim
            .as_ref()
            .filter(|aim| aim.source == Some("measured") && times.aim.is_none_or(|at| at < night))
        {
            for reading in &imaging_reads.aim_readings {
                if reading.at < after
                    || aim_scale.is_some_and(|scale| {
                        (reading.finder_arcsec_per_px / scale - 1.0).abs()
                            > crate::imaging::focus::SCALE_TOLERANCE
                    })
                    || redos
                        .get(&StepId::LineUp)
                        .is_some_and(|redo| redo.at >= reading.at)
                {
                    continue;
                }
                let distance =
                    (reading.x - aim.x).hypot(reading.y - aim.y) * reading.finder_arcsec_per_px;
                if distance > relation::OUTLIER_ARCSEC {
                    redos.insert(StepId::LineUp, Redo {
                        at: reading.at,
                        reason: Some(format!(
                            "The aim reading of imaging frame {} is {distance:.0}″ from the kept aim point",
                            reading.frame_id
                        )),
                    });
                }
            }
        }
        if times != record.times || redos != record.redos {
            match session.update_setup(|record| {
                record.times.finder_focus = times.finder_focus;
                record.times.solving = keep_solving(record.times.solving, times.solving, after);
                record.times.aligned = times.aligned;
                record.times.imaging_focus = times.imaging_focus;
                record.redos = redos.clone();
                record.times.solving
            }) {
                Ok(solving) => times.solving = solving,
                Err(error) => eprintln!("could not persist setup's live evidence: {error}"),
            }
            record.times = times;
            record.redos = redos;
        }
        solving_at = record.times.solving.filter(|at| *at >= after);
        let model = session.model(now);
        steps.push(equipment(&status, kind, &record, night));
        let mut focus = pending(StepId::FinderFocus, "Solves may fail.");
        let focused = times.finder_focus.is_some_and(|at| at >= after);
        if focused || times.solving.is_some_and(|at| at >= after) {
            focus.state = "done";
            focus.reason = None;
            if !focused {
                focus.note = Some("Good enough · focus anyway?");
            }
        }
        steps.push(focus);
        let mut first = pending(StepId::FirstSolve, "No push-to; no GoTo.");
        let solved = if record.push_to_only {
            first.note = Some("Push-to only");
            view.pointing.as_ref().is_some_and(|pointing| {
                pointing.source == PointingSource::Live && pointing.time >= after
            })
        } else {
            model.syncs.iter().any(|sync| sync.time >= after)
        };
        if session.sync_needed() {
            first.reason = Some(crate::session::POWER_CYCLED.into());
        } else if solved {
            first.state = "done";
            first.reason = None;
        } else if failing_since.is_some_and(|since| now - since >= 30.0)
            && status
                .row("finder_camera")
                .is_some_and(|row| row.state != PartState::Down)
        {
            first.reason = Some(failing_reason(&session, now));
        }
        steps.push(first);
        if !record.push_to_only {
            let mut improve = pending(
                StepId::ImproveGoto,
                "GoTos land a few degrees off before they correct.",
            );
            if model.base_tilt.is_some() {
                improve.state = "done";
                improve.reason = None;
            } else if let Some(reason) = &state.second_sync.lock().expect("second sync").reason {
                improve.reason = Some(reason.clone());
            }
            steps.push(improve);
        }
        if kind == Kind::Imaging {
            steps.push(imaging_focus(
                imaging_view.as_ref(),
                &imaging_reads,
                &record,
                after,
                night,
            ));
        }
        steps.push(line_up(&view, &record, kind, after, night, finder_scales));
        if kind == Kind::Imaging {
            steps.push(darks_flats(state, imaging_view.as_ref()));
        }
        for step in &mut steps {
            // Evidence wins over a skip. Marks from earlier nights or before
            // Start setup again stay stored, but do not skip tonight's step.
            if step.state != "done" && record.skips.get(&step.id).is_some_and(|at| *at >= after) {
                step.state = "skipped";
            }
            // 075 FR-019: a kept imaging result asks whether it still belongs
            // to tonight's optics. The visual kind keeps its eyepiece check.
            if kind == Kind::Imaging
                && step.state == "done"
                && step.kept.is_some()
                && matches!(step.id, StepId::ImagingFocus | StepId::LineUp)
            {
                step.check =
                    Some("Same optics as when this was kept? If not, choose I changed the optics.");
            }
        }
    }
    let next = steps
        .iter()
        .find(|step| step.state != "done" && step.state != "skipped")
        .map(|step| step.id);
    let counts = Counts {
        done: steps
            .iter()
            .filter(|step| !step.optional && step.state == "done")
            .count(),
        of: steps.iter().filter(|step| !step.optional).count(),
    };
    SetupView {
        kind: record.kind,
        kind_set_at: record.kind_set_at,
        needs_kind: record.kind.is_none(),
        simulated: state.simulator().is_some(),
        steps,
        next,
        counts,
        resets: vec![
            Reset {
                what: "setup",
                name: "Start setup again",
                clears: "Re-opens every step. Clears nothing.",
            },
            Reset {
                what: "aim_point",
                name: "Forget aim point",
                clears: "Clears the aim point and its aim readings.",
            },
            Reset {
                what: "optics",
                name: "I changed the optics",
                clears: "Re-opens the focus and line-up steps, sets aside their kept results and the flats taken until now, and forgets tonight's focus record and the imaging scale.",
            },
            Reset {
                what: "night",
                name: "Reset night's model",
                clears: "Clears tonight's syncs, zero points and base tilt.",
            },
            Reset {
                what: "fixed",
                name: "Reset fixed terms",
                clears: "Clears the mount's fixed terms and backlash.",
            },
        ],
        solving_at,
    }
}

/// Tonight's first 30 s of steady live solves (063 FR-043). The last fresh
/// receipt bounds the evidence even when no more frames arrive.
pub(crate) fn solving_evidence(
    run: (f64, f64),
    after: f64,
    moving: bool,
    kept: Option<f64>,
) -> Option<f64> {
    if kept.is_some_and(|at| at >= after) {
        return None;
    }
    let (since, last) = run;
    let due = since.max(after) + 30.0;
    (due <= last).then_some(if moving && since < after { last } else { due })
}

/// Keep evidence recorded under the lock since the checklist's clone (FR-045).
fn keep_solving(stored: Option<f64>, read: Option<f64>, after: f64) -> Option<f64> {
    stored.filter(|at| *at >= after).or(read).or(stored)
}

fn imaging_focus(
    view: Option<&ImagingView>,
    reads: &ChecklistReads,
    record: &Record,
    after: f64,
    night: f64,
) -> Step {
    let mut step = pending(
        StepId::ImagingFocus,
        "The imaging run's focus check will pause.",
    );
    let focus = view.and_then(|view| view.focus.as_ref());
    let parts = focus.and_then(|focus| focus.record);
    if let Some(earlier) = parts.and_then(|parts| parts.earlier) {
        step.kept = Some(Kept {
            what: "focus_record",
            from: Some(earlier.at),
        });
    }
    let focus_after = after.max(record.kind_set_at.unwrap_or(after));
    // `passed` already belongs to the focus record's own night, which can
    // straddle solar noon. Only a restart of setup or a switch re-opens it.
    let mut passed_after = record
        .again_at
        .filter(|at| *at >= night)
        .unwrap_or(f64::NEG_INFINITY);
    if record.switched_from == Some(Kind::Visual) {
        passed_after = passed_after.max(record.kind_set_at.unwrap_or(passed_after));
    }
    let passed = reads.focus_passed
        && parts
            .and_then(|parts| parts.tonight)
            .is_some_and(|part| part.at >= passed_after);
    if record
        .times
        .imaging_focus
        .is_some_and(|at| at >= focus_after)
        || passed
        || parts
            .and_then(|parts| parts.earlier)
            .is_some_and(|earlier| !earlier.set_aside)
    {
        step.state = "done";
        step.reason = None;
    }
    // This part uses the focus record's own twelve-hour night, as its view does.
    if parts
        .and_then(|parts| parts.tonight)
        .is_some_and(|part| part.alt_deg.is_none())
    {
        step.note = Some("Read with Track off: judged without its altitude");
    }
    let evidence = record
        .times
        .imaging_focus
        .filter(|at| *at >= focus_after)
        .into_iter()
        .chain(
            parts
                .and_then(|parts| parts.tonight)
                .filter(|_| passed)
                .map(|part| part.at),
        )
        .max_by(f64::total_cmp);
    if let Some(redo) = unmet_redo(record, StepId::ImagingFocus, night, evidence) {
        step.state = "not_done";
        step.reason = redo.reason.clone().or_else(|| step.unavailable.clone());
    }
    // 075 FR-022: a record made at another scale judges nothing here. It
    // records nothing: the first note at the new scale replaces the record.
    if let Some((record_scale, in_force)) = reads.focus_scales {
        step.state = "not_done";
        step.reason = Some(format!(
            "The imaging scale changed from {record_scale:.2}″ to {in_force:.2}″ a pixel since the focus record was made"
        ));
    }
    if let Some(words) = &reads.focus_left {
        step.state = "not_done";
        step.reason = Some(format!(
            "the focus aid could not put the imaging camera's settings back: {words}"
        ));
    }
    step
}

fn line_up(
    view: &SessionView,
    record: &Record,
    kind: Kind,
    after: f64,
    night: f64,
    finder_scales: Option<(f64, f64)>,
) -> Step {
    let mut step = pending(StepId::LineUp,
        "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.");
    let Some(aim) = &view.aim else {
        if let Some(kept) = record.set_aside_aim {
            step.kept = Some(Kept {
                what: "aim_point",
                from: kept.at,
            });
        }
        // The optics reset re-opens line_up even with no aim to set aside
        // (075 FR-018), so its reason is read without one too.
        if let Some(redo) = unmet_redo(record, StepId::LineUp, night, None) {
            step.reason = redo.reason.clone().or_else(|| step.unavailable.clone());
        }
        return step;
    };
    let measured = aim.source == Some("measured");
    let kept = record.times.aim.is_none_or(|at| at < night);
    if kept {
        step.kept = Some(Kept {
            what: "aim_point",
            from: record.times.aim,
        });
    }
    let tonight = record.times.aim.is_some_and(|at| at >= after);
    let from_eyepiece =
        kind == Kind::Imaging && record.switched_from == Some(Kind::Visual) && !measured && tonight;
    let done = kept
        || from_eyepiece
        || (tonight
            && match kind {
                Kind::Visual => !measured || record.switched_from == Some(Kind::Imaging),
                Kind::Imaging => measured && record.times.aligned.is_some_and(|at| at >= after),
            });
    if done {
        step.state = "done";
        step.reason = None;
        if from_eyepiece {
            step.note =
                Some("Kept from the eyepiece; the first imaging solve or centring will refine it");
        }
        if kind == Kind::Visual && (measured || kept) {
            step.check = Some("Is the star centred in the eyepiece?");
        }
    }
    if let Some(redo) = unmet_redo(
        record,
        StepId::LineUp,
        night,
        record.times.aim.filter(|at| *at >= after),
    ) {
        step.state = "not_done";
        step.reason = redo.reason.clone().or_else(|| step.unavailable.clone());
        step.note = None;
        step.check = None;
    }
    // Scale is judged last and only in this view; it records no redo (075 FR-025).
    if let Some((aim, live)) = finder_scales
        .filter(|(aim, live)| (live / aim - 1.0).abs() > crate::imaging::focus::SCALE_TOLERANCE)
    {
        step.state = "not_done";
        step.reason = Some(format!(
            "The finder camera's scale changed from {aim:.1}″ to {live:.1}″ a pixel since the aim point was set"
        ));
        step.note = None;
        step.check = None;
    }
    step
}

/// A redo is durable until newer evidence meets it. Reading never removes a
/// mark; the named reset or the observer's keep action owns those changes.
fn unmet_redo(record: &Record, id: StepId, night: f64, evidence: Option<f64>) -> Option<&Redo> {
    record.redos.get(&id).filter(|redo| {
        record
            .again_at
            .filter(|at| *at >= night)
            .is_none_or(|at| redo.at >= at)
            && evidence.is_none_or(|at| at <= redo.at)
    })
}

fn darks_flats(state: &AppState, view: Option<&ImagingView>) -> Step {
    let mut step = pending(StepId::DarksFlats, "Subs stack uncalibrated.");
    step.optional = true;
    if let Some((calibration, key)) = state.calibration().zip(view.and_then(settings_key)) {
        let selection = calibration.library().select(&key, None, None);
        if selection.dark.is_some() {
            step.state = "done";
            step.reason = None;
            step.flats = Some(if selection.flat.is_some() {
                "present"
            } else {
                "missing"
            });
        }
    }
    step
}

/// FrameKey::from_view's rule, using the settings in force rather than the
/// last saved frame, which may have been taken at another exposure or region.
fn settings_key(view: &ImagingView) -> Option<FrameKey> {
    let camera = view.camera.as_ref()?;
    let settings = view.settings.as_ref()?;
    let binning = settings.binning;
    Some(FrameKey {
        model: camera.model.clone(),
        serial: camera.serial.clone(),
        width: settings.roi.width.checked_div(binning)?,
        height: settings.roi.height.checked_div(binning)?,
        origin_x: settings.roi.x.checked_div(binning)?,
        origin_y: settings.roi.y.checked_div(binning)?,
        bits: camera.bits,
        bayer: camera.bayer.clone(),
        gain: settings.gain,
        offset: settings.offset,
        binning,
        set_temp_c: settings.set_temp_c.filter(|_| settings.cooler_on),
        temp_c: view.status.as_ref().and_then(|status| status.temp_c),
        exposure_ms: settings.exposure_ms,
    })
}

fn failing_reason(session: &crate::session::Session, now: f64) -> String {
    let mut words = vec!["Solves failing".to_owned()];
    for entry in crate::overrides::view(session, now).overrides {
        if !entry.is_override {
            continue;
        }
        let (name, unit) = match entry.setting {
            "finder_camera.exposure_ms" => ("exposure", " ms"),
            "finder_camera.gain" => ("gain", ""),
            "finder_camera.sigma" => ("σ", ""),
            _ => unreachable!("the three finder camera settings"),
        };
        let value = entry.value.as_f64().expect("numeric override");
        let recommended = entry.auto_now.or_else(|| entry.recommended.as_f64());
        let recommended =
            recommended.map_or_else(|| "automatic".to_owned(), |value| format!("{value}{unit}"));
        words.push(format!(
            "{name} is your {value}{unit}, recommended {recommended}"
        ));
    }
    words.join(" · ")
}

fn pending(id: StepId, words: &str) -> Step {
    Step {
        id,
        state: "not_done",
        reason: Some(words.into()),
        unavailable: Some(words.into()),
        optional: false,
        note: None,
        check: None,
        kept: None,
        missing: None,
        checks: None,
        flats: None,
    }
}

fn equipment(status: &StatusView, kind: Kind, record: &Record, night: f64) -> Step {
    let redo_site = unmet_redo(
        record,
        StepId::Equipment,
        night,
        record.times.site.filter(|at| *at >= night),
    )
    .is_some();
    let missing: Vec<_> = [
        "site",
        "scope_node",
        "star_database",
        "mount",
        "imaging_camera",
    ]
    .into_iter()
    .filter(|key| match *key {
        "mount" if record.push_to_only => false,
        "imaging_camera" if kind == Kind::Visual => false,
        "site" if redo_site => true,
        "site" | "star_database" => !status
            .row(key)
            .is_some_and(|row| row.state == PartState::Up),
        _ => !status
            .row(key)
            .is_some_and(|row| row.state != PartState::Down),
    })
    .collect();
    let reason = missing.first().map(|key| {
        if *key == "site" && redo_site {
            return "Set the site again on the page, under Mount".into();
        }
        status.row(key).map_or_else(
            || match *key {
                "mount" => "No mount answers: 12 V before USB, or choose push-to only".into(),
                "imaging_camera" => "Turn the imaging camera on before INDI starts".into(),
                "star_database" => status
                    .row("finder_camera")
                    .expect("status always lists the finder camera")
                    .words
                    .clone(),
                _ => unreachable!("status always lists the site and scope node"),
            },
            |row| row.words.clone(),
        )
    });
    let mut step = pending(StepId::Equipment, "");
    step.state = if missing.is_empty() {
        "done"
    } else {
        "not_done"
    };
    step.reason = reason.clone();
    step.unavailable = reason;
    step.missing = Some(missing);
    let mut checks = vec!["Covers off", "Level the base", "12 V before USB"];
    if kind == Kind::Imaging {
        checks.push("Imaging camera on before INDI starts");
    }
    step.checks = Some(checks);
    if status
        .row("site")
        .is_some_and(|row| row.state == PartState::Up)
        && record.times.site.is_none_or(|at| at < night)
    {
        step.kept = Some(Kept {
            what: "site",
            from: record.times.site,
        });
    }
    step
}

/// The last solar upper transit, using the nightly model's ephemeris (FR-012).
/// Without a site, evidence belongs to tonight for twelve hours.
pub(crate) fn tonight(site: Option<Site>, now: f64) -> f64 {
    let Some(site) = site else {
        return now - 12.0 * 3600.0;
    };
    let mut observer = Observer {
        lat: site.lat_deg,
        lon: site.lon_deg,
        time: now,
    };
    let transit = |observer: &Observer| {
        let jd = sky::julian_date(observer.time.div_euclid(86_400.0) * 86_400.0);
        let sun = crate::ephemeris::Position::Daily {
            epoch_jd: jd,
            coordinates: [-1.0, 0.0, 1.0].map(|offset| crate::ephemeris::sun(jd + offset)),
            delta_t_seconds: 0.0,
        };
        crate::ephemeris::on_date(sun, observer, -0.83).transit
    };
    let mut noon = transit(&observer);
    if noon > now {
        observer.time -= 86_400.0;
        noon = transit(&observer);
    }
    noon
}

pub(crate) fn routes() -> Router<AppState> {
    Router::new()
        .route("/api/setup", get(read))
        .route("/api/setup/kind", put(write_kind))
        .route("/api/setup/steps/{id}", post(write_step))
        .route("/api/setup/reset", post(write_reset))
}

async fn read(State(state): State<AppState>) -> Json<serde_json::Value> {
    Json(json!({"setup": checklist(&state).await}))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StepEdit {
    action: String,
    #[serde(default)]
    stop: bool,
}

async fn write_step(
    State(state): State<AppState>,
    _write: SessionWrite,
    Path(id): Path<String>,
    edit: Result<Json<StepEdit>, JsonRejection>,
) -> Response {
    let edit = match api::sim_json(edit) {
        Ok(edit) => edit,
        Err(error) => return error.into_response(),
    };
    match act(&state, &id, &edit.action, edit.stop).await {
        Ok(setup) => Json(json!({"setup": setup})).into_response(),
        Err((error, Some(holder))) => (
            StatusCode::CONFLICT,
            Json(json!({"error": error.message, "running": [holder]})),
        )
            .into_response(),
        Err((error, None)) => error.into_response(),
    }
}

/// Act through the same core for the page and MCP, with the route's refusal words.
pub(crate) async fn act(
    state: &AppState,
    id: &str,
    action: &str,
    stop: bool,
) -> Result<SetupView, (ApiError, Option<&'static str>)> {
    if action == "redo" {
        // Refuse before checklist can persist live evidence: a refused Redo
        // changes nothing, including session.json (075 FR-016).
        let session = state.session();
        let record = session.setup_record();
        let now = state.clock.now();
        let view = session.snapshot(now);
        let kept = match id {
            "imaging_focus" if record.kind == Some(Kind::Imaging) => state
                .imaging()
                .and_then(|imaging| imaging.view().focus)
                .and_then(|focus| focus.record)
                .is_some_and(|parts| parts.earlier.is_some()),
            "line_up" if record.kind.is_some() => {
                record.set_aside_aim.is_some()
                    || (view.aim.is_some()
                        && record
                            .times
                            .aim
                            .is_none_or(|at| at < tonight(view.site, now)))
            }
            _ => false,
        };
        if kept {
            stop_holder(state, stop, "redo").await?;
        }
    }
    act_step(state, id, action)
        .await
        .map_err(|error| (error, None))
}

async fn act_step(state: &AppState, id: &str, action: &str) -> Result<SetupView, ApiError> {
    let step: StepId = serde_json::from_value(json!(id))
        .map_err(|_| ApiError::new(StatusCode::BAD_REQUEST, format!("unknown step {id:?}")))?;
    // Read the same kept results as the checklist, including any contrary
    // evidence recorded by this read, before considering keep or redo.
    if matches!(action, "keep" | "redo") {
        let setup = checklist(state).await;
        let kept = setup
            .steps
            .iter()
            .find(|item| item.id == step && item.kept.is_some());
        let Some(kept) = kept else {
            return Err(ApiError::new(
                StatusCode::CONFLICT,
                format!("nothing is kept for {id}"),
            ));
        };
        if action == "keep" {
            let record = state.session().setup_record();
            let redo = record.redos.get(&step);
            if kept.state == "not_done" && redo.is_none_or(|redo| redo.reason.is_some()) {
                return Err(ApiError::new(
                    StatusCode::CONFLICT,
                    format!("only tonight's result closes {id} now"),
                ));
            }
            if redo.is_none() {
                return Ok(setup);
            }
        }
    }
    let now = state.clock.now();
    match (step, action) {
        (StepId::Equipment, "push_to_only" | "with_mount")
        | (_, "skip" | "unskip" | "keep" | "redo") => {}
        _ => {
            return Err(ApiError::new(
                StatusCode::BAD_REQUEST,
                format!("unknown action {action:?} for {id}"),
            ))
        }
    }
    match (step, action) {
        (StepId::ImagingFocus, "redo" | "keep") => {
            if let Some(imaging) = state.imaging() {
                if action == "redo" {
                    imaging.set_aside_focus();
                } else {
                    imaging.restore_focus();
                }
            }
        }
        (StepId::LineUp, "redo" | "keep") => {
            let session = state.session();
            if action == "redo" {
                session.set_aside_aim(now)
            } else {
                session.restore_aim(now)
            }
            .map_err(|error| ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, error.to_string()))?;
            if action == "redo" {
                if let Some(imaging) = state.imaging() {
                    imaging.forget_aim_readings();
                }
            }
        }
        _ => {}
    }
    state
        .session()
        .update_setup(|record| match action {
            "push_to_only" | "with_mount" => record.push_to_only = action == "push_to_only",
            "skip" => {
                record.skips.insert(step, now);
            }
            "unskip" => {
                record.skips.remove(&step);
            }
            "keep" => {
                record.redos.remove(&step);
            }
            "redo" => {
                // An explicit redo cannot undo contrary evidence and allow
                // keep to bypass the requirement for tonight's result.
                if record
                    .redos
                    .get(&step)
                    .is_none_or(|redo| redo.reason.is_none())
                {
                    record.redos.insert(
                        step,
                        Redo {
                            at: now,
                            reason: None,
                        },
                    );
                }
            }
            _ => unreachable!("action validated above"),
        })
        .map_err(|error| ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, error.to_string()))?;
    Ok(checklist(state).await)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ResetAsk {
    pub(crate) what: String,
    #[serde(default)]
    pub(crate) stop: bool,
}

async fn write_reset(
    State(state): State<AppState>,
    _write: SessionWrite,
    ask: Result<Json<ResetAsk>, JsonRejection>,
) -> Response {
    let ask = match api::sim_json(ask) {
        Ok(ask) => ask,
        Err(error) => return error.into_response(),
    };
    match reset(&state, &ask.what, ask.stop).await {
        Ok(setup) => Json(json!({"setup": setup})).into_response(),
        Err((error, Some(holder))) => (
            StatusCode::CONFLICT,
            Json(json!({"error": error.message, "running": [holder]})),
        )
            .into_response(),
        Err((error, None)) => error.into_response(),
    }
}

/// Reset by name through the same core for the page and MCP.
pub(crate) async fn reset(
    state: &AppState,
    what: &str,
    stop: bool,
) -> Result<SetupView, (ApiError, Option<&'static str>)> {
    let now = state.clock.now();
    let session = state.session();
    if !matches!(what, "setup" | "aim_point" | "optics") {
        return Err((
            ApiError::new(StatusCode::BAD_REQUEST, format!("unknown reset {what:?}")),
            None,
        ));
    }
    let storage_error = |error: crate::session::SessionError| {
        (
            ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, error.to_string()),
            None,
        )
    };
    if what == "optics" {
        // 075 FR-018: both steps re-open with one reason, their kept results
        // are set aside, and tonight's focus part and the imaging scale go.
        // Those holders are stopped only with `stop`; flats not yet finished
        // are ended in any case. The master flats come first: where that
        // cannot be written, focus and aim are not reset either.
        stop_holder(state, stop, "reset").await?;
        if let Some(calibration) = state.calibration() {
            calibration.optics_changed().await.map_err(|message| {
                (
                    ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, message),
                    None,
                )
            })?;
        }
        session.set_aside_aim(now).map_err(storage_error)?;
        if let Some(imaging) = state.imaging() {
            imaging.forget_aim_readings();
            imaging.set_aside_optics();
            imaging.forget_scale();
        }
        session
            .update_setup(|record| {
                for step in [StepId::ImagingFocus, StepId::LineUp] {
                    record.redos.insert(
                        step,
                        Redo {
                            at: now,
                            reason: Some("The optics changed".into()),
                        },
                    );
                }
            })
            .map_err(storage_error)?;
        return Ok(checklist(state).await);
    }
    let result = match what {
        "setup" => session.restore_aim(now).and_then(|_| {
            if let Some(imaging) = state.imaging() {
                imaging.restore_focus();
            }
            session.update_setup(|record| {
                record.skips.clear();
                record.redos.clear();
                record.again_at = Some(now);
            })
        }),
        "aim_point" => {
            // Drop the pending mark first: a live pointing arriving during
            // the reset must not restore the aim point after it is cleared.
            session.forget_centred();
            session.set_aim(None, now).map(|_| {
                if let Some(imaging) = state.imaging() {
                    imaging.forget_aim_readings();
                }
            })
        }
        _ => unreachable!("validated above"),
    };
    result.map_err(storage_error)?;
    Ok(checklist(state).await)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct KindEdit {
    kind: Kind,
    #[serde(default)]
    stop: bool,
}

async fn write_kind(
    State(state): State<AppState>,
    _write: SessionWrite,
    edit: Result<Json<KindEdit>, JsonRejection>,
) -> Response {
    let edit = match api::sim_json(edit) {
        Ok(edit) => edit,
        Err(error) => return error.into_response(),
    };
    match set_kind(&state, edit).await {
        Ok(setup) => Json(json!({"setup": setup})).into_response(),
        Err((error, Some(holder))) => (
            StatusCode::CONFLICT,
            Json(json!({"error": error.message, "running": [holder]})),
        )
            .into_response(),
        Err((error, None)) => error.into_response(),
    }
}

/// Change only the kind and its switch times, leaving all observing evidence intact.
pub(crate) async fn set_kind(
    state: &AppState,
    edit: KindEdit,
) -> Result<SetupView, (ApiError, Option<&'static str>)> {
    let KindEdit { kind, stop } = edit;
    if state.session().setup_record().kind != Some(kind) {
        stop_holder(state, stop, "switch").await?;
    }
    let now = state.clock.now();
    state
        .session()
        .update_setup(|record| {
            if record.kind != Some(kind) {
                record.switched_from = record.kind;
                record.kind = Some(kind);
                record.kind_set_at = Some(now);
            }
        })
        .map_err(|error| {
            (
                ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, error.to_string()),
                None,
            )
        })?;
    Ok(checklist(state).await)
}

/// A change to kept imaging evidence uses the same five holder stops (075).
async fn stop_holder(
    state: &AppState,
    stop: bool,
    action: &str,
) -> Result<(), (ApiError, Option<&'static str>)> {
    let imaging = state.imaging();
    // Redo includes a run's focus check, focus pause and stack. Stopping only
    // that nested holder would leave the run able to take the camera again.
    let holder = state
        .imaging_runner()
        .and_then(|runner| runner.view())
        .filter(|run| matches!(action, "redo" | "reset") && run.state != "ended")
        .map(|_| "the imaging run")
        .or_else(|| imaging.as_ref().and_then(|imaging| imaging.holder()))
        .filter(|holder| {
            matches!(
                *holder,
                "the imaging run"
                    | "the stack"
                    | "the focus aid"
                    | "the finder alignment"
                    | "the collimation check"
            )
        });
    if let Some(holder) = holder {
        if !stop {
            return Err((
                ApiError::new(
                    StatusCode::CONFLICT,
                    format!("{holder} is running: {action} with stop true to stop it"),
                ),
                Some(holder),
            ));
        }
        match holder {
            "the imaging run" => {
                if let Some(runner) = state.imaging_runner() {
                    runner.stop().await;
                }
            }
            "the stack" => {
                if let Some(stacker) = state.stack() {
                    stacker.stop().await;
                }
            }
            "the focus aid" => {
                if let Some(imaging) = imaging {
                    imaging.focus_stop().await;
                }
            }
            "the finder alignment" => {
                if let Some(imaging) = imaging {
                    imaging.align_stop().await;
                }
            }
            "the collimation check" => {
                if let Some(imaging) = imaging {
                    imaging.collimation_stop().await;
                }
            }
            _ => unreachable!("the five setup holders checked above"),
        }
    }
    Ok(())
}

#[cfg(test)]
mod keep_solving_tests {
    use super::keep_solving;

    #[test]
    fn evidence_recorded_since_the_read_is_never_replaced_by_its_older_copy() {
        // FR-045's lock/read race, in worked seconds with exact comparisons.
        for (stored, read, expected) in [
            (Some(140.0), Some(130.0), Some(140.0)),
            (Some(100.0), Some(90.0), Some(100.0)),
            (None, Some(130.0), Some(130.0)),
            (Some(99.0), Some(130.0), Some(130.0)),
            (Some(140.0), None, Some(140.0)),
            (Some(99.0), None, Some(99.0)),
            (None, None, None),
        ] {
            assert_eq!(
                keep_solving(stored, read, 100.0),
                expected,
                "stored {stored:?}, read {read:?}"
            );
        }
    }
}

#[cfg(test)]
mod solving_evidence_tests {
    use super::solving_evidence;

    #[test]
    fn evidence_needs_thirty_seconds_of_frames_after_the_later_start() {
        // FR-043's worked times, in seconds: kept evidence, a continuing run
        // across tonight's start, stopped frames, and the moving 12 h window.
        // Exact comparisons: no timing tolerance or production constants.
        for (run, after, moving, kept, expected) in [
            ((100.0, 140.0), 100.0, false, Some(100.0), None),
            ((10.0, 130.0), 100.0, false, None, Some(130.0)),
            ((100.0, 129.0), 100.0, false, None, None),
            (
                (0.0, 86_401.0),
                43_201.0,
                true,
                Some(43_200.0),
                Some(86_401.0),
            ),
        ] {
            assert_eq!(
                solving_evidence(run, after, moving, kept),
                expected,
                "run {run:?}, after {after}, moving {moving}, kept {kept:?}"
            );
        }
    }
}
