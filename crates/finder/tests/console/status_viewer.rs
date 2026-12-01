//! US8-S1/S2. Oracle: FR-018's exact words and the scenarios' boundary
//! examples, with zero tolerance. The route reads the simulator's virtual clock.

use std::sync::Arc;

use finder::{
    samples::Samples,
    status::{judge, Facts, NodeFacts, State, Viewer},
    AppState,
};
use scope_link::proto::HealthReply;
use serde_json::{json, Value};

use crate::support::live;

#[tokio::test(start_paused = true)]
async fn us8_s1_viewer_query_and_refusals() {
    let sim = live::sim();
    let app = finder::router(
        AppState::shared(live::DB.clone(), Samples::default())
            .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone()))),
    );
    let uri = format!(
        "/api/status?round_trip_ms=38&device_time={}",
        sim.clock().now()
    );
    let (code, body) = live::request(&app, "GET", &uri, Value::Null).await;
    assert_eq!(code, 200);
    let status = &body["status"];
    assert_eq!(status["groups"][3]["name"], "Console");
    assert_eq!(
        status["groups"][3]["rows"][0],
        json!({"key": "device", "name": "This device", "state": "up",
            "words": "38 ms round trip"})
    );
    assert!(status["groups"].as_array().unwrap().iter().all(|group| {
        group["rows"]
            .as_array()
            .unwrap()
            .iter()
            .all(|row| row["key"] != "clock")
    }));
    assert_eq!(status["summary"], "3 up · 1 to look at · 2 down");

    let uri = format!(
        "/api/status?round_trip_ms=1400&device_time={}",
        sim.clock().now() + 75.0
    );
    let (code, body) = live::request(&app, "GET", &uri, Value::Null).await;
    assert_eq!(code, 200);
    assert_eq!(
        body["status"]["groups"][3]["rows"][0],
        json!({"key": "device", "name": "This device", "state": "look",
            "words": "1.4 s round trip · slow", "short": "slow link"})
    );

    for (query, error) in [
        (
            "x=1",
            "the status takes round_trip_ms and device_time and nothing else",
        ),
        (
            "round_trip_ms=fast",
            "round_trip_ms must be a whole number of milliseconds",
        ),
        (
            "round_trip_ms=-3",
            "round_trip_ms must be a whole number of milliseconds",
        ),
        ("device_time=-1", "device_time must be Unix seconds"),
        ("device_time=NaN", "device_time must be Unix seconds"),
        ("device_time=0", "device_time must be Unix seconds"),
        ("device_time=inf", "device_time must be Unix seconds"),
        (
            "round_trip_ms=1.5",
            "round_trip_ms must be a whole number of milliseconds",
        ),
        (
            "round_trip_ms=4294967296",
            "round_trip_ms must be a whole number of milliseconds",
        ),
    ] {
        let (code, body) =
            live::request(&app, "GET", &format!("/api/status?{query}"), Value::Null).await;
        assert_eq!(code, 400, "{query}: {body}");
        assert_eq!(body, json!({"error": error}), "{query}");
    }

    // Either measure can arrive on its own; zero milliseconds is valid.
    let (code, body) = live::request(&app, "GET", "/api/status?round_trip_ms=0", Value::Null).await;
    assert_eq!(code, 200);
    assert_eq!(
        body["status"]["groups"][3]["rows"][0]["words"],
        "0 ms round trip"
    );
    let uri = format!("/api/status?device_time={}", sim.clock().now());
    let (code, body) = live::request(&app, "GET", &uri, Value::Null).await;
    assert_eq!(code, 200);
    assert_eq!(body["status"]["groups"][3]["rows"][0]["key"], "site");
}

#[test]
fn us8_s2_device_boundary_and_clock_comparison() {
    let now = 1_768_528_800.0;
    let mut facts = Facts {
        console_time: now,
        ..Default::default()
    };
    let view = judge(&facts);
    assert!(view.row("device").is_none());
    assert!(view.row("clock").is_none());

    for (ms, state, words, short) in [
        (38, State::Up, "38 ms round trip", None),
        (499, State::Up, "499 ms round trip", None),
        (
            500,
            State::Look,
            "0.5 s round trip · slow",
            Some("slow link"),
        ),
        (
            1400,
            State::Look,
            "1.4 s round trip · slow",
            Some("slow link"),
        ),
    ] {
        facts.viewer = Viewer {
            round_trip_ms: Some(ms),
            ..Default::default()
        };
        let view = judge(&facts);
        let row = view.row("device").unwrap();
        assert_eq!(
            (row.state, row.words.as_str(), row.short.as_deref()),
            (state, words, short)
        );
        assert!(view.row("clock").is_none());
    }

    facts.viewer = Viewer::default();
    facts.node = NodeFacts {
        paired: true,
        connected: true,
        ..Default::default()
    };
    for (synced, device_time, state, words) in [
        (true, None, State::Up, "Synced"),
        (true, Some(now + 75.0), State::Up, "Synced"),
        (false, None, State::Look, "Not synced"),
        (
            false,
            Some(now + 0.9),
            State::Look,
            "Not synced · within 1 s of this device",
        ),
        (
            false,
            Some(now + 1.0),
            State::Look,
            "Not synced · 1 s behind this device",
        ),
        (
            false,
            Some(now - 720.0),
            State::Look,
            "Not synced · 12 min ahead of this device",
        ),
        (
            false,
            Some(now + 12_600.0),
            State::Look,
            "Not synced · 3 h 30 min behind this device",
        ),
    ] {
        facts.node.health = Some(HealthReply {
            clock_synced: Some(synced),
            ..Default::default()
        });
        facts.viewer.device_time = device_time;
        let view = judge(&facts);
        let row = view.row("clock").unwrap();
        assert_eq!((row.state, row.words.as_str()), (state, words));
        assert_eq!(
            row.short.as_deref(),
            if synced { None } else { Some("not synced") }
        );
        assert!(view.row("device").is_none());
    }

    facts.node = NodeFacts::default();
    facts.viewer.device_time = Some(now + 75.0);
    assert!(judge(&facts).row("clock").is_none());
}
