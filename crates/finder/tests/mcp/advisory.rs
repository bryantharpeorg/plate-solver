//! 062 US12: FR-031 supplies exact warnings; existing refusals supply the
//! hard-guard oracle. JSON and side-effect counts are exact, with paused time.

use crate::{
    setup_tools::{console, Console},
    support::{mcp, Scratch},
    watch_links::HOST,
};
use serde_json::{json, Value};
use std::{fs, time::Duration};

const LINE_UP: &str =
    "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.";

fn warnings(steps: &[&str]) -> Value {
    json!({"started": false, "warnings": steps.iter().map(|step| {
        let words = match *step {
            "imaging_focus" => "The imaging run's focus check will pause.",
            "line_up" => LINE_UP,
            "darks_flats" => "Subs stack uncalibrated.",
            _ => panic!("unexpected step"),
        };
        json!({"step": step, "words": words, "unavailable": words})
    }).collect::<Vec<_>>()})
}

fn warned(result: &Value, steps: &[&str]) {
    assert_ne!(result["isError"], true, "{result}");
    assert_eq!(result["structuredContent"], warnings(steps));
    assert_eq!(result["content"].as_array().unwrap().len(), 1);
    assert_eq!(
        serde_json::from_str::<Value>(result["content"][0]["text"].as_str().unwrap()).unwrap(),
        warnings(steps)
    );
}

fn error(result: &Value) -> &str {
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(result["content"].as_array().unwrap().len(), 1);
    assert!(result.get("structuredContent").is_none(), "{result}");
    result["content"][0]["text"].as_str().unwrap()
}

async fn idle(console: &Console) {
    assert_eq!(
        console.tool("get_imaging_run", json!({})).await,
        json!({"run": null})
    );
    let view = console.ok("GET", "/api/session", Value::Null).await;
    assert_eq!(view["mount"]["moving"], false, "{view}");
    assert!(view.get("motion").is_none(), "{view}");
    assert!(view.get("goto").is_none(), "{view}");
    assert!(
        view["track"]["state"].as_str().is_none_or(|s| s == "off"),
        "{view}"
    );
    assert_eq!(
        console.ok("GET", "/api/activity", Value::Null).await,
        json!({"activity": []})
    );
}

async fn imaging(console: &Console) {
    console
        .ok("PUT", "/api/setup/kind", json!({"kind": "imaging"}))
        .await;
}

/// US12-S1: unmet steps warn without motion, a run, a move log or activity;
/// anyway starts immediately, while an unset kind preserves today's start.
#[tokio::test(start_paused = true)]
async fn imaging_gaps_warn_then_anyway_starts_and_no_kind_starts_as_before() {
    let scratch = Scratch::new("mcp-advisory-run");
    let mut console = console(&scratch.0).await;
    let log = scratch.0.join("calls.log");
    console.state = console.state.with_call_log(fs::File::create(&log).unwrap());
    console.app = mcp::app(console.state.clone(), "127.0.0.1");
    console.ready().await;
    imaging(&console).await;
    warned(
        &console.call_at(HOST, "start_imaging_run", json!({})).await,
        &["imaging_focus", "line_up", "darks_flats"],
    );
    idle(&console).await;
    assert_eq!(fs::read_to_string(&log).unwrap(), "");
    let run = console
        .tool("start_imaging_run", json!({"anyway": true}))
        .await;
    assert_eq!(run["run"]["state"], "slewing");
    console.ok("DELETE", "/api/imaging/run", Value::Null).await;
    console.stop().await;

    let scratch = Scratch::new("mcp-advisory-no-kind");
    let console = crate::setup_tools::console(&scratch.0).await;
    console.ready().await;
    assert_eq!(
        console.tool("start_imaging_run", json!({})).await["run"]["state"],
        "slewing"
    );
    console.ok("DELETE", "/api/imaging/run", Value::Null).await;
    console.stop().await;
}

/// US12-S2: each call a second apart, the real no-target guard keeps its words
/// with no kind, with unmet steps, and when anyway is true.
#[tokio::test(start_paused = true)]
async fn no_target_refuses_before_warnings_with_or_without_anyway() {
    let scratch = Scratch::new("mcp-advisory-target");
    let console = console(&scratch.0).await;
    console.ready().await;
    console
        .ok("PUT", "/api/session", json!({"target": null}))
        .await;
    let first = console.call_at(HOST, "start_imaging_run", json!({})).await;
    let words = error(&first);
    assert_eq!(words, "no target is selected");
    imaging(&console).await;
    for arguments in [json!({}), json!({"anyway": true})] {
        tokio::time::sleep(Duration::from_secs(1)).await;
        assert_eq!(
            error(&console.call_at(HOST, "start_imaging_run", arguments).await),
            words
        );
    }
    idle(&console).await;
}

/// US12-S3: a skip is the observer's answer, so it removes just that warning.
#[tokio::test(start_paused = true)]
async fn skipped_darks_are_not_warned() {
    let scratch = Scratch::new("mcp-advisory-skip");
    let console = console(&scratch.0).await;
    console.ready().await;
    imaging(&console).await;
    console
        .ok(
            "POST",
            "/api/setup/steps/darks_flats",
            json!({"action": "skip"}),
        )
        .await;
    warned(
        &console.call_at(HOST, "start_imaging_run", json!({})).await,
        &["imaging_focus", "line_up"],
    );
    idle(&console).await;
}

/// FR-031: GoTo and Track share the line-up warning, accept anyway, and
/// treat skipped line-up as answered. Turning Track off never warns.
#[tokio::test(start_paused = true)]
async fn goto_and_track_warn_for_line_up_and_accept_anyway_or_skip() {
    let scratch = Scratch::new("mcp-advisory-motion");
    let console = console(&scratch.0).await;
    console.ready().await;
    imaging(&console).await;
    for (name, arguments) in [
        ("goto_target", json!({})),
        ("set_tracking", json!({"on": true})),
    ] {
        warned(&console.call_at(HOST, name, arguments).await, &["line_up"]);
    }
    idle(&console).await;
    for (name, arguments) in [
        ("goto_target", json!({"anyway": true})),
        ("set_tracking", json!({"on": true, "anyway": true})),
    ] {
        tokio::time::sleep(Duration::from_secs(1)).await;
        let result = console.tool(name, arguments).await;
        assert_ne!(result["started"], false);
        console.stop().await;
    }
    console
        .ok(
            "POST",
            "/api/setup/steps/line_up",
            json!({"action": "skip"}),
        )
        .await;
    for (name, arguments) in [
        ("goto_target", json!({})),
        ("set_tracking", json!({"on": true})),
    ] {
        let result = console.tool(name, arguments).await;
        assert_ne!(result["started"], false);
        console.stop().await;
    }
    let result = console.tool("set_tracking", json!({"on": false})).await;
    assert_eq!(result["track"]["state"], "off");
    assert!(result.get("warnings").is_none());
}

/// FR-032: the shared direct-move guards and Track guard outrank warnings;
/// a warning consumes a moving slot, so the rate limit also outranks it.
#[tokio::test(start_paused = true)]
async fn motion_guards_and_rate_limit_precede_advisories() {
    let scratch = Scratch::new("mcp-advisory-guards");
    let console = console(&scratch.0).await;
    console.ready().await;
    imaging(&console).await;
    for _ in 0..2 {
        warned(
            &console.call_at(HOST, "goto_target", json!({})).await,
            &["line_up"],
        );
    }
    assert_eq!(
        error(&console.call_at(HOST, "start_imaging_run", json!({})).await),
        "the rate limit of 2 moving calls a second was reached"
    );
    tokio::time::sleep(Duration::from_secs(1)).await;
    console
        .tool(
            "move_axis",
            json!({"axis": "azimuth", "deg_per_s": 0.5, "duration_s": 30}),
        )
        .await;
    for (name, arguments, words) in [
        ("goto_target", json!({}), "the mount is already moving"),
        (
            "set_tracking",
            json!({"on": true}),
            "a direct axis move is running",
        ),
        (
            "start_imaging_run",
            json!({}),
            "a direct axis move is running",
        ),
    ] {
        tokio::time::sleep(Duration::from_secs(1)).await;
        assert_eq!(error(&console.call_at(HOST, name, arguments).await), words);
    }
    console.stop().await;
    console.ok("POST", "/api/track", json!({"on": true})).await;
    assert_eq!(
        error(&console.call_at(HOST, "goto_target", json!({})).await),
        "Track is on"
    );
    console.stop().await;
}

/// The new flag is discoverable and optional. Object tools keep their stated
/// bool error, while typed set_tracking retains the same error as its on key
/// (rmcp's native tool error, as already confirmed in setup_actions).
#[tokio::test(start_paused = true)]
async fn anyway_schema_and_validation_are_boolean() {
    let scratch = Scratch::new("mcp-advisory-arguments");
    let console = console(&scratch.0).await;
    let response = mcp::send(
        &console.app,
        mcp::request(json!({"jsonrpc": "2.0", "id": 1, "method": "tools/list"})),
    )
    .await;
    let rpc = mcp::body(response).await;
    for name in ["goto_target", "set_tracking", "start_imaging_run"] {
        let entry = rpc["result"]["tools"]
            .as_array()
            .unwrap()
            .iter()
            .find(|t| t["name"] == name)
            .unwrap();
        let schema = &entry["inputSchema"];
        assert_eq!(schema["properties"]["anyway"]["type"], "boolean");
        assert!(!schema["required"]
            .as_array()
            .is_some_and(|keys| keys.contains(&json!("anyway"))));
    }
    for name in ["goto_target", "start_imaging_run"] {
        for value in [Value::Null, json!(1), json!("true")] {
            tokio::time::sleep(Duration::from_secs(1)).await;
            assert_eq!(
                error(&console.call_at(HOST, name, json!({"anyway": value})).await),
                "anyway must be true or false"
            );
        }
    }
    let bad_on = console
        .call_at(HOST, "set_tracking", json!({"on": "true"}))
        .await;
    let bad_anyway = console
        .call_at(HOST, "set_tracking", json!({"on": true, "anyway": "true"}))
        .await;
    assert_eq!(
        error(&bad_on),
        "failed to deserialize parameters: invalid type: string \"true\", expected a boolean"
    );
    assert_eq!(bad_anyway, bad_on);
}
