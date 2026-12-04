//! Oracles: the session's own pointing read before the call (60 arcseconds)
//! and the tool's refusals (exact).
use crate::support::mcp as support;

use finder::model::separation;
use serde_json::{json, Value};
use support::{sim::Rig, sim::START, *};

async fn set_tracking_here(app: &axum::Router) -> Value {
    let response = send(app, call("set_tracking", json!({"on":true,"here":true}))).await;
    assert_eq!(response.status(), 200);
    let rpc = body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    rpc["result"].clone()
}

fn place(value: &Value) -> (f64, f64) {
    (
        value["ra_deg"].as_f64().unwrap(),
        value["dec_deg"].as_f64().unwrap(),
    )
}

fn held(view: &Value) -> Value {
    let track = &view["track"];
    json!([
        track["state"],
        track["wanted"],
        track["target"],
        track["ended_reason"]
    ])
}

#[tokio::test(start_paused = true)]
async fn set_tracking_holds_here_and_refuses_a_stale_live_solve() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    rig.sync().await;
    let pointing = session(&rig.app).await["pointing"].clone();
    let (ra, dec) = place(&pointing);
    let first = set_tracking_here(&rig.app).await;
    assert_ne!(first["isError"], true, "{first}");
    let value = &first["structuredContent"];
    assert!(value.is_object(), "{first}");
    assert_eq!(value["track"]["state"], "tracking", "{first}");
    assert_eq!(value["track"]["wanted"], true, "{first}");
    assert_eq!(value["track"]["target"]["id"], "here", "{first}");
    assert_eq!(value["track"]["target"]["code"], "Place", "{first}");
    let (held_ra, held_dec) = place(&value["track"]["target"]);
    assert!(
        separation(held_ra, held_dec, ra, dec) * 3600.0 <= 60.0,
        "held {held_ra} {held_dec} against the pointing {ra} {dec}"
    );
    let before = held(&session(&rig.app).await);
    rig.controls.stop_frames();
    for _ in 0..60 {
        rig.tick().await;
    }
    let second = set_tracking_here(&rig.app).await;
    assert_eq!(second["isError"], true, "{second}");
    assert_eq!(
        second["content"],
        json!([{"type":"text","text":"the finder camera's last live solve is more than 5 s old"}])
    );
    assert_eq!(held(&session(&rig.app).await), before);
}
