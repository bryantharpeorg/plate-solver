//! 062 US16: route bodies/refusals and the tapped preview's centroid are exact
//! oracles; simulator truth supplies the eyepiece pixel. All waits use paused time.

use crate::{
    setup_tools::{console, Console},
    support::{mcp, Scratch},
};
use axum::Router;
use serde_json::{json, Value};
use std::time::Duration;

const TOOLS: [&str; 7] = [
    "sim_get_telescope",
    "sim_push_telescope",
    "sim_set_finder_focus",
    "sim_set_imaging_focus",
    "sim_turn_ring_screws",
    "sim_set_light_path",
    "sim_power_cycle_mount",
];

async fn listing(app: &Router) -> Value {
    let response = mcp::send(
        app,
        mcp::request(json!({"jsonrpc":"2.0", "id":1, "method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    mcp::body(response).await["result"]["tools"].clone()
}

#[tokio::test(start_paused = true)]
async fn hands_are_listed_and_callable_only_under_simulation() {
    let real = mcp::app(mcp::state(), "127.0.0.1");
    let tools = listing(&real).await;
    assert!(tools
        .as_array()
        .unwrap()
        .iter()
        .all(|tool| !tool["name"].as_str().unwrap().starts_with("sim_")));
    for name in TOOLS {
        let response = mcp::send(&real, mcp::call(name, json!({}))).await;
        let rpc = mcp::body(response).await;
        assert_eq!(rpc["error"]["code"], -32602, "{name}: {rpc}");
        assert!(rpc.get("result").is_none(), "{rpc}");
    }

    let scratch = Scratch::new("mcp-sim-list");
    let console = console(&scratch.0).await;
    let tools = listing(&console.app).await;
    for name in TOOLS {
        let tool = tools
            .as_array()
            .unwrap()
            .iter()
            .find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("missing {name}"));
        assert_eq!(tool["outputSchema"], json!({"type":"object"}));
        assert!(tool["inputSchema"]["properties"]
            .get("limit_move")
            .is_none());
        assert_eq!(
            tool["annotations"]["readOnlyHint"] == true,
            name == "sim_get_telescope"
        );
    }
    assert!(console.tool("sim_get_telescope", json!({})).await["eyepiece"].is_object());
}

#[tokio::test(start_paused = true)]
async fn hands_answer_the_routes_and_their_refusals_word_for_word() {
    let scratch = Scratch::new("mcp-sim-routes");
    let console = console(&scratch.0).await;
    for (name, path, args) in [
        (
            "sim_set_finder_focus",
            "/api/sim/finder-focus",
            json!({"focus_error":3}),
        ),
        (
            "sim_set_imaging_focus",
            "/api/sim/focus",
            json!({"focus_error":-4}),
        ),
        (
            "sim_turn_ring_screws",
            "/api/sim/ring-screws",
            json!({"eyepiece_px":{"x":700,"y":420}}),
        ),
        (
            "sim_set_light_path",
            "/api/sim/light-path",
            json!({"cover":true,"flat_panel":null}),
        ),
        (
            "sim_set_light_path",
            "/api/sim/light-path",
            json!({"cover":false,"flat_panel":{"electrons_per_s":20000,"colour":[1,1,1]}}),
        ),
    ] {
        console.same(name, args.clone(), "POST", path, args).await;
    }
    // Direction JSON contains time-dependent RA: take the route oracle and
    // tool response without advancing the paused clock between them.
    let push = json!({"alt_deg":45,"az_deg":180});
    let expected = console.ok("POST", "/api/sim/telescope", push.clone()).await;
    assert_eq!(console.tool("sim_push_telescope", push).await, expected);
    assert_eq!(
        console.tool("sim_get_telescope", json!({})).await,
        console.ok("GET", "/api/sim/telescope", Value::Null).await
    );
    console
        .until("/api/session", |v| v["mount"]["connected"] == true)
        .await;
    assert_eq!(
        console.tool("sim_power_cycle_mount", json!({})).await,
        console
            .ok("POST", "/api/sim/mount/power-cycle", json!({}))
            .await
    );

    for (name, path, args) in [
        (
            "sim_push_telescope",
            "/api/sim/telescope",
            json!({"alt_deg":91,"az_deg":0}),
        ),
        (
            "sim_push_telescope",
            "/api/sim/telescope",
            json!({"eyepiece_on_star":false}),
        ),
        (
            "sim_push_telescope",
            "/api/sim/telescope",
            json!({"turn_deg":1}),
        ),
        (
            "sim_set_finder_focus",
            "/api/sim/finder-focus",
            json!({"focus_error":101}),
        ),
        (
            "sim_set_imaging_focus",
            "/api/sim/focus",
            json!({"focus_error":-101}),
        ),
        (
            "sim_set_imaging_focus",
            "/api/sim/focus",
            json!({"focus_error":"soft"}),
        ),
        (
            "sim_turn_ring_screws",
            "/api/sim/ring-screws",
            json!({"eyepiece_px":{"x":700}}),
        ),
        (
            "sim_set_light_path",
            "/api/sim/light-path",
            json!({"cover":false,"flat_panel":{"electrons_per_s":-1,"colour":[1,1,1]}}),
        ),
        (
            "sim_set_light_path",
            "/api/sim/light-path",
            json!({"cover":"yes"}),
        ),
    ] {
        let (status, route) = console.route("POST", path, args.clone()).await;
        assert_eq!(status, 400, "{route}");
        let result = console.call_at("localhost:8080", name, args).await;
        assert_eq!(result["isError"], true, "{result}");
        assert_eq!(result["content"][0]["text"], route["error"], "{name}");
    }
}

async fn until_tool(console: &Console, name: &str, check: impl Fn(&Value) -> bool) -> Value {
    let deadline = tokio::time::Instant::now() + Duration::from_secs(300);
    loop {
        let value = console.tool(name, json!({})).await;
        if check(&value) {
            return value;
        }
        assert!(tokio::time::Instant::now() < deadline, "{name}: {value}");
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

#[tokio::test(start_paused = true)]
async fn mcp_client_alone_walks_the_visual_checklist_to_every_step_done() {
    let scratch = Scratch::new("mcp-sim-walk");
    let console = console(&scratch.0).await;
    // Every observer interaction, including checklist reads, goes through MCP.
    console
        .tool(
            "sim_turn_ring_screws",
            json!({"eyepiece_px":{"x":1300,"y":100}}),
        )
        .await;
    console
        .tool(
            "sim_set_light_path",
            json!({"cover":false,"flat_panel":null}),
        )
        .await;
    console
        .tool("sim_set_finder_focus", json!({"focus_error":0}))
        .await;
    console
        .tool("set_session_kind", json!({"kind":"visual"}))
        .await;
    until_tool(&console, "setup_status", |v| {
        v["setup"]["next"] == "finder_focus"
    })
    .await;
    assert_eq!(
        console.tool("setup_next_step", json!({})).await["next"]["do"],
        json!(["set_finder_focus"])
    );
    console.tool("set_finder_focus", json!({"on":true})).await;
    until_tool(&console, "get_finder_focus", |v| {
        v["focus"]["readings"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    console.tool("set_finder_focus", json!({"on":false})).await;
    let before = console.tool("get_pointing", json!({})).await;
    let before_id = before["pointing"]["frame_id"].as_u64().unwrap();
    console
        .tool("sim_push_telescope", json!({"eyepiece_on_star":true}))
        .await;
    console
        .tool(
            "sim_turn_ring_screws",
            json!({"eyepiece_px":{"x":700,"y":420}}),
        )
        .await;
    // A tap uses the new pointing's frame, retrying only the documented
    // preview race. The centred star drifts from the eyepiece pixel while the
    // preview arrives; that preview's centroid is the exact aim-point oracle.
    let deadline = tokio::time::Instant::now() + Duration::from_secs(300);
    loop {
        let pointing = console.tool("get_pointing", json!({})).await;
        if let Some(id) = pointing["pointing"]["frame_id"]
            .as_u64()
            .filter(|id| *id > before_id)
        {
            let result = console
                .call_at(
                    "localhost:8080",
                    "set_aim_point",
                    json!({"frame_id":id,"x":700,"y":420}),
                )
                .await;
            if result["isError"] != true {
                let aim = &result["structuredContent"]["aim"];
                let preview = console.state.live().unwrap().preview(id).unwrap();
                let star = preview
                    .centroids
                    .iter()
                    .min_by(|a, b| {
                        (a.x - 700.0)
                            .hypot(a.y - 420.0)
                            .total_cmp(&(b.x - 700.0).hypot(b.y - 420.0))
                    })
                    .unwrap();
                assert_eq!(aim["x"], star.x);
                assert_eq!(aim["y"], star.y);
                break;
            }
            assert_eq!(
                result["content"][0]["text"], "the console no longer holds that frame",
                "{result}"
            );
        }
        assert!(tokio::time::Instant::now() < deadline, "{pointing}");
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    until_tool(&console, "setup_status", |v| {
        v["setup"]["steps"]
            .as_array()
            .unwrap()
            .iter()
            .find(|s| s["id"] == "first_solve")
            .unwrap()["state"]
            == "done"
    })
    .await;
    assert_eq!(
        console.tool("start_second_sync", json!({})).await,
        json!({"started":true})
    );
    let done = until_tool(&console, "setup_status", |v| v["setup"]["next"].is_null()).await;
    let steps = done["setup"]["steps"].as_array().unwrap();
    assert_eq!(
        steps
            .iter()
            .map(|s| s["id"].as_str().unwrap())
            .collect::<Vec<_>>(),
        [
            "equipment",
            "finder_focus",
            "first_solve",
            "improve_goto",
            "line_up"
        ]
    );
    assert!(steps.iter().all(|s| s["state"] == "done"), "{done}");
    assert_eq!(done["setup"]["counts"], json!({"done":5,"of":5}));
    assert_eq!(
        console.tool("setup_next_step", json!({})).await,
        json!({"next":null})
    );
}
