//! 091 US1: *I changed the optics* sets a past night's focus record aside
//! instead of losing it, and the relation's and focus record's changes hold with
//! no imaging camera described. Oracles: hand-written `focus.json` and
//! `relation.json` files and times, files and views read before a request,
//! values read back from another read of the same folder, the simulator's star
//! size (2√(2 ln 2) × 1.2 ≈ 2.83 px, more than the hand-written 2.0 px) and the
//! spec's literal words. Exact comparisons.

use crate::{
    finder_focus_hold::until,
    setup_kind::seed,
    support::{live, mcp, Scratch},
};
use axum::Router;
use finder::{
    imaging::{
        focus::{Kept, Of},
        relation::{self, AimReading, CameraId, Relation, Scale, Stored},
        simulated::SimulatedSolver,
    },
    samples::Samples,
    session::Session,
    simulate::SimulationTransport,
    AppState,
};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Arc, time::Duration};

const EARLIER: f64 = live::START - 3.0 * 86_400.0;
const N2: f64 = EARLIER + 86_400.0;
const IMAGING: &str = "/api/imaging";
const FOCUS: &str = "/api/imaging/focus";
const RESET: &str = "/api/setup/reset";

async fn console_at(folder: &Path, start: f64) -> Router {
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_simulation(start, SimulationTransport::Memory)
        .await
        .unwrap();
    let solver = Arc::new(SimulatedSolver::new(state.simulator().unwrap()));
    let state = state
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_solver(solver)
        .with_focal_length_mm(1800.0)
        .with_imaging_run();
    mcp::app(state, "127.0.0.1")
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (code, value) = live::request(app, method, path, body).await;
    assert_eq!(code, 200, "{path}: {value}");
    value
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

async fn act(app: &Router, id: &str, action: &str) -> Value {
    let path = format!("/api/setup/steps/{id}");
    ok(app, "POST", &path, json!({"action":action})).await
}

fn step<'a>(value: &'a Value, id: &str) -> &'a Value {
    value["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

fn file(folder: &Path, name: &str) -> Value {
    serde_json::from_slice(&fs::read(folder.join(name)).unwrap()).unwrap()
}

async fn ready(app: &Router) {
    until(app, IMAGING, |v| v["state"] == "ready").await;
    until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live" && v["model"]["syncs"].as_u64().unwrap_or(0) > 0
    })
    .await;
}

async fn solve(app: &Router) -> Value {
    let taken = ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    let id = &taken["frame"]["id"];
    until(app, IMAGING, |v| {
        &v["frame"]["id"] == id && v["frame"]["state"] == "saved"
    })
    .await;
    ok(app, "POST", "/api/imaging/solve", Value::Null).await;
    let solved = until(app, IMAGING, |v| {
        &v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(solved["solve"]["state"], "solved", "{solved}");
    solved
}

fn camera() -> CameraId {
    CameraId {
        model: "simulated imaging camera".into(),
        serial: Some("SIM-0001".into()),
        width: 1236,
        height: 822,
        pixel_um: 19.12,
    }
}

/// A `{"find":true}` focus aid run until tonight's part is made, then stopped.
async fn aid(app: &Router) {
    ok(app, "POST", FOCUS, json!({"find":true})).await;
    until(app, IMAGING, |v| {
        v["focus"]["record"]["tonight"].is_object()
    })
    .await;
    ok(app, "DELETE", FOCUS, Value::Null).await;
    until(app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await;
}

/// A focus check, run to its end.
async fn check(app: &Router) -> Value {
    ok(app, "POST", FOCUS, json!({"check":true})).await;
    until(app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await
}

/// The earlier night: imaging kind, three solves that measure the aim point,
/// then a hand-written `focus.json` with a found region and only a tonight
/// part, the earlier night's own, in tonight's place.
async fn earlier_night(folder: &Path) {
    seed(folder, true);
    let old = console_at(folder, EARLIER).await;
    let kind = json!({"kind":"imaging"});
    ok(&old, "PUT", "/api/setup/kind", kind).await;
    ready(&old).await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    for _ in 0..3 {
        let solved = solve(&old).await;
        assert_eq!(solved["relation"]["last"]["outcome"], "measured");
    }
    drop(old);
    write_focus(folder, "imaging-focus/1", EARLIER);
}

/// A hand-written `focus.json` for the simulated imaging camera: a found
/// region and a tonight part begun at `at`. Answers the bytes written.
fn write_focus(folder: &Path, format: &str, at: f64) -> Vec<u8> {
    let path = folder.join("imaging/focus.json");
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    let bytes = json!({"format":format, "camera":camera(),
        "region":{"col":1,"row":1,"x":412,"y":274,"width":412,"height":274,
            "source":"found","px":3.0,"stars":12,"frame_id":1,"at":EARLIER},
        "record":{"tonight":{"px":2.0,"at":at,"since":at}}
    })
    .to_string()
    .into_bytes();
    fs::write(path, &bytes).unwrap();
    bytes
}

/// Tonight over the earlier night's folder: both kept results read done, the
/// focus record's from the past night.
async fn kept_rig(folder: &Path) -> Router {
    earlier_night(folder).await;
    let tonight = console_at(folder, live::START).await;
    ready(&tonight).await;
    let setup = get(&tonight, "/api/setup").await;
    assert_eq!(step(&setup, "line_up")["state"], "done");
    assert_eq!(step(&setup, "line_up")["kept"]["what"], "aim_point");
    assert_eq!(step(&setup, "imaging_focus")["state"], "done");
    assert_eq!(
        step(&setup, "imaging_focus")["kept"],
        json!({"what":"focus_record","from":EARLIER})
    );
    tonight
}

/// The record `focus.json` holds once the past night is set aside.
fn set_aside_record() -> Value {
    json!({"earlier":{"px":2.0,"at":EARLIER},"earlier_set_aside":true})
}

/// What the focus step reads once the optics changed and the past night is set
/// aside: not done, the reset's reason, the past night kept.
fn assert_set_aside_step(setup: &Value) {
    let focus = step(setup, "imaging_focus");
    assert_eq!(focus["state"], "not_done", "{focus}");
    assert_eq!(focus["reason"], "The optics changed");
    assert_eq!(focus["kept"], json!({"what":"focus_record","from":EARLIER}));
}

/// The step read done again, the past night kept, and shown not set aside.
async fn assert_restored(app: &Router) {
    let focus = get(app, IMAGING).await["focus"].clone();
    assert!(focus["record"]["earlier"].get("set_aside").is_none());
    let setup = get(app, "/api/setup").await;
    let step = step(&setup, "imaging_focus");
    assert_eq!(step["state"], "done", "{step}");
    assert_eq!(step["kept"], json!({"what":"focus_record","from":EARLIER}));
}

/// US1-S1 / FR-001, FR-006: the reset joins the past night to the earlier
/// part and sets it aside, shown and kept.
#[tokio::test(start_paused = true)]
async fn the_optics_reset_sets_a_past_nights_record_aside() {
    let scratch = Scratch::new("optics-kept-reset");
    let app = kept_rig(&scratch.0).await;
    ok(&app, "POST", RESET, json!({"what":"optics"})).await;
    let saved = file(&scratch.0, "imaging/focus.json");
    assert!(saved.get("region").is_none(), "{saved}");
    assert_eq!(saved["record"], set_aside_record(), "{saved}");
    let focus = get(&app, IMAGING).await["focus"].clone();
    assert!(focus["record"].get("tonight").is_none(), "{focus}");
    assert_eq!(focus["record"]["earlier"]["at"], EARLIER);
    assert_eq!(focus["record"]["earlier"]["set_aside"], true);
    assert_set_aside_step(&get(&app, "/api/setup").await);
}

/// US1-S2 / FR-001, FR-003: tonight's settled readings leave it set aside, and
/// *Start setup again* brings it back.
#[tokio::test(start_paused = true)]
async fn tonights_aid_leaves_the_past_night_set_aside_until_setup_starts_again() {
    let scratch = Scratch::new("optics-kept-aid");
    let app = kept_rig(&scratch.0).await;
    ok(&app, "POST", RESET, json!({"what":"optics"})).await;
    aid(&app).await;
    let focus = get(&app, IMAGING).await["focus"].clone();
    assert_eq!(focus["record"]["earlier"]["at"], EARLIER);
    assert_eq!(focus["record"]["earlier"]["set_aside"], true);
    let record = file(&scratch.0, "imaging/focus.json")["record"].clone();
    assert_eq!(record["earlier"], json!({"px":2.0,"at":EARLIER}));
    assert_eq!(record["earlier_set_aside"], true);
    assert!(record["tonight"].is_object(), "{record}");

    ok(&app, "POST", RESET, json!({"what":"setup"})).await;
    assert_restored(&app).await;
    let record = file(&scratch.0, "imaging/focus.json")["record"].clone();
    assert_eq!(record["earlier"], json!({"px":2.0,"at":EARLIER}));
    assert!(record.get("earlier_set_aside").is_none(), "{record}");
}

/// US1-S3 / FR-002, FR-003: with no imaging camera described the reset's change
/// is made to `focus.json`, and holds when the camera is described.
#[tokio::test(start_paused = true)]
async fn the_optics_reset_before_the_camera_is_ready_sets_the_past_night_aside_in_the_file() {
    let scratch = Scratch::new("optics-kept-file");
    earlier_night(&scratch.0).await;
    let app = console_at(&scratch.0, live::START).await;
    assert_ne!(get(&app, IMAGING).await["state"], "ready");
    ok(&app, "POST", RESET, json!({"what":"optics"})).await;
    let saved = file(&scratch.0, "imaging/focus.json");
    assert!(saved.get("region").is_none(), "{saved}");
    assert_eq!(saved["record"], set_aside_record(), "{saved}");

    ready(&app).await;
    let focus = get(&app, IMAGING).await["focus"].clone();
    assert_eq!(focus["record"]["earlier"]["at"], EARLIER);
    assert_eq!(focus["record"]["earlier"]["set_aside"], true);
    assert_set_aside_step(&get(&app, "/api/setup").await);

    ok(&app, "POST", RESET, json!({"what":"setup"})).await;
    assert_restored(&app).await;
}

/// One console built over the earlier night's folder, `what` reset before its
/// imaging camera is ready, then read once it is: the relation file before and
/// after, the imaging view and the session.
async fn reset_before_ready(name: &str, what: &str) -> (Value, Value, Value, Value) {
    let scratch = Scratch::new(name);
    earlier_night(&scratch.0).await;
    let before = file(&scratch.0, "imaging/relation.json");
    assert!(before["scale"].is_object(), "{before}");
    assert!(!before["readings"].as_array().unwrap().is_empty());
    let app = console_at(&scratch.0, live::START).await;
    assert_ne!(get(&app, IMAGING).await["state"], "ready");
    ok(&app, "POST", RESET, json!({"what":what})).await;
    ready(&app).await;
    let after = file(&scratch.0, "imaging/relation.json");
    (
        before,
        after,
        get(&app, IMAGING).await,
        get(&app, "/api/session").await,
    )
}

/// US1-S4 / FR-004: with no imaging camera described the relation's forgets
/// are made to `relation.json`: the reset drops the scale and the readings,
/// *Forget aim point* the readings only.
#[tokio::test(start_paused = true)]
async fn the_relation_forgets_before_the_camera_is_ready_edit_its_file() {
    let (before, after, imaging, _) = reset_before_ready("optics-kept-scale", "optics").await;
    for key in ["scale", "readings", "set_aside"] {
        assert!(after.get(key).is_none(), "{key}: {after}");
    }
    assert_eq!(after["format"], before["format"]);
    assert_eq!(after["camera"], before["camera"]);
    assert!(imaging["relation"].get("scale").is_none(), "{imaging}");

    let (before, after, imaging, session) =
        reset_before_ready("optics-kept-aim", "aim_point").await;
    for key in ["readings", "set_aside"] {
        assert!(after.get(key).is_none(), "{key}: {after}");
    }
    assert_eq!(after["scale"], before["scale"]);
    assert_eq!(imaging["relation"]["scale"], before["scale"], "{imaging}");
    assert!(session.get("aim").is_none(), "{session}");
}

/// US1-S5 / FR-006: the night after, the record made with the new optics is the
/// earlier part, judges, and comes back whole on *Start setup again*.
#[tokio::test(start_paused = true)]
async fn the_night_after_the_record_made_with_the_new_optics_judges() {
    let scratch = Scratch::new("optics-kept-night");
    let app = kept_rig(&scratch.0).await;
    ok(&app, "POST", RESET, json!({"what":"optics"})).await;
    aid(&app).await;
    let made = file(&scratch.0, "imaging/focus.json")["record"]["tonight"].clone();
    let (px, at) = (made["px"].as_f64().unwrap(), made["at"].as_f64().unwrap());
    assert!(px > 2.0, "{made}");
    drop(app);

    let next = console_at(&scratch.0, live::START + 86_400.0).await;
    ready(&next).await;
    let earlier = get(&next, IMAGING).await["focus"]["record"]["earlier"].clone();
    assert_eq!(earlier["at"].as_f64(), Some(at), "{earlier}");
    assert!(earlier.get("set_aside").is_none(), "{earlier}");
    let checked = check(&next).await;
    assert_eq!(checked["focus"]["aid"]["verdict"], "good", "{checked}");
    assert_eq!(checked["focus"]["aid"]["reference"]["of"], "earlier");
    let setup = get(&next, "/api/setup").await;
    assert_eq!(step(&setup, "imaging_focus")["state"], "done");
    assert_eq!(
        step(&setup, "imaging_focus")["kept"]["from"].as_f64(),
        Some(at)
    );

    ok(&next, "POST", RESET, json!({"what":"setup"})).await;
    let record = file(&scratch.0, "imaging/focus.json")["record"].clone();
    assert_eq!(record["earlier"]["px"].as_f64(), Some(px), "{record}");
    assert_eq!(record["earlier"]["at"].as_f64(), Some(at), "{record}");
    assert!(record.get("tonight").is_none(), "{record}");
    assert!(record.get("earlier_set_aside").is_none(), "{record}");
}

/// A `Kept` over a fresh scratch folder, described for the simulated imaging
/// camera, with `notes` made on it.
fn kept_with(name: &str, notes: impl FnOnce(&mut Kept)) -> (Scratch, Kept) {
    let scratch = Scratch::new(name);
    let mut kept = Kept::new(scratch.0.join("focus.json"));
    kept.describe(camera());
    notes(&mut kept);
    (scratch, kept)
}

/// US1-S6 / FR-001: `forget_tonight` joins a past night as a settled reading
/// would, forgets a night begun at most 12 hours before, and holds the mark
/// exactly while an earlier part is held.
#[test]
fn forget_tonight_joins_a_past_night_and_sets_the_earlier_part_aside() {
    let at = live::START;
    let cases = [
        // A: 2.4 px then 3.6 px a night later; the larger does not replace.
        kept_with("optics-kept-a", |k| {
            k.note(2.4, EARLIER, None, false);
            k.note(3.6, N2, None, false);
        }),
        // B: the smaller second night replaces, with its altitude.
        kept_with("optics-kept-b", |k| {
            k.note(3.6, EARLIER, None, false);
            k.note_at(2.4, N2, None, false, Some(50.0));
        }),
        // C: as A, the earlier part set aside: the past night replaces it.
        kept_with("optics-kept-c", |k| {
            k.note(2.4, EARLIER, None, false);
            k.note(3.6, N2, None, false);
            k.set_aside_earlier(N2);
        }),
        // D: tonight's own part, begun exactly 12 hours before.
        kept_with("optics-kept-d", |k| {
            k.note(3.0, at - 43_200.0, None, false);
        }),
        // E: a tie keeps the earlier part and its (unknown) altitude.
        kept_with("optics-kept-e", |k| {
            k.note(2.4, EARLIER, None, false);
            k.note_at(2.4, N2, None, false, Some(50.0));
        }),
    ];
    let expected = [
        (Some((2.4, EARLIER)), None, true),
        (Some((2.4, N2)), Some(50.0), true),
        (Some((3.6, N2)), None, true),
        (None, None, false),
        (Some((2.4, EARLIER)), None, true),
    ];
    for ((scratch, mut kept), (earlier, altitude, set_aside)) in cases.into_iter().zip(expected) {
        kept.forget_tonight(at);
        let record = kept.record(at, None);
        assert!(record.tonight.is_none(), "{record:?}");
        assert_eq!(record.earlier.map(|m| (m.px, m.at)), earlier);
        assert_eq!(kept.altitudes(at, None).earlier, altitude);
        assert_eq!(kept.earlier_set_aside(), set_aside);
        if set_aside {
            assert_eq!(kept.reference(at, None), None);
            let mut loaded = Kept::new(scratch.0.join("focus.json"));
            loaded.describe(camera());
            assert_eq!(loaded.record(at, None), record);
            assert!(loaded.earlier_set_aside());
        }
    }
}

/// US1-S7 / FR-002, FR-003: with no camera described `forget_tonight` and
/// `restore_earlier` make the same changes to `focus.json`, and leave a file of
/// another format as it is.
#[test]
fn the_focus_file_form_makes_the_same_changes_and_leaves_another_format_alone() {
    let at = live::START;
    let past = Scratch::new("optics-kept-file-past");
    let own = Scratch::new("optics-kept-file-own");
    let other = Scratch::new("optics-kept-file-other");
    write_focus(&past.0, "imaging-focus/1", EARLIER);
    write_focus(&own.0, "imaging-focus/1", at - 43_200.0);
    let written = write_focus(&other.0, "imaging-focus/0", EARLIER);
    let path = |scratch: &Scratch| scratch.0.join("imaging/focus.json");

    for scratch in [&past, &own, &other] {
        Kept::new(path(scratch)).forget_tonight(at);
    }
    let saved = file(&past.0, "imaging/focus.json");
    assert_eq!(saved["format"], "imaging-focus/1");
    assert_eq!(saved["camera"], json!(camera()));
    assert!(saved.get("region").is_none(), "{saved}");
    assert_eq!(saved["record"], set_aside_record(), "{saved}");
    let saved = file(&own.0, "imaging/focus.json");
    assert_eq!(saved["format"], "imaging-focus/1");
    assert_eq!(saved["camera"], json!(camera()));
    assert!(saved.get("region").is_none(), "{saved}");
    assert!(saved.get("record").is_none(), "{saved}");
    assert_eq!(fs::read(path(&other)).unwrap(), written);

    Kept::new(path(&past)).restore_earlier(at);
    let saved = file(&past.0, "imaging/focus.json");
    assert_eq!(saved["record"], json!({"earlier":{"px":2.0,"at":EARLIER}}));
    let mut loaded = Kept::new(path(&past));
    loaded.describe(camera());
    assert_eq!(loaded.reference(at, None), Some((2.0, Of::Earlier)));
}

/// US1-S8 / FR-004: with no camera described the relation's forgets edit
/// `relation.json`, keep what they do not forget, and make no file.
#[test]
fn the_relation_file_form_forgets_readings_and_the_scale() {
    let scratch = Scratch::new("optics-kept-relation-file");
    let path = scratch.0.join("relation.json");
    let reading = |x: f64, frame_id: u64| AimReading {
        x,
        y: 420.0,
        angle_deg: 12.0,
        mirrored: false,
        at: EARLIER,
        frame_id,
        finder_arcsec_per_px: 20.0,
        finder_width: 1280.0,
        finder_height: 960.0,
    };
    let scale = Scale {
        arcsec_per_px: 1.10,
        frame_id: 7,
        at: EARLIER,
    };
    let stored = Stored {
        format: relation::FORMAT.to_string(),
        camera: camera(),
        scale: Some(scale),
        readings: vec![reading(700.0, 5), reading(702.0, 6)],
        set_aside: vec![reading(640.0, 4)],
    };
    relation::save(&path, &stored).unwrap();
    let mut forgetting = Relation::new(path.clone());

    forgetting.forget_readings();
    let loaded = relation::load(&path, &camera()).unwrap();
    assert!(loaded.readings.is_empty() && loaded.set_aside.is_empty());
    assert_eq!(loaded.scale, Some(scale));
    forgetting.forget_scale();
    let loaded = relation::load(&path, &camera()).unwrap();
    assert!(loaded.scale.is_none() && loaded.readings.is_empty());

    let empty = Scratch::new("optics-kept-relation-empty");
    Relation::new(empty.0.join("relation.json")).forget_readings();
    assert!(!empty.0.join("relation.json").exists());
}

/// US1-S9 / FR-005: Redo on a kept `imaging_focus` joins the past night too,
/// so it stays set aside when tonight's readings are noted, until Keep.
#[tokio::test(start_paused = true)]
async fn redo_sets_a_past_nights_record_aside_until_keep() {
    let scratch = Scratch::new("optics-kept-redo");
    let app = kept_rig(&scratch.0).await;
    act(&app, "imaging_focus", "redo").await;
    let saved = file(&scratch.0, "imaging/focus.json");
    assert!(saved.get("region").is_none(), "{saved}");
    assert_eq!(saved["record"], set_aside_record(), "{saved}");

    aid(&app).await;
    let focus = get(&app, IMAGING).await["focus"].clone();
    assert_eq!(focus["record"]["earlier"]["at"], EARLIER);
    assert_eq!(focus["record"]["earlier"]["set_aside"], true);
    let saved = file(&scratch.0, "imaging/focus.json");
    assert_eq!(saved["record"]["earlier_set_aside"], true, "{saved}");

    act(&app, "imaging_focus", "keep").await;
    assert_restored(&app).await;
}

/// US1-S10 / FR-005, FR-006: a past night beside a set-aside part reads as the
/// earlier part whatever its size, not set aside, and judges; the raw mark
/// stays until it is restored.
#[test]
fn a_past_night_beside_a_set_aside_part_reads_as_the_earlier_part() {
    let n3 = N2 + 86_400.0;
    let (scratch, mut kept) = kept_with("optics-kept-reads", |k| {
        k.note(3.0, EARLIER, None, false);
        k.set_aside_earlier(N2);
        k.note(4.0, N2, None, false);
    });
    let record = kept.record(n3, None);
    assert!(record.tonight.is_none(), "{record:?}");
    assert_eq!(record.earlier.map(|m| (m.px, m.at)), Some((4.0, N2)));
    assert!(!kept.earlier_set_aside_at(n3));
    assert!(kept.earlier_set_aside());
    assert_eq!(kept.reference(n3, None), Some((4.0, Of::Earlier)));

    kept.restore_earlier(n3);
    assert_eq!(kept.record(n3, None), record);
    assert!(!kept.earlier_set_aside());
    let mut loaded = Kept::new(scratch.0.join("focus.json"));
    loaded.describe(camera());
    let record = loaded.record(n3, None);
    assert!(record.tonight.is_none(), "{record:?}");
    assert_eq!(record.earlier.map(|m| (m.px, m.at)), Some((4.0, N2)));
}
