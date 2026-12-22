//! 094 US1-S1–S7: target text that is a sky position. Every expected id, place and
//! class is a literal from the spec, worked out by hand from the typed numbers, or
//! for offsets by adding tangent-plane vectors outside the code under test.
use std::{path::Path, sync::Arc};

use axum::Router;
use finder::{
    catalog::Family,
    samples::Samples,
    session::{FixedClock, Session},
    targets::{self, Target},
    AppState,
};
use serde_json::{json, Value};

use crate::support::{
    live::{request, DB, START},
    Scratch,
};

fn found(text: &str) -> Target {
    targets::lookup(text).unwrap_or_else(|| panic!("no target for {text:?}"))
}

/// Both coordinates within `tolerance` arcseconds of the spec's degrees.
fn assert_place(target: &Target, ra_deg: f64, dec_deg: f64, tolerance: f64, text: &str) {
    assert!(
        (target.ra_deg - ra_deg).abs() * 3600.0 <= tolerance,
        "{text:?}: right ascension {} is not {ra_deg}",
        target.ra_deg
    );
    assert!(
        (target.dec_deg - dec_deg).abs() * 3600.0 <= tolerance,
        "{text:?}: declination {} is not {dec_deg}",
        target.dec_deg
    );
}

fn assert_position_kind(target: &Target, text: &str) {
    assert_eq!(target.kind, "Sky position", "{text:?}");
    assert_eq!(target.code, "Position", "{text:?}");
    assert_eq!(target.family, Family::Position, "{text:?}");
    let json = serde_json::to_value(target).unwrap();
    assert_eq!(json["family"], "position", "{text:?}");
}

#[test]
fn every_spelling_of_the_same_coordinates_is_the_same_target() {
    for text in [
        "05h33m00.0s -05d03m22s",
        "5h33m -5d3m22s",
        "05h 33m 00s \u{2212}05\u{b0} 03\u{2032} 22\u{2033}",
        "05:33:00 -05:03:22.0",
        "5h33m, -5d03'22\"",
        "5h33m -5\u{b0}03\u{2019}22\u{201d}",
        "83.25d -5.056111d",
        " 05H33M-05D03M22S ",
    ] {
        let target = found(text);
        assert_eq!(target.id, "05h33m00.0s -05d03m22s", "{text:?}");
        assert_place(&target, 83.25, -5.056111, 0.01, text);
        assert_position_kind(&target, text);
        assert_eq!(target.constellation, "Ori", "{text:?}");
        assert_eq!(target.messier, None, "{text:?}");
        assert!(target.common_names.is_empty(), "{text:?}");
        assert_eq!(
            (
                target.major_arcmin,
                target.minor_arcmin,
                target.pa_deg,
                target.mag
            ),
            (None, None, None, None),
            "{text:?}"
        );
        assert!(target.body.is_none(), "{text:?}");
        let again = found(&target.id);
        assert_eq!(again.id, target.id, "{text:?}");
        assert_eq!(
            (again.ra_deg, again.dec_deg),
            (target.ra_deg, target.dec_deg),
            "{text:?}"
        );
    }
}

#[test]
fn signs_under_a_degree_and_rounding_carries_are_kept() {
    for (text, id, dec_deg) in [
        ("00h00m00s -00d30m", "00h00m00.0s -00d30m00s", -0.5),
        ("23h59m59.96s +10d", "00h00m00.0s +10d00m00s", 10.0),
        ("12h 45d59m59.6s", "12h00m00.0s +46d00m00s", 46.0),
        ("00h 90d", "00h00m00.0s +90d00m00s", 90.0),
    ] {
        let target = found(text);
        assert_eq!(target.id, id, "{text:?}");
        assert_eq!(target.dec_deg, dec_deg, "{text:?}");
    }
}

#[test]
fn text_that_is_not_a_position_is_no_target() {
    for text in [
        "83.25 -5.0561",
        "5 33 00 -5 03 22",
        "24h00m -05d",
        "05h60m -05d",
        "05h33m -05d60m",
        "05h33m -90d00m01s",
        "360d 0d",
        "05h33m",
        "-05d03m",
        "05h33m -05d03",
        "05h33.5m10s -05d",
        "05h33m -05d03m22s N",
        "-05h33m +05d",
        "1e1d 5d",
        "M42 34 W",
        "M42 W",
        "M42 0' W",
        "M42 34' W 20' E",
        "M42 34' NW",
        "M42 601' W",
        "M42 -34' W",
        "M4234' W",
        "05h10s -05d",
        "+05h33m -05d",
        "M999 34' W",
        "Jupiter 5' W",
        "34' W",
        "",
    ] {
        let answer = targets::lookup(text).map(|target| target.id);
        assert_eq!(answer, None, "{text:?}");
    }
}

#[test]
fn an_offset_from_a_catalog_object_is_a_target() {
    for (text, id, ra_deg, dec_deg) in [
        ("M42 34' W 20' N", "M42 34' W 20' N", 83.24980, -5.05609),
        (
            "ngc1976 20\u{2019} n, 34m w",
            "M42 34' W 20' N",
            83.24980,
            -5.05609,
        ),
        ("M42 0.5d E", "M42 30' E", 84.32089, -5.38946),
        ("M42 0' E 33.04' N", "M42 33' N", 83.81867, -4.83967),
        (
            "NGC 188 60' E 60' N",
            "NGC 188 60' E 60' N",
            26.88060,
            86.13815,
        ),
        ("NGC 188 300' N", "NGC 188 300' N", 191.86471, 89.73036),
    ] {
        let target = found(text);
        assert_eq!(target.id, id, "{text:?}");
        assert_place(&target, ra_deg, dec_deg, 0.2, text);
        assert_position_kind(&target, text);
    }
}

/// A console at the scenarios' time and site, on `session`.
fn console(session: Session) -> Router {
    session
        .edit(
            serde_json::from_value(json!({"site": {"lat_deg": 40, "lon_deg": -75}})).unwrap(),
            START,
        )
        .unwrap();
    finder::router(
        AppState::shared(DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(FixedClock(START))),
    )
}

fn file_session(path: &Path) -> Session {
    Session::with_state_file(path).unwrap()
}

#[tokio::test]
async fn a_position_is_set_as_the_target_and_survives_a_restart() {
    let folder = Scratch::new("sky-position-session");
    let path = folder.0.join("session.json");
    let app = console(file_session(&path));
    let (status, view) = request(
        &app,
        "PUT",
        "/api/session",
        json!({"target": "5h33m -5d03m22s"}),
    )
    .await;
    assert_eq!(status, 200, "{view}");
    assert_eq!(view["target"]["id"], "05h33m00.0s -05d03m22s");
    assert_eq!(view["target"]["kind"], "Sky position");
    assert_eq!(view["target"]["family"], "position");
    drop(app);

    let reopened = file_session(&path).snapshot(START).target.unwrap();
    assert_eq!(reopened.id, "05h33m00.0s -05d03m22s");
    assert_eq!(view["target"]["ra_deg"].as_f64(), Some(reopened.ra_deg));
    assert_eq!(view["target"]["dec_deg"].as_f64(), Some(reopened.dec_deg));
    assert_place(&reopened, 83.25, -5.056111, 0.01, "reopened");
}

#[tokio::test]
async fn bare_numbers_are_refused_and_change_nothing() {
    let app = console(Session::default());
    let (status, view) = request(&app, "PUT", "/api/session", json!({"target": "M42"})).await;
    assert_eq!(status, 200, "{view}");
    let (status, answer) = request(
        &app,
        "PUT",
        "/api/session",
        json!({"target": "83.25 -5.0561"}),
    )
    .await;
    assert_eq!(status, 404, "{answer}");
    assert_eq!(answer["error"], "unknown target \"83.25 -5.0561\"");
    let (status, view) = request(&app, "GET", "/api/session", Value::Null).await;
    assert_eq!(status, 200, "{view}");
    assert_eq!(view["target"]["id"], "NGC 1976");
}

async fn search(app: &Router, query: &str) -> Vec<Value> {
    let encoded: String = query
        .bytes()
        .map(|byte| {
            if byte.is_ascii_alphanumeric() {
                char::from(byte).to_string()
            } else {
                format!("%{byte:02X}")
            }
        })
        .collect();
    let path = format!("/api/targets?q={encoded}");
    let (status, answer) = request(app, "GET", &path, Value::Null).await;
    assert_eq!(status, 200, "{query}: {answer}");
    answer.as_array().unwrap().clone()
}

#[tokio::test]
async fn a_search_answers_a_position_first_with_its_class() {
    let app = console(Session::default());
    let (status, view) = request(&app, "GET", "/api/session", Value::Null).await;
    assert_eq!(status, 200, "{view}");
    assert_eq!(view["min_alt_deg"], 15.0);
    for (query, id, class) in [
        ("5h33m -5d03m22s", "05h33m00.0s -05d03m22s", "pointable"),
        ("5h33m -40d", "05h33m00.0s -40d00m00s", "too_low"),
        ("12h -60d", "12h00m00.0s -60d00m00s", "below_horizon"),
        ("19h51m -21d", "19h51m00.0s -21d00m00s", "sun_guard"),
    ] {
        let results = search(&app, query).await;
        assert_eq!(results.len(), 1, "{query}: {results:?}");
        assert_eq!(results[0]["id"], id, "{query}");
        assert_eq!(results[0]["class"], class, "{query}");
    }

    let results = search(&app, "M42 34' W 20' N").await;
    assert_eq!(results.len(), 1, "{results:?}");
    assert_eq!(results[0]["id"], "M42 34' W 20' N");

    let results = search(&app, "M42").await;
    assert_eq!(results[0]["id"], "NGC 1976", "{results:?}");
    assert!(
        results
            .iter()
            .all(|result| result["kind"] != "Sky position"),
        "{results:?}"
    );
}

// FR-004: an offset is measured from any object found today, whose ids have up to
// three words, and its own id reads back. The oracle is the catalog's ids.
#[test]
fn every_catalog_object_can_be_offset_from() {
    for object in targets::all() {
        let name = object.messier.as_ref().unwrap_or(&object.id);
        let id = format!("{name} 1' N");
        for typed in [format!("{} 1' N", object.id), id.clone()] {
            let position = targets::position(&typed).map(|target| target.id);
            assert_eq!(position.as_ref(), Some(&id), "{typed:?}");
        }
    }
}
