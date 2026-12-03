//! 062 US15: exact counts, reset increments and refusal words; the simulator's
//! horizontal tube direction stays exactly unchanged. Paused time supplies waits.

use crate::{
    setup_goto::{sim_console, Console},
    support::{live, mcp, Scratch},
};
use axum::{body::Body, http::Request};
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};
use std::time::Duration;
use tower::ServiceExt;

const CYCLE: &str = "/api/sim/mount/power-cycle";
const REASON: &str = "The mount was power-cycled: sync again first";

fn step<'a>(body: &'a Value, id: &str) -> &'a Value {
    body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

fn mount_row(body: &Value) -> &Value {
    body["status"]["groups"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|group| group["rows"].as_array().unwrap())
        .find(|row| row["key"] == "mount")
        .unwrap()
}

async fn prepared(console: &Console) {
    console
        .ok("PUT", "/api/setup/kind", json!({"kind": "visual"}))
        .await;
    console
        .until("/api/session", |body| {
            body["model"]["syncs"].as_u64().unwrap_or(0) > 0
        })
        .await;
    console
        .until("/api/setup", |body| {
            step(body, "equipment")["state"] == "done"
        })
        .await;
}

#[tokio::test(start_paused = true)]
async fn power_cycle_zeros_counts_keeps_tube_and_reopens_first_solve_until_a_new_sync() {
    let scratch = Scratch::new("sim-power-cycle-sync");
    let console = sim_console(&scratch.0).await;
    prepared(&console).await;
    console.ok("POST", "/api/goto", Value::Null).await;
    let done = console
        .until("/api/session", |body| {
            matches!(
                body["goto"]["state"].as_str(),
                Some("done" | "failed" | "halted")
            )
        })
        .await;
    assert_eq!(done["goto"]["state"], "done", "{done}");
    assert_eq!(
        step(&console.get("/api/setup").await, "first_solve")["state"],
        "done"
    );
    // Drain the last exposure before cutting power, so only a new exposure can sync.
    console
        .ok("POST", "/api/sim/frames", json!({"running": false}))
        .await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    let sim = console.state.simulator().unwrap();
    let mount = sim.mount().unwrap();
    let before = mount.true_direction();
    assert_ne!(mount.state(Axis::Azimuth).await.position, 0);
    assert_ne!(mount.state(Axis::Altitude).await.position, 0);
    assert_eq!(mount.resets(), 0);
    assert_eq!(
        console.ok("POST", CYCLE, Value::Null).await,
        json!({"counts": [0, 0]})
    );
    assert_eq!(mount.true_direction(), before);
    assert_eq!(mount.resets(), 1);
    for axis in [Axis::Azimuth, Axis::Altitude] {
        let state = mount.state(axis).await;
        assert_eq!(state.position, 0);
        assert!(!state.moving);
    }
    let reset = console
        .until("/api/setup", |body| {
            step(body, "first_solve")["reason"] == REASON
        })
        .await;
    assert_eq!(step(&reset, "first_solve")["state"], "not_done");
    for (path, body) in [
        ("/api/goto", Value::Null),
        ("/api/track", json!({"on": true})),
    ] {
        let (status, answer) = live::request(&console.app, "POST", path, body).await;
        assert_eq!(status, 409, "{answer}");
        assert_eq!(answer, json!({"error": REASON}));
    }
    console
        .ok("POST", "/api/sim/frames", json!({"running": true}))
        .await;
    console
        .until("/api/setup", |body| {
            step(body, "first_solve")["state"] == "done"
        })
        .await;
    assert!(!console.state.session().sync_needed());
}

#[tokio::test(start_paused = true)]
async fn power_cycle_is_simulation_only_and_mount_look_keeps_equipment_done() {
    let offline = mcp::app(mcp::state(), "127.0.0.1");
    let (status, body) = live::request(&offline, "POST", CYCLE, Value::Null).await;
    assert_eq!(status, 404);
    assert_eq!(body, json!({"error": format!("no API route {CYCLE}")}));
    let scratch = Scratch::new("sim-power-cycle-equipment");
    let console = sim_console(&scratch.0).await;
    prepared(&console).await;
    console
        .ok("POST", "/api/sim/frames", json!({"running": false}))
        .await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    let response = console
        .app
        .clone()
        .oneshot(
            Request::post(CYCLE)
                .header("host", "localhost")
                .header("origin", "http://elsewhere.example")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), 403);
    let sim = console.state.simulator().unwrap();
    assert_eq!(sim.mount().unwrap().resets(), 0);
    for resets in 1..=2 {
        assert_eq!(
            console.ok("POST", CYCLE, Value::Null).await,
            json!({"counts": [0, 0]})
        );
        assert_eq!(sim.mount().unwrap().resets(), resets);
        let status = console
            .until("/api/status", |body| mount_row(body)["state"] == "look")
            .await;
        assert_eq!(mount_row(&status)["state"], "look");
        assert_eq!(
            step(&console.get("/api/setup").await, "equipment")["state"],
            "done"
        );
    }
    sim.disconnect_mount();
    let (status, body) = live::request(&console.app, "POST", CYCLE, Value::Null).await;
    assert_eq!(status, 409);
    assert_eq!(body, json!({"error": "no mount is connected"}));
}
