//! 074 US2: run-only noise multiple through the page routes and MCP.
//! Oracles: literal range/refusal contract, the median of twenty 2″ distances,
//! M42's catalogue place and the simulator's imaging truth. Paused external time.
use super::centre::{m42, Rig, FINDER_ARCSEC_PER_PX};
use crate::support::mcp;
use finder::session::Aim;
use serde_json::{json, Value};

async fn aim_off(rig: &Rig, arcsec: f64) {
    let (x, y) = rig.sim.optics().eyepiece_px;
    let angle = 30.0_f64.to_radians();
    rig.state
        .session()
        .set_aim(
            Some(Aim {
                x: x + arcsec * angle.cos() / FINDER_ARCSEC_PER_PX,
                y: y + arcsec * angle.sin() / FINDER_ARCSEC_PER_PX,
            }),
            rig.now(),
        )
        .unwrap();
    rig.track_on().await;
    rig.sleep(60.0).await;
}

async fn alternating_pointings(rig: &Rig) {
    let tracker = rig.state.session().tracker().unwrap();
    for n in 0..21 {
        tracker.pointing(if n % 2 == 0 { 1.0 } else { -1.0 }, 0.0);
        rig.sleep(2.0).await;
    }
    assert!(
        (tracker.state().dead_zone_arcsec - 2.4022448).abs() <= 1e-6,
        "{:?}",
        tracker.state()
    );
}

// S7: a live edit reaches this Track and one started later. The median noise
// is 1.2011224″, so multiple 2 gives 2.4022448″, tolerance 1e-6″.
#[tokio::test(start_paused = true)]
async fn route_multiple_reaches_running_and_later_trackers() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 0.0).await;
    rig.sim.stop_frames();
    rig.sleep(61.0).await;
    let answer = rig
        .call("PUT", "/api/session", json!({"dead_zone":2}))
        .await;
    assert_eq!(answer["dead_zone"].as_f64(), Some(2.0));
    alternating_pointings(&rig).await;
    rig.sim.start_frames();
    rig.sleep(2.0).await;
    rig.call("POST", "/api/track", json!({"on":false})).await;
    rig.track_on().await;
    rig.sim.stop_frames();
    rig.sleep(61.0).await;
    alternating_pointings(&rig).await;
}

async fn set_session(rig: &Rig, edit: Value) -> Value {
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let response = mcp::send(&app, mcp::call("set_session", edit)).await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    rpc["result"].clone()
}

// S8: both transports refuse out-of-range numbers with exact words, leaving
// the default absent and all edited values unchanged; 4 is a positive control.
#[tokio::test(start_paused = true)]
async fn multiple_range_is_atomic_through_mcp_and_routes() {
    let rig = Rig::new(17.0).await;
    let reason = "dead_zone must be a number from 1 to 10";
    for multiple in [0.5, 11.0] {
        let min = rig.get("/api/session").await["min_alt_deg"].clone();
        let result = set_session(&rig, json!({"dead_zone":multiple, "min_alt_deg":20})).await;
        assert_eq!(result["isError"], true, "{result}");
        assert_eq!(result["content"], json!([{"type":"text", "text":reason}]));
        let after = rig.get("/api/session").await;
        assert!(after.get("dead_zone").is_none());
        assert_eq!(after["min_alt_deg"], min);
    }
    let (status, answer) =
        super::nudge::write(&rig.app, "PUT", "/api/session", json!({"dead_zone":11})).await;
    assert_eq!(status, 400);
    assert_eq!(answer["error"], reason);
    assert!(rig.get("/api/session").await.get("dead_zone").is_none());
    let result = set_session(&rig, json!({"dead_zone":4})).await;
    assert_ne!(result["isError"], true, "{result}");
    assert_eq!(result["structuredContent"]["dead_zone"].as_f64(), Some(4.0));

    // Range endpoints are accepted; explicitly returning to 3 removes the key.
    for multiple in [1.0, 10.0, 3.0] {
        let answer = rig
            .call("PUT", "/api/session", json!({"dead_zone":multiple}))
            .await;
        if multiple == 3.0 {
            assert!(answer.get("dead_zone").is_none());
        } else {
            assert_eq!(answer["dead_zone"].as_f64(), Some(multiple));
        }
    }

    // The multiple is run-only: neither the state file nor a loaded session
    // carries it, even though a non-default edit is visible before reload.
    let scratch = crate::support::Scratch::new("dead-zone");
    let path = scratch.0.join("session.json");
    let session = finder::session::Session::with_state_file(&path).unwrap();
    let view = session
        .edit(
            serde_json::from_value(json!({"dead_zone":4})).unwrap(),
            rig.now(),
        )
        .unwrap();
    assert_eq!(view.dead_zone, Some(4.0));
    let stored: Value = serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
    assert!(stored.get("dead_zone").is_none());
    let loaded = finder::session::Session::with_state_file(&path).unwrap();
    assert_eq!(loaded.snapshot(rig.now()).dead_zone, None);
}

// Own haversine, independent of the tracker's tangent-plane calculations.
fn distance(a: (f64, f64), b: (f64, f64)) -> f64 {
    let (ra1, dec1) = (a.0.to_radians(), a.1.to_radians());
    let (ra2, dec2) = (b.0.to_radians(), b.1.to_radians());
    let h = ((dec2 - dec1) / 2.0).sin().powi(2)
        + dec1.cos() * dec2.cos() * ((ra2 - ra1) / 2.0).sin().powi(2);
    2.0 * h.sqrt().min(1.0).asin().to_degrees() * 3600.0
}

// S9: an applied 240″ aim change must not look like camera noise. At 45 s,
// session pointing <=5″ and true imaging centre <=25″ from the catalogue.
#[tokio::test(start_paused = true)]
async fn changed_aim_does_not_inflate_the_noise_and_stop_centring() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 240.0).await;
    rig.solve().await;
    rig.sleep(45.0).await;
    let session = rig.get("/api/session").await;
    let pointing = &session["pointing"];
    let off = distance(
        (
            pointing["ra_deg"].as_f64().unwrap(),
            pointing["dec_deg"].as_f64().unwrap(),
        ),
        m42(),
    );
    assert!(off <= 5.0, "pointing {off} arcsec off M42: {session}");
    let truth = rig.sim.imaging_truth();
    let off = distance((truth.ra_deg, truth.dec_deg), m42());
    assert!(off <= 25.0, "imaging centre {off} arcsec off M42");
}

// S10: the owner's precise documentation words, with only wrapping normalized.
#[test]
fn docs_describe_noise_floor_and_session_multiple() {
    let readme = include_str!("../../README.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for words in [
        "three times the finder camera's frame-to-frame noise",
        "never under two counts of the mount's coarser axis",
        "dead_zone",
    ] {
        assert!(readme.contains(words), "README lacks {words}");
    }
}
