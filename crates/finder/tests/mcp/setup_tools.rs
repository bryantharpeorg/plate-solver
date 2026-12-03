//! 062 US9: route bodies are the read tools' independent oracle (exact JSON).
//! FR-028 supplies the literal procedures and links; all waits use paused time.

use crate::support::{live, mcp, Scratch};
use axum::{http::StatusCode, Router};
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

pub async fn console(folder: &Path) -> Console {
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
    pub async fn route(&self, method: &str, path: &str, body: Value) -> (StatusCode, Value) {
        live::request(&self.app, method, path, body).await
    }

    pub async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, value) = self.route(method, path, body).await;
        assert_eq!(status, 200, "{method} {path}: {value}");
        value
    }

    pub async fn call_at(&self, host: &str, name: &str, arguments: Value) -> Value {
        let mut request = mcp::call(name, arguments);
        // Replace the support request's Host: two Host headers are refused.
        request.headers_mut().insert("host", host.parse().unwrap());
        let response = mcp::send(&self.app, request).await;
        assert_eq!(response.status(), 200);
        let rpc = mcp::body(response).await;
        assert!(rpc.get("error").is_none(), "{name}: {rpc}");
        rpc.get("result").expect("JSON-RPC result").clone()
    }

    pub async fn tool(&self, name: &str, arguments: Value) -> Value {
        let result = self.call_at("localhost:8080", name, arguments).await;
        assert_ne!(result["isError"], true, "{name}: {result}");
        result
            .get("structuredContent")
            .expect("structuredContent")
            .clone()
    }

    pub async fn until(&self, path: &str, check: impl Fn(&Value) -> bool) -> Value {
        let deadline = tokio::time::Instant::now() + Duration::from_secs(300);
        loop {
            let value = self.ok("GET", path, Value::Null).await;
            if check(&value) {
                return value;
            }
            assert!(tokio::time::Instant::now() < deadline, "{path}: {value}");
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }

    pub async fn same(
        &self,
        name: &str,
        arguments: Value,
        method: &str,
        path: &str,
        body: Value,
    ) -> Value {
        let deadline = tokio::time::Instant::now() + Duration::from_secs(300);
        loop {
            let before = self.ok(method, path, body.clone()).await;
            let tool = self.tool(name, arguments.clone()).await;
            let after = self.ok(method, path, body.clone()).await;
            if before == after {
                assert_eq!(tool, after, "{name} must answer {method} {path}");
                return tool;
            }
            assert!(tokio::time::Instant::now() < deadline, "{name}: {after}");
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }
}

#[tokio::test(start_paused = true)]
async fn read_tools_are_listed_without_losing_any_existing_tool() {
    let scratch = Scratch::new("mcp-setup-list");
    let console = console(&scratch.0).await;
    let response = mcp::send(
        &console.app,
        mcp::request(json!({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    let tools = rpc["result"]["tools"].as_array().unwrap();
    for (name, description) in [
        ("setup_status", "Read the setup checklist, as GET /api/setup does: the session kind, its steps in order, each with its state (done, not_done or skipped), reason, what is unavailable without it and any result kept from an earlier night, the next step, the counts and the named resets. With no kind set it lists no steps and needs_kind is true."),
        ("setup_next_step", "Read the setup checklist's next step: step, as setup_status gives it; do, the tools that start its procedure; hands, true when the observer's hands are needed, then point the observer to page, the link to the console's page for it. next is null when every step is done or skipped, or no kind is set."),
        ("get_overrides", "Read the finder camera's exposure, gain and sigma, each with its recommended value, whether it is an override and, for the exposure and gain, auto_now, the value the automatic control last used; and held, what the finder camera's focus aid holds while it runs; as GET /api/overrides does."),
    ] {
        let entry = tools.iter().find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("missing {name}"));
        assert_eq!(entry["annotations"]["readOnlyHint"], true, "{name}");
        assert_eq!(entry["description"], description);
        assert_eq!(entry["outputSchema"], json!({"type": "object"}));
    }
    // All 39 names at 21d5354a, written out, plus 071's get_status.
    // Future tools may be added; a total is deliberately not asserted.
    for name in [
        "describe_axes",
        "get_axis_state",
        "goto_target",
        "goto_axis_position",
        "move_axis",
        "nudge",
        "centre",
        "set_tracking",
        "stop",
        "stop_all",
        "get_session",
        "set_target",
        "set_session",
        "search_targets",
        "get_guidance",
        "solve_frame",
        "get_pointing",
        "get_link",
        "get_imaging_camera",
        "set_imaging_camera",
        "take_imaging_frame",
        "take_preview_frame",
        "solve_imaging_frame",
        "get_focus_reading",
        "set_focus_aid",
        "get_finder_alignment",
        "set_finder_alignment",
        "get_finder_focus",
        "set_finder_focus",
        "list_calibration",
        "take_darks",
        "take_flats",
        "set_stacking",
        "get_stack",
        "set_steering",
        "start_imaging_run",
        "stop_imaging_run",
        "continue_imaging_run",
        "get_imaging_run",
        "get_status",
    ] {
        assert!(
            tools.iter().any(|tool| tool["name"] == name),
            "missing {name}"
        );
    }
}

async fn same_reads(console: &Console) -> Value {
    let setup = console
        .same("setup_status", json!({}), "GET", "/api/setup", Value::Null)
        .await;
    console
        .same(
            "get_overrides",
            json!({}),
            "GET",
            "/api/overrides",
            Value::Null,
        )
        .await;
    setup
}

fn step<'a>(setup: &'a Value, id: &str) -> &'a Value {
    setup["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

#[tokio::test(start_paused = true)]
async fn status_and_overrides_equal_the_routes_through_all_six_states() {
    let scratch = Scratch::new("mcp-setup-reads");
    let console = console(&scratch.0).await;
    assert!(console.state.imaging_runner().is_some());
    console
        .ok("POST", "/api/sim/frames", json!({"running": false}))
        .await;
    // Non-default settings make the overrides comparison meaningful too.
    console
        .ok(
            "PUT",
            "/api/session",
            json!({"camera_settings": {"exposure_ms": 500, "sigma": 5}}),
        )
        .await;
    assert_eq!(same_reads(&console).await["setup"]["needs_kind"], true);
    assert_eq!(
        console.tool("setup_next_step", json!({})).await,
        json!({"next": null})
    );

    console
        .ok("PUT", "/api/setup/kind", json!({"kind": "visual"}))
        .await;
    let before_sync = same_reads(&console).await;
    assert_eq!(step(&before_sync, "first_solve")["state"], "not_done");
    console
        .ok("POST", "/api/sim/frames", json!({"running": true}))
        .await;
    console
        .until("/api/session", |v| {
            v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
        })
        .await;
    assert_eq!(
        step(&same_reads(&console).await, "first_solve")["state"],
        "done"
    );

    console
        .ok(
            "POST",
            "/api/setup/steps/line_up",
            json!({"action": "skip"}),
        )
        .await;
    assert_eq!(
        step(&same_reads(&console).await, "line_up")["state"],
        "skipped"
    );
    console
        .ok("POST", "/api/setup/reset", json!({"what": "setup"}))
        .await;
    assert_eq!(
        step(&same_reads(&console).await, "line_up")["state"],
        "not_done"
    );
    console
        .ok("PUT", "/api/setup/kind", json!({"kind": "imaging"}))
        .await;
    assert_eq!(same_reads(&console).await["setup"]["kind"], "imaging");
}

#[tokio::test(start_paused = true)]
async fn next_step_carries_the_step_procedure_hands_and_request_host() {
    let scratch = Scratch::new("mcp-setup-next");
    let console = console(&scratch.0).await;
    console
        .ok("PUT", "/api/setup/kind", json!({"kind": "visual"}))
        .await;
    let setup = console
        .until("/api/setup", |v| v["setup"]["next"] == "finder_focus")
        .await;
    // Call immediately: 30 s of live solves will complete finder_focus.
    let result = console
        .call_at("192.0.2.5:8099", "setup_next_step", json!({}))
        .await;
    assert_ne!(result["isError"], true, "{result}");
    assert_eq!(
        result["structuredContent"],
        json!({"next": {
            "step": step(&setup, "finder_focus"), "do": ["set_finder_focus"],
            "hands": true, "page": "http://192.0.2.5:8099/tools"
        }})
    );

    // Exercise every procedure from FR-028 without live evidence overtaking it.
    let scratch = Scratch::new("mcp-setup-procedures");
    let console = self::console(&scratch.0).await;
    console
        .ok("POST", "/api/sim/frames", json!({"running": false}))
        .await;
    console
        .until("/api/session", |v| v["mount"]["connected"] == true)
        .await;
    for kind in ["visual", "imaging"] {
        console
            .ok("PUT", "/api/setup/kind", json!({"kind": kind}))
            .await;
        console
            .ok("POST", "/api/setup/reset", json!({"what": "setup"}))
            .await;
        let mut procedures = vec![
            ("equipment", vec!["set_session"], true, "/setup"),
            ("finder_focus", vec!["set_finder_focus"], true, "/tools"),
            ("first_solve", vec!["get_pointing"], false, "/"),
            ("improve_goto", vec!["start_second_sync"], false, "/setup"),
        ];
        if kind == "imaging" {
            procedures.push(("imaging_focus", vec!["set_focus_aid"], true, "/imaging"));
        }
        procedures.push(if kind == "visual" {
            ("line_up", vec!["set_aim_point"], true, "/setup")
        } else {
            ("line_up", vec!["set_finder_alignment"], true, "/tools")
        });
        if kind == "imaging" {
            procedures.push((
                "darks_flats",
                vec!["take_darks", "take_flats"],
                false,
                "/imaging",
            ));
        }
        for (id, tools, hands, path) in procedures {
            let setup = console.ok("GET", "/api/setup", Value::Null).await;
            assert_eq!(setup["setup"]["next"], id);
            assert_eq!(
                console.tool("setup_next_step", json!({})).await,
                json!({"next": {
                    "step": step(&setup, id), "do": tools, "hands": hands,
                    "page": format!("http://localhost:8080{path}")
                }})
            );
            console
                .ok(
                    "POST",
                    &format!("/api/setup/steps/{id}"),
                    json!({"action": "skip"}),
                )
                .await;
        }
        assert_eq!(
            console.tool("setup_next_step", json!({})).await,
            json!({"next": null})
        );
    }
}
