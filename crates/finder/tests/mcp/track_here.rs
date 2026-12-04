//! US2-S5 oracle: the MCP rig's own session pointing before the call, the
//! tool's structured result and error result, and the session's Track after a
//! refusal; angular acceptance is 60 arcseconds.
use crate::support::mcp as support;

use axum::Router;
use finder::model::separation;
use serde_json::{json, Value};
use support::{
    sim::{Rig, START},
    *,
};

async fn tool(app: &Router, name: &str, args: Value) -> Value {
    let response = send(app, call(name, args)).await;
    assert_eq!(response.status(), 200);
    let rpc = body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    let result = rpc["result"].clone();
    assert!(!result.to_string().contains("test-token"));
    result
}
fn success(result: &Value) -> &Value {
    assert_ne!(result["isError"], true, "{result}");
    let value = &result["structuredContent"];
    assert!(value.is_object(), "{result}");
    assert_eq!(
        serde_json::from_str::<Value>(result["content"][0]["text"].as_str().unwrap()).unwrap(),
        *value
    );
    value
}
fn refused(result: Value, reason: &str) {
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(result["content"], json!([{"type":"text","text":reason}]));
}

#[tokio::test(start_paused = true)]
async fn set_tracking_here_holds_the_camera_place_and_refuses_a_stale_solve() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    rig.sync().await;
    let before = support::session(&rig.app).await;
    let pointing = before["pointing"].clone();
    assert_eq!(pointing["source"], "live", "{before}");
    let (ra, dec) = (
        pointing["ra_deg"].as_f64().unwrap(),
        pointing["dec_deg"].as_f64().unwrap(),
    );
    let result = tool(&rig.app, "set_tracking", json!({"on":true,"here":true})).await;
    let value = success(&result);
    assert_eq!(value["track"]["state"], "tracking", "{value}");
    assert_eq!(value["track"]["wanted"], true, "{value}");
    assert_eq!(value["track"]["target"]["id"], "here", "{value}");
    assert_eq!(value["track"]["target"]["code"], "Place", "{value}");
    let held = (
        value["track"]["target"]["ra_deg"].as_f64().unwrap(),
        value["track"]["target"]["dec_deg"].as_f64().unwrap(),
    );
    assert!(
        separation(ra, dec, held.0, held.1) * 3600.0 <= 60.0,
        "the held place {held:?} is not the pointing's {ra} {dec}"
    );
    let track = value["track"].clone();
    rig.controls.stop_frames();
    for _ in 0..60 {
        rig.tick().await;
    }
    let result = tool(&rig.app, "set_tracking", json!({"on":true,"here":true})).await;
    refused(
        result,
        "the finder camera's last live solve is more than 5 s old",
    );
    let after = support::session(&rig.app).await;
    assert_eq!(after["track"]["state"], track["state"], "{after}");
    assert_eq!(after["track"]["wanted"], track["wanted"], "{after}");
    assert_eq!(after["track"]["target"], track["target"], "{after}");
    assert_eq!(
        after["track"]["ended_reason"], track["ended_reason"],
        "{after}"
    );
}
