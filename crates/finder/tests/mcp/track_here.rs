//! Oracle: the live pointing read before the call (60 arcseconds), and the
//! exact MCP result/refusal contract. The injected console clock is paused.
use crate::support::mcp::{
    body, call, send, session,
    sim::{Rig, START},
};
use finder::model::separation;
use serde_json::{json, Value};

async fn here(rig: &Rig) -> Value {
    let response = send(
        &rig.app,
        call("set_tracking", json!({"on":true,"here":true})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let rpc = body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    rpc["result"].clone()
}

fn track_identity(view: &Value) -> Value {
    let track = &view["track"];
    json!({"state":track["state"], "wanted":track["wanted"],
        "target":track["target"], "ended_reason":track["ended_reason"]})
}

#[tokio::test(start_paused = true)]
async fn set_tracking_here_holds_the_live_pointing_and_a_stale_refusal_preserves_it() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    rig.sync().await;
    let pointing = session(&rig.app).await["pointing"].clone();
    let first = here(&rig).await;
    assert_ne!(first["isError"], true, "{first}");
    let view = &first["structuredContent"];
    assert!(view.is_object(), "{first}");
    assert_eq!(
        serde_json::from_str::<Value>(first["content"][0]["text"].as_str().unwrap()).unwrap(),
        *view
    );
    assert_eq!(view["track"]["state"], "tracking", "{view}");
    assert_eq!(view["track"]["wanted"], true);
    let target = &view["track"]["target"];
    assert_eq!(target["id"], "here");
    assert_eq!(target["code"], "Place");
    assert!(
        separation(
            target["ra_deg"].as_f64().unwrap(),
            target["dec_deg"].as_f64().unwrap(),
            pointing["ra_deg"].as_f64().unwrap(),
            pointing["dec_deg"].as_f64().unwrap()
        ) * 3600.0
            <= 60.0
    );
    rig.controls.stop_frames();
    for _ in 0..60 {
        rig.tick().await;
    }
    let before = session(&rig.app).await;
    assert_eq!(before["track"]["state"], "tracking");
    let stale = here(&rig).await;
    assert_eq!(stale["isError"], true, "{stale}");
    assert_eq!(
        stale["content"],
        json!([{"type":"text","text":"the finder camera's last live solve is more than 5 s old"}])
    );
    assert_eq!(
        track_identity(&session(&rig.app).await),
        track_identity(&before)
    );
}
