//! 059 US1: exact counts, words and saved cards from the requested counts,
//! scripted solve outcomes and FITS layout. All waits use Tokio's paused clock;
//! no production count or bound supplies an expected value.

use std::{fs, future::Future, path::PathBuf, time::Duration};

use axum::{http::StatusCode, Router};
use finder::imaging::{
    run::{
        console,
        script::{Script, Step},
    },
    solver::SolveError,
};
use serde_json::{json, Value};

use crate::{
    stack_loop::{cards, stand_in_rig, Rig, Scripted, ScriptedSolver},
    support::live::request,
};

const ROUTE: &str = "/api/imaging/stack";
const RANGE_ERROR: &str = "subs must be a whole number from 1 to 100000";
const RUN_ERROR: &str = "an imaging run is running: stop it to change subs";

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    // The window observer places its own yields between complete route reads.
    let (status, value) = tokio::task::unconstrained(request(app, method, path, body)).await;
    assert_eq!(status, StatusCode::OK, "{value}");
    value
}

async fn refused(app: &Router, body: Value, status: StatusCode, error: &str) {
    let (actual, value) = request(app, "POST", ROUTE, body).await;
    assert_eq!(actual, status, "{value}");
    assert_eq!(value["error"], error);
}

/// Read the whole view so run conditions and stack conditions use the same read.
async fn wait_view(app: &Router, done: impl Fn(&Value) -> bool) -> Value {
    wait_view_with_fence(app, done, None).await
}

async fn wait_view_with_fence(
    app: &Router,
    done: impl Fn(&Value) -> bool,
    mut fence: Option<&mut BlockingFence>,
) -> Value {
    let mut last = Value::Null;
    for _ in 0..1200 {
        last = ok(app, "GET", "/api/imaging", Value::Null).await;
        if done(&last) {
            return last;
        }
        if let Some(fence) = fence.as_mut() {
            fence.tick(Duration::from_millis(100)).await;
        } else {
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }
    panic!("imaging did not reach the awaited state within 120 s: {last}");
}

async fn wait_stack(app: &Router, done: impl Fn(&Value) -> bool) -> Value {
    wait_view(app, |v| done(&v["stack"])).await["stack"].clone()
}

fn folder(rig: &Rig, stack: &Value) -> PathBuf {
    rig.root.join("runs").join(stack["id"].as_str().unwrap())
}

fn manifest(rig: &Rig, stack: &Value) -> Value {
    serde_json::from_slice(&fs::read(folder(rig, stack).join("stack.json")).unwrap()).unwrap()
}

/// Every reason is named independently of the production Dropped type.
fn dropped(stack: &Value) -> u64 {
    let reasons = [
        "not_solved",
        "too_few_stars",
        "solver_failed",
        "soft",
        "off_field",
        "solve_differs",
        "settings",
        "frame_failed",
        "unreadable",
        "behind",
        "unprocessed",
        "not_steady",
    ];
    assert_eq!(stack["dropped"].as_object().unwrap().len(), reasons.len());
    reasons
        .iter()
        .map(|reason| stack["dropped"][reason].as_u64().unwrap())
        .sum()
}

fn refused_count(value: &Value) -> u64 {
    value["error"]
        .as_str()
        .unwrap()
        .strip_prefix("the stack already holds ")
        .unwrap()
        .strip_suffix(" subs")
        .unwrap()
        .parse()
        .unwrap()
}

/// S1: the scripted second solve fails, so three stacked needs at least four taken.
#[tokio::test(start_paused = true)]
async fn ends_and_saves_at_stacked_count_despite_a_dropped_sub() {
    let solver =
        ScriptedSolver::new().solve_at(2, Scripted::Fail(SolveError::NotSolved { detail: None }));
    let rig = stand_in_rig("count-files", solver, None).await;
    let started = ok(&rig.app, "POST", ROUTE, json!({"subs": 3})).await;
    assert_eq!(started["stack"]["options"]["subs"], 3);
    let stack = wait_stack(&rig.app, |s| s["state"] == "ended").await;
    assert_eq!(stack["ended_reason"], "count");
    assert_eq!(stack["stacked"], 3);
    assert_eq!(stack["options"]["subs"], 3);
    assert_eq!(stack["dropped"]["not_solved"], 1);
    let taken = stack["taken"].as_u64().unwrap();
    assert!(taken >= 4);
    assert_eq!(taken, 3 + dropped(&stack));
    for (reason, count) in stack["dropped"].as_object().unwrap() {
        if reason != "not_solved" && reason != "unprocessed" {
            assert_eq!(count, 0, "{reason}");
        }
    }
    let doc = manifest(&rig, &stack);
    assert_eq!(doc["ended_reason"], "count");
    assert_eq!(doc["options"]["subs"], 3);
    assert_eq!(doc["stacked"], 3);
    let subs = doc["subs"].as_array().unwrap();
    assert_eq!(subs.len() as u64, taken);
    assert_eq!(subs.iter().filter(|s| s["outcome"] == "stacked").count(), 3);
    assert_eq!(
        subs.iter().filter(|s| s["outcome"] == "not_solved").count(),
        1
    );
    let folder = folder(&rig, &stack);
    let header = cards(&fs::read(folder.join("stack.fits")).unwrap());
    assert_eq!(header.iter().find(|(k, _)| k == "NSUBS").unwrap().1, "3");
    assert!(folder.join("stack.png").is_file());
    tokio::time::sleep(Duration::from_secs(5)).await;
    let later = ok(&rig.app, "GET", "/api/imaging", Value::Null).await;
    assert_eq!(later["state"], "ready");
    assert_eq!(later["stack"]["stacked"], 3);
}

/// S2: 1.2 s solves against 1 s exposures leave queued subs at the count.
#[tokio::test(start_paused = true)]
async fn ends_with_waiting_subs_unprocessed_and_a_picture() {
    let rig = stand_in_rig(
        "count-backlog",
        ScriptedSolver::new().delay(Duration::from_millis(1200)),
        None,
    )
    .await;
    ok(
        &rig.app,
        "POST",
        ROUTE,
        json!({"subs": 3, "focus_gate": false}),
    )
    .await;
    let stack = wait_stack(&rig.app, |s| s["state"] == "ended").await;
    assert_eq!(stack["ended_reason"], "count");
    assert_eq!(stack["stacked"], 3);
    assert!(stack["dropped"]["unprocessed"].as_u64().unwrap() >= 1);
    assert_eq!(stack["taken"].as_u64().unwrap(), 3 + dropped(&stack));
    assert!(stack["preview"].is_string());
    let doc = manifest(&rig, &stack);
    assert_eq!(doc["stacked"], 3);
    assert_eq!(doc["options"]["subs"], 3);
}

/// S3: the route's u32 parser and range words, and the unchanged uncounted stack.
#[tokio::test(start_paused = true)]
async fn validates_subs_and_keeps_uncounted_options_absent() {
    let rig = stand_in_rig("count-validation", ScriptedSolver::new(), None).await;
    for subs in [json!(0), json!(100001)] {
        refused(
            &rig.app,
            json!({"subs": subs}),
            StatusCode::BAD_REQUEST,
            RANGE_ERROR,
        )
        .await;
    }
    refused(
        &rig.app,
        json!({"subs": 4294967296_u64}),
        StatusCode::BAD_REQUEST,
        "Failed to deserialize the JSON body into the target type: invalid value: integer `4294967296`, expected u32",
    )
    .await;
    for subs in [json!(2.5), json!("3"), Value::Null, json!(-1)] {
        let (status, value) = request(&rig.app, "POST", ROUTE, json!({"subs": subs})).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{value}");
        assert!(value["error"].is_string());
    }
    let view = ok(&rig.app, "GET", "/api/imaging", Value::Null).await;
    assert!(view.get("stack").is_none());
    let started = ok(&rig.app, "POST", ROUTE, json!({})).await;
    assert_eq!(
        started["stack"]["options"],
        json!({"reject":true,"focus_gate":true,"gains":[1.0,1.0,1.0],"stretch":10.0})
    );
    let stopped = ok(&rig.app, "DELETE", ROUTE, Value::Null).await;
    assert_eq!(stopped["stack"]["ended_reason"], "stopped");
    assert!(stopped["stack"]["options"].get("subs").is_none());
    assert!(manifest(&rig, &stopped["stack"])["options"]
        .get("subs")
        .is_none());
}

/// S4: refusals are atomic with colour edits; a larger count is applied and saved.
#[tokio::test(start_paused = true)]
async fn raises_the_count_and_refuses_counts_already_held_without_changing_colour() {
    let rig = stand_in_rig("count-raise", ScriptedSolver::new(), None).await;
    ok(&rig.app, "POST", ROUTE, json!({})).await;
    wait_stack(&rig.app, |s| s["stacked"].as_u64().unwrap() >= 2).await;
    refused(
        &rig.app,
        json!({"subs": 0}),
        StatusCode::BAD_REQUEST,
        RANGE_ERROR,
    )
    .await;
    let (status, refusal) = request(&rig.app, "POST", ROUTE, json!({"subs":1,"stretch":20})).await;
    assert_eq!(status, StatusCode::CONFLICT, "{refusal}");
    let n = refused_count(&refusal);
    assert!(n >= 2);
    let (status, refusal) = request(&rig.app, "POST", ROUTE, json!({"subs": n})).await;
    assert_eq!(status, StatusCode::CONFLICT, "{refusal}");
    assert!(refused_count(&refusal) >= n);
    let view = ok(&rig.app, "GET", "/api/imaging", Value::Null).await;
    let s = view["stack"]["stacked"].as_u64().unwrap();
    let raised = ok(&rig.app, "POST", ROUTE, json!({"subs": s + 5})).await;
    assert_eq!(raised["stack"]["options"]["subs"], s + 5);
    assert_eq!(raised["stack"]["options"]["stretch"], 10.0);
    assert_eq!(raised["stack"]["state"], "stacking");
    let stack = wait_stack(&rig.app, |s| s["state"] == "ended").await;
    assert_eq!(stack["ended_reason"], "count");
    assert_eq!(stack["stacked"], s + 5);
    assert_eq!(manifest(&rig, &stack)["options"]["subs"], s + 5);
}

#[derive(Debug, Clone, Copy)]
enum EndingWindow {
    Marked,
    Saving,
}

/// A fence in a single-worker blocking pool. Queue the next fence before
/// releasing this one, so a pixel pass, picture and final save cannot all finish
/// between two reads, even when their tiny files are written before first poll.
struct BlockingFence(std::sync::mpsc::Sender<()>);

/// Keep the stand-in rig and its blocking work on a bounded, paused runtime.
async fn with_blocking_pool(test: impl Future<Output = ()> + Send + 'static) {
    tokio::task::spawn_blocking(move || {
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .start_paused(true)
            .max_blocking_threads(1)
            .build()
            .unwrap()
            .block_on(test);
    })
    .await
    .unwrap();
}

impl BlockingFence {
    fn queue() -> (Self, tokio::sync::oneshot::Receiver<()>) {
        let (release, held) = std::sync::mpsc::channel();
        let (entered, ready) = tokio::sync::oneshot::channel();
        tokio::task::spawn_blocking(move || {
            let _ = entered.send(());
            // Dropping the sender also releases the pool on an assertion failure.
            let _ = held.recv();
        });
        (Self(release), ready)
    }

    async fn hold() -> Self {
        let (fence, ready) = Self::queue();
        ready.await.unwrap();
        fence
    }

    async fn tick(&mut self, duration: Duration) {
        let (next, ready) = Self::queue();
        let previous = std::mem::replace(self, next);
        previous.0.send(()).unwrap();
        ready.await.unwrap();
        let tick = tokio::time::sleep(duration);
        // A deliberately held blocking job prevents automatic advancement.
        // Drive the requested sleep explicitly on this paused test clock.
        tokio::time::advance(duration).await;
        tick.await;
    }
}

async fn wait_window(app: &Router, window: EndingWindow, fence: &mut BlockingFence) -> Value {
    let deadline = tokio::time::Instant::now() + Duration::from_secs(120);
    let mut reads = 0;
    loop {
        let view = ok(app, "GET", "/api/imaging", Value::Null).await;
        let stack = &view["stack"];
        let reason = match window {
            EndingWindow::Marked => stack.get("ended_reason").is_none(),
            EndingWindow::Saving => stack["ended_reason"] == "count",
        };
        if stack["state"] == "stacking" && stack["stacked"] == 3 && reason {
            return stack.clone();
        }
        assert!(
            stack["state"] != "ended" && tokio::time::Instant::now() < deadline,
            "the {window:?} window was not seen: {stack}"
        );
        reads += 1;
        tokio::task::yield_now().await;
        if reads % 200 == 0 {
            fence.tick(Duration::from_millis(1)).await;
        }
    }
}

/// S5: both the worker's marked ending and the finalizer's save refuse a raise.
#[tokio::test(start_paused = true)]
async fn refuses_a_raise_in_each_ending_window() {
    with_blocking_pool(async {
        for window in [EndingWindow::Marked, EndingWindow::Saving] {
            let rig = stand_in_rig(
                &format!("count-window-{window:?}"),
                ScriptedSolver::new(),
                None,
            )
            .await;
            ok(&rig.app, "POST", ROUTE, json!({"subs":3})).await;
            wait_stack(&rig.app, |s| s["stacked"] == 2).await;
            let mut fence = BlockingFence::hold().await;
            wait_window(&rig.app, window, &mut fence).await;
            refused(
                &rig.app,
                json!({"subs":8}),
                StatusCode::CONFLICT,
                "the stack already holds 3 subs",
            )
            .await;
            drop(fence);
            let stack = wait_stack(&rig.app, |s| s["state"] == "ended").await;
            assert_eq!(stack["options"]["subs"], 3);
            assert_eq!(manifest(&rig, &stack)["options"]["subs"], 3);
        }
    })
    .await;
}

/// S6: a ten-second sub in flight must be aborted before it becomes a taken sub.
#[tokio::test(start_paused = true)]
async fn aborts_the_exposure_in_flight_at_the_count() {
    with_blocking_pool(async {
        let rig = stand_in_rig("count-abort", ScriptedSolver::new(), None).await;
        ok(
            &rig.app,
            "PUT",
            "/api/imaging/settings",
            json!({"exposure_ms":10000}),
        )
        .await;
        ok(&rig.app, "POST", ROUTE, json!({"subs":1})).await;
        // Do not let a camera tick race ahead of a file/pixel completion that
        // has not yet been observed by the worker under a busy test runner.
        let mut fence = BlockingFence::hold().await;
        let view = wait_view_with_fence(
            &rig.app,
            |v| v["stack"]["state"] == "ended",
            Some(&mut fence),
        )
        .await;
        drop(fence);
        let stack = &view["stack"];
        assert_eq!(stack["ended_reason"], "count");
        assert_eq!(stack["stacked"], 1);
        assert_eq!(stack["taken"], 1);
        assert_eq!(stack["dropped"]["unprocessed"], 0);
    })
    .await;
}

/// S7: scripted run steps hold focus before the console's real stack starts.
#[tokio::test(start_paused = true)]
async fn an_imaging_run_keeps_its_own_count_before_and_during_stacking() {
    let mut rig = stand_in_rig("count-run", ScriptedSolver::new(), None).await;
    let script = Script::new();
    script.hold(Step::Check);
    let mut steps = script.steps();
    steps.stack = console::stack(&rig.state);
    rig.state = rig.state.with_imaging_run_steps(steps);
    rig.app = finder::router(rig.state.clone());
    ok(&rig.app, "POST", "/api/imaging/run", json!({})).await;
    wait_view(&rig.app, |v| v["run"]["state"] == "focus_check").await;
    refused(&rig.app, json!({"subs":3}), StatusCode::CONFLICT, RUN_ERROR).await;
    let view = ok(&rig.app, "GET", "/api/imaging", Value::Null).await;
    assert!(view.get("stack").is_none());
    script.release(Step::Check);
    let stack = wait_stack(&rig.app, |s| s["stacked"].as_u64().unwrap_or(0) >= 1).await;
    let s = stack["stacked"].as_u64().unwrap();
    refused(
        &rig.app,
        json!({"subs":s + 2}),
        StatusCode::CONFLICT,
        RUN_ERROR,
    )
    .await;
    refused(
        &rig.app,
        json!({"subs":0}),
        StatusCode::BAD_REQUEST,
        RANGE_ERROR,
    )
    .await;
    let view = wait_view(&rig.app, |v| {
        v["stack"]["stacked"].as_u64().unwrap_or(0) > s + 2
    })
    .await;
    assert_eq!(view["run"]["state"], "stacking");
    assert!(view["run"].get("ended").is_none());
    assert_eq!(view["stack"]["state"], "stacking");
    assert!(view["stack"]["options"].get("subs").is_none());
    ok(&rig.app, "DELETE", "/api/imaging/run", Value::Null).await;
}
