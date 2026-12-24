//! 066 US7: MCP and the observer's words carry the focus star.
//! Oracles: US7-S2's exact states and count on the simulated star rig, and
//! US7-S3's literal published words with whitespace joined. All waits use
//! paused time; no wall-clock tolerance or external camera is needed.

use std::{path::Path, sync::Arc, time::Duration};

use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver, link::Transport, samples::Samples, session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{SimNode, Simulator, Site, VirtualClock};

use crate::support::{live, mcp, Scratch};

fn star_rig(root: &Path) -> Router {
    let sim = Simulator::new(
        live::DB.clone(),
        Site::default(),
        VirtualClock::new(live::START),
    );
    sim.push_to(40.0, 0.0);
    sim.set_focus_error(3.0);
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let transport = Transport::connector(move || {
        let node = node.clone();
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
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "127.0.0.1:1", "token": "test-token"}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(root)
        .with_imaging_solver(Arc::new(SimulatedSolver::new(sim)));
    mcp::app(state, "127.0.0.1")
}

/// Every call must return the focus view in both MCP representations.
async fn focus_tool(app: &Router, name: &str, arguments: Value) -> Value {
    let response = mcp::send(app, mcp::call(name, arguments)).await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    let result = &rpc["result"];
    assert_ne!(result["isError"], true, "{result}");
    let focus = &result["structuredContent"];
    assert!(focus.is_object(), "{result}");
    assert!(focus.get("aid").is_some(), "{focus}");
    assert_eq!(
        serde_json::from_str::<Value>(result["content"][0]["text"].as_str().unwrap()).unwrap(),
        *focus,
    );
    focus.clone()
}

/// US7-S2: the first answer is starting with no star; the reading tool
/// reaches five held frames; stopping waits for the field read to end.
#[tokio::test(start_paused = true)]
async fn mcp_starts_follows_and_stops_the_focus_star() {
    let scratch = Scratch::new("mcp-focus-star");
    let app = star_rig(&scratch.0);
    let mut ready = false;
    for _ in 0..600 {
        let (status, view) = live::request(&app, "GET", "/api/imaging", json!(null)).await;
        assert_eq!(status, 200);
        if view["state"] == "ready" {
            ready = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert!(ready, "the star rig never became ready");

    let starting = focus_tool(&app, "set_focus_aid", json!({"on": true, "star": true})).await;
    assert_eq!(starting["aid"]["state"], "starting", "{starting}");
    assert!(starting["aid"].get("star").is_none(), "{starting}");

    let mut reading = Value::Null;
    for _ in 0..3000 {
        reading = focus_tool(&app, "get_focus_reading", json!({})).await;
        if reading["aid"]["star"]["held"] == 5 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert_eq!(reading["aid"]["star"]["held"], 5, "{reading}");

    let stopped = focus_tool(&app, "set_focus_aid", json!({"on": false})).await;
    assert_eq!(stopped["aid"]["ended_reason"], "done", "{stopped}");
    assert_eq!(stopped["aid"]["field"], true, "{stopped}");
}

fn joined(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// US7-S3: exact words, independent of line wrapping, in the three guides.
#[test]
fn the_readme_glossary_and_tour_name_the_focus_star_and_field_read() {
    let readme = joined(include_str!("../../README.md"));
    for words in [
        "**Start focusing** on the page follows one focus star",
        "POST /api/imaging/focus/pick",
        "the field read",
        "A preview frame taken by one client shows to every client",
    ] {
        assert!(readme.contains(words), "README is missing {words}");
    }
    let glossary = joined(include_str!("../../../../GLOSSARY.md"));
    for words in [
        "**Focus star**:",
        "**Field read**:",
        "a pass through focus on the focus aid or the focus star",
    ] {
        assert!(glossary.contains(words), "glossary is missing {words}");
    }
    let tour = joined(include_str!("../../../../docs/console-tour.md"));
    assert!(tour.contains("**Focus** follows one star"));
    for old in ["**Start focus aid**", "**Check focus**"] {
        assert!(!tour.contains(old), "tour still contains {old}");
    }
}
