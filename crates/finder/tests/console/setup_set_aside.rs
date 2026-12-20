//! 075 US3: Redo takes a kept result out of use until Keep, Start setup again
//! or tonight's result. Oracles: three earlier simulated solves, a hand-written
//! focus record, the simulator's (700, 420) aim (1 px tolerance), literal refusal
//! words and injected night boundaries. All other comparisons are exact.

use crate::{
    finder_focus_hold::until,
    setup_kind::seed,
    support::{live, mcp, Scratch},
};
use axum::Router;
use finder::{
    imaging::{
        focus::{Kept, Of},
        relation::CameraId,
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
const IMAGING: &str = "/api/imaging";
const FOCUS: &str = "/api/imaging/focus";

struct Console {
    app: Router,
    state: AppState,
}

async fn console_at(folder: &Path, start: f64) -> Console {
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
    Console {
        app: mcp::app(state.clone(), "127.0.0.1"),
        state,
    }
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
    ok(
        app,
        "POST",
        &format!("/api/setup/steps/{id}"),
        json!({"action":action}),
    )
    .await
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

/// Two consoles share only their saved files. The first measures its aim three
/// times; tonight inherits that aim and a found region with an earlier record.
async fn kept_rig(folder: &Path) -> Console {
    seed(folder, true);
    let old = console_at(folder, EARLIER).await;
    ok(
        &old.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind":"imaging"}),
    )
    .await;
    ready(&old.app).await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    for _ in 0..3 {
        let solved = solve(&old.app).await;
        assert_eq!(solved["relation"]["last"]["outcome"], "measured");
    }
    drop(old);
    fs::write(
        folder.join("imaging/focus.json"),
        json!({"format":"imaging-focus/1", "camera":camera(),
            "region":{"col":1,"row":1,"x":412,"y":274,"width":412,"height":274,
                "source":"found","px":3.0,"stars":12,"frame_id":1,"at":EARLIER},
            "record":{"earlier":{"px":3.0,"at":EARLIER}}
        })
        .to_string(),
    )
    .unwrap();
    let tonight = console_at(folder, live::START).await;
    ready(&tonight.app).await;
    let setup = get(&tonight.app, "/api/setup").await;
    for (id, what) in [("line_up", "aim_point"), ("imaging_focus", "focus_record")] {
        assert_eq!(step(&setup, id)["state"], "done");
        assert_eq!(step(&setup, id)["kept"]["what"], what);
    }
    tonight
}

async fn check(app: &Router) -> Value {
    ok(app, "POST", FOCUS, json!({"check":true})).await;
    until(app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await
}

/// S1 / FR-012,015: a check cannot judge against the set-aside earlier part,
/// and saving an earlier-only record must keep it through both operations.
#[tokio::test(start_paused = true)]
async fn redo_focus_sets_aside_the_earlier_record_until_keep() {
    let scratch = Scratch::new("setup-set-aside-focus");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    assert!(get(app, IMAGING).await["focus"]["region"].is_object());
    let redo = act(app, "imaging_focus", "redo").await;
    assert_eq!(step(&redo, "imaging_focus")["state"], "not_done");
    assert_eq!(step(&redo, "imaging_focus")["kept"]["what"], "focus_record");
    let focus = get(app, IMAGING).await["focus"].clone();
    assert_eq!(focus["record"]["earlier"]["set_aside"], true);
    assert!(focus.get("region").is_none());
    let saved = file(&scratch.0, "imaging/focus.json");
    assert_eq!(saved["record"]["earlier_set_aside"], true);
    assert_eq!(saved["record"]["earlier"], json!({"px":3.0,"at":EARLIER}));
    let first = check(app).await;
    assert_eq!(first["focus"]["aid"]["verdict"], "no_record", "{first}");
    let keep = act(app, "imaging_focus", "keep").await;
    assert_eq!(step(&keep, "imaging_focus")["state"], "done");
    assert!(get(app, IMAGING).await["focus"]["record"]["earlier"]
        .get("set_aside")
        .is_none());
    assert!(file(&scratch.0, "imaging/focus.json")["record"]
        .get("earlier_set_aside")
        .is_none());
    let second = check(app).await;
    assert_eq!(second["focus"]["aid"]["reference"]["of"], "earlier");
    // Start setup again restores focus too, without bringing the region back.
    act(app, "imaging_focus", "redo").await;
    ok(app, "POST", "/api/setup/reset", json!({"what":"setup"})).await;
    assert!(get(app, IMAGING).await["focus"]["record"]["earlier"]
        .get("set_aside")
        .is_none());
}

/// S2 / FR-013,014: the old aim, both measured marks and its own time survive
/// redo, Keep, another redo and Start setup again. Readings stay forgotten.
#[tokio::test(start_paused = true)]
async fn keep_and_start_setup_again_restore_the_aim_and_its_time() {
    let scratch = Scratch::new("setup-set-aside-aim");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    let aim = get(app, "/api/session").await["aim"].clone();
    let before = get(app, "/api/setup").await;
    let kept = step(&before, "line_up")["kept"].clone();
    let saved = file(&scratch.0, "session.json");
    assert!(!file(&scratch.0, "imaging/relation.json")["readings"]
        .as_array()
        .unwrap()
        .is_empty());
    for reset in [false, true] {
        let redo = act(app, "line_up", "redo").await;
        assert_eq!(step(&redo, "line_up")["state"], "not_done");
        assert_eq!(step(&redo, "line_up")["kept"], kept);
        assert!(get(app, "/api/session").await.get("aim").is_none());
        assert!(file(&scratch.0, "imaging/relation.json")
            .get("readings")
            .is_none());
        let stash = file(&scratch.0, "session.json")["setup"]["set_aside_aim"].clone();
        assert_eq!(stash["x"], aim["x"]);
        assert_eq!(stash["y"], aim["y"]);
        assert_eq!(stash["aim_measured"], saved["aim_measured"]);
        assert_eq!(stash["aim_from_relation"], saved["aim_from_relation"]);
        assert_eq!(stash["at"], kept["from"]);
        // Repeating redo must not overwrite the stash with an absent aim.
        act(app, "line_up", "redo").await;
        let restored = if reset {
            ok(app, "POST", "/api/setup/reset", json!({"what":"setup"})).await
        } else {
            act(app, "line_up", "keep").await
        };
        assert_eq!(get(app, "/api/session").await["aim"], aim);
        assert_eq!(step(&restored, "line_up")["state"], "done");
        assert_eq!(step(&restored, "line_up")["kept"], kept);
        let after = file(&scratch.0, "session.json");
        assert!(after["setup"].get("set_aside_aim").is_none());
        for key in ["aim_measured", "aim_from_relation"] {
            assert_eq!(after[key], saved[key]);
        }
    }
    // Both stashes survive a console restart and can still be kept.
    act(app, "line_up", "redo").await;
    act(app, "imaging_focus", "redo").await;
    drop(console);
    let restarted = console_at(&scratch.0, live::START).await;
    ready(&restarted.app).await;
    assert!(get(&restarted.app, "/api/session")
        .await
        .get("aim")
        .is_none());
    assert_eq!(
        get(&restarted.app, IMAGING).await["focus"]["record"]["earlier"]["set_aside"],
        true
    );
    act(&restarted.app, "line_up", "keep").await;
    act(&restarted.app, "imaging_focus", "keep").await;
    assert_eq!(get(&restarted.app, "/api/session").await["aim"], aim);
    assert!(file(&scratch.0, "imaging/focus.json")["record"]
        .get("earlier_set_aside")
        .is_none());

    // A tap and Forget aim point each discard the stash, so restore cannot
    // resurrect it. These use the same session core as their console routes.
    let session = restarted.state.session();
    let now = get(&restarted.app, "/api/session").await["time"]
        .as_f64()
        .unwrap();
    session.set_aside_aim(now).unwrap();
    let tapped = finder::session::Aim { x: 710.0, y: 430.0 };
    session.set_aim(Some(tapped), now).unwrap();
    assert!(session.setup_record().set_aside_aim.is_none());
    assert_eq!(session.restore_aim(now).unwrap().aim.unwrap().x, 710.0);
    session.set_aside_aim(now).unwrap();
    session.set_aim(None, now).unwrap();
    assert!(session.setup_record().set_aside_aim.is_none());
    assert!(session.restore_aim(now).unwrap().aim.is_none());

    // A repeated Redo also drops a new measurement held back by Track,
    // without overwriting the old stash with the absent aim in force.
    session.set_aim(Some(tapped), EARLIER).unwrap();
    ok(&restarted.app, "POST", "/api/track", json!({"on":true})).await;
    until(&restarted.app, "/api/session", |v| {
        v["track"]["state"] == "tracking"
    })
    .await;
    act(&restarted.app, "line_up", "redo").await;
    let stash = session.setup_record().set_aside_aim;
    let now = get(&restarted.app, "/api/session").await["time"]
        .as_f64()
        .unwrap();
    session
        .set_measured_aim(finder::session::Aim { x: 500.0, y: 350.0 }, now)
        .unwrap();
    assert!(session.held_aim().is_some());
    act(&restarted.app, "line_up", "redo").await;
    assert!(session.held_aim().is_none());
    assert_eq!(session.setup_record().set_aside_aim, stash);
}

/// S3: one new imaging solve replaces the stash, so Keep cannot revive it.
#[tokio::test(start_paused = true)]
async fn tonights_measured_aim_replaces_what_redo_set_aside() {
    let scratch = Scratch::new("setup-set-aside-new-aim");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    act(app, "line_up", "redo").await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    solve(app).await;
    let aim = get(app, "/api/session").await["aim"].clone();
    assert!((aim["x"].as_f64().unwrap() - 700.0).hypot(aim["y"].as_f64().unwrap() - 420.0) < 1.0);
    assert_eq!(aim["source"], "measured");
    assert!(file(&scratch.0, "session.json")["setup"]
        .get("set_aside_aim")
        .is_none());
    assert!(step(&get(app, "/api/setup").await, "line_up")
        .get("kept")
        .is_none());
    let (code, error) = live::request(
        app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"keep"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(error["error"], "nothing is kept for line_up");
}

/// S4 / FR-016: refusing either redo leaves both files byte for byte intact.
/// stop true uses the holder's stop, ending the stack before removing the aim.
#[tokio::test(start_paused = true)]
async fn redo_refuses_a_held_stack_unless_stop_is_true() {
    let scratch = Scratch::new("setup-set-aside-stack");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    solve(app).await;
    ok(
        app,
        "POST",
        "/api/imaging/stack",
        json!({"focus_gate":false}),
    )
    .await;
    until(app, IMAGING, |v| {
        v["stack"]["stacked"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    ok(app, "POST", "/api/sim/frames", json!({"running":false})).await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    get(app, "/api/setup").await;
    let session = fs::read(scratch.0.join("session.json")).unwrap();
    let focus = fs::read(scratch.0.join("imaging/focus.json")).unwrap();
    for (id, body) in [
        ("imaging_focus", json!({"action":"redo"})),
        ("line_up", json!({"action":"redo","stop":false})),
    ] {
        let (code, error) =
            live::request(app, "POST", &format!("/api/setup/steps/{id}"), body).await;
        assert_eq!(code, 409);
        assert_eq!(
            error,
            json!({"error":"the stack is running: redo with stop true to stop it", "running":["the stack"]})
        );
        assert_eq!(fs::read(scratch.0.join("session.json")).unwrap(), session);
        assert_eq!(
            fs::read(scratch.0.join("imaging/focus.json")).unwrap(),
            focus
        );
        assert_eq!(get(app, IMAGING).await["stack"]["state"], "stacking");
    }
    ok(
        app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"redo","stop":true}),
    )
    .await;
    let ended = get(app, IMAGING).await;
    assert_eq!(ended["stack"]["state"], "ended");
    assert_eq!(ended["stack"]["ended_reason"], "stopped");
    assert!(get(app, "/api/session").await.get("aim").is_none());
    assert_eq!(console.state.imaging().unwrap().holder(), None);
    act(app, "line_up", "keep").await;
    ok(app, "POST", "/api/sim/frames", json!({"running":true})).await;
    // The same guard covers every holder, and MCP forwards stop too.
    for (holder, path, body, field) in [
        (
            "the focus aid",
            FOCUS,
            json!({"exposure_ms":30000}),
            "focus",
        ),
        (
            "the finder alignment",
            "/api/imaging/align",
            json!({"exposure_ms":30000}),
            "align",
        ),
        ("the imaging run", "/api/imaging/run", json!({}), "run"),
    ] {
        ready(app).await;
        ok(app, "POST", path, body).await;
        let session = fs::read(scratch.0.join("session.json")).unwrap();
        let focus = fs::read(scratch.0.join("imaging/focus.json")).unwrap();
        let (code, refused) = live::request(
            app,
            "POST",
            "/api/setup/steps/line_up",
            json!({"action":"redo"}),
        )
        .await;
        assert_eq!(code, 409, "{holder}: {refused}");
        let words = format!("{holder} is running: redo with stop true to stop it");
        assert_eq!(refused, json!({"error":words,"running":[holder]}));
        assert_eq!(fs::read(scratch.0.join("session.json")).unwrap(), session);
        assert_eq!(
            fs::read(scratch.0.join("imaging/focus.json")).unwrap(),
            focus
        );
        let result = mcp::body(
            mcp::send(
                app,
                mcp::call(
                    "set_setup_step",
                    json!({"step":"line_up","action":"redo","stop":true}),
                ),
            )
            .await,
        )
        .await;
        assert_ne!(result["result"]["isError"], true, "{result}");
        let ended = get(app, IMAGING).await;
        let state = if field == "focus" {
            &ended[field]["aid"]["state"]
        } else {
            &ended[field]["state"]
        };
        assert_eq!(state, "ended", "{holder}: {ended}");
        assert!(get(app, "/api/session").await.get("aim").is_none());
        act(app, "line_up", "keep").await;
        tokio::time::sleep(Duration::from_millis(1100)).await;
    }
    // A focus pause still belongs to the imaging run, even though its aid
    // temporarily leases the imaging camera. Stop the run, not only the aid.
    console.state.simulator().unwrap().set_focus_error(3.0);
    ok(app, "POST", "/api/imaging/run", json!({})).await;
    until(app, IMAGING, |v| {
        v["run"]["state"] == "focus_pause" && v["focus"]["aid"]["state"] == "running"
    })
    .await;
    let (code, refused) = live::request(
        app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"redo"}),
    )
    .await;
    assert_eq!(code, 409);
    assert_eq!(
        refused,
        json!({"error":"the imaging run is running: redo with stop true to stop it", "running":["the imaging run"]})
    );
    ok(
        app,
        "POST",
        "/api/setup/steps/line_up",
        json!({"action":"redo","stop":true}),
    )
    .await;
    let ended = get(app, IMAGING).await;
    assert_eq!(ended["run"]["state"], "ended");
    assert_eq!(ended["focus"]["aid"]["state"], "ended");
    assert!(get(app, "/api/session").await.get("aim").is_none());
}

/// S5: a set-aside 2.4 px earlier part never judges over tonight's 3.6 px,
/// and the next night replaces it with 3.6 px even though that is larger.
#[test]
fn the_next_night_replaces_a_set_aside_earlier_part_whatever_its_size() {
    let scratch = Scratch::new("setup-set-aside-night");
    let path = scratch.0.join("focus.json");
    let mut kept = Kept::new(path.clone());
    kept.describe(camera());
    kept.note(2.4, EARLIER, None, false);
    kept.note(3.6, live::START, None, false);
    kept.set_aside_earlier(live::START);
    assert_eq!(kept.reference(live::START, None), Some((3.6, Of::Tonight)));
    let record = kept.record(live::START, None);
    assert_eq!(record.earlier.unwrap().px, 2.4);
    assert!(kept.earlier_set_aside());
    assert_eq!(
        file(&scratch.0, "focus.json")["record"]["earlier_set_aside"],
        true
    );
    let mut loaded = Kept::new(path.clone());
    loaded.describe(camera());
    assert!(loaded.earlier_set_aside());
    assert_eq!(
        loaded.reference(live::START, None),
        Some((3.6, Of::Tonight))
    );
    let next = live::START + 13.0 * 3600.0;
    kept.note(3.8, next, None, false);
    let record = kept.record(next, None);
    assert_eq!(record.earlier.unwrap().px, 3.6);
    assert!(!kept.earlier_set_aside());
    assert_eq!(record.tonight.unwrap().px, 3.8);
    let mut loaded = Kept::new(path);
    loaded.describe(camera());
    assert_eq!(loaded.record(next, None), record);
}

/// S6 / FR-011,017: literal documentation and MCP schema words, read through
/// tools/list, including stop as an optional boolean.
#[tokio::test]
async fn the_readme_and_tool_say_redo_sets_aside_and_how_to_stop_a_holder() {
    let readme = fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    let setup = readme
        .split_once("\n## Setup checklist\n")
        .unwrap()
        .1
        .split("\n## ")
        .next()
        .unwrap();
    let words = setup.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(words.contains("`redo` on a kept `imaging_focus` or `line_up` sets aside what it kept until `keep`, *Start setup again* or tonight's result"));
    assert!(words.contains("unless `stop` is true"));
    let app = mcp::app(mcp::state(), "127.0.0.1");
    let response = mcp::send(
        &app,
        mcp::request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    let body = mcp::body(response).await;
    let tool = body["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .find(|tool| tool["name"] == "set_setup_step")
        .unwrap();
    let description = tool["description"].as_str().unwrap();
    assert!(description.contains("redo on a kept imaging_focus or line_up sets aside what it kept"));
    assert!(description.contains("stop true"));
    assert!(tool["inputSchema"]["properties"]["stop"]
        .to_string()
        .contains("boolean"));
    assert!(!tool["inputSchema"]["required"]
        .as_array()
        .unwrap()
        .contains(&json!("stop")));
}
