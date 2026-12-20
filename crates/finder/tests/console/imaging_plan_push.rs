//! 092 US3: a push by hand ends the plan with nothing moved. Literal words, the
//! plan script's recorded calls, a literal saved record and the committed pages
//! are the oracles; console time follows paused tokio time (2 s for the 1 s poll).

use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
    time::Duration,
};

use finder::{
    imaging::{
        plan::{
            self,
            script::{Script, Scripted},
            Plan,
        },
        run::By,
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

const T: f64 = 1_768_528_800.0;
const PUSHED: &str = "The plan ended because the telescope was pushed by hand.";
const NOT_RESTED: &str = "The plan ended because the telescope was pushed by hand. It has not been rested: cap it before sunrise.";
const PUSH_ENDS: [&str; 2] = ["track_off", "cooler_off"];

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    fn with(items: Value, file: Option<&Path>, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = match file {
            Some(path) => Plan::with_file(script.steps(), clock.clone(), path),
            None => Plan::new(script.steps(), clock.clone()),
        };
        if !items.is_null() {
            plan.set(plan::validate(&json!({"items": items})).unwrap())
                .unwrap();
        }
        Self {
            clock,
            script,
            plan,
        }
    }

    fn new(items: Value) -> Self {
        Self::with(items, None, T)
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, elapsed_s: f64) {
        let left = T + elapsed_s - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    /// The calls after the start, which every test here makes first.
    fn after_start(&self) -> Vec<String> {
        self.script.calls()[1..].to_vec()
    }
}

/// The plan has ended `pushed_away` with the push's words; nothing moved.
fn pushed(view: &Value, message: &str) {
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "pushed_away", "{view}");
    assert_eq!(view["ended"]["rested"], false, "{view}");
    assert_eq!(view["ended"]["message"], message, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_01_a_push_ends_the_plan_with_track_and_cooler_off_and_no_rest() {
    let rig = Rig::new(json!([{"target":"M42", "duration_s":3600}]));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(1000.0).await;
    rig.script.end_run("pushed_away", true);
    rig.until(1002.0).await;
    let view = rig.view();
    pushed(&view, NOT_RESTED);
    assert_eq!(rig.after_start(), PUSH_ENDS);
    let last = view["alerts"].as_array().unwrap().last().unwrap();
    assert_eq!(last["kind"], "plan_ended", "{view}");
    assert_eq!(last["message"], NOT_RESTED, "{view}");
    let stacked = view["items"][0]["stacked_s"].as_f64().unwrap();
    assert!(
        (stacked - 880.0).abs() <= 2.0,
        "{stacked} != 880 within 2 s"
    );
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_02_a_push_adds_the_coolers_failure_to_its_words() {
    let rig = Rig::new(json!([{"target":"M42", "duration_s":3600}]));
    rig.plan.set_rest_at_end(false).unwrap();
    rig.script.fail_cooler("no cooler answer");
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(1000.0).await;
    rig.script.end_run("pushed_away", true);
    rig.until(1002.0).await;
    pushed(
        &rig.view(),
        &format!("{NOT_RESTED} The cooler could not be turned off: no cooler answer."),
    );
    assert_eq!(rig.after_start(), PUSH_ENDS);
}

struct Scratch(PathBuf);

impl Scratch {
    fn new() -> Self {
        static NEXT: AtomicU64 = AtomicU64::new(0);
        let path = std::env::temp_dir().join(format!(
            "imaging-plan-push-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir_all(&path).unwrap();
        Self(path.join("imaging-plan.json"))
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        fs::remove_dir_all(self.0.parent().unwrap()).unwrap();
    }
}

// A worked record at T+1320 as 077 US7 writes a resting one: the plan was
// `resting` with reason `pushed_away`, its rest decided false as the end steps
// began and Track not yet turned off.
fn resting_pushed() -> Value {
    json!({
        "format":"imaging-plan/1", "state":"resting", "by":"page",
        "items":[{"target":"M42","name":"M42","duration_s":3600,"keep_subs":true,
            "spans":[[T,T+30_000.0]],"stacked_s":0.0,"stacked_subs":0,
            "runs":0,"failures":0,"last_start":1,"failed_at":null}],
        "night":{"end":T+30_000.0,"sunrise":T+34_000.0}, "turn":1,
        "rest_at_end":true,"stop_marked":false,"stop_rest":null,
        "alerts":[],"message":PUSHED,"next":null,
        "paused_at":null,"fail_streak":0,"retry":0,
        "current":null, "wind":null,
        "ended":{"reason":"pushed_away","at":T+1320.0,"message":PUSHED,
            "rest":false,"rested":false,"track_off":false,"rest_done":false,"cooler_off":false}
    })
}

#[tokio::test(start_paused = true)]
async fn scenario_03_a_restart_finishes_the_push_without_a_rest() {
    let file = Scratch::new();
    fs::write(&file.0, serde_json::to_vec(&resting_pushed()).unwrap()).unwrap();
    let rig = Rig::with(Value::Null, Some(&file.0), T + 1320.0);
    rig.until(1380.0).await;
    assert_eq!(rig.script.calls(), PUSH_ENDS);
    pushed(&rig.view(), NOT_RESTED);
    let saved: Value = serde_json::from_slice(&fs::read(&file.0).unwrap()).unwrap();
    assert_eq!(saved["state"], "ended", "{saved}");
}

#[tokio::test(start_paused = true)]
async fn scenario_06_a_push_read_while_the_run_saves_cancels_the_rest() {
    let rig = Rig::new(json!([{"target":"M42", "until_set":true}]));
    rig.script.set_save_delay(20.0);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(30_000.0).await;
    rig.until(30_005.0).await;
    rig.script.end_run("pushed_away", true);
    rig.until(30_008.0).await;
    assert_eq!(
        rig.after_start(),
        ["stop_run", "track_off", "cooler_off"],
        "the night's end asked the stop, the push cancelled the rest"
    );
    pushed(&rig.view(), NOT_RESTED);
}

fn page(relative: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join(relative);
    fs::read_to_string(&path)
        .unwrap_or_else(|error| panic!("{} must be readable: {error}", path.display()))
}

#[test]
fn scenario_05_the_pages_say_what_a_push_does() {
    let readme = page("README.md");
    let at = readme
        .split_inclusive('\n')
        .scan(0, |offset, line| {
            let start = *offset;
            *offset += line.len();
            Some((start, line))
        })
        .find(|(_, line)| line.trim_end_matches('\n') == "## An imaging plan")
        .map(|(start, line)| start + line.len())
        .expect("README lacks a line that is exactly ## An imaging plan");
    let section = &readme[at..];
    for text in [
        "the plan ends with reason `pushed_away`",
        "Only the console's Stop, a push by hand, or the plan's own stop without the rest, ends a plan set to rest with nothing moved",
    ] {
        assert!(section.contains(text), "README § An imaging plan lacks {text:?}");
    }

    let safety = page("../../docs/safety-and-security.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for text in [
        "the rest at dawn or after any ending but Stop and a push by hand, unless the plan is set not to rest",
        "A console restarted before sunrise carries the plan on by itself: an ending under way goes on at once, its rest included, and a running plan starts its next run about a minute later",
        "A push by hand also ends the plan with nothing moved",
        // The six sentences crates/finder/tests/console/pairing_docs.rs:120-128 pins.
        "**The console asks every other device for a token, over plain HTTP.**",
        "it listens on every network its computer joins.",
        "**The token crosses the air in the clear** on every request,",
        "**Any device, and any web page open in a browser on that network, can stop the mount.**",
        "**Every request but Stop must name an allowed host,** from the console's own computer too,",
        "**`/mcp` takes the same token from another device.**",
    ] {
        assert!(safety.contains(text), "the safety page lacks {text:?}");
    }
    assert!(
        !safety.contains("(a push by hand included)"),
        "the safety page still counts a push by hand with the rest"
    );
}
