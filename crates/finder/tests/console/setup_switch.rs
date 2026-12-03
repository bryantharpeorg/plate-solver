//! 062 US8: FR-008/009/023/026 supply exact words, states and retained values.
//! The simulator supplies real stack files, focus verdicts and aim readings;
//! paused injected time puts a centring mark before the next live pointing.

use crate::{
    finder_focus_hold::until,
    setup_kind::{seed, sim_console},
    support::{live, Scratch},
};
use axum::{body::Body, http::Request, Router};
use futures_util::StreamExt;
use serde_json::{json, Value};
use std::{fs, path::Path, time::Duration};
use tower::ServiceExt;

const IMAGING: &str = "/api/imaging";
const KIND: &str = "/api/setup/kind";
const FOCUS: &str = "/api/imaging/focus";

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

fn file(path: &Path) -> Value {
    serde_json::from_slice(&fs::read(path).unwrap()).unwrap()
}

async fn ready(app: &Router) {
    until(app, IMAGING, |v| v["state"] == "ready").await;
    until(app, "/api/session", |v| {
        v["pointing"]["source"] == "live" && v["model"]["syncs"].as_u64().unwrap_or(0) > 0
    })
    .await;
}

async fn track(app: &Router, on: bool) {
    ok(app, "POST", "/api/track", json!({"on":on})).await;
    if on {
        until(app, "/api/session", |v| v["track"]["state"] == "tracking").await;
        tokio::time::sleep(Duration::from_secs(30)).await;
    }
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

async fn tap(app: &Router) {
    let response = app
        .clone()
        .oneshot(Request::get("/api/live").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(response.status(), 200);
    let mut stream = response.into_body().into_data_stream();
    tokio::time::timeout(Duration::from_secs(30), async {
        while let Some(chunk) = stream.next().await {
            let chunk = chunk.unwrap();
            let text = std::str::from_utf8(&chunk).unwrap();
            let Some(data) = text.lines().find_map(|line| line.strip_prefix("data: ")) else {
                continue;
            };
            let frame: Value = serde_json::from_str(data).unwrap();
            if frame["preview_seq"].is_u64() {
                let star = frame["report"]["detected"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .min_by(|a, b| {
                        let distance = |star: &Value| {
                            (star[0].as_f64().unwrap() - 700.0)
                                .hypot(star[1].as_f64().unwrap() - 420.0)
                        };
                        distance(a).total_cmp(&distance(b))
                    })
                    .unwrap();
                ok(
                    app,
                    "POST",
                    "/api/aim",
                    json!({
                        "frame_id":frame["preview_seq"], "x":star[0], "y":star[1]
                    }),
                )
                .await;
                return;
            }
        }
        panic!("live stream ended before a preview");
    })
    .await
    .unwrap();
}

#[tokio::test(start_paused = true)]
async fn switch_refuses_the_stack_then_waits_for_its_saved_files_and_keeps_the_session() {
    let scratch = Scratch::new("setup-switch-stack");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", KIND, json!({"kind":"imaging"})).await;
    ready(&app).await;
    solve(&app).await;
    ok(
        &app,
        "POST",
        "/api/imaging/stack",
        json!({"focus_gate":false}),
    )
    .await;
    until(&app, IMAGING, |v| {
        v["stack"]["stacked"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    ok(&app, "POST", "/api/sim/frames", json!({"running":false})).await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    get(&app, "/api/setup").await;
    let before = get(&app, "/api/session").await;
    assert!(before["aim"].is_object());
    let saved = fs::read(scratch.0.join("session.json")).unwrap();
    let (code, refused) = live::request(&app, "PUT", KIND, json!({"kind":"visual"})).await;
    assert_eq!(code, 409);
    assert_eq!(
        refused,
        json!({
            "error":"the stack is running: switch with stop true to stop it",
            "running":["the stack"]
        })
    );
    assert_eq!(fs::read(scratch.0.join("session.json")).unwrap(), saved);
    assert_eq!(get(&app, IMAGING).await["stack"]["state"], "stacking");
    // Re-selecting the same kind never interrupts a holder, even with stop true.
    let same = ok(&app, "PUT", KIND, json!({"kind":"imaging","stop":true})).await;
    assert_eq!(
        same["setup"]["kind_set_at"],
        file(&scratch.0.join("session.json"))["setup"]["kind_set_at"]
    );
    assert_eq!(get(&app, IMAGING).await["stack"]["state"], "stacking");
    let switched = ok(&app, "PUT", KIND, json!({"kind":"visual","stop":true})).await;
    assert_eq!(switched["setup"]["kind"], "visual");
    let ended = get(&app, IMAGING).await;
    let stack = &ended["stack"];
    assert_eq!(stack["state"], "ended");
    assert_eq!(stack["ended_reason"], "stopped");
    assert!(stack.get("save_error").is_none(), "{stack}");
    for name in ["fits", "png", "json"] {
        let path = stack["files"][name].as_str().unwrap();
        assert!(scratch.0.join("imaging").join(path).is_file(), "{path}");
    }
    let after = get(&app, "/api/session").await;
    for key in ["model", "site", "target", "aim"] {
        assert_eq!(after[key], before[key], "{key}");
    }
    ok(&app, "POST", "/api/sim/frames", json!({"running":true})).await;
    // Each of the other three holders must use its own stop, too.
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
        ok(&app, "PUT", KIND, json!({"kind":"imaging"})).await;
        ready(&app).await;
        ok(&app, "POST", path, body).await;
        let saved = fs::read(scratch.0.join("session.json")).unwrap();
        let (code, refusal) = live::request(&app, "PUT", KIND, json!({"kind":"visual"})).await;
        assert_eq!(code, 409, "{holder}: {refusal}");
        assert_eq!(
            refusal,
            json!({"error":format!("{holder} is running: switch with stop true to stop it"), "running":[holder]})
        );
        assert_eq!(fs::read(scratch.0.join("session.json")).unwrap(), saved);
        let same = ok(&app, "PUT", KIND, json!({"kind":"imaging","stop":true})).await;
        assert_eq!(same["setup"]["kind"], "imaging");
        ok(&app, "PUT", KIND, json!({"kind":"visual","stop":true})).await;
        let ended = get(&app, IMAGING).await;
        let state = if field == "focus" {
            &ended[field]["aid"]["state"]
        } else {
            &ended[field]["state"]
        };
        assert_eq!(state, "ended", "{holder}: {ended}");
    }
}

#[tokio::test(start_paused = true)]
async fn switching_keeps_the_tap_and_measured_aim_but_reopens_imaging_focus() {
    let scratch = Scratch::new("setup-switch-optics");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", KIND, json!({"kind":"visual"})).await;
    ready(&app).await;
    track(&app, true).await;
    ok(&app, "POST", FOCUS, json!({"find":true})).await;
    let old = until(&app, IMAGING, |v| v["focus"]["aid"]["verdict"] == "good").await;
    ok(&app, "DELETE", FOCUS, Value::Null).await;
    track(&app, false).await;
    tap(&app).await;
    let before = get(&app, "/api/session").await;
    let switched = ok(&app, "PUT", KIND, json!({"kind":"imaging"})).await;
    assert!(
        old["focus"]["aid"]["since"].as_f64().unwrap()
            < switched["setup"]["kind_set_at"].as_f64().unwrap()
    );
    assert_eq!(step(&switched, "line_up")["state"], "done");
    assert_eq!(
        step(&switched, "line_up")["note"],
        "Kept from the eyepiece; the first imaging solve or centring will refine it"
    );
    assert_eq!(step(&switched, "imaging_focus")["state"], "not_done");
    assert_eq!(get(&app, "/api/session").await["aim"], before["aim"]);
    track(&app, true).await;
    ok(&app, "POST", FOCUS, json!({"find":true})).await;
    until(&app, IMAGING, |v| v["focus"]["aid"]["verdict"] == "good").await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "imaging_focus")["state"],
        "done"
    );
    ok(&app, "DELETE", FOCUS, Value::Null).await;
    track(&app, false).await;
    solve(&app).await;
    let measured = get(&app, "/api/session").await;
    assert_eq!(measured["aim"]["source"], "measured");
    let visual = ok(&app, "PUT", KIND, json!({"kind":"visual"})).await;
    assert_eq!(step(&visual, "line_up")["state"], "done");
    assert_eq!(
        step(&visual, "line_up")["check"],
        "Is the star centred in the eyepiece?"
    );
    assert_eq!(get(&app, "/api/session").await["aim"], measured["aim"]);
}

#[tokio::test(start_paused = true)]
async fn forget_aim_clears_readings_and_the_pending_centring_before_live_pointing_returns() {
    let scratch = Scratch::new("setup-forget-aim");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    ok(&app, "PUT", KIND, json!({"kind":"imaging"})).await;
    ready(&app).await;
    solve(&app).await;
    assert!(get(&app, "/api/session").await["aim"].is_object());
    track(&app, true).await;
    let mut centred = false;
    for _ in 0..5 {
        let solved = solve(&app).await;
        ok(&app, "POST", "/api/sim/frames", json!({"running":false})).await;
        let (code, answer) = live::request(&app, "POST", "/api/imaging/centre", json!({})).await;
        if code == 200 {
            centred = true;
            break;
        }
        assert_eq!(code, 409, "{answer}");
        assert_eq!(
            answer["error"],
            format!(
                "the telescope moved after imaging frame {}",
                solved["frame"]["id"]
            )
        );
        ok(&app, "POST", "/api/sim/frames", json!({"running":true})).await;
        tokio::time::sleep(Duration::from_secs(30)).await;
    }
    assert!(centred, "no steady imaging frame accepted for centring");
    let relation_path = scratch.0.join("imaging/relation.json");
    let before = file(&relation_path);
    assert!(!before["readings"].as_array().unwrap().is_empty());
    let reset = ok(
        &app,
        "POST",
        "/api/setup/reset",
        json!({"what":"aim_point"}),
    )
    .await;
    assert_eq!(step(&reset, "line_up")["state"], "not_done");
    assert!(get(&app, "/api/session").await.get("aim").is_none());
    ok(&app, "POST", "/api/sim/frames", json!({"running":true})).await;
    let start = get(&app, "/api/session").await["pointing"]["time"].clone();
    until(&app, "/api/session", |v| {
        v["pointing"]["source"] == "live"
            && v["pointing"]["time"] != start
            && v["track"]["state"] == "tracking"
    })
    .await;
    for _ in 0..10 {
        tokio::time::sleep(Duration::from_secs(1)).await;
        assert!(get(&app, "/api/session").await.get("aim").is_none());
        let view = get(&app, IMAGING).await;
        assert_eq!(view["relation"]["readings"], 0);
        assert_eq!(view["relation"]["set_aside"], 0);
        assert!(view["relation"].get("held").is_none());
    }
    let after = file(&relation_path);
    assert!(after.get("readings").is_none());
    assert!(after.get("set_aside").is_none());
    assert_eq!(after["scale"], before["scale"]);
    assert_eq!(
        step(&get(&app, "/api/setup").await, "line_up")["state"],
        "not_done"
    );
}

#[test]
fn readme_names_every_setup_route_with_its_contract() {
    let readme = include_str!("../../README.md");
    let section = readme
        .split("## Setup checklist\n")
        .nth(1)
        .unwrap()
        .split("\n## ")
        .next()
        .unwrap();
    assert!(readme.find("## Planets\n").unwrap() < readme.find("## Setup checklist\n").unwrap());
    assert!(
        readme.find("## Setup checklist\n").unwrap()
            < readme.find("## Simulated night and live stream\n").unwrap()
    );
    let collapsed = section.split_whitespace().collect::<Vec<_>>().join(" ");
    for sentence in [
        "`GET /api/setup` answers the setup checklist: the session kind, each step done, not done or skipped with its reason, the next step, the counts and the resets.",
        "`PUT /api/setup/kind` sets the session kind, `visual` or `imaging`, clearing nothing, and answers 409 while an imaging run, the stack, the focus aid or the finder alignment runs unless `stop` is true.",
        "`POST /api/setup/steps/{id}` takes `skip`, `unskip`, `keep` or `redo` for a step, and `push_to_only` or `with_mount` for `equipment`.",
        "`POST /api/setup/reset` takes `setup` (*Start setup again*: every step judged again, clearing nothing) or `aim_point` (*Forget aim point*: the aim point and its aim readings).",
        "`GET /api/overrides` lists the finder camera's exposure, gain and σ with their recommended values, which of them are overrides, and what the focus aid holds.",
        "`DELETE /api/overrides/{setting}` returns one setting to its recommended value.",
    ] {
        assert!(collapsed.contains(sentence), "missing: {sentence}");
    }
}
