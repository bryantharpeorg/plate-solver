//! Oracles: spec US1's literal words and timing bounds, the node's refusal,
//! and the simulator's true place against M42's catalog place (60 arcseconds).
//! All session reads are 100 ms apart on the externally paused tokio clock.
use crate::support::{
    faults::Rig,
    live::request,
    mcp::{app, body, call, send},
};
use finder::{model::separation, targets};
use serde_json::{json, Value};
use std::time::Duration;
use tokio::time::Instant;

fn tracking(view: &Value) {
    assert_eq!(view["track"]["state"], "tracking", "{view}");
    assert_eq!(view["track"]["wanted"], true, "{view}");
    assert!(view["track"].get("ended_reason").is_none(), "{view}");
    assert!(view["track"].get("ended_detail").is_none(), "{view}");
}
fn no_ending(rig: &Rig) {
    assert!(
        !rig.journal_lines()
            .iter()
            .any(|line| line.starts_with("track ended:")),
        "{}",
        rig.journal.text()
    );
}
async fn ending(rig: &Rig, within: Duration) -> Value {
    let start = Instant::now();
    loop {
        let view = rig.view().await;
        if view["track"].get("ended_reason").is_some() {
            return view;
        }
        assert!(start.elapsed() < within, "no ending: {view}");
        rig.tick().await;
    }
}

#[tokio::test(start_paused = true)]
async fn refused_for_two_seconds_rides_out_and_holds_m42() {
    let rig = Rig::tracking_m42().await;
    rig.mount.set_answering(false);
    // Observe throughout the outage as well as the 60 s after recovery.
    for _ in 0..20 {
        rig.tick().await;
        tracking(&rig.view().await);
        no_ending(&rig);
    }
    rig.mount.set_answering(true);
    for _ in 0..600 {
        rig.tick().await;
        tracking(&rig.view().await);
        no_ending(&rig);
    }
    let (ra, dec) = rig.true_place();
    let m42 = targets::find("M42").unwrap();
    let error = separation(ra, dec, m42.ra_deg, m42.dec_deg) * 3600.0;
    assert!(error <= 60.0, "true place is {error} arcsec from M42");
}

#[tokio::test(start_paused = true)]
async fn refused_for_good_names_the_node_words_once_and_stops() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    rig.mount.set_answering(false);
    let view = ending(&rig, Duration::from_secs(10)).await;
    assert!(
        (3.0..=5.5).contains(&start.elapsed().as_secs_f64()),
        "{:?}",
        start.elapsed()
    );
    assert_eq!(view["track"]["ended_reason"], "mount_error", "{view}");
    assert_eq!(
        view["track"]["ended_detail"], "mount not connected",
        "{view}"
    );
    assert_ne!(view["track"]["state"], "tracking", "{view}");
    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_eq!(
        rig.journal_lines(),
        ["track ended: mount_error: mount not connected"]
    );
    assert!(
        rig.stationary().await,
        "the mount kept moving after the end"
    );
    let mcp = app(rig.state.clone(), "127.0.0.1");
    let answer = body(send(&mcp, call("get_session", json!({}))).await).await;
    assert_eq!(
        answer["result"]["structuredContent"]["track"]["ended_reason"], "mount_error",
        "{answer}"
    );
    assert_eq!(
        answer["result"]["structuredContent"]["track"]["ended_detail"], "mount not connected",
        "{answer}"
    );
}

#[tokio::test(start_paused = true)]
async fn unanswered_for_two_seconds_rides_out_late_calls() {
    let rig = Rig::tracking_m42().await;
    rig.mount.stall_for(Duration::from_secs(2));
    for _ in 0..300 {
        rig.tick().await;
        tracking(&rig.view().await);
        no_ending(&rig);
    }
}

#[tokio::test(start_paused = true)]
async fn unanswered_for_ten_seconds_names_the_call_limit_once() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    rig.mount.stall_for(Duration::from_secs(10));
    let view = ending(&rig, Duration::from_secs(15)).await;
    assert!(
        (3.0..=7.5).contains(&start.elapsed().as_secs_f64()),
        "{:?}",
        start.elapsed()
    );
    assert_eq!(view["track"]["ended_reason"], "mount_error", "{view}");
    assert_eq!(
        view["track"]["ended_detail"], "no answer within 1 s",
        "{view}"
    );
    assert_eq!(
        rig.journal_lines(),
        ["track ended: mount_error: no answer within 1 s"]
    );
}

#[tokio::test(start_paused = true)]
async fn heartbeat_silence_ends_link_lost_without_mount_detail() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    rig.controls.set_unresponsive(true);
    let view = ending(&rig, Duration::from_secs(5)).await;
    assert!(
        start.elapsed() <= Duration::from_millis(1500),
        "{:?}",
        start.elapsed()
    );
    assert_eq!(view["track"]["ended_reason"], "link_lost", "{view}");
    assert!(view["track"].get("ended_detail").is_none(), "{view}");
    assert_eq!(rig.journal_lines(), ["track ended: link_lost"]);
}

#[tokio::test(start_paused = true)]
async fn observer_stop_and_altitude_guard_each_journal_one_ending() {
    let rig = Rig::tracking_m42().await;
    for on in [false, true] {
        let (status, view) = request(&rig.app, "POST", "/api/track", json!({"on":on})).await;
        assert_eq!(status, 200, "{view}");
    }
    let start = Instant::now();
    loop {
        let view = rig.view().await;
        if view["track"]["state"] == "tracking" {
            assert!(view["track"].get("ended_reason").is_none(), "{view}");
            assert!(view["track"].get("ended_detail").is_none(), "{view}");
            break;
        }
        assert!(start.elapsed() < Duration::from_secs(300), "{view}");
        rig.tick().await;
    }
    let (status, view) = request(&rig.app, "PUT", "/api/session", json!({"min_alt_deg":80})).await;
    assert_eq!(status, 200, "{view}");
    let view = ending(&rig, Duration::from_secs(5)).await;
    assert_eq!(view["track"]["ended_reason"], "too_low", "{view}");
    assert!(view["track"].get("ended_detail").is_none(), "{view}");
    assert_eq!(
        rig.journal_lines(),
        ["track ended: stopped", "track ended: too_low"]
    );
}

#[test]
fn readme_names_mount_detail_and_the_journal_form() {
    let readme =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    for text in [
        "track: {wanted, state, target, ended_reason?, ended_detail?, readout?, push?, here?}",
        "mount_error",
        "track ended: mount_error: <the node's words>",
    ] {
        assert!(readme.contains(text), "README missing {text}");
    }
}
