//! 095 US2: an ended plan carries on another night. Stacked times, run ids and
//! refusals are literals; the runs a plan asks for are read from the scripted
//! parts' recorded calls. Console time follows paused tokio time.

use std::{path::Path, sync::Arc, time::Duration};

use axum::Router;
use finder::{
    imaging::{
        plan::{
            self,
            script::{Script, Scripted},
            Plan,
        },
        run::By,
    },
    samples::Samples,
    session::{Clock, Session},
    simulate::{ConsoleClock, SimulationTransport},
    AppState,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::support::{live, Scratch};

const T: f64 = 1_768_528_800.0;
const NO_PLAN: &str = "no imaging plan is set";
const ACTIVE: &str = "an imaging plan is running: stop it first";
const NOT_ENDED: &str = "there is no ended imaging plan to carry on";
const ALL_DONE: &str = "every target has had its share: plan the list again";

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    /// Scripted parts at console time `at`, their plan kept in `file` when given.
    fn load(file: Option<&Path>, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = match file {
            Some(file) => Plan::with_file(script.steps(), clock.clone(), file),
            None => Plan::new(script.steps(), clock.clone()),
        };
        Self {
            clock,
            script,
            plan,
        }
    }

    /// A plan of 3600 seconds on each of `targets`, not yet started.
    fn with(file: Option<&Path>, targets: &[&str]) -> Self {
        let rig = Self::load(file, T);
        let items: Vec<_> = targets
            .iter()
            .map(|target| json!({"target":target,"duration_s":3600}))
            .collect();
        rig.plan
            .set(plan::validate(&json!({ "items": items })).unwrap())
            .unwrap();
        rig
    }

    /// The first target takes its whole share; the second's run is stopped
    /// after 1200 seconds, which ends the plan.
    async fn stopped_with_the_second_at_1200(&self) {
        self.script.push(stacks(3600.0, "duration_limit"));
        self.script.push(stacks(1200.0, "stopped"));
        self.plan.start(By::Page).await.unwrap();
        self.until(T + 5_100.0).await;
        let view = self.view();
        assert_eq!(view["state"], "ended", "{view}");
        assert_eq!(view["items"][0]["stacked_s"], 3600.0, "{view}");
        assert_eq!(view["items"][1]["stacked_s"], 1200.0, "{view}");
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn carry_on(&self) -> Value {
        serde_json::to_value(self.plan.carry_on(By::Page).await.unwrap()).unwrap()
    }

    /// Carrying on is refused with these words, and nothing changes or moves.
    async fn refused(&self, words: &str) {
        let before = self.plan.view();
        let calls = self.script.calls();
        let asked = self.plan.carry_on_refusal().unwrap();
        assert_eq!(
            (asked.status.as_u16(), asked.message.as_str()),
            (409, words)
        );
        let refusal = self.plan.carry_on(By::Page).await.unwrap_err();
        assert_eq!(
            (refusal.status.as_u16(), refusal.message.as_str()),
            (409, words)
        );
        assert_eq!(self.plan.view(), before);
        assert_eq!(self.script.calls(), calls);
    }

    async fn until(&self, at: f64) {
        let left = at - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }
}

/// A run that stacks for `stack_s` from 120 s, one sub per ten seconds, and
/// ends for `reason` with its stack saved.
fn stacks(stack_s: f64, reason: &'static str) -> Scripted {
    Scripted::Ends {
        lead_s: 120.0,
        stack_s,
        reason,
        subs: (stack_s / 10.0) as u64,
        saved: true,
    }
}

/// A run that fails after 120 s with nothing stacked or saved.
fn fails() -> Scripted {
    Scripted::Ends {
        lead_s: 120.0,
        stack_s: 0.0,
        reason: "subs_failing",
        subs: 0,
        saved: false,
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_01_carried_on_only_what_is_left_is_imaged() {
    let rig = Rig::with(None, &["M42", "M45"]);
    rig.plan.set_rest_at_end(false).unwrap();
    rig.stopped_with_the_second_at_1200().await;
    let before = rig.view();
    assert_ne!(before["alerts"], json!([]));
    assert_eq!(before["rest_at_end"], false);
    let asked = rig.script.calls().len();

    rig.script.push(stacks(2400.0, "duration_limit"));
    let view = rig.carry_on().await;
    assert_eq!(view["state"], "running", "{view}");
    for (item, seconds, subs) in [(0, 3600.0, 360), (1, 1200.0, 120)] {
        assert_eq!(view["items"][item]["stacked_s"], seconds, "{view}");
        assert_eq!(view["items"][item]["stacked_subs"], subs, "{view}");
        assert_eq!(view["items"][item]["runs"], 1, "{view}");
    }
    assert_eq!(view["ended"], Value::Null, "{view}");
    assert_eq!(view["alerts"], json!([]), "{view}");
    // The rest choice is as a start of an ended plan sets it.
    assert_eq!(view["rest_at_end"], true, "{view}");

    rig.until(T + 10_000.0).await;
    assert_eq!(
        rig.script.calls()[asked..],
        [
            "start M45 duration_s=2400 keep_subs=true",
            "track_off",
            "rest 16 0",
            "cooler_off",
        ]
    );
    let view = rig.view();
    assert_eq!(view["ended"]["reason"], "done", "{view}");
    assert_eq!(view["items"][1]["stacked_s"], 3600.0, "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_02_started_without_carrying_on_both_begin_from_zero() {
    let rig = Rig::with(None, &["M42", "M45"]);
    rig.stopped_with_the_second_at_1200().await;
    assert_eq!(rig.view()["items"][0]["saved_runs"], json!(["run-1"]));

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = serde_json::to_value(rig.plan.start(By::Page).await.unwrap()).unwrap();
    for item in [0, 1] {
        let item = &view["items"][item];
        assert_eq!(item["stacked_s"], 0.0, "{view}");
        assert_eq!(item["stacked_subs"], 0, "{view}");
        assert_eq!(item["runs"], 0, "{view}");
        assert!(item.get("saved_runs").is_none(), "{view}");
        assert!(item.get("cut_runs").is_none(), "{view}");
    }
    rig.until(T + 5_102.0).await;
    assert_eq!(
        rig.script.calls().last().unwrap(),
        "start M42 duration_s=3600 keep_subs=true"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_03_after_a_restart_the_plan_carries_on() {
    let scratch = Scratch::new("imaging-plan-carry-on");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::with(Some(&file), &["M42", "M45"]);
    rig.stopped_with_the_second_at_1200().await;
    drop(rig);

    let rig = Rig::load(Some(&file), T + 6_000.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["saved_runs"], json!(["run-1"]), "{view}");
    assert_eq!(view["items"][1]["saved_runs"], json!(["run-2"]), "{view}");
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.carry_on().await;
    rig.until(T + 6_002.0).await;
    assert_eq!(
        rig.script.calls(),
        ["start M45 duration_s=2400 keep_subs=true"]
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_04_carrying_on_is_refused_in_order_and_nothing_moves() {
    const BUSY: &str = "an imaging run is running: stop it first";
    const DAWN: &str = "the night is over: astronomical dawn has passed";

    // No plan, then one never started: the parts' own refusals come after.
    let rig = Rig::load(None, T);
    rig.script.set_busy(Some(BUSY));
    rig.refused(NO_PLAN).await;
    let rig = Rig::with(None, &["M42"]);
    rig.script.set_busy(Some(BUSY));
    rig.script.refuse_night(DAWN);
    rig.refused(NOT_ENDED).await;

    // Under way.
    let rig = Rig::with(None, &["M42"]);
    rig.script.push(stacks(3600.0, "duration_limit"));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 200.0).await;
    let refusal = rig.plan.carry_on(By::Page).await.unwrap_err();
    assert_eq!(
        (refusal.status.as_u16(), refusal.message.as_str()),
        (409, ACTIVE)
    );

    // Ended with every target done.
    rig.until(T + 4_000.0).await;
    assert_eq!(rig.view()["ended"]["reason"], "done");
    rig.script.set_busy(Some(BUSY));
    rig.refused(ALL_DONE).await;

    // Ended with a target left: today's refusals apply.
    let rig = Rig::with(None, &["M42", "M45"]);
    rig.stopped_with_the_second_at_1200().await;
    rig.script.set_busy(Some(BUSY));
    rig.script.refuse_night(DAWN);
    rig.refused(BUSY).await;
    rig.script.set_busy(None);
    rig.refused(DAWN).await;
}

/// A simulated console at console time `T` on `folder`, at 40° north.
async fn console(folder: &Path) -> Router {
    let session = Session::with_state_file(folder.join("session.json")).unwrap();
    let site = json!({"site":{"lat_deg":40,"lon_deg":-75}});
    session
        .edit(serde_json::from_value(site).unwrap(), T)
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_simulation(T, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_run()
        .with_imaging_plan_file(folder.join("imaging-plan.json"));
    finder::router(state)
}

async fn start(app: &Router, body: Value) -> (u16, Value) {
    let (status, answer) = live::request(app, "POST", "/api/imaging/plan/start", body).await;
    (status.as_u16(), answer)
}

async fn get(app: &Router) -> Value {
    let (status, plan) = live::request(app, "GET", "/api/imaging/plan", Value::Null).await;
    assert_eq!(status.as_u16(), 200);
    plan
}

/// The route refuses `body` with these words and leaves the plan as it was.
async fn route_refuses(app: &Router, body: Value, status: u16, words: &str) {
    let before = get(app).await;
    let (got, answer) = start(app, body.clone()).await;
    assert_eq!((got, &answer["error"]), (status, &json!(words)), "{body}");
    let after = get(app).await;
    for key in ["state", "ended", "alerts", "current"] {
        assert_eq!(after[key], before[key], "{body}: {after}");
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_04_the_route_refuses_in_the_same_words() {
    let scratch = Scratch::new("imaging-plan-carry-on-refused");
    let carry_on = json!({"carry_on":true});

    let app = console(&scratch.0).await;
    route_refuses(&app, carry_on.clone(), 409, NO_PLAN).await;
    let items = json!({"items":[{"target":"M13","duration_s":3600}]});
    let (status, _) = live::request(&app, "PUT", "/api/imaging/plan", items).await;
    assert_eq!(status.as_u16(), 200);
    route_refuses(&app, carry_on.clone(), 409, NOT_ENDED).await;
    for wrong in [json!("yes"), json!(1), Value::Null] {
        let body = json!({ "carry_on": wrong });
        route_refuses(&app, body, 400, "carry_on must be true or false").await;
    }
    let body = json!({"carry_on":true,"anyway":true});
    route_refuses(&app, body, 400, "unknown key anyway").await;
    drop(app);

    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::with(Some(&file), &["M13"]);
    rig.script.push(stacks(3600.0, "duration_limit"));
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 4_000.0).await;
    assert_eq!(rig.view()["ended"]["reason"], "done");
    drop(rig);
    let app = console(&scratch.0).await;
    route_refuses(&app, carry_on, 409, ALL_DONE).await;
}

#[tokio::test(start_paused = true)]
async fn the_route_carries_on_only_when_asked() {
    for (body, stacked) in [
        (json!({"carry_on":true}), [3600.0, 1200.0]),
        (json!({"carry_on":false}), [0.0, 0.0]),
        (json!({}), [0.0, 0.0]),
    ] {
        let scratch = Scratch::new("imaging-plan-carry-on-route");
        let file = scratch.0.join("imaging-plan.json");
        // Neither target is up yet, so the console's plan waits and moves nothing.
        let rig = Rig::with(Some(&file), &["M3", "M13"]);
        rig.stopped_with_the_second_at_1200().await;
        drop(rig);

        let app = console(&scratch.0).await;
        let (status, view) = start(&app, body.clone()).await;
        assert_eq!(status, 200, "{body}: {view}");
        assert_eq!(view["state"], "waiting", "{body}: {view}");
        assert_eq!(view["items"][0]["stacked_s"], stacked[0], "{body}");
        assert_eq!(view["items"][1]["stacked_s"], stacked[1], "{body}");
    }
}

#[tokio::test(start_paused = true)]
async fn scenario_05_saved_runs_are_listed_and_kept_when_carried_on() {
    let rig = Rig::with(None, &["M42", "M45"]);
    rig.script.set_spans("M45", &[]);
    rig.script.push(fails());
    rig.script.push(stacks(600.0, "duration_limit"));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 1_200.0).await;
    rig.plan.stop(false);
    rig.until(T + 1_205.0).await;

    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["items"][0]["runs"], 3, "{view}");
    assert_eq!(view["items"][0]["failures"], 1, "{view}");
    let saved = json!(["run-2", "run-3"]);
    assert_eq!(view["items"][0]["saved_runs"], saved, "{view}");
    assert!(view["items"][0].get("cut_runs").is_none(), "{view}");
    assert!(view["items"][1].get("saved_runs").is_none(), "{view}");

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = rig.carry_on().await;
    assert_eq!(view["items"][0]["saved_runs"], saved, "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    assert_eq!(view["items"][0]["runs"], 3, "{view}");
    assert!(view["items"][1].get("saved_runs").is_none(), "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_06_a_failing_plan_carries_on_with_no_pause_left_over() {
    let rig = Rig::with(None, &["M42"]);
    // Two failures pause the plan; its six retries fail too.
    for _ in 0..8 {
        rig.script.push(fails());
    }
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 6_000.0).await;
    let view = rig.view();
    assert_eq!(view["ended"]["reason"], "failing", "{view}");
    assert_eq!(view["items"][0]["runs"], 8, "{view}");
    let asked = rig.script.timed_calls().len();

    rig.script.push(fails());
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = rig.carry_on().await;
    assert_eq!(view["state"], "running", "{view}");
    assert_eq!(view["next"], Value::Null, "{view}");
    assert_eq!(view["items"][0]["failures"], 0, "{view}");
    rig.until(T + 6_002.0).await;
    let (at, call) = rig.script.timed_calls()[asked].clone();
    assert_eq!(call, "start M42 duration_s=3600 keep_subs=true");
    assert!((at - (T + 6_000.0)).abs() <= 2.0, "{at}");

    // One more failure is the first of a new count: no pause, the next at once.
    rig.until(T + 6_124.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "running", "{view}");
    assert_eq!(view["current"]["run"], "run-10", "{view}");
}

fn saved(file: &Path) -> Value {
    serde_json::from_slice(&std::fs::read(file).unwrap()).unwrap()
}

#[tokio::test(start_paused = true)]
async fn scenario_07_a_run_a_restart_interrupted_is_cut_not_saved() {
    let scratch = Scratch::new("imaging-plan-carry-on-cut");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file), T);
    let items = json!({"items":[{"target":"M42","duration_s":1200}]});
    rig.plan.set(plan::validate(&items).unwrap()).unwrap();
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 1_120.0).await;
    let written = saved(&file);
    let kept = written["current"]["stacked_s"].as_f64().unwrap();
    assert!((940.0..=1000.0).contains(&kept), "{kept}");
    drop(rig);

    let rig = Rig::load(Some(&file), T + 1_121.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["stacked_s"], kept, "{view}");
    assert_eq!(view["items"][0]["cut_runs"], json!(["run-1"]), "{view}");
    assert!(view["items"][0].get("saved_runs").is_none(), "{view}");
    drop(rig);
    // A second restart keeps the id and does not count it again.
    let rig = Rig::load(Some(&file), T + 1_122.0);
    assert_eq!(rig.view()["items"][0]["cut_runs"], json!(["run-1"]));
    drop(rig);

    // An older plan's file names no run: it is counted as before.
    let mut older = written;
    older["current"].as_object_mut().unwrap().remove("run");
    std::fs::write(&file, older.to_string()).unwrap();
    let rig = Rig::load(Some(&file), T + 1_121.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["stacked_s"], kept, "{view}");
    assert_eq!(view["items"][0]["runs"], 1, "{view}");
    assert!(view["items"][0].get("cut_runs").is_none(), "{view}");
}

#[tokio::test(start_paused = true)]
async fn scenario_07_an_item_whose_runs_all_ended_has_no_cut_runs() {
    let scratch = Scratch::new("imaging-plan-carry-on-ended-runs");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::with(Some(&file), &["M45", "M42"]);
    rig.script.push(stacks(3600.0, "duration_limit"));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 4_000.0).await;
    drop(rig);

    let rig = Rig::load(Some(&file), T + 4_000.0);
    let view = rig.view();
    assert_eq!(view["items"][0]["saved_runs"], json!(["run-1"]), "{view}");
    assert!(view["items"][0].get("cut_runs").is_none(), "{view}");
    assert_eq!(view["items"][1]["cut_runs"], json!(["run-2"]), "{view}");
    assert!(view["items"][1].get("saved_runs").is_none(), "{view}");
}

#[tokio::test(start_paused = true)]
async fn a_run_that_never_reported_its_end_is_cut() {
    let rig = Rig::with(None, &["M42"]);
    rig.script.set_save_delay(60.0);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 1_000.0).await;
    rig.plan.stop(false);
    rig.until(T + 1_040.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["items"][0]["cut_runs"], json!(["run-1"]), "{view}");
    assert!(view["items"][0].get("saved_runs").is_none(), "{view}");

    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    let view = rig.carry_on().await;
    assert_eq!(view["items"][0]["cut_runs"], json!(["run-1"]), "{view}");
}
