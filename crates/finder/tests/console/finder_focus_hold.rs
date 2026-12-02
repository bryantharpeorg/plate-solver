//! 062 US1: recorded star frames are the settings oracle (exact equality).
//! Focuser steps and deadlines come from the simulator and paused Tokio time.

use crate::{finder_focus_aid::call, support::live, support::Scratch};
use axum::Router;
use finder::{samples::Samples, session::Session, AppState};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator};
use std::{fs, path::Path, path::PathBuf, sync::Arc, time::Duration};

const FOCUS: &str = "/api/finder-camera/focus";

pub struct Rig {
    pub app: Router,
    pub sim: Simulator,
    pub node: Arc<SimNode>,
}

pub fn rig(folder: &Path, mount: bool) -> Rig {
    let sim = live::sim();
    if mount {
        sim.connect_mount(SimMount::new(sim.clock().clone()));
    }
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let session = Session::with_state_file(folder.join("session.json")).unwrap();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "scope.local:1", "token": "test-token"},
                "site": {"lat_deg": 40, "lon_deg": -75}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    Rig {
        app: restart(&sim, &node, folder),
        sim,
        node,
    }
}

pub fn restart(sim: &Simulator, node: &Arc<SimNode>, folder: &Path) -> Router {
    let server = node.clone();
    let transport = finder::link::Transport::connector(move || {
        let node = server.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, node.service().routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_recordings(folder);
    finder::router(state)
}

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, body) = call(app, method, path, body).await;
    assert_eq!(status, 200, "{body}");
    body
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

pub fn frames(folder: &Path) -> Vec<Value> {
    match fs::read_to_string(folder.join("frames.jsonl")) {
        Ok(text) => text
            .lines()
            .map(|line| serde_json::from_str(line).unwrap())
            .collect(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Vec::new(),
        Err(error) => panic!("could not read recorded star frames: {error}"),
    }
}

pub async fn until(app: &Router, path: &str, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let body = get(app, path).await;
        if check(&body) {
            return body;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!(
        "{path} did not reach the expected state: {}",
        get(app, path).await
    );
}

pub async fn settled(app: &Router, folder: &Path) -> Value {
    until(app, "/api/session", |_| {
        let recorded = frames(folder);
        recorded.len() >= 3
            && recorded[recorded.len() - 3..].windows(2).all(|pair| {
                pair[0]["exposure_ms"] == pair[1]["exposure_ms"]
                    && pair[0]["gain"] == pair[1]["gain"]
            })
    })
    .await;
    frames(folder).pop().unwrap()
}

async fn record(app: &Router, folder: &Path) -> PathBuf {
    let body = ok(app, "POST", "/api/record", json!({"on": true})).await;
    folder.join(body["recording"]["folder"].as_str().unwrap())
}

async fn start(app: &Router) -> Value {
    let body = ok(app, "POST", FOCUS, json!({})).await;
    assert_eq!(body["focus"]["state"], "running");
    body["focus"].clone()
}

fn held_frames(folder: &Path, since: f64, before: &Value) {
    let recorded: Vec<_> = frames(folder)
        .into_iter()
        .filter(|frame| frame["received_at"].as_f64().unwrap() >= since + 1.0)
        .collect();
    assert!(
        !recorded.is_empty(),
        "no star frames after the hold reached the node"
    );
    for frame in recorded {
        assert_eq!(
            frame["settings"]["exposure_ms"], before["exposure_ms"],
            "{frame}"
        );
        assert_eq!(frame["settings"]["gain"], before["gain"], "{frame}");
    }
}

#[tokio::test(start_paused = true)]
async fn automatic_values_stay_fixed_through_the_focuser_walk() {
    let scratch = Scratch::new("finder-focus-hold");
    let rig = rig(&scratch.0, true);
    let folder = record(&rig.app, &scratch.0).await;
    let before = settled(&rig.app, &folder).await;
    assert!(before["settings"]["exposure_ms"].is_null());
    assert!(before["settings"]["gain"].is_null());
    let started = start(&rig.app).await;
    let mut readings = 0;
    for error in [1, 2, 3, 4, 3, 2, 1, 0] {
        rig.sim.set_finder_focus_error(f64::from(error));
        tokio::time::sleep(Duration::from_millis(7500)).await;
        let focus = get(&rig.app, FOCUS).await["focus"].clone();
        assert_eq!(focus["state"], "running", "{focus}");
        assert!(focus.get("error").is_none(), "{focus}");
        let next = focus["readings"].as_u64().unwrap();
        assert!(next > readings, "readings did not grow: {focus}");
        readings = next;
        held_frames(&folder, started["since"].as_f64().unwrap(), &before);
        assert!(get(&rig.app, "/api/session")
            .await
            .get("camera_settings")
            .is_none());
    }
    let stored: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
    assert!(stored.get("camera_settings").is_none());
    ok(&rig.app, "DELETE", FOCUS, Value::Null).await;
}

#[tokio::test(start_paused = true)]
async fn stop_returns_both_controls_to_automatic_within_five_seconds() {
    let scratch = Scratch::new("finder-focus-release");
    let rig = rig(&scratch.0, true);
    let folder = record(&rig.app, &scratch.0).await;
    let before = settled(&rig.app, &folder).await;
    let started = start(&rig.app).await;
    until(&rig.app, FOCUS, |v| {
        v["focus"]["readings"].as_u64().unwrap_or(0) >= 3
    })
    .await;
    held_frames(&folder, started["since"].as_f64().unwrap(), &before);
    let at = rig.sim.clock().now();
    let stopped = ok(&rig.app, "DELETE", FOCUS, Value::Null).await;
    assert_eq!(stopped["focus"]["state"], "ended");
    assert_eq!(stopped["focus"]["ended"], "stopped");
    for _ in 0..50 {
        tokio::time::sleep(Duration::from_millis(100)).await;
        if frames(&folder).iter().any(|frame| {
            frame["received_at"].as_f64().unwrap() > at
                && frame["settings"]["exposure_ms"].is_null()
                && frame["settings"]["gain"].is_null()
        }) {
            assert!(rig.sim.clock().now() - at <= 5.0);
            return;
        }
    }
    panic!("automatic settings did not return within 5 s");
}

#[tokio::test(start_paused = true)]
async fn fixed_exposure_and_held_gain_end_on_an_observers_gain_change() {
    let scratch = Scratch::new("finder-focus-gain");
    let rig = rig(&scratch.0, true);
    ok(
        &rig.app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"exposure_ms": 500}}),
    )
    .await;
    let folder = record(&rig.app, &scratch.0).await;
    let before = settled(&rig.app, &folder).await;
    assert_eq!(before["exposure_ms"], 500.0);
    assert!(before["settings"]["gain"].is_null());
    let started = start(&rig.app).await;
    until(&rig.app, FOCUS, |v| {
        v["focus"]["readings"].as_u64().unwrap_or(0) >= 3
    })
    .await;
    held_frames(&folder, started["since"].as_f64().unwrap(), &before);
    assert_eq!(
        get(&rig.app, "/api/session").await["camera_settings"],
        json!({"exposure_ms": 500.0, "gain": "auto", "sigma": 8.0})
    );
    let gain = before["gain"].as_f64().unwrap() + 1.0;
    ok(
        &rig.app,
        "PUT",
        "/api/session",
        json!({"camera_settings": {"gain": gain}}),
    )
    .await;
    let ended = until(&rig.app, FOCUS, |v| v["focus"]["state"] == "ended").await;
    assert_eq!(ended["focus"]["ended"], "failed");
    assert_eq!(
        ended["focus"]["error"],
        "the finder camera's exposure or gain changed during the run"
    );
}

#[tokio::test(start_paused = true)]
async fn a_raw_frame_failure_releases_the_hold() {
    let scratch = Scratch::new("finder-focus-failed-release");
    let rig = rig(&scratch.0, true);
    let folder = record(&rig.app, &scratch.0).await;
    settled(&rig.app, &folder).await;
    start(&rig.app).await;
    until(&rig.app, FOCUS, |v| {
        v["focus"]["readings"].as_u64().unwrap_or(0) >= 3
    })
    .await;
    rig.node.service().controls().stop_frames();
    let ended = until(&rig.app, FOCUS, |v| v["focus"]["state"] == "ended").await;
    assert_eq!(ended["focus"]["ended"], "failed");
    assert_eq!(ended["focus"]["error"], "no raw frame arrived within 15 s");
    let at = rig.sim.clock().now();
    rig.node.service().controls().start_frames();
    until(&rig.app, "/api/session", |_| {
        frames(&folder).iter().any(|frame| {
            frame["received_at"].as_f64().unwrap() > at
                && frame["settings"]["exposure_ms"].is_null()
                && frame["settings"]["gain"].is_null()
        })
    })
    .await;
}

#[tokio::test(start_paused = true)]
async fn the_first_star_frame_can_supply_the_hold_and_a_dropped_console_forgets_it() {
    let scratch = Scratch::new("finder-focus-first-frame");
    let Rig { app, sim, node } = rig(&scratch.0, false);
    node.service().controls().stop_frames();
    until(&app, "/api/session", |v| v["node"]["connected"] == true).await;
    let folder = record(&app, &scratch.0).await;
    assert!(frames(&folder).is_empty());
    start(&app).await;
    node.service().controls().start_frames();
    until(&app, FOCUS, |v| {
        v["focus"]["readings"].as_u64().unwrap_or(0) >= 3
    })
    .await;
    let recorded = frames(&folder);
    let first = &recorded[0];
    let fixed: Vec<_> = recorded
        .iter()
        .filter(|f| !f["settings"]["gain"].is_null())
        .collect();
    assert!(!fixed.is_empty());
    for frame in fixed {
        assert_eq!(frame["settings"]["exposure_ms"], first["exposure_ms"]);
        assert_eq!(frame["settings"]["gain"], first["gain"]);
    }
    // Dropping a running aid must release it without persisting the overlay.
    drop(app);
    let app = restart(&sim, &node, &scratch.0);
    until(&app, "/api/session", |v| v["node"]["connected"] == true).await;
    let folder = record(&app, &scratch.0).await;
    let frame = settled(&app, &folder).await;
    assert!(frame["settings"]["exposure_ms"].is_null());
    assert!(frame["settings"]["gain"].is_null());
    assert_eq!(get(&app, FOCUS).await, json!({"focus": null}));
    assert!(get(&app, "/api/session")
        .await
        .get("camera_settings")
        .is_none());
    let stored: Value =
        serde_json::from_slice(&fs::read(scratch.0.join("session.json")).unwrap()).unwrap();
    assert!(stored.get("camera_settings").is_none());
}
