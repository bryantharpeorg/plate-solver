//! 060 US3-S1: OpenNGC ids/order and Astronomy Engine 2.1.19's Jupiter at
//! START (150 arcseconds), plus its altitude and Sun-separation classifications.
use std::sync::Arc;

use axum::{body::Body, http::Request, Router};
use finder::{model::separation, samples::Samples, session::FixedClock, AppState};
use serde_json::{json, Value};

use crate::support::{
    live::{DB, START},
    pairing::{json_of, send},
};

async fn request(app: &Router, method: &str, path: &str, body: Value) -> (u16, Value) {
    let response = send(
        app,
        Request::builder()
            .method(method)
            .uri(path)
            .header("host", "localhost")
            .header("content-type", "application/json")
            .body(Body::from(body.to_string()))
            .unwrap(),
    )
    .await;
    (response.status().as_u16(), json_of(response).await)
}

#[tokio::test]
async fn planets_precede_catalog_matches_with_current_places_and_classes() {
    let app = finder::router(
        AppState::shared(DB.clone(), Samples::default()).with_clock(Arc::new(FixedClock(START))),
    );
    let (status, view) = request(
        &app,
        "PUT",
        "/api/session",
        json!({"site": {"lat_deg": 40, "lon_deg": -75}}),
    )
    .await;
    assert_eq!(status, 200, "{view}");

    for (query, expected) in [
        ("sat", vec!["Saturn", "NGC 7009"]),
        ("SATURN", vec!["Saturn", "NGC 7009"]),
        ("jupiter", vec!["Jupiter", "NGC 3242"]),
        ("nep", vec!["Neptune"]),
        ("Saturn%20Nebula", vec!["NGC 7009"]),
        ("m&limit=2", vec!["Mercury", "Mars"]),
    ] {
        let (status, result) =
            request(&app, "GET", &format!("/api/targets?q={query}"), Value::Null).await;
        assert_eq!(status, 200, "{result}");
        let ids: Vec<_> = result
            .as_array()
            .unwrap()
            .iter()
            .map(|target| target["id"].as_str().unwrap())
            .collect();
        assert_eq!(ids, expected, "query {query}");
    }

    // Jupiter is 51.6 degrees up; Saturn is 11.5, below the default 15;
    // Mars is about 2 degrees from the Sun (Astronomy Engine at START).
    for (query, class) in [
        ("jupiter", "pointable"),
        ("saturn", "too_low"),
        ("mars", "sun_guard"),
    ] {
        let (status, result) =
            request(&app, "GET", &format!("/api/targets?q={query}"), Value::Null).await;
        assert_eq!(status, 200, "{result}");
        assert_eq!(result[0]["kind"], "Planet");
        assert_eq!(result[0]["class"], class);
        if query == "jupiter" {
            let offset = separation(
                result[0]["ra_deg"].as_f64().unwrap(),
                result[0]["dec_deg"].as_f64().unwrap(),
                110.5762,
                22.3651,
            ) * 3600.0;
            assert!(offset < 150.0, "Jupiter offset {offset} arcsec");
        }
    }
}
