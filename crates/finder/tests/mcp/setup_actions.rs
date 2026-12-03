//! 062 US10: route bodies and refusal words are independent, exact oracles.
//! The simulator supplies the eyepiece pixel; motion waits use paused time.

use crate::{
    setup_tools::{console, Console},
    support::{mcp, Scratch},
};
use serde_json::{json, Value};
use std::{
    fs,
    io::Write,
    sync::{Arc, Mutex},
    time::Duration,
};

const ACTING: [&str; 7] = [
    "set_session_kind",
    "set_setup_step",
    "reset_setup",
    "set_override",
    "clear_override",
    "set_aim_point",
    "start_second_sync",
];

fn success(result: &Value, expected: &Value) {
    assert_ne!(result["isError"], true, "{result}");
    assert_eq!(&result["structuredContent"], expected);
    assert_eq!(
        serde_json::from_str::<Value>(result["content"][0]["text"].as_str().unwrap()).unwrap(),
        *expected
    );
}

fn error(result: &Value, words: &str) {
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(result["content"][0]["text"], words);
}

async fn refused(
    console: &Console,
    name: &str,
    arguments: Value,
    method: &str,
    path: &str,
    body: Value,
) -> String {
    let (status, route) = console.route(method, path, body).await;
    assert!(status.is_client_error(), "{path}: {route}");
    let words = route["error"].as_str().unwrap();
    error(
        &console.call_at("localhost:8080", name, arguments).await,
        words,
    );
    words.to_owned()
}

#[tokio::test(start_paused = true)]
async fn acting_tools_equal_the_routes_and_preserve_their_refusals() {
    let scratch = Scratch::new("mcp-setup-actions");
    let console = console(&scratch.0).await;
    console
        .ok("PUT", "/api/setup/kind", json!({"kind":"visual"}))
        .await;
    for (name, args, method, path, body) in [
        (
            "set_session_kind",
            json!({"kind":"visual"}),
            "PUT",
            "/api/setup/kind",
            json!({"kind":"visual"}),
        ),
        (
            "set_setup_step",
            json!({"step":"line_up","action":"skip"}),
            "POST",
            "/api/setup/steps/line_up",
            json!({"action":"skip"}),
        ),
        (
            "reset_setup",
            json!({"what":"setup"}),
            "POST",
            "/api/setup/reset",
            json!({"what":"setup"}),
        ),
        (
            "set_override",
            json!({"setting":"finder_camera.sigma","value":5}),
            "PUT",
            "/api/session",
            json!({"camera_settings":{"sigma":5}}),
        ),
        (
            "clear_override",
            json!({"setting":"finder_camera.sigma"}),
            "DELETE",
            "/api/overrides/finder_camera.sigma",
            Value::Null,
        ),
    ] {
        console.same(name, args.clone(), method, path, body).await;
        let result = console.call_at("localhost:8080", name, args).await;
        success(&result, &result["structuredContent"]);
    }
    for (name, args, method, path, body) in [
        (
            "set_session_kind",
            json!({"kind":"night"}),
            "PUT",
            "/api/setup/kind",
            json!({"kind":"night"}),
        ),
        (
            "set_setup_step",
            json!({"step":"line_up","action":"keep"}),
            "POST",
            "/api/setup/steps/line_up",
            json!({"action":"keep"}),
        ),
        (
            "set_setup_step",
            json!({"step":"bogus","action":"skip"}),
            "POST",
            "/api/setup/steps/bogus",
            json!({"action":"skip"}),
        ),
        (
            "reset_setup",
            json!({"what":"night"}),
            "POST",
            "/api/setup/reset",
            json!({"what":"night"}),
        ),
        (
            "set_override",
            json!({"setting":"finder_camera.exposure_ms","value":"fast"}),
            "PUT",
            "/api/session",
            json!({"camera_settings":{"exposure_ms":"fast"}}),
        ),
        (
            "clear_override",
            json!({"setting":"finder_camera.focus"}),
            "DELETE",
            "/api/overrides/finder_camera.focus",
            Value::Null,
        ),
    ] {
        refused(&console, name, args, method, path, body).await;
    }
    // Setting an unknown override has the same vocabulary as clearing it.
    refused(
        &console,
        "set_override",
        json!({"setting":"finder_camera.focus","value":5}),
        "DELETE",
        "/api/overrides/finder_camera.focus",
        Value::Null,
    )
    .await;
    // The operator confirmed that typed tools keep rmcp's native tool errors,
    // just as today's typed tools do, for missing or ill-typed arguments.
    for (name, args, words) in [
        (
            "set_setup_step",
            json!({"step":"line_up"}),
            "missing field `action`",
        ),
        (
            "set_override",
            json!({"setting":3,"value":5}),
            "invalid type",
        ),
        ("clear_override", json!({}), "missing field `setting`"),
    ] {
        let result = console.call_at("localhost:8080", name, args).await;
        assert_eq!(result["isError"], true, "{result}");
        assert!(result["content"][0]["text"]
            .as_str()
            .unwrap()
            .contains(words));
    }
    let listing = mcp::body(
        mcp::send(
            &console.app,
            mcp::request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
        )
        .await,
    )
    .await;
    let tools = listing["result"]["tools"].as_array().unwrap();
    for name in ACTING {
        let tool = tools
            .iter()
            .find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("missing {name}"));
        assert_ne!(tool["annotations"]["readOnlyHint"], true, "{name}");
        assert_eq!(tool["outputSchema"], json!({"type":"object"}));
    }
    let tap = tools
        .iter()
        .find(|tool| tool["name"] == "set_aim_point")
        .unwrap();
    let description = tap["description"].as_str().unwrap();
    assert!(description.contains("a pixel of the finder camera's frame"));
    assert!(description.contains("whose preview the console still holds"));
}

#[tokio::test(start_paused = true)]
async fn aim_tap_equals_the_route_using_a_held_finder_camera_preview() {
    let scratch = Scratch::new("mcp-setup-aim");
    let console = console(&scratch.0).await;
    console
        .ok("PUT", "/api/setup/kind", json!({"kind":"visual"}))
        .await;
    let live = console.state.live().unwrap();
    let pointing = console
        .until("/api/session", |v| {
            v["pointing"]["frame_id"]
                .as_u64()
                .is_some_and(|id| live.preview(id).is_some())
        })
        .await;
    let frame_id = pointing["pointing"]["frame_id"].as_u64().unwrap();
    let preview = live.preview(frame_id).unwrap();
    let (x, y) = console.state.simulator().unwrap().optics().eyepiece_px;
    let star = preview
        .centroids
        .iter()
        .min_by(|a, b| {
            (a.x - x)
                .hypot(a.y - y)
                .total_cmp(&(b.x - x).hypot(b.y - y))
        })
        .unwrap();
    let tap = json!({"frame_id":frame_id,"x":star.x,"y":star.y});
    let route = console
        .same(
            "set_aim_point",
            tap.clone(),
            "POST",
            "/api/aim",
            tap.clone(),
        )
        .await;
    assert_eq!(route["aim"]["x"], star.x);
    assert_eq!(route["aim"]["y"], star.y);
    let result = console
        .call_at("localhost:8080", "set_aim_point", tap)
        .await;
    success(&result, &result["structuredContent"]);
    let tap = json!({"frame_id":u64::MAX,"x":star.x,"y":star.y});
    refused(
        &console,
        "set_aim_point",
        tap.clone(),
        "POST",
        "/api/aim",
        tap,
    )
    .await;
}

#[derive(Clone, Default)]
struct Log(Arc<Mutex<Vec<u8>>>);
impl Write for Log {
    fn write(&mut self, bytes: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(bytes);
        Ok(bytes.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

#[tokio::test(start_paused = true)]
async fn second_sync_keeps_the_guards_route_answer_and_exact_call_log() {
    let scratch = Scratch::new("mcp-setup-second-sync");
    let mut console = console(&scratch.0).await;
    let log = Log::default();
    console.app = mcp::app(
        console.state.clone().with_call_log(log.clone()),
        "127.0.0.1",
    );
    console
        .ok("POST", "/api/sim/frames", json!({"running":false}))
        .await;
    console
        .ok("PUT", "/api/setup/kind", json!({"kind":"visual"}))
        .await;
    console
        .until("/api/session", |v| v["mount"]["connected"] == true)
        .await;
    let before = console.ok("GET", "/api/session", Value::Null).await;
    assert_eq!(before["model"]["syncs"].as_u64().unwrap_or(0), 0);
    let first = refused(
        &console,
        "start_second_sync",
        json!({}),
        "POST",
        "/api/model/second-sync",
        json!({}),
    )
    .await;
    console
        .ok("POST", "/api/sim/frames", json!({"running":true}))
        .await;
    console
        .until("/api/session", |v| {
            v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
        })
        .await;
    tokio::time::sleep(Duration::from_millis(1100)).await;
    let moving = console
        .call_at(
            "localhost:8080",
            "move_axis",
            json!({"axis":"azimuth","deg_per_s":0.5,"duration_s":10}),
        )
        .await;
    success(&moving, &json!({"started":true}));
    console
        .until("/api/session", |v| v["axis_move"]["state"] == "moving")
        .await;
    tokio::time::sleep(Duration::from_millis(1100)).await;
    error(
        &console
            .call_at("localhost:8080", "start_second_sync", json!({}))
            .await,
        "the mount is already moving",
    );
    console
        .until("/api/session", |v| v["axis_move"]["state"] != "moving")
        .await;
    tokio::time::sleep(Duration::from_millis(1100)).await;
    let result = console
        .call_at("localhost:8080", "start_second_sync", json!({}))
        .await;
    success(&result, &json!({"started":true}));
    let view = console.ok("GET", "/api/session", Value::Null).await;
    assert_eq!(view["motion"]["by"], "mcp");
    assert_eq!(view["motion"]["tool"], "second_sync");
    console.ok("POST", "/api/stop", json!({})).await;
    console
        .until("/api/session", |v| v.get("motion").is_none())
        .await;
    let route = console
        .ok("POST", "/api/model/second-sync", json!({}))
        .await;
    assert_eq!(result["structuredContent"], route);
    console.ok("POST", "/api/stop", json!({})).await;
    let text = String::from_utf8(log.0.lock().unwrap().clone()).unwrap();
    let lines: Vec<_> = text
        .lines()
        .filter(|line| line.starts_with("mcp start_second_sync "))
        .collect();
    assert_eq!(
        lines,
        [
            format!("mcp start_second_sync {{}} -> error: {first}"),
            "mcp start_second_sync {} -> error: the mount is already moving".to_owned(),
            "mcp start_second_sync {} -> {\"started\":true}".to_owned(),
        ]
    );
}

#[test]
fn readme_lists_the_ten_setup_tools_after_planets_and_before_wsl() {
    let readme = fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    let planets = readme.find("A planet is a target by its name:").unwrap();
    let tools = readme
        .find("The setup checklist has ten tools:\n")
        .expect("the setup tools have their own paragraph");
    let wsl = readme.find("### MCP under WSL2").unwrap();
    assert!(planets < tools && tools < wsl);
    for name in ["setup_status", "setup_next_step", "get_overrides"]
        .into_iter()
        .chain(ACTING)
    {
        assert!(
            readme[tools..wsl].contains(&format!("\n- `{name}`")),
            "missing {name}"
        );
    }
}
