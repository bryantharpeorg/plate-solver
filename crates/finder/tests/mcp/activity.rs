//! 062 US11: FR-033's exact words, ordered sequence and last-eight limit.
//! The route clock brackets each MCP action; reads, errors and page actions
//! supply independent negative controls. No wall clock or hardware is used.

use crate::{setup_tools::console, support::Scratch, watch_links::HOST};
use serde_json::{json, Value};

#[tokio::test(start_paused = true)]
async fn activity_names_m42_and_only_records_successful_mcp_changes() {
    let scratch = Scratch::new("mcp-activity");
    let console = console(&scratch.0).await;
    console.ready().await;
    console
        .ok("PUT", "/api/session", json!({"target": null}))
        .await;
    assert_eq!(
        console.ok("GET", "/api/activity", Value::Null).await,
        json!({"activity": []})
    );
    let refused = console.call_at(HOST, "start_imaging_run", json!({})).await;
    assert_eq!(refused["isError"], true);
    console.stop().await;
    let mut times = Vec::new();
    for (name, args) in [
        ("set_target", json!({"target": "M42"})),
        ("start_imaging_run", json!({})),
    ] {
        let before = console.time().await;
        console.tool(name, args).await;
        times.push((before, console.time().await));
        console.tool("get_session", json!({})).await;
    }
    console.ok("DELETE", "/api/imaging/run", Value::Null).await;
    console
        .until("/api/session", |v| v["mount"]["moving"] == false)
        .await;
    if console.ok("GET", "/api/session", Value::Null).await["track"]["state"] != "tracking" {
        console.ok("POST", "/api/track", json!({"on": true})).await;
    }
    console
        .until("/api/session", |v| v["track"]["state"] == "tracking")
        .await;
    tokio::time::sleep(std::time::Duration::from_millis(1100)).await;
    let before = console.time().await;
    console
        .tool(
            "nudge",
            json!({"direction": "up", "step": "fine", "view": "mount"}),
        )
        .await;
    times.push((before, console.time().await));
    let (_, before, after) = console.centre().await;
    times.push((before, after));
    console.stop().await;
    console.tool("take_preview_frame", json!({})).await;
    console.ok("POST", "/api/goto", Value::Null).await;
    console.stop().await;

    let view = console.ok("GET", "/api/activity", Value::Null).await;
    let entries = view["activity"].as_array().unwrap();
    assert_eq!(entries.len(), 4, "{view}");
    for (index, (tool, words, watch)) in [
        ("set_target", "An MCP client set the target to M42", None),
        (
            "start_imaging_run",
            "An MCP client started an imaging run on M42",
            Some("/imaging"),
        ),
        ("nudge", "An MCP client nudged the telescope", None),
        ("centre", "An MCP client centred M42", Some("/imaging")),
    ]
    .into_iter()
    .enumerate()
    {
        let at = entries[index]["at"].as_f64().unwrap();
        assert!((times[index].0..=times[index].1).contains(&at), "{view}");
        let mut expected = json!({"seq": index + 1, "tool": tool, "words": words, "at": at});
        if tool != "nudge" {
            expected["target"] = json!("M42");
        }
        if let Some(path) = watch {
            expected["watch"] = json!(path);
        }
        assert_eq!(entries[index], expected);
    }
    assert_eq!(
        console.tool("get_session", json!({})).await["target"]["id"],
        "NGC 1976"
    );
}

#[tokio::test(start_paused = true)]
async fn last_eight_are_oldest_first_and_the_log_is_run_only() {
    let scratch = Scratch::new("mcp-activity-window");
    let console = console(&scratch.0).await;
    for index in 0..10 {
        let target = if index % 2 == 0 {
            json!("NGC 7000")
        } else {
            Value::Null
        };
        console.tool("set_target", json!({"target": target})).await;
    }
    let view = console.ok("GET", "/api/activity", Value::Null).await;
    let entries = view["activity"].as_array().unwrap();
    assert_eq!(entries.len(), 8);
    for (index, entry) in entries.iter().enumerate() {
        assert_eq!(entry["seq"], index + 3);
        assert_eq!(entry["tool"], "set_target");
        assert_eq!(
            entry["words"],
            if index % 2 == 0 {
                "An MCP client set the target to NGC 7000"
            } else {
                "An MCP client used set_target"
            }
        );
    }
    // A new console over the same persisted observing session starts at seq 1.
    let restarted = crate::setup_tools::console(&scratch.0).await;
    assert_eq!(
        restarted.ok("GET", "/api/activity", Value::Null).await,
        json!({"activity": []})
    );
    restarted
        .tool("set_session_kind", json!({"kind": "visual"}))
        .await;
    let view = restarted.ok("GET", "/api/activity", Value::Null).await;
    assert_eq!(view["activity"][0]["seq"], 1);
    assert_eq!(
        view["activity"][0]["words"],
        "An MCP client made this a visual session"
    );
}
