//! US2: the count through the MCP door, and the README's words for it. Oracles:
//! the declared tool contract, the route's refusal words, and FR-006's README
//! phrases. Words are exact; all waits use paused tokio time.

use std::{path::Path, sync::Arc, time::Duration};

use axum::Router;
use finder::{
    imaging::solver::{
        ImagingSolve, ImagingSolver, MeasureFuture, Region, SolveFrame, SolveFuture, SolveHint,
        StarMeasure,
    },
    link::Transport,
    session::Session,
    AppState,
};
use scope_link::memory;
use scope_node::{
    clock::NodeClock,
    imaging::synthetic::SyntheticImagingCamera,
    service::{NodeControls, NodeService},
    synthetic::SyntheticCamera,
    Settings,
};
use serde_json::{json, Value};
use simulator::{mount::SimMount, Simulator, VirtualClock};

use crate::support::{live, mcp::*, Scratch};

/// A fixed centre and 50 stars at 2 px for every sub, as stack.rs's rig.
struct ScriptedSolver;
impl ImagingSolver for ScriptedSolver {
    fn name(&self) -> &'static str {
        "simulated"
    }
    fn solve(&self, frame: SolveFrame, _hint: SolveHint) -> SolveFuture<'_> {
        Box::pin(async move {
            let scale = 2.16 / 3600.0;
            let mut solve = ImagingSolve::from_cd(
                83.8221,
                -5.3911,
                [[-scale, 0.0], [0.0, -scale]],
                frame.width,
                frame.height,
            );
            solve.stars = Some(50);
            Ok(solve)
        })
    }
    fn measure(&self, _frame: SolveFrame, _region: Option<Region>) -> MeasureFuture<'_> {
        Box::pin(async {
            Ok(StarMeasure {
                half_flux_px: 2.0,
                stars: 50,
            })
        })
    }
}

struct NodeTime(VirtualClock);
impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

fn sim() -> Simulator {
    let sim = live::sim();
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    sim.push_to(50.0, 120.0);
    sim
}

fn console(sim: &Simulator, transport: Transport, root: &Path) -> AppState {
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node":{"address":"scope.local:1","token":"test-token"},
                "site":{"lat_deg":40,"lon_deg":-75}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    AppState::shared(live::DB.clone(), finder::samples::Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_imaging(root)
}

/// The scope node with the synthetic imaging camera at 1 s subs, and finder
/// frames every 500 ms, served to a console that takes the scripted solver.
async fn rig(name: &str) -> (Router, Scratch) {
    let scratch = Scratch::new(name);
    let root = scratch.0.join("imaging");
    let sim = sim();
    let clock: Arc<dyn NodeClock> = Arc::new(NodeTime(sim.clock().clone()));
    let node = NodeService::with_controls(
        SyntheticCamera::new(clock.clone()),
        clock.clone(),
        "test-token",
        Settings::default(),
        NodeControls::default(),
    )
    .unwrap()
    .with_imaging(SyntheticImagingCamera::new(clock));
    node.controls()
        .set_frame_interval(Duration::from_millis(500));
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, node.routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let state = console(&sim, transport, &root).with_imaging_solver(Arc::new(ScriptedSolver));
    let app = app(state, "127.0.0.1");
    for _ in 0..600 {
        let result = tool(&app, "get_imaging_camera", json!({})).await;
        if result["structuredContent"]["state"] == "ready" {
            return (app, scratch);
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("the imaging camera did not become ready");
}

async fn tool(app: &Router, name: &str, arguments: Value) -> Value {
    let response = send(app, call(name, arguments)).await;
    assert_eq!(response.status(), 200);
    let rpc = body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    let result = rpc["result"].clone();
    assert!(
        !result.to_string().contains("test-token"),
        "{name}: {result}"
    );
    result
}

fn view(result: &Value) -> &Value {
    assert_ne!(result["isError"], true, "{result}");
    assert_eq!(result["content"][0]["type"], "text");
    assert_eq!(
        serde_json::from_str::<Value>(result["content"][0]["text"].as_str().unwrap()).unwrap(),
        result["structuredContent"]
    );
    &result["structuredContent"]
}

fn error_text(result: &Value) -> &str {
    assert_eq!(result["isError"], true, "{result}");
    result["content"][0]["text"].as_str().unwrap()
}

async fn wait_stack(app: &Router, done: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..3000 {
        let result = tool(app, "get_stack", json!({})).await;
        if done(view(&result)) {
            return result;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("the stack did not reach the awaited state");
}

/// US2-S1: the listing carries `subs` and its description; a zero count is a
/// tool error with the route's words; a count of 2 is answered, and the stack
/// ends `count` with two stacked.
#[tokio::test(start_paused = true)]
async fn set_stacking_lists_subs_refuses_zero_and_ends_a_stack_at_its_count() {
    let (app, _scratch) = rig("mcp-stack-count").await;
    let response = send(
        &app,
        request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let listing = body(response).await;
    let tools = listing["result"]["tools"].as_array().unwrap();
    let stacking = tools
        .iter()
        .find(|tool| tool["name"] == "set_stacking")
        .unwrap();
    assert!(
        stacking["inputSchema"]["properties"]["subs"].is_object(),
        "{stacking}"
    );
    let description = stacking["description"].as_str().unwrap();
    assert!(
        description.contains("subs, the count of stacked subs it ends and saves at"),
        "{description}"
    );
    assert_eq!(
        error_text(&tool(&app, "set_stacking", json!({"on":true,"subs":0})).await),
        "subs must be a whole number from 1 to 100000"
    );
    let started = tool(&app, "set_stacking", json!({"on":true,"subs":2})).await;
    assert_eq!(view(&started)["options"]["subs"], 2);
    let ended = wait_stack(&app, |v| v["state"] == "ended").await;
    assert_eq!(view(&ended)["ended_reason"], "count");
    assert_eq!(view(&ended)["stacked"], 2);
}

/// US2-S2: the README's `### A count` and `### The longest exposure a stack
/// keeps to` sit at the end of `## Live stack`, in that order, with FR-006's
/// phrases; the MCP entry and the stack row name `subs`. Each run of white
/// space in the section reads as one space.
#[test]
fn the_readme_names_the_count_and_the_longest_exposure_a_stack_keeps_to() {
    let readme =
        std::fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md")).unwrap();
    assert!(readme.contains("The imaging camera has sixteen tools of its own"));
    let start = readme
        .find("\n## Live stack\n")
        .expect("the Live stack heading");
    let end = readme
        .find("\n## Tracking steered by the subs")
        .expect("the tracking heading");
    assert!(start < end);
    let live = &readme[start..end];
    let count = live.find("\n### A count\n").expect("the count subsection");
    let longest = live
        .find("\n### The longest exposure a stack keeps to\n")
        .expect("the longest exposure subsection");
    assert!(count < longest, "the count subsection comes first");
    let words = live.split_whitespace().collect::<Vec<_>>().join(" ");
    for phrase in [
        "`ended_reason` (`stopped`, `camera` or `count`)",
        "`the stack already holds {n} subs`",
        "`Longest exposure (1 px smear)`",
        "`smear_px`",
        "at 0.5475″ a pixel, 6 px is about 3.3″",
        "neither limit measures drift during a sub",
    ] {
        assert!(words.contains(phrase), "missing {phrase:?}");
    }
    let entry = readme
        .lines()
        .find(|line| line.starts_with("- `set_stacking` takes"))
        .expect("the set_stacking entry");
    assert!(entry.contains("`subs`"), "{entry}");
    let row = readme
        .lines()
        .find(|line| line.starts_with("| `POST /api/imaging/stack` |"))
        .expect("the stack route row");
    assert!(row.contains("`subs`"), "{row}");
}
