//! US2 oracles: literal state/journal words and bounds from the spec; simulator
//! truth against the catalog or the followed place, within 60 arcseconds.
//! Timers use externally paused tokio time; session polling is 100 ms unless stated.
use crate::support::{faults::Rig, live::request};
use finder::{model::separation, targets};
use serde_json::{json, Value};
use std::time::Duration;
use tokio::time::{sleep, Instant};

async fn until(rig: &Rig, start: Instant, seconds: u64, state: &str) -> Value {
    loop {
        let view = rig.view().await;
        assert!(start.elapsed() <= Duration::from_secs(seconds), "{view}");
        if view["track"]["state"] == state {
            return view;
        }
        rig.tick().await;
    }
}

fn restarting(view: &Value, reason: &str) {
    assert_eq!(view["track"]["state"], "restarting", "{view}");
    assert_eq!(view["track"]["wanted"], true, "{view}");
    assert_eq!(view["track"]["ended_reason"], reason, "{view}");
}

fn off(view: &Value, reason: &str) {
    assert_eq!(view["track"]["state"], "off", "{view}");
    assert_eq!(view["track"]["wanted"], false, "{view}");
    assert_eq!(view["track"]["ended_reason"], reason, "{view}");
}

fn place(view: &Value) -> (f64, f64) {
    let push = &view["track"]["push"];
    assert_eq!(push["state"], "following", "{view}");
    (
        push["ra_deg"].as_f64().unwrap(),
        push["dec_deg"].as_f64().unwrap(),
    )
}

async fn holds(rig: &Rig, followed: Option<(f64, f64)>) {
    let m42 = targets::find("M42").unwrap();
    let (ra, dec) = followed.unwrap_or((m42.ra_deg, m42.dec_deg));
    sleep(Duration::from_secs(30)).await;
    for _ in 0..60 {
        let view = rig.view().await;
        assert_eq!(view["track"]["state"], "tracking", "{view}");
        let (true_ra, true_dec) = rig.true_place();
        let error = separation(true_ra, true_dec, ra, dec) * 3600.0;
        assert!(
            error <= 60.0,
            "true place is {error} arcsec from held place"
        );
        if followed.is_some() {
            assert_eq!(place(&view), (ra, dec));
            assert!(separation(ra, dec, m42.ra_deg, m42.dec_deg) > 1.9);
            assert!(separation(true_ra, true_dec, m42.ra_deg, m42.dec_deg) > 1.9);
        }
        sleep(Duration::from_secs(1)).await;
    }
}

#[tokio::test(start_paused = true)]
async fn short_heartbeat_silence_restarts_and_holds_m42() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    rig.controls.set_unresponsive(true);
    let view = until(&rig, start, 2, "restarting").await;
    restarting(&view, "link_lost");
    assert!(!rig.state.session().tracker().unwrap().steady());
    assert_eq!(
        rig.state.session().tracker().unwrap().pause(),
        Some("restarting")
    );
    sleep(Duration::from_secs(2).saturating_sub(start.elapsed())).await;
    rig.controls.set_unresponsive(false);
    let view = until(&rig, start, 12, "tracking").await;
    assert!(view["track"].get("ended_reason").is_none(), "{view}");
    assert_eq!(
        rig.journal_lines(),
        ["track ended: link_lost", "track restarted after link_lost"]
    );
    holds(&rig, None).await;
}

#[tokio::test(start_paused = true)]
async fn six_seconds_without_mount_restarts_and_holds_m42() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    rig.mount.set_answering(false);
    let view = until(&rig, start, 6, "restarting").await;
    restarting(&view, "mount_error");
    sleep(Duration::from_secs(6).saturating_sub(start.elapsed())).await;
    rig.mount.set_answering(true);
    let view = until(&rig, start, 15, "tracking").await;
    assert_eq!(view["track"]["target"]["messier"], "M42");
    assert!(view["track"].get("ended_reason").is_none());
    assert!(view["track"].get("ended_detail").is_none());
    assert_eq!(
        rig.journal_lines(),
        [
            "track ended: mount_error: mount not connected",
            "track restarted after mount_error"
        ]
    );
    holds(&rig, None).await;
}

#[tokio::test(start_paused = true)]
async fn twenty_seconds_without_mount_exhausts_restart_and_stays_off() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    let mut ended = None;
    let mut expired = false;
    rig.mount.set_answering(false);
    while start.elapsed() < Duration::from_secs(20) {
        let view = rig.view().await;
        if ended.is_some() || view["track"]["ended_reason"] == "mount_error" {
            assert_eq!(view["track"]["ended_reason"], "mount_error", "{view}");
            let since = *ended.get_or_insert_with(Instant::now);
            assert_eq!(view["track"]["ended_detail"], "mount not connected");
            if view["track"]["state"] == "off" {
                assert!(since.elapsed() >= Duration::from_millis(9900));
                assert!(since.elapsed() <= Duration::from_secs(12) || expired);
                expired = true;
            }
            if expired {
                off(&view, "mount_error");
            } else {
                restarting(&view, "mount_error");
                assert!(since.elapsed() <= Duration::from_secs(12));
            }
        }
        rig.tick().await;
    }
    assert!(ended.is_some() && expired);
    rig.mount.set_answering(true);
    for _ in 0..15 {
        sleep(Duration::from_secs(1)).await;
        let view = rig.view().await;
        off(&view, "mount_error");
        assert_eq!(view["track"]["ended_detail"], "mount not connected");
    }
    assert_eq!(
        rig.journal_lines(),
        [
            "track ended: mount_error: mount not connected",
            "track not restarted: mount_error lasted 10 s"
        ]
    );
    assert!(rig.stationary().await);
}

#[tokio::test(start_paused = true)]
async fn followed_push_keeps_the_same_place_through_link_restart() {
    let rig = Rig::tracking_m42().await;
    rig.mount.push_by(0.0, -2.0);
    let pushed = Instant::now();
    let before = loop {
        let view = rig.view().await;
        assert!(pushed.elapsed() <= Duration::from_secs(120), "{view}");
        if view["track"]["push"]["state"] == "following" {
            break place(&view);
        }
        rig.tick().await;
    };
    let start = Instant::now();
    rig.controls.set_unresponsive(true);
    restarting(&until(&rig, start, 2, "restarting").await, "link_lost");
    sleep(Duration::from_secs(2).saturating_sub(start.elapsed())).await;
    rig.controls.set_unresponsive(false);
    let view = until(&rig, start, 12, "tracking").await;
    assert_eq!(place(&view), before);
    holds(&rig, Some(before)).await;
}

#[tokio::test(start_paused = true)]
async fn power_cycle_during_restart_ends_for_good() {
    let rig = Rig::tracking_m42().await;
    rig.mount.set_answering(false);
    until(&rig, Instant::now(), 6, "restarting").await;
    rig.mount.power_cycle_reported();
    rig.mount.set_answering(true);
    for second in 1..=15 {
        sleep(Duration::from_secs(1)).await;
        let view = rig.view().await;
        if second >= 3 {
            assert_eq!(view["track"]["state"], "off", "{view}");
            assert!(
                view["track"]["ended_reason"]
                    .as_str()
                    .unwrap()
                    .contains("power-cycled"),
                "{view}"
            );
        }
    }
    let lines = rig.journal_lines();
    assert!(lines
        .iter()
        .any(|l| l.starts_with("track ended: ") && l.contains("power-cycled")));
    assert!(!lines.iter().any(|l| l.starts_with("track restarted")));
}

#[tokio::test(start_paused = true)]
async fn push_while_mount_is_down_is_followed_when_it_returns() {
    let rig = Rig::tracking_m42().await;
    rig.mount.set_answering(false);
    until(&rig, Instant::now(), 6, "restarting").await;
    rig.mount.push_by(0.0, -2.0);
    sleep(Duration::from_secs(5)).await;
    let start = Instant::now();
    rig.mount.set_answering(true);
    let view = until(&rig, start, 15, "tracking").await;
    let followed = place(&view);
    holds(&rig, Some(followed)).await;
    assert_eq!(
        rig.journal_lines().last().unwrap(),
        "track restarted after mount_error"
    );
}

#[tokio::test(start_paused = true)]
async fn track_off_wins_while_restart_reads_unanswered_axes() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    rig.controls.set_unresponsive(true);
    until(&rig, start, 2, "restarting").await;
    sleep(Duration::from_secs(2).saturating_sub(start.elapsed())).await;
    rig.mount.stall_for(Duration::from_secs(3));
    rig.controls.set_unresponsive(false);
    sleep(Duration::from_millis(1500)).await;
    let (status, view) = request(&rig.app, "POST", "/api/track", json!({"on":false})).await;
    assert_eq!(status, 200, "{view}");
    off(&view, "stopped");
    for _ in 0..15 {
        sleep(Duration::from_secs(1)).await;
        off(&rig.view().await, "stopped");
    }
    assert_eq!(rig.journal_lines().last().unwrap(), "track ended: stopped");
    assert!(!rig
        .journal_lines()
        .iter()
        .any(|l| l.starts_with("track restarted")));
    assert!(rig.stationary().await);
}

#[tokio::test(start_paused = true)]
async fn minimum_altitude_ends_restart_for_good() {
    let rig = Rig::tracking_m42().await;
    rig.mount.set_answering(false);
    until(&rig, Instant::now(), 6, "restarting").await;
    let (status, view) = request(&rig.app, "PUT", "/api/session", json!({"min_alt_deg":80})).await;
    assert_eq!(status, 200, "{view}");
    rig.mount.set_answering(true);
    for second in 1..=15 {
        sleep(Duration::from_secs(1)).await;
        let view = rig.view().await;
        if second >= 2 {
            off(&view, "too_low");
        }
    }
    assert_eq!(rig.journal_lines().last().unwrap(), "track ended: too_low");
    assert!(!rig
        .journal_lines()
        .iter()
        .any(|l| l.starts_with("track restarted")));
    assert!(rig.stationary().await);
}

#[tokio::test(start_paused = true)]
async fn twelve_seconds_of_silent_heartbeats_exhausts_restart_and_stays_stopped() {
    let rig = Rig::tracking_m42().await;
    let start = Instant::now();
    let mut ended = None;
    let mut expired = false;
    rig.controls.set_unresponsive(true);
    for second in 1..=27 {
        sleep(Duration::from_secs(1)).await;
        let view = rig.view().await;
        if ended.is_some() || view["track"]["ended_reason"] == "link_lost" {
            assert_eq!(view["track"]["ended_reason"], "link_lost", "{view}");
            let since = *ended.get_or_insert_with(Instant::now);
            if view["track"]["state"] == "off" {
                assert!(since.elapsed() >= Duration::from_secs(9));
                assert!(since.elapsed() <= Duration::from_secs(12) || expired);
                expired = true;
            }
            if expired {
                off(&view, "link_lost");
            } else {
                restarting(&view, "link_lost");
                assert!(since.elapsed() <= Duration::from_secs(12));
            }
        }
        if second >= 2 {
            assert!(
                rig.stationary().await,
                "mount moving at {:?}",
                start.elapsed()
            );
        }
        if second == 12 {
            rig.controls.set_unresponsive(false);
        }
    }
    assert!(ended.is_some() && expired);
    assert_eq!(
        rig.journal_lines(),
        [
            "track ended: link_lost",
            "track not restarted: link_lost lasted 10 s"
        ]
    );
}

#[test]
fn readme_describes_restarting_and_both_journal_lines() {
    let readme = include_str!("../../../README.md");
    let track = readme
        .split("`track: {wanted")
        .nth(1)
        .unwrap()
        .split("Track state is never persisted")
        .next()
        .unwrap();
    for text in [
        "restarting",
        "track restarted after <reason>",
        "track not restarted: <reason> lasted 10 s",
    ] {
        assert!(track.contains(text), "track paragraph missing {text}");
    }
}
