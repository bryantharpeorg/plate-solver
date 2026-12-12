//! US4: with Track off the sky drifts 15.041″ a second at the celestial
//! equator, so an alignment ask longer than the 8.8″ trail limit at the
//! finder camera's latest declination is shortened to it, with the ask and
//! the warning alongside. Oracles: the spec's trail constants, the simulator's
//! own live-solve declination, and whole-millisecond arithmetic on it.

use axum::http::StatusCode;
use finder::imaging::align::{trail_arcsec, trail_limit_ms};
use serde_json::json;

use super::imaging_align::{call, ready, rig, wait_until, Setup};

/// US4-S1: the trail arithmetic at the field night's declination, the equator
/// and the pole.
#[test]
fn the_trail_is_sidereal_drift_and_the_limit_is_eight_point_eight_arcsec() {
    assert!((trail_arcsec(2000.0, 24.195) - 27.44).abs() <= 0.01);
    assert!((trail_limit_ms(24.195) - 641.4).abs() <= 0.1);
    assert!((trail_limit_ms(0.0) - 585.1).abs() <= 0.1);
    assert!(trail_limit_ms(90.0) > 1e9);
}

/// US4-S2: the default 500 ms is under the limit at every declination, so the
/// run carries neither the ask nor a warning.
#[tokio::test(start_paused = true)]
async fn a_default_start_keeps_five_hundred_without_a_word() {
    let rig = rig((700.0, 420.0), Setup::default());
    ready(&rig.app).await;
    let (status, view) = call(&rig.app, "POST", "/api/imaging/align", json!({})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["align"]["exposure_ms"], 500.0);
    assert!(view["align"].get("asked_ms").is_none(), "{view}");
    assert!(view["align"].get("warning").is_none(), "{view}");
}

/// US4-S3: a 2000 ms ask at the session's live-solve declination is shortened
/// to the whole-millisecond limit and says why.
#[tokio::test(start_paused = true)]
async fn a_long_ask_is_shortened_to_the_limit_and_says_so() {
    let rig = rig((700.0, 420.0), Setup::default());
    ready(&rig.app).await;
    let (_, session) = call(&rig.app, "GET", "/api/session", json!(null)).await;
    let dec = session["pointing"]["dec_deg"].as_f64().unwrap();
    let (status, view) = call(
        &rig.app,
        "POST",
        "/api/imaging/align",
        json!({"exposure_ms": 2000}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["align"]["state"], "running");
    let used = view["align"]["exposure_ms"].as_f64().unwrap();
    let limit = 8.8 / (15.041 * dec.to_radians().cos()) * 1000.0;
    assert_eq!(used.fract(), 0.0, "{view}");
    assert!((used - limit).abs() <= 1.0, "{used} != {limit}: {view}");
    assert_eq!(view["align"]["asked_ms"], 2000.0);
    let trail = 15.041 * dec.to_radians().cos() * 2.0;
    assert_eq!(
        view["align"]["warning"],
        json!(format!(
            "asked 2000 ms, used {used} ms: in 2000 ms the stars trail about {trail:.1}″ with Track off, over the 8.8″ an alignment frame may trail"
        ))
    );
}

/// US4-S4: an ask within the limit runs as asked, at the start and after a
/// frame has been taken.
#[tokio::test(start_paused = true)]
async fn an_ask_within_the_limit_runs_as_asked() {
    let rig = rig((700.0, 420.0), Setup::default());
    ready(&rig.app).await;
    let (status, view) = call(
        &rig.app,
        "POST",
        "/api/imaging/align",
        json!({"exposure_ms": 550}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["align"]["exposure_ms"], 550.0);
    assert!(view["align"].get("asked_ms").is_none(), "{view}");
    assert!(view["align"].get("warning").is_none(), "{view}");
    let view = wait_until(&rig.app, |view| {
        view["align"]["frames"]
            .as_u64()
            .is_some_and(|frames| frames >= 1)
    })
    .await;
    assert!(view["align"].get("asked_ms").is_none(), "{view}");
    assert!(view["align"].get("warning").is_none(), "{view}");
}

/// US4-S5: at the celestial pole the limit is minutes, so a 60000 ms ask runs
/// as asked.
#[tokio::test(start_paused = true)]
async fn at_the_pole_a_long_ask_runs_as_asked() {
    let rig = rig((700.0, 420.0), Setup::default());
    rig.sim.push_to(40.0, 0.0);
    ready(&rig.app).await;
    let (status, view) = call(
        &rig.app,
        "POST",
        "/api/imaging/align",
        json!({"exposure_ms": 60000}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["align"]["state"], "running");
    assert_eq!(view["align"]["exposure_ms"], 60000.0);
    assert!(view["align"].get("asked_ms").is_none(), "{view}");
    assert!(view["align"].get("warning").is_none(), "{view}");
}

/// US4-S6: the README's finder alignment says that a long ask is shortened,
/// in the words the observer can look for.
#[test]
fn the_readme_says_when_the_ask_is_shortened() {
    let readme = include_str!("../../README.md");
    let finder_alignment = readme
        .split("\n## Finder alignment\n")
        .nth(1)
        .unwrap()
        .split("\n## ")
        .next()
        .unwrap();
    for text in [
        "8.8″ of sky",
        "asked_ms",
        "shortens a longer ask to the limit",
    ] {
        assert!(finder_alignment.contains(text), "missing {text:?}");
    }
}
