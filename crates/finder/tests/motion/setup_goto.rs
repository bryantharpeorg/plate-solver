//! 062 US5: simulator solves, nightly model and paused time supply the evidence.
//! Checklist states, reasons, counts and notes compare exactly to FR-014/018.

use crate::support::{live, mcp, Scratch};
use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver, samples::Samples, session::Session,
    simulate::SimulationTransport, AppState,
};
use serde_json::{json, Value};
use std::{fs, path::Path, sync::Arc, time::Duration};

pub struct Console {
    pub app: Router,
    pub state: AppState,
}

pub async fn sim_console(folder: &Path) -> Console {
    fs::create_dir_all(folder).unwrap();
    let file = folder.join("session.json");
    if !file.exists() {
        fs::write(
            &file,
            json!({"site": {"lat_deg": 40, "lon_deg": -75},
            "min_alt_deg": 15, "target": "M42"})
            .to_string(),
        )
        .unwrap();
    }
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(file).unwrap())
        .with_simulation(live::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"));
    let solver = SimulatedSolver::new(state.simulator().unwrap())
        .with_measure_noise(32, 0.02)
        .with_sharpest_at(0.60, 0.45, 3.0);
    let state = state
        .with_imaging_solver(Arc::new(solver))
        .with_focal_length_mm(1800.0)
        .with_imaging_run();
    Console {
        app: mcp::app(state.clone(), "127.0.0.1"),
        state,
    }
}

impl Console {
    pub async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (code, body) = live::request(&self.app, method, path, body).await;
        assert_eq!(code, 200, "{path}: {body}");
        body
    }

    pub async fn get(&self, path: &str) -> Value {
        self.ok("GET", path, Value::Null).await
    }

    pub async fn until(&self, path: &str, check: impl Fn(&Value) -> bool) -> Value {
        for _ in 0..3000 {
            let body = self.get(path).await;
            if check(&body) {
                return body;
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        panic!(
            "{path} did not reach the expected state: {}",
            self.get(path).await
        );
    }
}

fn step<'a>(body: &'a Value, id: &str) -> &'a Value {
    body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

#[tokio::test(start_paused = true)]
async fn live_solves_and_second_sync_tick_only_at_their_evidence() {
    let scratch = Scratch::new("setup-live-goto");
    let console = sim_console(&scratch.0).await;
    console
        .ok("POST", "/api/sim/frames", json!({"running": false}))
        .await;
    let before = console
        .ok("PUT", "/api/setup/kind", json!({"kind": "visual"}))
        .await;
    for id in ["equipment", "finder_focus", "first_solve", "improve_goto"] {
        assert_eq!(step(&before, id)["state"], "not_done", "{id}: {before}");
    }
    console
        .ok("POST", "/api/sim/frames", json!({"running": true}))
        .await;
    console
        .until("/api/session", |v| {
            v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
        })
        .await;
    let first = console.get("/api/setup").await;
    assert_eq!(step(&first, "equipment")["state"], "done");
    assert_eq!(step(&first, "first_solve")["state"], "done");
    assert_eq!(step(&first, "finder_focus")["state"], "not_done");
    assert_eq!(step(&first, "improve_goto")["state"], "not_done");
    tokio::time::sleep(Duration::from_secs(28)).await;
    assert_eq!(
        step(&console.get("/api/setup").await, "finder_focus")["state"],
        "not_done"
    );
    tokio::time::sleep(Duration::from_secs(3)).await;
    let steady = console.get("/api/setup").await;
    assert_eq!(step(&steady, "finder_focus")["state"], "done");
    assert_eq!(
        step(&steady, "finder_focus")["note"],
        "Good enough · focus anyway?"
    );
    assert_eq!(step(&steady, "improve_goto")["state"], "not_done");
    assert!(console
        .state
        .session()
        .model(live::START + 31.0)
        .base_tilt
        .is_none());
    console
        .ok("POST", "/api/model/second-sync", Value::Null)
        .await;
    console
        .until("/api/session", |v| {
            matches!(
                v["goto"]["state"].as_str(),
                Some("done" | "failed" | "halted")
            )
        })
        .await;
    let progress = console.get("/api/session").await;
    assert_eq!(progress["goto"]["state"], "done", "{progress}");
    assert!(console
        .state
        .session()
        .model(progress["time"].as_f64().unwrap())
        .base_tilt
        .is_some());
    let done = console.get("/api/setup").await;
    assert_eq!(step(&done, "improve_goto")["state"], "done");
    assert_eq!(step(&done, "improve_goto")["reason"], Value::Null);
    assert_eq!(done["setup"]["next"], "line_up");
    assert_eq!(done["setup"]["counts"], json!({"done": 4, "of": 5}));
    // The recorded solving evidence holds even when frames subsequently stop.
    console
        .ok("POST", "/api/sim/frames", json!({"running": false}))
        .await;
    tokio::time::sleep(Duration::from_secs(10)).await;
    assert_eq!(
        step(&console.get("/api/setup").await, "finder_focus")["state"],
        "done"
    );
}

#[tokio::test(start_paused = true)]
async fn halted_second_sync_keeps_its_reason_until_the_next_start() {
    let scratch = Scratch::new("setup-second-sync-halted");
    let console = sim_console(&scratch.0).await;
    console
        .ok("PUT", "/api/setup/kind", json!({"kind": "visual"}))
        .await;
    console
        .until("/api/session", |v| {
            v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
        })
        .await;
    console
        .ok("POST", "/api/model/second-sync", Value::Null)
        .await;
    assert_eq!(
        console.get("/api/session").await["goto"]["state"],
        "slewing"
    );
    console.ok("POST", "/api/stop", Value::Null).await;
    console
        .until("/api/session", |v| v["goto"]["state"] == "halted")
        .await;
    // Replace progress before the next watch tick: this ordinary GoTo must not
    // hide the halted second sync, or become its terminal result.
    console.ok("POST", "/api/goto", Value::Null).await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_eq!(
        step(&console.get("/api/setup").await, "improve_goto")["reason"],
        "The second sync was halted: the observer stopped it"
    );
    console.ok("POST", "/api/stop", Value::Null).await;
    tokio::time::sleep(Duration::from_secs(1)).await;
    for _ in 0..3 {
        let halted = console.get("/api/setup").await;
        assert_eq!(step(&halted, "improve_goto")["state"], "not_done");
        assert_eq!(
            step(&halted, "improve_goto")["reason"],
            "The second sync was halted: the observer stopped it"
        );
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
    console
        .ok("POST", "/api/model/second-sync", Value::Null)
        .await;
    let restarted = console.get("/api/setup").await;
    assert_eq!(step(&restarted, "improve_goto")["state"], "not_done");
    assert_eq!(
        step(&restarted, "improve_goto")["reason"],
        "GoTos land a few degrees off before they correct."
    );
    console.ok("POST", "/api/stop", Value::Null).await;
}
