//! US4-S3. Oracle: FR-008's door events and exact MCP row. Paused tokio
//! time supplies elapsed seconds independently of the console's wall clock.

use std::time::Duration;

use axum::{body::Body, http::Request, Router};
use finder::mcp::McpConfig;
use serde_json::{json, Value};

use crate::support::{mcp::*, pairing};

async fn status(app: &Router) -> Value {
    let response = send(
        app,
        Request::get("/api/status")
            .header("host", "localhost:8080")
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(response.status(), 200);
    body(response).await["status"].clone()
}

fn row(view: &Value, key: &str) -> Value {
    view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|group| group["rows"].as_array().unwrap())
        .find(|row| row["key"] == key)
        .unwrap()
        .clone()
}

fn refused() -> Value {
    json!({"key": "mcp", "name": "MCP", "state": "look",
        "words": "On · refused a request 0 s ago", "short": "refused"})
}

#[tokio::test(start_paused = true)]
async fn us4_s3_door_refusals_calls_elapsed_time_off_and_list() {
    let state = state();
    let local = app(state.clone(), "127.0.0.1");
    let public = app(state, "203.0.113.7");
    assert_eq!(
        send(&public, call("get_session", json!({}))).await.status(),
        403
    );
    assert_eq!(row(&status(&local).await, "mcp"), refused());

    let response = send(&local, call("get_session", json!({}))).await;
    assert_eq!(response.status(), 200);
    assert!(body(response).await["result"]["structuredContent"].is_object());
    assert_eq!(
        row(&status(&local).await, "mcp"),
        json!({
            "key": "mcp", "name": "MCP", "state": "up", "words": "On · last call 0 s ago"
        })
    );
    tokio::time::advance(Duration::from_secs(75)).await;
    let view = status(&local).await;
    assert_eq!(row(&view, "mcp")["words"], "On · last call 1 min ago");
    assert_eq!(
        row(&view, "console")["words"],
        format!("Up 1 min · version {}", env!("CARGO_PKG_VERSION"))
    );

    let off = app(
        crate::support::mcp::state().with_mcp(McpConfig {
            enabled: false,
            ..Default::default()
        }),
        "127.0.0.1",
    );
    assert_eq!(
        row(&status(&off).await, "mcp"),
        json!({
            "key": "mcp", "name": "MCP", "state": "up", "words": "Off"
        })
    );

    let fresh = app(crate::support::mcp::state(), "127.0.0.1");
    assert_eq!(
        send(
            &fresh,
            request(json!({"jsonrpc": "2.0", "id": 1, "method": "tools/list"}))
        )
        .await
        .status(),
        200
    );
    assert_eq!(
        row(&status(&fresh).await, "mcp")["words"],
        "On · no call yet"
    );
}

#[tokio::test(start_paused = true)]
async fn status_notes_origin_and_pairing_refusals_before_any_tool_runs() {
    let state = pairing::gated(pairing::clock());
    let local = app(state.clone(), "127.0.0.1");
    let phone = app(state, pairing::PHONE);
    let mut foreign = call("get_session", json!({}));
    foreign
        .headers_mut()
        .insert("origin", "http://elsewhere.example".parse().unwrap());
    assert_eq!(send(&local, foreign).await.status(), 403);
    assert_eq!(row(&status(&local).await, "mcp"), refused());

    // Advance before each refusal so a missing event cannot reuse the old timestamp.
    tokio::time::advance(Duration::from_secs(2)).await;
    assert_eq!(
        send(&phone, call("get_session", json!({}))).await.status(),
        401
    );
    assert_eq!(row(&status(&local).await, "mcp"), refused());
    for _ in 0..10 {
        let mut wrong = call("get_session", json!({}));
        wrong
            .headers_mut()
            .insert("authorization", "Bearer NOPE-NOPE".parse().unwrap());
        assert_eq!(send(&phone, wrong).await.status(), 401);
    }
    tokio::time::advance(Duration::from_secs(2)).await;
    let mut limited = call("get_session", json!({}));
    limited.headers_mut().insert(
        "authorization",
        format!("Bearer {}", pairing::TOKEN).parse().unwrap(),
    );
    assert_eq!(send(&phone, limited).await.status(), 429);
    assert_eq!(row(&status(&local).await, "mcp"), refused());
}

#[tokio::test(start_paused = true)]
async fn status_counts_admitted_tool_messages_even_when_the_sdk_rejects_them() {
    let local = app(state(), "127.0.0.1");
    // The door sees the whole batch before the SDK refuses it.
    let response = send(
        &local,
        request(json!([
            {"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "not_a_tool"}}
        ])),
    )
    .await;
    // Same SDK refusal as endpoint::sdk_owns_accept_content_type_and_batch_refusals.
    assert_eq!(response.status(), 415);
    assert_eq!(
        row(&status(&local).await, "mcp")["words"],
        "On · last call 0 s ago"
    );

    // A refusal is noted even for a request without a tool message.
    tokio::time::advance(Duration::from_secs(2)).await;
    let mut foreign = request(json!({"jsonrpc": "2.0", "id": 3, "method": "tools/list"}));
    foreign
        .headers_mut()
        .insert("host", "elsewhere.example".parse().unwrap());
    assert_eq!(send(&local, foreign).await.status(), 403);
    assert_eq!(row(&status(&local).await, "mcp"), refused());

    // The 413 happens before origin or peer checks and leaves both events alone.
    tokio::time::advance(Duration::from_secs(2)).await;
    let mut oversized = request(json!({}));
    oversized.headers_mut().remove("host");
    *oversized.body_mut() = Body::from(vec![b' '; finder::mcp::BODY_LIMIT + 1]);
    assert_eq!(send(&local, oversized).await.status(), 413);
    assert_eq!(
        row(&status(&local).await, "mcp")["words"],
        "On · refused a request 2 s ago"
    );
}
