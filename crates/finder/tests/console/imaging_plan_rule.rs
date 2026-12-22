//! 077 US1: literal spans and shares, analytic altitude functions, and the spec's
//! independent solar times. Time arithmetic is exact unless a tolerance is stated.

use finder::{
    goto,
    imaging::plan::{
        self,
        rule::{self, Item, Next, Share, Start},
    },
    session::Site,
    sky::{self, Observer},
    targets,
};
use serde_json::{json, Value};

const T: f64 = 1_768_528_800.0;
const SITE: Site = Site {
    lat_deg: 40.0,
    lon_deg: -75.0,
};

fn near(actual: f64, wanted: f64, tolerance: f64) {
    assert!(
        (actual - wanted).abs() <= tolerance,
        "{actual} != {wanted} within {tolerance} s"
    );
}

fn item(share: Share, rise: f64, set: f64) -> Item {
    Item {
        share,
        keep_subs: true,
        spans: vec![(rise, set)],
        stacked_s: 0.0,
        stacked_subs: 0,
        last_start: None,
        failed_at: None,
    }
}

fn time_item(set: f64) -> Item {
    item(Share::Time(3600.0), T - 3600.0, set)
}

fn start(answer: Next) -> Start {
    match answer {
        Next::Start(start) => start,
        other => panic!("wanted a start, got {other:?}"),
    }
}

fn two_items() -> Vec<Item> {
    vec![time_item(T + 7200.0), time_item(T + 5400.0)]
}

#[test]
fn scenario_01_finds_the_analytic_rise_and_set() {
    // Solving 60 - |t - 10000| / 100 = 15 gives 5500 and 14500.
    let spans = rule::spans(|t| 60.0 - (t - 10_000.0).abs() / 100.0, 0.0, 20_000.0, 15.0);
    assert_eq!(spans.len(), 1);
    near(spans[0].0, 5500.0, 1.0);
    near(spans[0].1, 14_500.0, 1.0);
}

#[test]
fn scenario_02_clips_an_up_span_to_the_requested_window() {
    assert_eq!(
        rule::spans(
            |t| 60.0 - (t - 10_000.0).abs() / 100.0,
            8000.0,
            12_000.0,
            15.0
        ),
        vec![(8000.0, 12_000.0)]
    );
}

#[test]
fn scenario_03_finds_both_periodic_spans_in_order() {
    let spans = rule::spans(
        |t| 20.0 - (t.rem_euclid(10_000.0) - 5000.0).abs() / 100.0,
        0.0,
        20_000.0,
        15.0,
    );
    assert_eq!(spans.len(), 2);
    for (actual, wanted) in spans.iter().zip([(4500.0, 5500.0), (14_500.0, 15_500.0)]) {
        near(actual.0, wanted.0, 1.0);
        near(actual.1, wanted.1, 1.0);
    }
}

#[test]
fn scenario_04_night_agrees_with_the_independent_solar_oracle() {
    // Spec's Almanac solar position and IAU 1982 sidereal-time calculation, ±120 s.
    let night = rule::night(SITE.lat_deg, SITE.lon_deg, T).unwrap();
    near(night.end, 1_768_560_246.0, 120.0);
    near(night.sunrise, 1_768_565_971.0, 120.0);
    assert!(goto::sun_horizontal(SITE.lat_deg, SITE.lon_deg, night.end - 60.0).0 < -18.0);
    assert!(goto::sun_horizontal(SITE.lat_deg, SITE.lon_deg, night.end + 60.0).0 > -18.0);
}

#[test]
fn scenario_05_refuses_after_dawn_before_sunrise() {
    assert_eq!(
        rule::night(SITE.lat_deg, SITE.lon_deg, T + 34_200.0).unwrap_err(),
        "the night is over: astronomical dawn has passed"
    );
}

#[test]
fn scenario_06_refuses_a_summer_without_astronomical_darkness() {
    assert_eq!(
        rule::night(60.0, 10.0, 1_782_000_000.0).unwrap_err(),
        "the Sun does not reach 18° below the horizon in the next 24 hours"
    );
}

#[test]
fn scenario_07_target_crossings_bracket_the_altitude_level() {
    let target = targets::find("M42").unwrap();
    let spans = rule::target_spans(target, SITE, 16.0, T, T + 30_000.0);
    // Non-vacuous: M42 sets in this window at this site.
    assert!(!spans.is_empty());
    assert!(spans.iter().any(|span| span.1 < T + 30_000.0));
    let altitude = |time| {
        let place = target.at(time);
        sky::alt_az(
            place.ra_deg,
            place.dec_deg,
            &Observer {
                lat: SITE.lat_deg,
                lon: SITE.lon_deg,
                time,
            },
        )
        .0
    };
    for (rise, set) in spans {
        if set < T + 30_000.0 {
            assert!(altitude(set - 2.0) >= 16.0);
            assert!(altitude(set + 2.0) < 16.0);
        }
        if rise > T {
            assert!(altitude(rise - 2.0) < 16.0);
            assert!(altitude(rise + 2.0) >= 16.0);
        }
    }
}

#[test]
fn scenario_08_starts_the_target_that_sets_first() {
    let mut items = two_items();
    items.push(item(Share::UntilSet, T, T + 20_000.0));
    let chosen = start(rule::next(&items, T, T + 36_000.0));
    assert_eq!(chosen.item, 1);
    assert_eq!(chosen.duration_s, 3600.0);
    assert!(chosen.keep_subs);
    assert_eq!(chosen.subs, None);
}

#[test]
fn scenario_09_equal_sets_at_dawn_keep_typed_order() {
    let items = vec![time_item(T + 50_000.0), time_item(T + 50_000.0)];
    assert_eq!(start(rule::next(&items, T, T + 36_000.0)).item, 0);
}

#[test]
fn scenario_10_requires_300_seconds_after_the_240_second_allowance() {
    let mut items = vec![time_item(T + 20_000.0), time_item(T + 539.0)];
    assert_eq!(start(rule::next(&items, T, T + 36_000.0)).item, 0);
    items[1].spans[0].1 = T + 540.0;
    let chosen = start(rule::next(&items, T, T + 36_000.0));
    assert_eq!(chosen.item, 1);
    assert_eq!(chosen.duration_s, 3600.0);
}

#[test]
fn scenario_11_a_time_share_needs_at_least_300_seconds_left() {
    let mut items = vec![time_item(T + 20_000.0)];
    items[0].stacked_s = 3301.0;
    assert!(rule::done(&items[0]));
    assert!(matches!(rule::next(&items, T, T + 36_000.0), Next::End));
    items[0].stacked_s = 3300.0;
    assert!(!rule::done(&items[0]));
    let chosen = start(rule::next(&items, T, T + 36_000.0));
    assert_eq!(chosen.item, 0);
    assert_eq!(chosen.duration_s, 300.0);
}

#[test]
fn scenario_12_holds_a_failed_item_until_other_items_have_had_a_turn() {
    let mut items = vec![time_item(T + 5000.0), time_item(T + 9000.0)];
    items[0].last_start = Some(1);
    items[0].failed_at = Some(1);
    assert_eq!(start(rule::next(&items, T, T + 36_000.0)).item, 1);
    items[1].last_start = Some(2);
    assert_eq!(start(rule::next(&items, T, T + 36_000.0)).item, 0);
}

#[test]
fn scenario_13_retries_a_failed_item_when_it_is_alone() {
    let mut items = vec![time_item(T + 9000.0)];
    items[0].last_start = Some(1);
    items[0].failed_at = Some(1);
    assert_eq!(start(rule::next(&items, T, T + 36_000.0)).item, 0);
}

#[test]
fn scenario_14_waits_for_a_rise_only_when_it_leaves_a_stretch_before_dawn() {
    let mut items = vec![item(Share::Time(3600.0), T + 1800.0, T + 9000.0)];
    assert!(matches!(rule::next(&items, T, T + 30_000.0), Next::Wait(at) if at == T + 1800.0));
    items[0].spans = vec![(T + 29_600.0, T + 40_000.0)];
    assert!(matches!(rule::next(&items, T, T + 30_000.0), Next::End));
}

#[test]
fn scenario_15_until_set_and_sub_count_starts_carry_the_run_limits() {
    let mut items = vec![item(Share::UntilSet, T - 600.0, T + 5000.0)];
    assert!(!rule::done(&items[0]));
    let chosen = start(rule::next(&items, T, T + 36_000.0));
    assert_eq!(chosen.item, 0);
    assert_eq!(chosen.duration_s, 43_200.0);
    assert_eq!(chosen.subs, None);
    items[0] = item(Share::Subs(200), T - 600.0, T + 6000.0);
    items[0].stacked_subs = 50;
    items[0].keep_subs = false;
    let chosen = start(rule::next(&items, T, T + 36_000.0));
    assert_eq!(chosen.item, 0);
    assert_eq!(chosen.subs, Some(150));
    assert_eq!(chosen.duration_s, 43_200.0);
    assert!(!chosen.keep_subs);
    items[0].stacked_subs = 200;
    assert!(rule::done(&items[0]));
    assert!(matches!(rule::next(&items, T, T + 36_000.0), Next::End));
}

#[test]
fn scenario_16_expected_night_uses_the_same_rule_and_counts_the_short_share() {
    // Hand arithmetic: B 240 + 3600; then A 240 + 3120, stopped by its set.
    let items = two_items();
    let expected = rule::expected(&items, T, T + 36_000.0, 10.0);
    assert_eq!(expected.runs.len(), 2);
    let b = &expected.runs[0];
    assert_eq!(
        (b.item, b.start, b.stacking_from, b.end, b.until),
        (1, T, T + 240.0, T + 3840.0, "share")
    );
    let a = &expected.runs[1];
    assert_eq!(
        (a.item, a.start, a.stacking_from, a.end, a.until),
        (0, T + 3840.0, T + 4080.0, T + 7200.0, "set")
    );
    assert_eq!(expected.stacked_s, vec![3120.0, 3600.0]);
    assert_eq!(expected.short, vec![true, false]);
    // A forecast cannot change the supplied progress or turns.
    assert!(items
        .iter()
        .all(|i| i.stacked_s == 0.0 && i.last_start.is_none()));
}

#[test]
fn scenario_17_disk_counts_kept_subs_or_the_largest_temporary_run() {
    let mut items = two_items();
    let expected = rule::expected(&items, T, T + 36_000.0, 10.0);
    // 2 stacks + (312 + 360) subs, or 2 stacks + max(312, 360) subs.
    assert_eq!(
        rule::disk_need(&expected, &items, 10.0, 32_000_000, 260_000_000),
        22_024_000_000
    );
    for item in &mut items {
        item.keep_subs = false;
    }
    assert_eq!(
        rule::disk_need(&expected, &items, 10.0, 32_000_000, 260_000_000),
        12_040_000_000
    );
}

#[test]
fn scenario_18_sub_size_is_two_bytes_per_binned_pixel() {
    assert_eq!(rule::sub_bytes(4944, 3284, 1), 32_472_192);
    assert_eq!(rule::sub_bytes(4944, 3284, 2), 8_118_048);
    assert_eq!(rule::sub_bytes(4944, 3284, 0), 32_472_192);
    assert_eq!(rule::sub_bytes(5, 7, 2), 12); // floor each dimension before multiplying
}

fn refused(body: Value, words: &str) {
    assert_eq!(plan::validate(&body).unwrap_err(), words, "body: {body}");
}

#[test]
fn scenario_19_validates_each_request_in_the_declared_order() {
    let validated = plan::validate(&json!({"items":[
        {"target":"M42","duration_s":3600},
        {"target":"M45","until_set":true,"keep_subs":false},
        {"target":"NGC 752","subs":200}
    ]}))
    .unwrap();
    assert_eq!(validated.len(), 3);
    for (item, name) in validated.iter().zip(["M42", "M45", "NGC 752"]) {
        assert_eq!(item.target, name);
        assert_eq!(item.name, name);
    }
    assert!(matches!(validated[0].share, Share::Time(3600.0)));
    assert!(matches!(validated[1].share, Share::UntilSet));
    assert!(matches!(validated[2].share, Share::Subs(200)));
    assert!(validated[0].keep_subs && !validated[1].keep_subs && validated[2].keep_subs);
    assert!(plan::validate(&json!({"items":[]})).unwrap().is_empty());
    refused(json!({}), "items must be a list of at most 20 targets");
    refused(
        json!({"items":vec![json!({"target":"M42","duration_s":3600}); 21]}),
        "items must be a list of at most 20 targets",
    );
    refused(json!({"items":[42]}), "each item must be an object");
    refused(
        json!({"items":[{"target":42,"duration_s":3600}]}),
        "target must be a catalog id, a planet's name or a sky position",
    );
    for item in [
        json!({"target":"M42","duration_s":3600,"subs":200}),
        json!({"target":"M42"}),
    ] {
        refused(
            json!({"items":[item]}),
            "each item takes one of duration_s, until_set or subs",
        );
    }
    for duration in [299, 43_201] {
        refused(
            json!({"items":[{"target":"M42","duration_s":duration}]}),
            "duration_s must be from 300 to 43200",
        );
    }
    refused(
        json!({"items":[{"target":"M42","subs":0}]}),
        "subs must be from 1 to 100000",
    );
    refused(
        json!({"items":[{"target":"M42","until_set":false}]}),
        "until_set must be true",
    );
    refused(
        json!({"items":[{"target":"M999","duration_s":3600}]}),
        "unknown target \"M999\"",
    );
    refused(
        json!({"items":[],"exposure_ms":1000}),
        "unknown key exposure_ms",
    );
    refused(
        json!({"items":[{"target":"M42","duration_s":3600,"exposure_ms":1000}]}),
        "unknown key exposure_ms",
    );
    // Body keys, then each item's keys, target, share, in typed item order.
    refused(json!({"exposure_ms":1}), "unknown key exposure_ms");
    refused(
        json!({"items":[{"exposure_ms":1}]}),
        "unknown key exposure_ms",
    );
    refused(
        json!({"items":[{"target":"M999"}]}),
        "unknown target \"M999\"",
    );
    refused(
        json!({"items":[{"target":"M42"},{"exposure_ms":1}]}),
        "each item takes one of duration_s, until_set or subs",
    );
}

#[test]
fn scenario_20_glossary_defines_imaging_plan_and_rest_in_place() {
    let text =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../../GLOSSARY.md")).unwrap();
    let run = text.find("**Imaging run**:").unwrap();
    let plan = text.find("**Imaging plan**:").unwrap();
    let rest = text.find("**Rest**:").unwrap();
    assert!(run < plan && plan < rest);
    let plan_entry = &text[plan..rest];
    for words in [
        "a list of imaging targets for one night",
        "starts one imaging run at a time",
        "of the targets up now, the one that sets soonest",
    ] {
        assert!(plan_entry.contains(words), "missing {words}");
    }
    let avoid = plan_entry
        .lines()
        .find(|line| line.starts_with("_Avoid_:"))
        .unwrap();
    for word in ["night plan", "schedule", "sequence", "queue"] {
        assert!(avoid.contains(word));
    }
    let rest_entry = text[rest..]
        .split("\n### ")
        .next()
        .unwrap()
        .split("\n**")
        .next()
        .unwrap();
    for words in [
        "where an imaging plan leaves the telescope",
        "toward the visible pole",
        "before sunrise",
    ] {
        assert!(rest_entry.contains(words), "missing {words}");
    }
    assert!(rest_entry
        .lines()
        .any(|line| line.starts_with("_Avoid_:") && line.contains("park")));
}

#[test]
fn spans_sample_the_bounds_and_never_miss_a_300_second_span() {
    // Record samples of an always-down function: no bisection is needed.
    let samples = std::cell::RefCell::new(Vec::new());
    assert!(rule::spans(
        |time| {
            samples.borrow_mut().push(time);
            0.0
        },
        7.0,
        192.0,
        15.0
    )
    .is_empty());
    assert_eq!(*samples.borrow(), vec![7.0, 67.0, 127.0, 187.0, 192.0]);
    // Each possible integral phase relative to the 60 s sample spacing.
    for rise in 1..=60 {
        let rise = f64::from(rise);
        let spans = rule::spans(|time| 165.0 - (time - rise - 150.0).abs(), 0.0, 600.0, 15.0);
        assert_eq!(spans.len(), 1);
        near(spans[0].0, rise, 1.0);
        near(spans[0].1, rise + 300.0, 1.0);
    }
    assert_eq!(rule::spans(|_| 15.0, 7.0, 192.0, 15.0), vec![(7.0, 192.0)]);
}

#[test]
fn expected_sub_shares_use_the_exposure_and_spend_exactly_the_sub_count() {
    let mut sub_item = item(Share::Subs(200), T, T + 5000.0);
    sub_item.stacked_subs = 50;
    sub_item.stacked_s = 500.0;
    let expected = rule::expected(&[sub_item], T, T + 36_000.0, 10.0);
    assert_eq!(expected.runs.len(), 1);
    assert_eq!(expected.runs[0].end, T + 1740.0); // 240 + 150 × 10
    assert_eq!(expected.runs[0].until, "share");
    assert_eq!(expected.stacked_s, vec![2000.0]);
    assert_eq!(expected.short, vec![false]);

    // Unix timestamps round 0.3 s slightly down; that must not leave one sub
    // behind and create another run with another 240 s allowance.
    let expected = rule::expected(&[item(Share::Subs(3), T, T + 5000.0)], T, T + 36_000.0, 0.1);
    assert_eq!(expected.runs.len(), 1);
    near(expected.runs[0].end, T + 240.3, 0.000_001);
    assert_eq!(expected.short, vec![false]);
}

#[test]
fn expected_waits_and_names_share_set_and_dawn_in_tie_order() {
    for (share, set, night_end, until) in [
        (Share::Time(3600.0), T + 5640.0, T + 5640.0, "share"),
        (Share::UntilSet, T + 5640.0, T + 5640.0, "set"),
        (Share::UntilSet, T + 6000.0, T + 5640.0, "dawn"),
    ] {
        let expected = rule::expected(&[item(share, T + 1800.0, set)], T, night_end, 10.0);
        assert_eq!(expected.runs.len(), 1);
        let run = &expected.runs[0];
        assert_eq!(
            (run.start, run.stacking_from, run.end, run.until),
            (T + 1800.0, T + 2040.0, T + 5640.0, until)
        );
        assert_eq!(expected.stacked_s, vec![3600.0]);
        assert_eq!(expected.short, vec![false]);
    }
    let expected = rule::expected(
        &[item(Share::UntilSet, T + 6000.0, T + 7000.0)],
        T,
        T + 5000.0,
        10.0,
    );
    assert!(expected.runs.is_empty());
    assert_eq!(expected.stacked_s, vec![0.0]);
    assert_eq!(expected.short, vec![true]);
}

#[test]
fn disk_rounds_each_run_up_and_keeps_only_the_largest_temporary_run() {
    let mut items = vec![
        item(Share::UntilSet, T, T + 541.0),
        item(Share::UntilSet, T + 600.0, T + 1151.0),
    ];
    items[0].spans.push((T + 1200.0, T + 1761.0));
    items[1].keep_subs = false;
    let expected = rule::expected(&items, T, T + 2000.0, 10.0);
    assert_eq!(expected.runs.len(), 3);
    // Run stacking is 301, 311, 321 seconds: 31, 32, 33 subs rounded up.
    // Three stacks, 31 + 33 kept subs, and 32 temporary subs.
    assert_eq!(rule::disk_need(&expected, &items, 10.0, 100, 1000), 12_600);
    items[0].keep_subs = false;
    assert_eq!(rule::disk_need(&expected, &items, 10.0, 100, 1000), 6300);
    let empty = rule::expected(&[], T, T + 2000.0, 10.0);
    assert_eq!(rule::disk_need(&empty, &[], 10.0, 100, 1000), 0);
}

#[test]
fn validation_keeps_typed_aliases_and_planets_and_rejects_wrong_value_kinds() {
    let items = plan::validate(&json!({"items":[
        {"target":"ngc1976","duration_s":300},
        {"target":"jupiter","until_set":true},
        {"target":"M42","duration_s":43200},
        {"target":"M45","subs":100000}
    ]}))
    .unwrap();
    assert_eq!((&*items[0].target, &*items[0].name), ("ngc1976", "M42"));
    assert_eq!((&*items[1].target, &*items[1].name), ("jupiter", "Jupiter"));
    assert_eq!(
        plan::validate(&json!({"items":vec![json!({"target":"M42","subs":1}); 20]}))
            .unwrap()
            .len(),
        20
    );
    for body in [
        Value::Null,
        json!([]),
        json!({"items":null}),
        json!({"items":{}}),
    ] {
        refused(body, "items must be a list of at most 20 targets");
    }
    refused(
        json!({"items":[{}]}),
        "target must be a catalog id, a planet's name or a sky position",
    );
    for value in [Value::Null, json!(true), json!("300")] {
        refused(
            json!({"items":[{"target":"M42","duration_s":value}]}),
            "duration_s must be from 300 to 43200",
        );
    }
    for value in [
        Value::Null,
        json!(-1),
        json!(1.5),
        json!(100001),
        json!("2"),
    ] {
        refused(
            json!({"items":[{"target":"M42","subs":value}]}),
            "subs must be from 1 to 100000",
        );
    }
    for value in [Value::Null, json!(1), json!("true")] {
        refused(
            json!({"items":[{"target":"M42","until_set":value}]}),
            "until_set must be true",
        );
    }
    refused(
        json!({"items":[{"target":"M42","subs":1,"keep_subs":"true"}]}),
        "keep_subs must be a boolean",
    );
}

// 092 US6-S7: a set after the night's end counts as setting at the night's end, so
// two such sets tie there and the typed order decides, whichever really sets later.
#[test]
fn sets_after_the_nights_end_tie_there_and_typed_order_decides() {
    // Both can run at T; A (typed first) sets at T + 40,000, B at T + 35,000.
    let items = vec![time_item(T + 40_000.0), time_item(T + 35_000.0)];
    // The night ends at T + 30,000, before either set: A, by typed order.
    assert_eq!(start(rule::next(&items, T, T + 30_000.0)).item, 0);
    // Negative control: when the night outlasts B's set, B sets first inside it.
    assert_eq!(start(rule::next(&items, T, T + 36_000.0)).item, 1);
}
