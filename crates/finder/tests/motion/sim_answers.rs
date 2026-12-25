//! The simulator's parts can fall silent and come back, as they do on a night: the scope
//! node's network, the mount, and the imaging camera's cable. In real time, over the loopback
//! transport of `--simulate`; the bounds are the link's own silence of 1 s and its longest
//! pause of 5 s between two tries, with room for a slow machine.

use crate::support::{live, mcp, Scratch};
use axum::Router;
use finder::{api::AppState, samples::Samples, session::Session, simulate::SimulationTransport};
use serde_json::{json, Value};
use std::time::Duration;
use tokio::time::{sleep, timeout};

const ANSWERS: &str = "/api/sim/answers";

async fn console(folder: &std::path::Path, transport: SimulationTransport) -> Router {
    std::fs::create_dir_all(folder).unwrap();
    let file = folder.join("session.json");
    std::fs::write(
        &file,
        json!({"site": {"lat_deg": 40, "lon_deg": -75}}).to_string(),
    )
    .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(file).unwrap())
        .with_simulation(live::START, transport)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"));
    mcp::app(state, "127.0.0.1")
}

async fn get(app: &Router, path: &str) -> Value {
    let (status, body) = live::request(app, "GET", path, Value::Null).await;
    assert_eq!(status, 200, "{path}: {body}");
    body
}

async fn answers(app: &Router, link: bool, mount: bool, camera: bool) {
    let wanted = json!({"link": link, "mount": mount, "camera": camera});
    let (status, body) = live::request(app, "POST", ANSWERS, wanted.clone()).await;
    assert_eq!(status, 200, "{body}");
    assert_eq!(body, wanted);
    assert_eq!(get(app, ANSWERS).await, wanted);
}

async fn until(app: &Router, path: &str, what: &str, check: impl Fn(&Value) -> bool) {
    let mut last = Value::Null;
    timeout(Duration::from_secs(20), async {
        loop {
            last = get(app, path).await;
            if check(&last) {
                return;
            }
            sleep(Duration::from_millis(100)).await;
        }
    })
    .await
    .unwrap_or_else(|_| panic!("{what}: {last}"));
}

#[tokio::test(flavor = "multi_thread")]
async fn each_part_falls_silent_alone_and_comes_back() {
    let scratch = Scratch::new("sim-answers");
    let app = console(&scratch.0, SimulationTransport::Loopback).await;
    let linked = |v: &Value| v["node"]["connected"] == true;
    let mounted = |v: &Value| v["mount"]["connected"] == true;
    let ready = |v: &Value| v["state"] == "ready";
    until(&app, "/api/session", "linked", |v| linked(v) && mounted(v)).await;
    until(&app, "/api/imaging", "a camera", ready).await;

    answers(&app, true, false, true).await;
    until(&app, "/api/session", "no mount", |v| {
        linked(v) && !mounted(v)
    })
    .await;
    answers(&app, true, true, true).await;
    until(&app, "/api/session", "the mount again", mounted).await;

    answers(&app, true, true, false).await;
    until(&app, "/api/imaging", "no camera", |v| !ready(v)).await;
    let session = get(&app, "/api/session").await;
    assert!(linked(&session) && mounted(&session), "{session}");
    answers(&app, true, true, true).await;
    until(&app, "/api/imaging", "the camera again", ready).await;

    answers(&app, false, true, true).await;
    until(&app, "/api/session", "no link", |v| !linked(v)).await;
    sleep(Duration::from_secs(2)).await;
    assert!(!linked(&get(&app, "/api/session").await));
    answers(&app, true, true, true).await;
    until(&app, "/api/session", "the link again", |v| {
        linked(v) && mounted(v)
    })
    .await;
    until(&app, "/api/imaging", "its camera again", ready).await;
}

#[tokio::test(start_paused = true)]
async fn only_a_simulator_with_a_network_has_a_link_to_cut() {
    let (status, body) = live::request(
        &mcp::app(mcp::state(), "127.0.0.1"),
        "GET",
        ANSWERS,
        Value::Null,
    )
    .await;
    assert_eq!(status, 404, "{body}");
    let scratch = Scratch::new("sim-answers-memory");
    let app = console(&scratch.0, SimulationTransport::Memory).await;
    let all = json!({"link": true, "mount": true, "camera": true});
    assert_eq!(get(&app, ANSWERS).await, all);
    for (body, expected) in [
        (json!({"link": false, "mount": false, "camera": true}), 409),
        (json!({"link": true}), 400),
        (
            json!({"link": true, "mount": true, "camera": true, "disk": true}),
            400,
        ),
    ] {
        let (status, answer) = live::request(&app, "POST", ANSWERS, body).await;
        assert_eq!(status, expected, "{answer}");
    }
    assert_eq!(get(&app, ANSWERS).await, all);
}
