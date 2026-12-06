//! 063 US14: FR-043's 30 s rule and the simulator's injected clock are the
//! oracles. Saved times and words compare exactly; the first evidence is bounded
//! by the session reads around it, with no additional timing tolerance.

use crate::{
    setup_kind::sim_console,
    support::{live, mcp, Scratch},
};
use axum::Router;
use finder::{
    samples::Samples,
    session::{FixedClock, Session},
    simulate::SimulationTransport,
    AppState,
};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Arc, time::Duration};

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, body) = live::request(app, method, path, body).await;
    assert_eq!(status, 200, "{method} {path}: {body}");
    body
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

fn stored(folder: &Path) -> Value {
    serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap()
}

fn focus(setup: &Value) -> &Value {
    setup["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "finder_focus")
        .unwrap()
}

async fn status(app: &Router) -> Value {
    let response = mcp::send(app, mcp::call("setup_status", json!({}))).await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    let result = &rpc["result"];
    assert_ne!(result["isError"], true, "{result}");
    result["structuredContent"]["setup"].clone()
}

async fn frames(app: &Router, running: bool) {
    ok(app, "POST", "/api/sim/frames", json!({"running": running})).await;
}

async fn visual(app: &Router) {
    ok(
        app,
        "PUT",
        "/api/session",
        json!({"site": {"lat_deg": 40, "lon_deg": -75}}),
    )
    .await;
    let answer = ok(app, "PUT", "/api/setup/kind", json!({"kind": "visual"})).await;
    assert!(answer["setup"].get("solving_at").is_none());
}

async fn until_solving(app: &Router) -> Value {
    let deadline = tokio::time::Instant::now() + Duration::from_secs(120);
    loop {
        let answer = get(app, "/api/setup").await["setup"].clone();
        assert!(tokio::time::Instant::now() <= deadline, "{answer}");
        if answer["solving_at"].is_number() {
            return answer;
        }
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
}

#[tokio::test(start_paused = true)]
async fn live_evidence_is_shared_kept_and_restarts_thirty_seconds_after_setup_again() {
    let scratch = Scratch::new("setup-solving-live");
    let app = sim_console(&scratch.0).await;
    frames(&app, false).await; // First request: no solve before the test starts frames.
    visual(&app).await;
    let before = get(&app, "/api/session").await;
    assert_eq!(before["pointing"], Value::Null, "{before}");
    let start = before["time"].as_f64().unwrap();
    frames(&app, true).await;

    let deadline = tokio::time::Instant::now() + Duration::from_secs(120);
    let mut evidence = None;
    let mut later_reads = 0;
    loop {
        let setup = get(&app, "/api/setup").await["setup"].clone();
        let session = get(&app, "/api/session").await;
        let tool = status(&app).await;
        let now = session["time"].as_f64().unwrap();
        if now < start + 30.0 {
            assert!(setup.get("solving_at").is_none(), "{setup}");
            assert!(tool.get("solving_at").is_none(), "{tool}");
        }
        assert_eq!(tool.get("solving_at"), setup.get("solving_at"));
        if let Some(at) = setup["solving_at"].as_f64() {
            assert!(at >= start + 30.0 && at <= now, "{start} <= {at} <= {now}");
            assert_eq!(stored(&scratch.0)["setup"]["times"]["solving"], at);
            if let Some(first) = evidence {
                assert_eq!(at, first);
                later_reads += 1;
                if later_reads == 2 {
                    break;
                }
            } else {
                evidence = Some(at);
            }
        } else {
            assert!(evidence.is_none(), "evidence disappeared: {setup}");
        }
        assert!(tokio::time::Instant::now() <= deadline, "{setup}");
        tokio::time::sleep(Duration::from_secs(1)).await;
    }

    let reset = ok(&app, "POST", "/api/setup/reset", json!({"what": "setup"})).await;
    assert!(reset["setup"].get("solving_at").is_none());
    assert_eq!(focus(&reset["setup"])["state"], "not_done");
    let again = stored(&scratch.0)["setup"]["again_at"].as_f64().unwrap();
    let renewed = until_solving(&app).await;
    assert_eq!(renewed["solving_at"], again + 30.0);
    assert_eq!(focus(&renewed)["state"], "done");
    assert_eq!(focus(&renewed)["note"], "Good enough · focus anyway?");
    assert_eq!(
        stored(&scratch.0)["setup"]["times"]["solving"],
        renewed["solving_at"]
    );
}

#[tokio::test(start_paused = true)]
async fn no_kind_or_unsolved_frames_never_supply_solving_evidence() {
    let scratch = Scratch::new("setup-solving-no-kind");
    let app = sim_console(&scratch.0).await;
    tokio::time::sleep(Duration::from_secs(40)).await;
    let setup = get(&app, "/api/setup").await;
    let session = get(&app, "/api/session").await;
    assert_eq!(session["pointing"]["source"], "live", "{session}");
    assert_eq!(setup["setup"]["needs_kind"], true);
    assert!(setup["setup"].get("solving_at").is_none());
    assert!(stored(&scratch.0).get("setup").is_none());

    let scratch = Scratch::new("setup-solving-blurred");
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(scratch.0.join("session.json")).unwrap())
        .with_simulation(live::START, SimulationTransport::Memory)
        .await
        .unwrap();
    // Set the simulator's truth before starting the live loop or yielding to it.
    state.simulator().unwrap().set_finder_focus_error(100.0);
    let app = mcp::app(state.with_live(), "127.0.0.1");
    visual(&app).await;
    // Each blurred frame runs the solver's whole failing search while the paused clock waits
    // for it. A fixed 2 s exposure keeps the 40 s to about 20 such frames, which still arrive
    // and fail for the whole window.
    ok(
        &app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"exposure_ms": 2000}}),
    )
    .await;
    tokio::time::sleep(Duration::from_secs(40)).await;
    let setup = get(&app, "/api/setup").await;
    let session = get(&app, "/api/session").await;
    assert!(setup["setup"].get("solving_at").is_none());
    assert!(session["field"].is_object(), "{session}");
    assert_eq!(session["field"]["fov_deg"], Value::Null);
}

#[tokio::test]
async fn saved_evidence_is_visible_only_tonight_and_after_the_last_setup_again() {
    for (age, again, expected) in [
        (60.0, None, Some(live::START - 60.0)),
        (86_400.0, None, None),
        (60.0, Some(live::START - 30.0), None),
    ] {
        let scratch = Scratch::new("setup-solving-saved");
        fs::write(
            scratch.0.join("session.json"),
            json!({"site": {"lat_deg": 40, "lon_deg": -75},
                "min_alt_deg": 15.0, "target": null,
                "setup": {"kind": "visual", "times": {"solving": live::START - age},
                    "again_at": again}})
            .to_string(),
        )
        .unwrap();
        let app = mcp::app(
            AppState::shared(live::DB.clone(), Samples::default())
                .with_session(Session::with_state_file(scratch.0.join("session.json")).unwrap())
                .with_clock(Arc::new(FixedClock(live::START))),
            "127.0.0.1",
        );
        let answer = get(&app, "/api/setup").await;
        assert_eq!(answer["setup"]["solving_at"].as_f64(), expected);
        if expected.is_none() {
            assert!(answer["setup"].get("solving_at").is_none());
        } else {
            let reset = ok(&app, "POST", "/api/setup/reset", json!({"what": "setup"})).await;
            assert!(reset["setup"].get("solving_at").is_none());
        }
    }
}

#[test]
fn readme_explains_when_tonights_solving_began_to_count() {
    let section = include_str!("../../README.md")
        .split("## Setup checklist\n")
        .nth(1)
        .unwrap()
        .split("\n## ")
        .next()
        .unwrap()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let route = "`GET /api/setup` answers the setup checklist: the session kind, each step done, not done or skipped with its reason, the next step, the counts and the resets.";
    let evidence = "Its `solving_at` is when tonight's first 30 s of steady live solves ended, counted from the run's start or from tonight's start (the last solar transit, 12 h back without a site, or the last *Start setup again*), whichever is later, and is absent with no kind and until then; the console keeps it for the night.";
    assert!(
        section.contains(&format!("{route} {evidence}")),
        "{section}"
    );
}

#[tokio::test(start_paused = true)]
async fn frames_stopped_before_setup_again_cannot_count_for_the_new_start() {
    let scratch = Scratch::new("setup-solving-stopped");
    let app = sim_console(&scratch.0).await;
    frames(&app, false).await; // First request, as in US14-S1.
    visual(&app).await;
    frames(&app, true).await;
    let first = until_solving(&app).await["solving_at"].as_f64().unwrap();
    frames(&app, false).await;
    tokio::time::sleep(Duration::from_secs(10)).await;
    let reset = ok(&app, "POST", "/api/setup/reset", json!({"what": "setup"})).await;
    let again = stored(&scratch.0)["setup"]["again_at"].as_f64().unwrap();
    assert!(first < again);
    assert!(reset["setup"].get("solving_at").is_none());
    assert_eq!(focus(&reset["setup"])["state"], "not_done");
    tokio::time::sleep(Duration::from_secs(40)).await;
    let after = get(&app, "/api/setup").await;
    assert!(after["setup"].get("solving_at").is_none());
    assert_eq!(focus(&after["setup"])["state"], "not_done");
    assert_eq!(stored(&scratch.0)["setup"]["times"]["solving"], first);
}
