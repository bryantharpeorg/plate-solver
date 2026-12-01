//! US8-S3. Oracle: the route's status and FR-019's exact tool error and
//! annotation. Paused time makes the sequential status readings identical.

use axum::{body::Body, http::Request};
use serde_json::json;

use crate::support::mcp::*;

#[tokio::test(start_paused = true)]
async fn us8_s3_status_tool_matches_route_and_rejects_arguments() {
    let local = app(state(), "127.0.0.1");
    let response = send(&local, call("get_status", json!({}))).await;
    assert_eq!(response.status(), 200);
    let result = body(response).await["result"].clone();
    assert_ne!(result["isError"], true, "{result}");

    let response = send(
        &local,
        Request::get("/api/status").body(Body::empty()).unwrap(),
    )
    .await;
    assert_eq!(response.status(), 200);
    let status = body(response).await["status"].clone();
    assert_eq!(result["structuredContent"]["status"], status);
    assert_eq!(status["summary"], "2 up · 1 to look at · 2 down");
    assert_eq!(
        status["groups"][2],
        json!({"name": "MCP", "state": "up", "rows": [
            {"key": "mcp", "name": "MCP", "state": "up", "words": "On · last call 0 s ago"}
        ]})
    );

    let response = send(&local, call("get_status", json!({"x": 1}))).await;
    assert_eq!(response.status(), 200);
    let result = body(response).await["result"].clone();
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(
        result["content"],
        json!([
            {"type": "text", "text": "get_status takes no arguments"}
        ])
    );

    let response = send(
        &local,
        request(json!({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let listing = body(response).await;
    let tool = listing["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .find(|tool| tool["name"] == "get_status")
        .expect("get_status is listed");
    assert_eq!(tool["annotations"]["readOnlyHint"], true);
}
