//! US8 of 099: the dew heaters' heat over the API. Oracles: the simulated box itself,
//! which holds what it took, its literals, the words of US8-S4 and US8-S5 letter for
//! letter, and the 35 s of plan.md § The console. Levels are whole numbers and agree
//! exactly. Time is paused. The rig is that of `accessory_problems`.
use crate::{
    accessory_problems::{only, seconds, Rig},
    support::live::request,
};
use axum::{
    body::Body,
    http::{header, Request},
};
use finder::accessories::heat::{verdict, Heat};
use scope_link::proto::{DewHeater, DewReply};
use serde_json::{json, Value};
use std::{collections::BTreeMap, time::Duration};
use tokio::time::Instant;

const BOX: &str = "/api/accessories/simulated-dew-heaters";
const DEW: &str = "/api/accessories/simulated-dew-heaters/dew";
const SILENT: &str = "the dew heaters don't answer";
const GONE: &str = "the dew heaters are not plugged in";
const WAITING: &str = "the dew heaters are read once the telescope rests";
const STILL: &str = "It didn't take that. It is still at 60% and 100%";
const NOBODY_KNOWS: &str = "It doesn't answer now, so nobody can tell whether it took that";

/// Whether it is automatic, and the levels of A and B.
type Heats = (bool, [f64; 2]);

fn at_the_box(rig: &Rig) -> Heats {
    let reading = rig.dew.reading();
    let levels = [0, 1].map(|socket| reading.heaters[socket].percent);
    (reading.automatic, levels)
}
fn shown(list: &Value) -> Heats {
    let dew = &list["accessories"][0]["dew"];
    let levels = [0, 1].map(|socket| dew["heaters"][socket]["percent"].as_f64().unwrap());
    (dew["auto"].as_bool().unwrap(), levels)
}
/// A setting that is taken: the answer, the box and the next GET have it.
async fn taken(rig: &Rig, body: Value, expected: Heats) {
    let list = rig.ask("PUT", DEW, body.clone()).await;
    assert_eq!(shown(&list), expected, "{body}");
    assert_eq!(at_the_box(rig), expected, "{body}");
    assert_eq!(rig.get("/api/accessories").await, list, "{body}");
}
/// A setting that is refused, with these words when some are given.
async fn refused(rig: &Rig, body: Value, status: u16, words: &str) {
    let (answered, answer) = request(&rig.app, "PUT", DEW, body.clone()).await;
    assert_eq!(answered, status, "{body}: {answer}");
    let error = answer["error"].as_str().expect("a JSON error");
    assert!(!error.is_empty());
    assert!(words.is_empty() || error == words, "{body}: {error}");
}
/// One whose box was read by hand at 60 % and 100 %.
async fn by_hand() -> Rig {
    let rig = Rig::without_frames().await;
    rig.dew.set_by_hand(60.0, 100.0);
    rig.read().await;
    rig
}
const BY_HAND: Heats = (false, [60.0, 100.0]);

#[tokio::test(start_paused = true)]
async fn us8_s1_one_level_both_and_automatic() {
    let rig = Rig::reading().await;
    for (body, expected) in [
        (json!({"percent": {"A": 50}}), (false, [50.0, 40.0])),
        (json!({"percent": {"A": 60, "B": 100}}), BY_HAND),
        (json!({"auto": true}), (true, [40.0, 40.0])),
        (json!({"percent": {"B": 0}}), (false, [40.0, 0.0])),
    ] {
        taken(&rig, body, expected).await;
        // Nor does a later poll say otherwise.
        seconds(10).await;
        assert_eq!(shown(&rig.get("/api/accessories").await), expected);
    }
}

#[tokio::test(start_paused = true)]
async fn us8_s1_two_at_once_are_set_one_after_the_other() {
    // Each takes 20 s, and the 35 s of the second do not count while it waits.
    let rig = Rig::reading().await;
    rig.dew.take_after(Duration::from_secs(20));
    let asked = Instant::now();
    let (first, second) = tokio::join!(
        rig.ask("PUT", DEW, json!({"percent": {"A": 60}})),
        rig.ask("PUT", DEW, json!({"percent": {"B": 100}})),
    );
    assert_eq!(shown(&first), (false, [60.0, 40.0]));
    assert_eq!(shown(&second), BY_HAND);
    assert_eq!(asked.elapsed().as_secs(), 40);
}

#[tokio::test(start_paused = true)]
async fn us8_s2_while_the_telescope_works() {
    let rig = Rig::new().await;
    rig.read().await;
    // The rig's telescope begins at the horizon, and M42 is up.
    let target = json!({"target": "M42"});
    rig.ask("PUT", "/api/session", target).await;
    rig.ask("POST", "/api/track", json!({"on": true})).await;
    let tracks = || async { rig.get("/api/session").await["track"]["state"].clone() };
    let end = Instant::now() + Duration::from_secs(120);
    while tracks().await != "tracking" {
        assert!(Instant::now() < end, "Track is {}", tracks().await);
        seconds(1).await;
    }
    taken(&rig, json!({"percent": {"A": 50}}), (false, [50.0, 40.0])).await;
    seconds(10).await;
    assert_eq!(tracks().await, "tracking");
}

#[tokio::test(start_paused = true)]
async fn us8_s3_a_body_that_is_neither() {
    let rig = by_hand().await;
    for body in [
        json!({}),
        json!([]),
        json!({"auto": false}),
        json!({"auto": true, "percent": {"A": 1}}),
        json!({"percent": {}}),
        json!({"percent": {"A": 50.5}}),
        json!({"percent": {"A": 101}}),
        json!({"percent": {"A": -1}}),
        json!({"percent": {"C": 1}}),
        json!({"auto": true, "led": true}),
        // What is right beside what is wrong is not taken either.
        json!({"percent": {"A": 1, "C": 1}}),
        json!({"percent": {"A": "50"}}),
    ] {
        refused(&rig, body, 400, "").await;
        assert_eq!(at_the_box(&rig), BY_HAND);
    }
}

#[tokio::test(start_paused = true)]
async fn us8_s4_a_box_that_cannot_be_set() {
    let auto = || json!({"auto": true});
    let nothing = Value::Null;
    for (state, words) in [
        ("waiting", WAITING),
        (
            "starting",
            "the dew heaters are just starting, try again in half a minute",
        ),
        ("not_answering", SILENT),
        ("not_plugged_in", GONE),
        ("left_out", "the dew heaters are left out for tonight"),
        ("no_link", "the scope node is not connected"),
    ] {
        let rig = Rig::without_frames().await;
        rig.dew.set_by_hand(60.0, 100.0);
        let busy = (state == "waiting").then(|| rig.imaging.lease("the test").unwrap());
        rig.dew.never_answer(state == "starting");
        if ["waiting", "starting"].contains(&state) {
            rig.dew.plug_in();
        } else {
            rig.read().await;
        }
        let mut problem = &nothing;
        let gone = only("gone");
        match state {
            "not_answering" => rig.dew.set_answering(false),
            "not_plugged_in" => rig.dew.unplug(),
            "left_out" => drop(rig.ask("PUT", BOX, json!({"tonight": false})).await),
            "no_link" => rig.cut().await,
            _ => {}
        }
        if ["not_answering", "not_plugged_in"].contains(&state) {
            problem = &gone;
        }
        rig.within(30, state, problem.clone()).await;
        refused(&rig, auto(), 409, words).await;
        assert_eq!(at_the_box(&rig), BY_HAND, "{state}");
        drop(busy);
    }

    let rig = by_hand().await;
    let unknown = DEW.replace("simulated-dew-heaters", "another");
    let (status, answer) = request(&rig.app, "PUT", &unknown, auto()).await;
    assert_eq!(status, 404);
    assert!(answer["error"].is_string());
    let foreign = Request::put(DEW)
        .header(header::HOST, "127.0.0.1")
        .header(header::ORIGIN, "http://elsewhere.example")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(auto().to_string()))
        .unwrap();
    let answer = tower::ServiceExt::oneshot(rig.app.clone(), foreign).await;
    assert_eq!(answer.unwrap().status(), 403);
    assert_eq!(at_the_box(&rig), BY_HAND);
}

#[tokio::test(start_paused = true)]
async fn us8_s4_what_happened_since_the_last_reading() {
    // The console still has it `ready`, and the node knows better.
    let rig = by_hand().await;
    let auto = || json!({"auto": true});
    rig.dew.set_answering(false);
    refused(&rig, auto(), 409, SILENT).await;
    rig.dew.set_answering(true);
    // It falls silent in the middle of a setting.
    rig.dew.take_after(Duration::from_secs(3));
    let falls_silent = async {
        seconds(1).await;
        rig.dew.set_answering(false);
    };
    tokio::join!(refused(&rig, auto(), 409, SILENT), falls_silent);
    rig.dew.set_answering(true);
    rig.within(10, "ready", Value::Null).await;
    rig.dew.unplug();
    refused(&rig, auto(), 409, GONE).await;
    rig.dew.plug_in();
    refused(&rig, auto(), 409, WAITING).await;
    assert_eq!(at_the_box(&rig), BY_HAND);
}

#[tokio::test(start_paused = true)]
async fn us8_s5_a_setting_it_does_not_take() {
    let rig = Rig::reading().await;
    rig.dew.ignore_settings(true);
    let words = "It didn't take that. It is still automatic";
    refused(&rig, json!({"percent": {"A": 40}}), 502, words).await;
    let list = rig.get("/api/accessories").await;
    assert_eq!(shown(&list), (true, [40.0, 40.0]));

    rig.dew.ignore_settings(false);
    let both = json!({"percent": {"A": 60, "B": 100}});
    taken(&rig, both, BY_HAND).await;
    rig.dew.ignore_settings(true);
    let half = || json!({"percent": {"A": 50}});
    refused(&rig, half(), 502, STILL).await;
    // Where nothing hangs, nothing is said of it.
    let nothing = json!({"names": {"B": ""}});
    rig.ask("PUT", BOX, nothing).await;
    let words = "It didn't take that. It is still at 60%";
    refused(&rig, half(), 502, words).await;
}

#[tokio::test(start_paused = true)]
async fn us8_s5_one_that_takes_too_long() {
    let rig = by_hand().await;
    let half = || json!({"percent": {"A": 50}});
    rig.dew.take_after(Duration::from_secs(60));
    let asked = Instant::now();
    refused(&rig, half(), 502, STILL).await;
    assert_eq!(asked.elapsed().as_secs(), 35);

    // What was asked stands by then after all, whoever brought it about.
    let rig = by_hand().await;
    rig.dew.take_after(Duration::from_secs(60));
    let brought_about = async {
        seconds(33).await;
        // As the box keeps half heat.
        rig.dew.set_by_hand(49.8039, 100.0);
    };
    let (list, ()) = tokio::join!(rig.ask("PUT", DEW, half()), brought_about);
    assert_eq!(shown(&list), (false, [50.0, 100.0]));
}

#[tokio::test(start_paused = true)]
async fn us8_s5_the_link_is_lost_in_the_middle_of_it() {
    let rig = by_hand().await;
    rig.dew.take_after(Duration::from_secs(20));
    let cut = async {
        seconds(5).await;
        rig.cut().await;
    };
    let asked = Instant::now();
    let auto = json!({"auto": true});
    tokio::join!(refused(&rig, auto, 502, NOBODY_KNOWS), cut);
    assert!(asked.elapsed() < Duration::from_secs(15));
}

#[test]
fn us8_s5_the_words() {
    let reads = |automatic, levels: &[f64]| DewReply {
        automatic,
        heaters: ["A", "B"].iter().zip(levels).map(heater).collect(),
        ..DewReply::default()
    };
    fn heater((socket, percent): (&&str, &f64)) -> DewHeater {
        DewHeater {
            socket: socket.to_string(),
            percent: *percent,
            amps: 0.1,
        }
    }
    let half = Heat::Percent(BTreeMap::from([("A".into(), 50.0)]));
    let named = |names: &[(&str, &str)]| -> BTreeMap<String, String> {
        let names = names.iter().map(|(a, b)| (a.to_string(), b.to_string()));
        names.collect()
    };
    let none = named(&[]);
    let off = "It didn't take that, and automatic is off now. It is at 40% and 40%";
    let still_automatic = "It didn't take that. It is still automatic";
    for (was_automatic, asked, now, names, words) in [
        (true, &half, Some(reads(false, &[40.0, 40.0])), &none, off),
        (true, &half, None, &none, NOBODY_KNOWS),
        (false, &half, None, &none, NOBODY_KNOWS),
        // The level asked for, but not by hand.
        (
            true,
            &half,
            Some(reads(true, &[50.0, 50.0])),
            &none,
            still_automatic,
        ),
        (
            false,
            &half,
            Some(reads(false, &[60.0, 100.0])),
            &none,
            STILL,
        ),
        (
            false,
            &Heat::Automatic,
            Some(reads(false, &[60.0, 100.0])),
            &none,
            STILL,
        ),
        // Rounded as everywhere, and a little too far from what was asked.
        (
            false,
            &half,
            Some(reads(false, &[50.6, 0.0])),
            &none,
            "It didn't take that. It is still at 51% and 0%",
        ),
        // One heater, one of two with nothing on the other, and two with nothing on them.
        (
            false,
            &half,
            Some(reads(false, &[60.0])),
            &none,
            "It didn't take that. It is still at 60%",
        ),
        (
            false,
            &half,
            Some(reads(false, &[60.0, 100.0])),
            &named(&[("A", ""), ("B", "Finder camera")]),
            "It didn't take that. It is still at 100%",
        ),
        (
            false,
            &half,
            Some(reads(false, &[60.0, 100.0])),
            &named(&[("A", ""), ("B", "")]),
            STILL,
        ),
    ] {
        let found = verdict(was_automatic, asked, now.as_ref(), names);
        assert_eq!(found, Err(words.to_owned()));
    }
    for (asked, now) in [
        (&half, reads(false, &[49.8039, 7.0])),
        (&half, reads(false, &[50.5, 7.0])),
        (&Heat::Automatic, reads(true, &[0.0, 0.0])),
    ] {
        for was_automatic in [true, false] {
            let found = verdict(was_automatic, asked, Some(&now), &none);
            assert_eq!(found, Ok(()));
        }
    }
}
