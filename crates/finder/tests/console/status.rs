//! US3-S1/S2. Oracles: the specification's exact JSON and words, 056's
//! pairing refusal, and the simulator's camera and stars. Poll every 100 ms
//! on paused time; the first late reading must still report five whole seconds.

use std::{sync::Arc, time::Duration};

use axum::Router;
use finder::{samples::Samples, session::Session, simulate::SimulationTransport, AppState};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::SimNode;

use crate::support::{live, pairing};

async fn status(app: &Router) -> Value {
    let (code, body) = live::request(app, "GET", "/api/status", Value::Null).await;
    assert_eq!(code, 200);
    body["status"].clone()
}

fn row<'a>(status: &'a Value, key: &str) -> &'a Value {
    status["groups"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|group| group["rows"].as_array().unwrap())
        .find(|row| row["key"] == key)
        .unwrap_or_else(|| panic!("missing row {key}: {status}"))
}

async fn until(app: &Router, key: &str, state: &str) -> Value {
    for _ in 0..150 {
        let view = status(app).await;
        if row(&view, key)["state"] == state {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("{key} never became {state}: {}", status(app).await);
}

#[tokio::test(start_paused = true)]
async fn us3_s1_bare_console_and_unpaired_phone() {
    let app = finder::router(AppState::shared(live::DB.clone(), Samples::default()));
    let view = status(&app).await;
    assert_eq!(view["state"], "down");
    assert_eq!(
        view["groups"][0],
        json!({"name": "Scope node", "state": "down", "short": "not paired",
            "rows": [{"key": "scope_node", "name": "Scope node", "state": "down",
                "words": "Not paired · pair it in Settings", "short": "not paired"}]})
    );
    assert_eq!(
        view["groups"][1],
        json!({"name": "Finder camera", "state": "down", "short": "no scope node",
            "rows": [{"key": "finder_camera", "name": "Finder camera", "state": "down",
                "words": "No scope node", "short": "no scope node"}]})
    );
    let phone = pairing::from(pairing::gated(pairing::clock()), pairing::PHONE);
    let response = pairing::send(
        &phone,
        pairing::get("/api/status", Some(pairing::HOST), None),
    )
    .await;
    assert_eq!(response.status(), 401);
    assert_eq!(
        pairing::json_of(response).await,
        json!({"error": "this device is not paired: open the console's page and enter the console token"})
    );
}

#[tokio::test(start_paused = true)]
async fn us3_s2_live_camera_stalled_frames_and_simulated_console() {
    let sim = live::sim();
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let transport = finder::link::Transport::connector({
        let node = node.clone();
        move || {
            let node = node.clone();
            async move {
                let (client, server) = tokio::io::duplex(64 * 1024);
                let service = node.service();
                tokio::spawn(async move {
                    memory::serve_routes_on(server, service.routes())
                        .await
                        .unwrap();
                });
                Ok::<_, std::io::Error>(client)
            }
        }
    });
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "scope.local:1", "token": "test-token"},
                "camera_settings": {"exposure_ms": 200}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    let app = finder::router(
        AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
            .with_link(transport),
    );
    let view = until(&app, "finder_camera", "up").await;
    let camera = row(&view, "finder_camera");
    assert_eq!(camera["model"], "simulator");
    let stars = camera["words"]
        .as_str()
        .unwrap()
        .strip_prefix("Live · ")
        .unwrap()
        .strip_suffix(" stars")
        .unwrap()
        .parse::<usize>()
        .unwrap();
    assert!(stars > 0);
    assert_eq!(row(&view, "scope_node")["state"], "up");
    assert!(camera.get("short").is_none());
    assert!(view["groups"][0].get("short").is_none());

    node.service().controls().stop_frames();
    let view = until(&app, "finder_camera", "down").await;
    assert_eq!(
        row(&view, "finder_camera")["words"],
        "No frame for 5 s · check its cable"
    );
    assert_eq!(row(&view, "scope_node")["state"], "up");

    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_simulation(live::START, SimulationTransport::Memory)
        .await
        .unwrap();
    assert!(state
        .session()
        .snapshot(live::START)
        .node
        .is_none_or(|node| node.address.is_none() && !node.token_set));
    let view = until(&finder::router(state), "finder_camera", "up").await;
    assert_eq!(row(&view, "scope_node")["state"], "up");
}
