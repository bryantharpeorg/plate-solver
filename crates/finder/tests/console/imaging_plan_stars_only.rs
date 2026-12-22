//! 098 US1: a mosaic panel for stars only, a quarter of the share. Shares, panel
//! names, words and seconds are literals from the spec; the runs a plan asks for
//! are read from the scripted parts' recorded calls. Console time follows paused
//! tokio time.

use std::{path::Path, sync::Arc, time::Duration};

use finder::{
    imaging::{
        plan::{
            self,
            rule::{self, Item, Next},
            script::{Script, Scripted},
            Plan, PlanItem, Share,
        },
        run::By,
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::support::Scratch;

const T: f64 = 1_768_528_800.0;

/// A mosaic of M42 at a 19′ step, with `panels`' keys put into its `mosaic`.
fn mosaic_of(columns: u32, rows: u32, seconds: u32, panels: Value) -> Value {
    let mut item = json!({
        "target":"M42",
        "mosaic":{"columns":columns,"rows":rows,"step_arcmin":19},
        "duration_s":seconds
    });
    for (key, value) in panels.as_object().unwrap() {
        item["mosaic"][key] = value.clone();
    }
    item
}

fn read(item: Value) -> Vec<PlanItem> {
    plan::validate(&json!({"items":[item]})).unwrap()
}

/// Each item's target and share.
fn panels(items: &[PlanItem]) -> Vec<(&str, Share)> {
    items
        .iter()
        .map(|item| (item.target.as_str(), item.share))
        .collect()
}

#[test]
fn scenario_01_a_stars_only_panel_takes_a_quarter_of_the_share() {
    let marked = || json!({"half":[3],"stars_only":[7],"leave_out":[9]});
    let items = read(mosaic_of(3, 3, 1200, marked()));
    assert_eq!(
        panels(&items),
        [
            ("M42 19' E 19' N", 1200.0),
            ("M42 19' N", 1200.0),
            ("M42 19' W 19' N", 600.0),
            ("M42 19' E", 1200.0),
            ("M42", 1200.0),
            ("M42 19' W", 1200.0),
            ("M42 19' E 19' S", 300.0),
            ("M42 19' S", 1200.0),
        ]
        .map(|(name, seconds)| (name, Share::Time(seconds)))
    );
    // A quarter of an hour, and at least 300 s of a shorter share.
    for (share, quarter) in [(3600, 900.0), (900, 300.0)] {
        let items = read(mosaic_of(3, 3, share, marked()));
        assert_eq!(
            panels(&items)[6],
            ("M42 19' E 19' S", Share::Time(quarter)),
            "{share}"
        );
    }

    // A count of subs is a quarter, rounded up.
    let items = read(json!({
        "target":"NGC 7000",
        "mosaic":{"columns":2,"rows":1,"step_arcmin":19,"stars_only":[2]},
        "subs":101
    }));
    assert_eq!(
        panels(&items),
        [
            ("NGC 7000 9.5' E", Share::Subs(101)),
            ("NGC 7000 9.5' W", Share::Subs(26)),
        ]
    );
}

#[test]
fn scenario_02_a_wrong_stars_only_is_refused_and_nine_stars_only_panels_are_taken() {
    const NUMBERS: &str =
        "half, stars_only and leave_out take panel numbers of the mosaic, each once";
    for marked in [
        json!({"stars_only":[10]}),
        json!({"stars_only":[2,2]}),
        json!({"stars_only":7}),
        json!({"stars_only":[2],"half":[2]}),
        json!({"stars_only":[2],"leave_out":[2]}),
    ] {
        let body = json!({"items":[mosaic_of(3, 3, 1200, marked)]});
        assert_eq!(plan::validate(&body).unwrap_err(), NUMBERS, "body: {body}");
    }

    let all = json!({"stars_only":[1,2,3,4,5,6,7,8,9]});
    let items = read(mosaic_of(3, 3, 300, all));
    assert_eq!(items.len(), 9);
    assert!(items.iter().all(|item| item.share == Share::Time(300.0)));
}

/// Scripted parts at console time `at`, their plan kept in `file`.
struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    fn load(file: &Path, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::with_file(script.steps(), clock.clone(), file);
        Self {
            clock,
            script,
            plan,
        }
    }

    fn set(&self, item: Value) {
        self.plan.set(read(item)).unwrap();
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, at: f64) {
        let left = at - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_03_the_view_and_the_file_keep_stars_only() {
    let scratch = Scratch::new("imaging-plan-stars-only-view");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(&file, T);
    rig.set(mosaic_of(2, 1, 1200, json!({"stars_only":[2]})));
    let view = rig.view();
    assert_eq!(view["items"][1]["duration_s"], 300.0, "{view}");
    let request = &view["mosaics"][0]["request"];
    assert_eq!(request["mosaic"]["stars_only"], json!([2]), "{view}");
    assert_eq!(request["duration_s"], 1200.0, "{view}");
    assert_eq!(
        panels(&read(request.clone())),
        [
            ("M42 9.5' E", Share::Time(1200.0)),
            ("M42 9.5' W", Share::Time(300.0)),
        ]
    );
    drop(rig);

    let rig = Rig::load(&file, T);
    let again = rig.view();
    assert_eq!(again["mosaics"], view["mosaics"], "{again}");
    assert_eq!(again["items"][1]["duration_s"], 300.0, "{again}");

    // A mosaic with no such panel says nothing of it.
    for marked in [json!({}), json!({"stars_only":[],"half":[2]})] {
        rig.set(mosaic_of(2, 1, 1200, marked));
        let view = rig.view();
        let mosaic = &view["mosaics"][0]["request"]["mosaic"];
        assert_eq!(mosaic["columns"], 2, "{view}");
        assert!(mosaic.get("stars_only").is_none(), "{view}");
    }
}

/// An item up from an hour before `T` until `T + sets_in`.
fn item(share_s: f64, stacked_s: f64, sets_in: f64) -> Item {
    Item {
        share: Share::Time(share_s),
        keep_subs: true,
        spans: vec![(T - 3600.0, T + sets_in)],
        stacked_s,
        stacked_subs: 0,
        last_start: None,
        failed_at: None,
    }
}

#[test]
fn scenario_04_a_share_is_not_done_until_half_of_it_is_spent() {
    for (share_s, stacked_s, done) in [
        (300.0, 0.0, false),
        (300.0, 150.0, false),
        (300.0, 151.0, true),
        (400.0, 200.0, false),
        (400.0, 201.0, true),
        (600.0, 300.0, false),
        (600.0, 301.0, true),
        (3600.0, 3300.0, false),
        (3600.0, 3301.0, true),
    ] {
        assert_eq!(
            rule::done(&item(share_s, stacked_s, 20_000.0)),
            done,
            "{stacked_s} of {share_s}"
        );
    }
}

#[test]
fn scenario_05_a_short_share_starts_with_room_for_all_that_is_left() {
    for (stacked_s, sets_in, duration_s) in [
        (150.0, 390.0, Some(150.0)),
        (150.0, 389.0, None),
        (0.0, 540.0, Some(300.0)),
        (0.0, 539.0, None),
    ] {
        let items = [item(300.0, stacked_s, sets_in)];
        let started = match rule::next(&items, T, T + 36_000.0) {
            Next::Start(start) => Some(start.duration_s),
            Next::End => None,
            Next::Wait(at) => panic!("nothing rises later: {at}"),
        };
        assert_eq!(
            started, duration_s,
            "{stacked_s} stacked, sets in {sets_in}"
        );
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_06_a_restart_leaves_a_cut_stars_only_panel_to_be_finished() {
    let scratch = Scratch::new("imaging-plan-stars-only-restart");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(&file, T);
    rig.set(mosaic_of(2, 1, 600, json!({"stars_only":[2]})));
    rig.script.push(Scripted::Ends {
        lead_s: 120.0,
        stack_s: 600.0,
        reason: "duration_limit",
        subs: 60,
        saved: true,
    });
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    // The second run starts about T+721 and has stacked 100 s by T+941.
    rig.until(T + 941.0).await;
    let before = rig.view();
    assert_eq!(before["items"][0]["done"], true, "{before}");
    assert_eq!(before["current"]["target"], "M42 9.5' W", "{before}");
    let saved: Value = serde_json::from_slice(&std::fs::read(&file).unwrap()).unwrap();
    let kept = saved["current"]["stacked_s"].as_f64().unwrap();
    assert!((40.0..=100.0).contains(&kept), "{kept}");
    drop(rig);

    let rig = Rig::load(&file, T + 941.0);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = rig.view();
    assert_eq!(view["items"][0]["done"], true, "{view}");
    assert_eq!(view["items"][1]["done"], false, "{view}");
    rig.until(T + 1005.0).await;
    let calls = rig.script.calls();
    let asked: Vec<_> = calls
        .iter()
        .filter_map(|call| call.strip_prefix("start "))
        .collect();
    let [asked] = asked[..] else {
        panic!("one start after the restart: {calls:?}");
    };
    let seconds: f64 = asked
        .strip_prefix("M42 9.5' W duration_s=")
        .and_then(|rest| rest.strip_suffix(" keep_subs=true"))
        .unwrap_or_else(|| panic!("{asked}"))
        .parse()
        .unwrap();
    assert!((200.0..=260.0).contains(&seconds), "{seconds}");
}
