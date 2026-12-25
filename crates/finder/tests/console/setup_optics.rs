//! 075 US4: *I changed the optics* re-opens the focus and line-up steps,
//! forgets tonight's focus record and the imaging scale, and names a focus
//! record made at another scale. Oracles: the kept rig's saved files, the
//! simulator's measured scale, the reset's literal words, and the README's
//! literal sentences. Exact comparisons unless a tolerance is named.

use crate::{
    finder_focus_hold::until,
    setup_kind::{seed, sim_console},
    support::{live, mcp, Scratch},
};
use axum::Router;
use finder::{
    imaging::{relation::CameraId, simulated::SimulatedSolver},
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
const RESET: &str = "/api/setup/reset";

struct Console {
    app: Router,
    #[allow(dead_code)]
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

/// The earlier night: imaging kind, three solves that measure the aim point,
/// then a hand-written focus.json with a found region and an earlier record.
async fn earlier_night(folder: &Path) {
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
}

/// Tonight over the earlier night's folder: both kept results read done.
async fn kept_rig(folder: &Path) -> Console {
    earlier_night(folder).await;
    let tonight = console_at(folder, live::START).await;
    ready(&tonight.app).await;
    let setup = get(&tonight.app, "/api/setup").await;
    for (id, what) in [("line_up", "aim_point"), ("imaging_focus", "focus_record")] {
        assert_eq!(step(&setup, id)["state"], "done");
        assert_eq!(step(&setup, id)["kept"]["what"], what);
    }
    tonight
}

async fn hold_stack(app: &Router) {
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
}

/// US4-S1 / FR-018: the choice re-opens both steps, forgets tonight's focus
/// part and the relation's scale, and keeps the other results set aside.
#[tokio::test(start_paused = true)]
async fn the_optics_reset_reopens_both_steps_and_forgets_tonight_and_the_scale() {
    let scratch = Scratch::new("setup-optics-reset");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    ok(app, "POST", FOCUS, json!({"find":true})).await;
    until(app, IMAGING, |v| v["focus"]["aid"]["verdict"] == "good").await;
    until(app, IMAGING, |v| {
        v["focus"]["record"]["tonight"].is_object()
    })
    .await;
    ok(app, "DELETE", FOCUS, Value::Null).await;
    until(app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert!(get(app, IMAGING).await["focus"]["record"]["tonight"].is_object());
    let before = get(app, "/api/session").await["time"].as_f64().unwrap();

    let answer = ok(app, "POST", RESET, json!({"what":"optics"})).await;
    assert_eq!(answer["setup"]["resets"][2]["what"], "optics");

    until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live"
            && v["pointing"]["time"]
                .as_f64()
                .is_some_and(|time| time > before)
    })
    .await;
    assert!(get(app, "/api/session").await.get("aim").is_none());
    let relation = file(&scratch.0, "imaging/relation.json");
    assert!(relation.get("readings").is_none(), "{relation}");
    assert!(relation.get("scale").is_none(), "{relation}");
    let focus = get(app, IMAGING).await["focus"].clone();
    assert!(focus["record"].get("tonight").is_none(), "{focus}");
    assert_eq!(focus["record"]["earlier"]["set_aside"], true, "{focus}");
    assert!(focus.get("region").is_none(), "{focus}");
    let saved = file(&scratch.0, "imaging/focus.json");
    assert!(saved["record"].get("tonight").is_none(), "{saved}");
    assert_eq!(saved["record"]["earlier_set_aside"], true, "{saved}");
    let setup = get(app, "/api/setup").await;
    for (id, words) in [
        ("line_up", "only tonight's result closes line_up now"),
        (
            "imaging_focus",
            "only tonight's result closes imaging_focus now",
        ),
    ] {
        assert_eq!(step(&setup, id)["state"], "not_done");
        assert_eq!(step(&setup, id)["reason"], "The optics changed");
        let (code, error) = live::request(
            app,
            "POST",
            &format!("/api/setup/steps/{id}"),
            json!({"action":"keep"}),
        )
        .await;
        assert_eq!(code, 409, "{id}: {error}");
        assert_eq!(error["error"], words);
    }
}

/// US4-S2 / FR-018: the choice changes only the focus and line-up results.
#[tokio::test(start_paused = true)]
async fn the_optics_reset_keeps_the_session_and_imaging_settings() {
    let scratch = Scratch::new("setup-optics-kept");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    hold_stack(app).await;
    ok(app, "DELETE", "/api/imaging/stack", Value::Null).await;
    ok(
        app,
        "POST",
        "/api/setup/steps/darks_flats",
        json!({"action":"skip"}),
    )
    .await;
    ok(
        app,
        "PUT",
        "/api/session",
        json!({"camera_settings":{"exposure_ms":500}}),
    )
    .await;
    get(app, "/api/setup").await;
    let session_before = get(app, "/api/session").await;
    let imaging_before = get(app, IMAGING).await;
    let stored_before = file(&scratch.0, "session.json");

    ok(app, "POST", RESET, json!({"what":"optics"})).await;

    let session_after = get(app, "/api/session").await;
    let imaging_after = get(app, IMAGING).await;
    let stored_after = file(&scratch.0, "session.json");
    for key in ["model", "site", "target", "session_kind", "camera_settings"] {
        assert_eq!(session_after[key], session_before[key], "{key}");
    }
    assert_eq!(imaging_after["settings"], imaging_before["settings"]);
    for key in ["kind", "kind_set_at", "skips"] {
        assert_eq!(
            stored_after["setup"][key], stored_before["setup"][key],
            "{key}"
        );
    }
    for key in ["site", "solving"] {
        assert_eq!(
            stored_after["setup"]["times"][key], stored_before["setup"]["times"][key],
            "{key}"
        );
    }
}

/// US4-S3 / FR-018: a running holder refuses the choice, changing nothing,
/// until `stop` is true.
#[tokio::test(start_paused = true)]
async fn the_optics_reset_refuses_a_held_stack_unless_stop_is_true() {
    let scratch = Scratch::new("setup-optics-stack");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    hold_stack(app).await;
    let session = fs::read(scratch.0.join("session.json")).unwrap();
    let focus = fs::read(scratch.0.join("imaging/focus.json")).unwrap();

    let (code, refused) = live::request(app, "POST", RESET, json!({"what":"optics"})).await;
    assert_eq!(code, 409);
    assert_eq!(
        refused,
        json!({"error":"the stack is running: reset with stop true to stop it",
               "running":["the stack"]})
    );
    assert_eq!(fs::read(scratch.0.join("session.json")).unwrap(), session);
    assert_eq!(
        fs::read(scratch.0.join("imaging/focus.json")).unwrap(),
        focus
    );
    assert_eq!(get(app, IMAGING).await["stack"]["state"], "stacking");

    ok(app, "POST", RESET, json!({"what":"optics","stop":true})).await;
    assert_eq!(get(app, IMAGING).await["stack"]["state"], "ended");
}

/// US4-S4 / FR-018: with no imaging camera described yet the same change is
/// made to `focus.json` on disk.
#[tokio::test(start_paused = true)]
async fn the_optics_reset_before_the_camera_is_ready_edits_the_focus_file() {
    let scratch = Scratch::new("setup-optics-no-camera");
    earlier_night(&scratch.0).await;
    let tonight = console_at(&scratch.0, live::START).await;
    let app = &tonight.app;
    assert_ne!(get(app, IMAGING).await["state"], "ready");
    ok(app, "POST", RESET, json!({"what":"optics"})).await;
    let saved = file(&scratch.0, "imaging/focus.json");
    assert_eq!(saved["record"]["earlier_set_aside"], true, "{saved}");
    assert!(saved.get("region").is_none(), "{saved}");
    until(app, IMAGING, |v| v["state"] == "ready").await;
    let focus = get(app, IMAGING).await["focus"].clone();
    assert_eq!(focus["record"]["earlier"]["set_aside"], true, "{focus}");
    assert!(focus.get("region").is_none(), "{focus}");
}

/// US4-S5 / FR-019: a kept imaging result asks whether the optics are the
/// same; the visual kind's line-up check stays.
#[tokio::test(start_paused = true)]
async fn a_kept_imaging_result_asks_about_the_optics() {
    let scratch = Scratch::new("setup-optics-check");
    let console = kept_rig(&scratch.0).await;
    let app = &console.app;
    let imaging = ok(app, "PUT", "/api/setup/kind", json!({"kind":"imaging"})).await;
    for id in ["imaging_focus", "line_up"] {
        assert_eq!(
            step(&imaging, id)["check"],
            "Same optics as when this was kept? If not, choose I changed the optics."
        );
    }
    let visual = ok(app, "PUT", "/api/setup/kind", json!({"kind":"visual"})).await;
    assert_eq!(
        step(&visual, "line_up")["check"],
        "Is the star centred in the eyepiece?"
    );
}

/// US4-S6 / FR-022: a focus record made at another scale re-opens
/// imaging_focus with the two scales, and records nothing.
#[tokio::test(start_paused = true)]
async fn another_scales_focus_record_names_the_two_scales() {
    let scratch = Scratch::new("setup-optics-scale");
    seed(&scratch.0, true);
    let mut saved = file(&scratch.0, "session.json");
    saved["setup"] = json!({"kind":"imaging","kind_set_at":EARLIER});
    fs::write(
        scratch.0.join("session.json"),
        serde_json::to_vec(&saved).unwrap(),
    )
    .unwrap();
    let root = scratch.0.join("imaging");
    fs::create_dir_all(&root).unwrap();
    fs::write(
        root.join("focus.json"),
        json!({"format":"imaging-focus/1", "camera":camera(),
            "record":{"arcsec_per_px":1.10,"earlier":{"px":3.0,"at":EARLIER}}
        })
        .to_string(),
    )
    .unwrap();
    let app = sim_console(&scratch.0).await;
    ready(&app).await;
    let kept = get(&app, "/api/setup").await;
    assert_eq!(step(&kept, "imaging_focus")["state"], "done");
    assert_eq!(
        step(&kept, "imaging_focus")["kept"],
        json!({"what":"focus_record","from":EARLIER})
    );

    solve(&app).await;
    let relation = get(&app, IMAGING).await["relation"]["scale"].clone();
    let scale = relation["arcsec_per_px"].as_f64().unwrap();
    let setup = get(&app, "/api/setup").await;
    assert_eq!(step(&setup, "imaging_focus")["state"], "not_done");
    assert_eq!(
        step(&setup, "imaging_focus")["reason"],
        format!(
            "The imaging scale changed from 1.10″ to {scale:.2}″ a pixel since the focus record was made"
        )
    );
    let saved = file(&scratch.0, "session.json");
    assert!(saved["setup"]
        .get("redos")
        .is_none_or(|redos| redos.get("imaging_focus").is_none()));
}

/// US4-S7 / FR-020: MCP's reset_setup takes optics and stop.
#[tokio::test(start_paused = true)]
async fn mcp_reset_setup_takes_optics_and_stop() {
    let scratch = Scratch::new("setup-optics-mcp");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", "/api/setup/kind", json!({"kind":"imaging"})).await;
    ready(&app).await;
    let result =
        mcp::body(mcp::send(&app, mcp::call("reset_setup", json!({"what":"optics"}))).await).await;
    assert_ne!(result["result"]["isError"], true, "{result}");
    let setup = &result["result"]["structuredContent"]["setup"];
    for id in ["imaging_focus", "line_up"] {
        let step = setup["steps"]
            .as_array()
            .unwrap()
            .iter()
            .find(|step| step["id"] == id)
            .unwrap();
        assert_eq!(step["state"], "not_done");
        assert_eq!(step["reason"], "The optics changed");
    }
    let body = mcp::body(
        mcp::send(
            &app,
            mcp::request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
        )
        .await,
    )
    .await;
    let tool = body["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .find(|tool| tool["name"] == "reset_setup")
        .unwrap();
    let description = tool["description"].as_str().unwrap();
    assert!(description.contains("what optics, I changed the optics"));
    assert!(description.contains("stop true"));
    assert!(description.contains("ends flats not yet finished, without asking for stop"));
    assert!(tool["inputSchema"]["properties"]["stop"]
        .to_string()
        .contains("boolean"));
    assert!(!tool["inputSchema"]["required"]
        .as_array()
        .unwrap()
        .contains(&json!("stop")));
}

/// US4-S8 / FR-021: the README keeps the reset sentence and adds the choice.
#[test]
fn the_readme_names_the_optics_reset_and_its_mcp_words() {
    let readme = fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    let setup = readme
        .split_once("\n## Setup checklist\n")
        .unwrap()
        .1
        .split("\n## ")
        .next()
        .unwrap();
    let words = setup.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(words.contains("`POST /api/setup/reset` also takes `optics` (*I changed the optics*: a redo of the focus and line-up steps that sets aside their kept results, and forgets tonight's focus record and the imaging scale)."));
    assert!(words.contains(
        "`POST /api/setup/reset` takes `setup` (*Start setup again*: every step judged again, clearing nothing) or `aim_point`"
    ));
    let line = readme
        .lines()
        .find(|line| line.contains("- `reset_setup`"))
        .unwrap();
    assert!(line.contains("`optics` re-opens the focus and line-up steps"));
}
