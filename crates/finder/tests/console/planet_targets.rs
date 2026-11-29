//! 060 US2-S1/S2: session targets and moving-body altitude events. Oracles are
//! Astronomy Engine 2.1.19's saved J2000 places, daily motion and SearchAltitude.
use std::sync::Arc;

use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
    Router,
};
use finder::{
    model::separation,
    samples::Samples,
    session::{FixedClock, Session},
    AppState,
};
use serde_json::{json, Value};
use tower::ServiceExt;

use crate::support::{live::DB, Scratch};

const START: f64 = 1_768_528_800.0;
const MERCURY_DUSK: f64 = 1_790_290_800.0;

fn app() -> Router {
    finder::router(
        AppState::shared(DB.clone(), Samples::default()).with_clock(Arc::new(FixedClock(START))),
    )
}

async fn put(app: &Router, edit: Value) -> (StatusCode, Value) {
    let response = app
        .clone()
        .oneshot(
            Request::put("/api/session")
                .header("host", "localhost")
                .header("content-type", "application/json")
                .body(Body::from(edit.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    let status = response.status();
    let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    (status, serde_json::from_slice(&body).unwrap())
}

fn place(target: &Value) -> (f64, f64) {
    (
        target["ra_deg"].as_f64().unwrap(),
        target["dec_deg"].as_f64().unwrap(),
    )
}

fn arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    separation(a.0, a.1, b.0, b.1) * 3600.0
}

#[tokio::test]
async fn named_planets_are_resolved_read_at_each_moment_and_restored() {
    let app = app();
    let (status, view) = put(&app, json!({"target": "saturn"})).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    let target = &view["target"];
    for (field, expected) in [
        ("id", "Saturn"),
        ("body", "saturn"),
        ("kind", "Planet"),
        ("code", "Planet"),
        ("family", "planet"),
        ("constellation", "Psc"),
    ] {
        assert_eq!(target[field], expected, "{field}");
    }
    assert_eq!(target.get("messier"), Some(&Value::Null));
    assert!(arcsec(place(target), (357.9888, -3.2832)) < 150.0);

    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({"target": "Saturn"})).unwrap(),
            START,
        )
        .unwrap();
    let first = session.snapshot(START).target.unwrap();
    let later = session.snapshot(START + 86_400.0).target.unwrap();
    let first = (first.ra_deg, first.dec_deg);
    let later = (later.ra_deg, later.dec_deg);
    assert!(arcsec(first, (357.9888, -3.2832)) < 150.0);
    assert!(arcsec(later, (358.06172, -3.24860)) < 150.0);
    assert!((arcsec(first, later) - 290.24).abs() < 5.0);

    for id in ["Pluto", "Moon", "Sun"] {
        let (status, body) = put(&app, json!({"target": id})).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body["error"], format!("unknown target \"{id}\""));
    }

    let scratch = Scratch::new("planet-target-state");
    let path = scratch.0.join("session.json");
    let session = Session::with_state_file(&path).unwrap();
    session
        .edit(
            serde_json::from_value(json!({"target": "jupiter"})).unwrap(),
            START,
        )
        .unwrap();
    drop(session);
    let reopened = Session::with_state_file(&path).unwrap();
    assert_eq!(reopened.snapshot(START).target.unwrap().id, "Jupiter");
}

#[tokio::test]
async fn guidance_uses_daily_places_for_the_next_minimum_altitude_crossing() {
    let (status, saturn) = put(
        &app(),
        json!({"site": {"lat_deg": 40, "lon_deg": -75}, "min_alt_deg": 15, "target": "Saturn"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{saturn}");
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({"site": {"lat_deg": 40, "lon_deg": -75}, "min_alt_deg": 15, "target": "Mercury"})).unwrap(),
            MERCURY_DUSK,
        )
        .unwrap();
    let mercury = serde_json::to_value(session.snapshot(MERCURY_DUSK)).unwrap();
    // SearchAltitude to 15 degrees after each read; agreement within 120 seconds.
    for (view, expected_rise) in [(saturn, 1_768_581_557.3), (mercury, 1_790_345_066.7)] {
        let guidance = &view["guidance"];
        assert_eq!(guidance["class"], "too_low");
        let rise = guidance["rise"].as_f64().unwrap();
        let transit = guidance["transit"].as_f64().unwrap();
        let set = guidance["set"].as_f64().unwrap();
        assert!((rise - expected_rise).abs() < 120.0, "{guidance}");
        assert!(rise < transit && transit < set, "{guidance}");
    }
}
