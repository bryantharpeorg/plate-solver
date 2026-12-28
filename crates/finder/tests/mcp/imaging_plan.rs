//! US6: the four imaging-plan MCP tools run the console's routes over the same
//! rig. Oracles: the routes' own bodies, the literal tool contract and README
//! text of FR-032 and FR-033, the setup checklist's steps, and paused time.

use std::{ops::Deref, path::Path, path::PathBuf, sync::Arc, time::Duration};

use axum::{http::StatusCode, Router};
use finder::imaging::run::{script::Script, Ending, MountState};
use serde_json::{json, Value};

use crate::support::{goto, live, mcp::*, Scratch};

const PLAN: &str = "/api/imaging/plan";

/// The console rig built here, as the spec's console rig describes it.
struct ConsoleRig {
    mount_rig: goto::Rig,
    script: Arc<Script>,
    log: PathBuf,
    _scratch: Scratch,
}

impl Deref for ConsoleRig {
    type Target = goto::Rig;

    fn deref(&self) -> &Self::Target {
        &self.mount_rig
    }
}

impl ConsoleRig {
    async fn new() -> Self {
        let mut mount_rig = goto::Rig::new(live::START, 40.0, 120.0, true).await;
        let scratch = Scratch::new("mcp-imaging-plan");
        let root = scratch.0.join("imaging");
        std::fs::create_dir_all(&root).unwrap();
        let log = scratch.0.join("calls.log");
        let script = Script::new();
        mount_rig.state = mount_rig
            .state
            .with_imaging(root)
            .with_call_log(std::fs::File::create(&log).unwrap())
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan();
        mount_rig.app = app(mount_rig.state.clone(), "127.0.0.1");
        mount_rig.sync().await;
        Self {
            mount_rig,
            script,
            log,
            _scratch: scratch,
        }
    }

    async fn plan(&self) -> Value {
        let (status, body) = live::request(&self.app, "GET", PLAN, Value::Null).await;
        assert_eq!(status, StatusCode::OK, "{body}");
        body
    }

    async fn wait(&self, seconds: f64, check: impl Fn(&Value) -> bool) -> Value {
        let until = self.now() + seconds;
        loop {
            let view = self.plan().await;
            if check(&view) {
                return view;
            }
            assert!(self.now() < until, "plan did not reach its state: {view}");
            self.tick().await;
        }
    }

    fn log(&self) -> String {
        std::fs::read_to_string(&self.log).unwrap()
    }
}

/// The items of US5-S2.
fn two_items() -> Value {
    json!({"items":[{"target":"M42","duration_s":3600},{"target":"M45","until_set":true}]})
}

async fn tool(app: &Router, name: &str, arguments: Value) -> Value {
    let response = send(app, call(name, arguments)).await;
    assert_eq!(response.status(), StatusCode::OK);
    let rpc = body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    rpc["result"].clone()
}

fn plan_result(result: &Value) -> &Value {
    assert_ne!(result["isError"], true, "{result}");
    let content = &result["structuredContent"];
    assert_eq!(content.as_object().unwrap().len(), 1, "{result}");
    assert!(content.get("plan").is_some(), "{result}");
    assert_eq!(
        serde_json::from_str::<Value>(result["content"][0]["text"].as_str().unwrap()).unwrap(),
        content["plan"],
    );
    content
}

fn error(result: &Value) -> &str {
    assert_eq!(result["isError"], true, "{result}");
    assert_eq!(result["content"].as_array().unwrap().len(), 1);
    assert_eq!(result["content"][0]["type"], "text");
    result["content"][0]["text"].as_str().unwrap()
}

/// The view's disk.free_bytes may move between reads; every other key may not.
fn without_free_bytes(mut view: Value) -> Value {
    if let Some(disk) = view["disk"].as_object_mut() {
        disk.remove("free_bytes");
    }
    view
}

/// US6-S1: the four tools are listed with the hints and schemas FR-033 names.
#[tokio::test(start_paused = true)]
async fn list_shows_the_four_plan_tools_hints_and_schemas() {
    let rig = ConsoleRig::new().await;
    let response = send(
        &rig.app,
        request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), StatusCode::OK);
    let rpc = body(response).await;
    let tools = rpc["result"]["tools"].as_array().unwrap();
    for name in [
        "set_imaging_plan",
        "get_imaging_plan",
        "start_imaging_plan",
        "stop_imaging_plan",
    ] {
        let entry = tools
            .iter()
            .find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("{name} is listed"));
        assert_eq!(entry["outputSchema"], json!({"type":"object"}));
        if name == "get_imaging_plan" {
            assert_eq!(entry["annotations"]["readOnlyHint"], true);
        } else {
            assert_ne!(entry["annotations"]["readOnlyHint"], true);
        }
    }
    let start = tools
        .iter()
        .find(|tool| tool["name"] == "start_imaging_plan")
        .unwrap();
    let schema = &start["inputSchema"];
    assert_eq!(schema["type"], "object");
    assert_eq!(schema["properties"]["anyway"]["type"], "boolean");
    assert!(!schema["required"]
        .as_array()
        .is_some_and(|keys| keys.contains(&json!("anyway"))));
    let stop = tools
        .iter()
        .find(|tool| tool["name"] == "stop_imaging_plan")
        .unwrap();
    let schema = &stop["inputSchema"];
    assert_eq!(schema["type"], "object");
    assert_eq!(schema["properties"]["rest"]["type"], "boolean");
    assert_eq!(schema["required"], json!(["rest"]));
    // FR-033: the descriptions name the other ways a running plan ends.
    for name in [
        "get_imaging_plan",
        "start_imaging_plan",
        "stop_imaging_plan",
    ] {
        let description = tools.iter().find(|tool| tool["name"] == name).unwrap()["description"]
            .as_str()
            .unwrap();
        for words in [
            "stop_imaging_run",
            "rest_at_end",
            "set_stacking",
            "stop ",
            "nothing moved",
        ] {
            assert!(
                description.contains(words),
                "{name} description lacks {words:?}: {description}"
            );
        }
    }
    let stop_description = tools
        .iter()
        .find(|tool| tool["name"] == "stop_imaging_plan")
        .unwrap()["description"]
        .as_str()
        .unwrap();
    for words in [
        "ask the observer whether to rest the telescope",
        "rest_at_end",
        "rest false",
    ] {
        assert!(
            stop_description.contains(words),
            "stop_imaging_plan description lacks {words:?}: {stop_description}"
        );
    }
}

/// US6-S2: set answers the route's view; an empty list clears both.
#[tokio::test(start_paused = true)]
async fn set_imaging_plan_matches_the_route_and_an_empty_list_clears() {
    let rig = ConsoleRig::new().await;
    let result = tool(&rig.app, "set_imaging_plan", two_items()).await;
    let plan = plan_result(&result)["plan"].clone();
    let route = rig.plan().await;
    assert_eq!(without_free_bytes(plan), without_free_bytes(route));
    let result = tool(&rig.app, "set_imaging_plan", json!({"items":[]})).await;
    assert_eq!(plan_result(&result), &json!({"plan": null}));
    assert_eq!(rig.plan().await, Value::Null);
}

/// US6-S3: read is null before any plan and the route's view afterwards.
#[tokio::test(start_paused = true)]
async fn get_imaging_plan_is_null_before_set_and_matches_the_route_after() {
    let rig = ConsoleRig::new().await;
    let result = tool(&rig.app, "get_imaging_plan", json!({})).await;
    assert_eq!(plan_result(&result), &json!({"plan": null}));
    plan_result(&tool(&rig.app, "set_imaging_plan", two_items()).await);
    let result = tool(&rig.app, "get_imaging_plan", json!({})).await;
    let plan = plan_result(&result)["plan"].clone();
    let route = rig.plan().await;
    assert_eq!(without_free_bytes(plan), without_free_bytes(route));
}

/// US6-S4: the checklist warns first and leaves the plan ready; anyway starts it.
#[tokio::test(start_paused = true)]
async fn start_imaging_plan_warns_for_setup_then_anyway_starts_the_plan() {
    let rig = ConsoleRig::new().await;
    rig.sync().await;
    plan_result(&tool(&rig.app, "set_imaging_plan", two_items()).await);
    let (status, setup) = live::request(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind":"imaging"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{setup}");
    let (_, checklist) = live::request(&rig.app, "GET", "/api/setup", Value::Null).await;
    let step = checklist["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "imaging_focus")
        .unwrap();
    assert_eq!(step["state"], "not_done", "{checklist}");
    let result = tool(&rig.app, "start_imaging_plan", json!({})).await;
    assert_ne!(result["isError"], true, "{result}");
    let content = &result["structuredContent"];
    assert_eq!(content["started"], false, "{result}");
    assert!(
        content["warnings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|warning| warning["step"] == "imaging_focus"),
        "{result}"
    );
    assert_eq!(rig.plan().await["state"], "ready");
    tokio::time::sleep(Duration::from_secs(1)).await;
    let result = tool(&rig.app, "start_imaging_plan", json!({"anyway":true})).await;
    let started = plan_result(&result)["plan"].clone();
    assert!(
        matches!(started["state"].as_str(), Some("running" | "waiting")),
        "{started}"
    );
    // Leave the rig stopped.
    let (status, _) = live::request(&rig.app, "POST", "/api/stop", Value::Null).await;
    assert_eq!(status, StatusCode::OK);
    rig.script.set_mount(MountState::Ended(Ending::Stopped));
    rig.wait(5.0, |view| view["state"] == "ended").await;
}

/// US6-S5: stop answers at once and the plan rests and ends; rest is required.
#[tokio::test(start_paused = true)]
async fn stop_imaging_plan_rests_the_plan_and_requires_rest() {
    let rig = ConsoleRig::new().await;
    rig.second().await;
    plan_result(&tool(&rig.app, "set_imaging_plan", two_items()).await);
    let result = tool(&rig.app, "start_imaging_plan", json!({})).await;
    assert!(
        matches!(
            plan_result(&result)["plan"]["state"].as_str(),
            Some("running" | "waiting")
        ),
        "{result}"
    );
    rig.wait(2.0, |view| !view["current"].is_null()).await;
    let result = tool(&rig.app, "stop_imaging_plan", json!({"rest":true})).await;
    let stopped = plan_result(&result)["plan"].clone();
    assert!(
        matches!(stopped["state"].as_str(), Some("resting" | "ended")),
        "{stopped}"
    );
    let ended = rig.wait(120.0, |view| view["state"] == "ended").await;
    assert_eq!(ended["ended"]["reason"], "plan_stopped", "{ended}");
    assert_eq!(ended["ended"]["rested"], true, "{ended}");
    let result = tool(&rig.app, "stop_imaging_plan", json!({})).await;
    assert_eq!(error(&result), "rest must be true or false");
}

/// FR-033: a console built without a plan answers the route's refusal on all four.
#[tokio::test(start_paused = true)]
async fn without_a_plan_the_tools_answer_the_routes_refusal() {
    let bare = goto::Rig::new(live::START, 40.0, 120.0, true).await;
    let state = bare.state.clone().with_imaging_plan();
    assert!(state.imaging_plan().is_none());
    let router = app(state, "127.0.0.1");
    for (name, arguments) in [
        ("get_imaging_plan", json!({})),
        ("set_imaging_plan", two_items()),
        ("start_imaging_plan", json!({})),
        ("stop_imaging_plan", json!({"rest":false})),
    ] {
        let result = tool(&router, name, arguments).await;
        assert_eq!(
            error(&result),
            "this console runs no imaging plan",
            "{name}"
        );
    }
}

/// FR-033: set and start take the moving tools' rate limit and log; stop is
/// logged and never rate-limited; get is neither.
#[tokio::test(start_paused = true)]
async fn set_and_start_take_the_rate_limit_and_log_and_stop_is_only_logged() {
    let rig = ConsoleRig::new().await;
    for _ in 0..2 {
        let result = tool(
            &rig.app,
            "set_imaging_plan",
            json!({"items":[{"target":"M42","duration_s":1}]}),
        )
        .await;
        assert_eq!(error(&result), "duration_s must be from 300 to 43200");
    }
    let result = tool(&rig.app, "set_imaging_plan", two_items()).await;
    assert_eq!(
        error(&result),
        "the rate limit of 2 moving calls a second was reached"
    );
    assert_eq!(rig.log().lines().count(), 3);
    plan_result(&tool(&rig.app, "get_imaging_plan", json!({})).await);
    assert_eq!(rig.log().lines().count(), 3);
    for _ in 0..3 {
        let result = tool(&rig.app, "stop_imaging_plan", json!({"rest":false})).await;
        assert_eq!(plan_result(&result), &json!({"plan": null}));
    }
    assert_eq!(rig.log().lines().count(), 6);
    tokio::time::sleep(Duration::from_secs(1)).await;
    for _ in 0..2 {
        let result = tool(&rig.app, "start_imaging_plan", json!({})).await;
        assert_eq!(error(&result), "no imaging plan is set");
    }
    let result = tool(&rig.app, "start_imaging_plan", json!({})).await;
    assert_eq!(
        error(&result),
        "the rate limit of 2 moving calls a second was reached"
    );
    let log = rig.log();
    assert_eq!(log.lines().count(), 9);
    assert!(log
        .lines()
        .filter(|line| line.starts_with("mcp start_imaging_plan "))
        .all(|line| line.contains(" -> error: ")));
}

fn readme() -> String {
    std::fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
        .expect("finder's committed README must be readable")
}

/// US6-S6: the README lists the plan's tools before the WSL2 section.
#[test]
fn readme_lists_the_imaging_plan_tools() {
    let readme = readme();
    let line = readme
        .find("The imaging plan has tools of its own:")
        .expect("the imaging plan has its own tool paragraph");
    let wsl = readme.find("### MCP under WSL2").unwrap();
    assert!(line < wsl);
    let section = &readme[line..wsl];
    for name in [
        "set_imaging_plan",
        "get_imaging_plan",
        "start_imaging_plan",
        "stop_imaging_plan",
    ] {
        assert!(
            section.contains(&format!("\n- `{name}`")),
            "missing bullet for {name}"
        );
    }
    let bullets: Vec<_> = section.split("\n- ").skip(1).collect();
    let last = bullets.last().expect("a last bullet");
    let stop = last.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(stop.contains("stop_imaging_plan"), "{stop}");
    assert!(
        stop.contains("ask the observer whether to rest the telescope"),
        "{stop}"
    );
    assert!(
        stop.contains("`stop_imaging_run` ends a running plan, which then rests the telescope if it is set to, while `stop` ends it with nothing moved"),
        "{stop}"
    );
}

/// US6-S7: the README's API table names the four routes, the guard and free space.
#[test]
fn readme_holds_the_plan_routes_the_guard_and_the_plan_by_word() {
    let readme = readme();
    for row in [
        "| `GET /api/imaging/plan` |",
        "| `PUT /api/imaging/plan` |",
        "| `POST /api/imaging/plan/start` |",
        "| `POST /api/imaging/plan/stop` |",
    ] {
        assert!(readme.contains(row), "README missing row {row}");
    }
    let start = readme.find("| `GET /api/imaging/plan` |").unwrap();
    let end = readme.find("| `POST /api/imaging/plan/stop` |").unwrap();
    let rows = &readme[start..end];
    assert!(
        rows.contains("an imaging plan is running: stop it first"),
        "{rows}"
    );
    assert!(rows.contains("free space"), "{rows}");
    assert!(
        readme.contains("`by` (`page`, `mcp` or `plan`)"),
        "the run record's by does not name plan on one line"
    );
}

/// 092 US5-S7: a start the plan itself would refuse answers that refusal and no
/// setup warning; the warning comes only once nothing refuses. It passes on 077's
/// code as well.
#[tokio::test(start_paused = true)]
async fn start_imaging_plan_answers_the_plans_refusal_before_any_setup_warning() {
    let rig = ConsoleRig::new().await;
    rig.sync().await;
    plan_result(&tool(&rig.app, "set_imaging_plan", two_items()).await);
    let (status, setup) = live::request(
        &rig.app,
        "PUT",
        "/api/setup/kind",
        json!({"kind":"imaging"}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{setup}");
    let (_, checklist) = live::request(&rig.app, "GET", "/api/setup", Value::Null).await;
    let step = checklist["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "imaging_focus")
        .unwrap();
    assert_eq!(step["state"], "not_done", "{checklist}");

    let lease = rig
        .state
        .imaging()
        .expect("the console rig has an imaging camera")
        .lease("the focus aid")
        .unwrap();
    let result = tool(&rig.app, "start_imaging_plan", json!({})).await;
    assert_eq!(
        error(&result),
        "the imaging camera is held by the focus aid"
    );
    assert!(
        result["structuredContent"]["warnings"].is_null(),
        "{result}"
    );
    assert_eq!(rig.plan().await["state"], "ready");

    drop(lease);
    tokio::time::sleep(Duration::from_secs(1)).await;
    let result = tool(&rig.app, "start_imaging_plan", json!({})).await;
    assert_ne!(result["isError"], true, "{result}");
    let content = &result["structuredContent"];
    assert_eq!(content["started"], false, "{result}");
    assert!(
        content["warnings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|warning| warning["step"] == "imaging_focus"),
        "{result}"
    );
    assert_eq!(rig.plan().await["state"], "ready");
}

/// 092 US5-S8: on a console without a plan the set, start and stop tools answer the
/// routes' words before they read their arguments or take a place in the rate
/// limit; with a plan the same calls answer their argument errors.
#[tokio::test(start_paused = true)]
async fn the_plan_tools_look_the_plan_up_before_their_arguments_and_the_rate_limit() {
    let bare = goto::Rig::new(live::START, 40.0, 120.0, true).await;
    let state = bare.state.clone().with_imaging_plan();
    assert!(state.imaging_plan().is_none());
    let router = app(state, "127.0.0.1");
    for (name, arguments) in [
        ("set_imaging_plan", json!({"items":"M42"})),
        ("start_imaging_plan", json!({"anyway":"yes"})),
        ("stop_imaging_plan", json!({})),
    ] {
        // Past the limit of 2 moving calls a second: none takes a place in it.
        for _ in 0..3 {
            let result = tool(&router, name, arguments.clone()).await;
            assert_eq!(
                error(&result),
                "this console runs no imaging plan",
                "{name}"
            );
        }
    }

    let rig = ConsoleRig::new().await;
    for (name, arguments, words) in [
        (
            "set_imaging_plan",
            json!({"items":"M42"}),
            "items must be a list of at most 20 targets",
        ),
        (
            "start_imaging_plan",
            json!({"anyway":"yes"}),
            "anyway must be true or false",
        ),
        ("stop_imaging_plan", json!({}), "rest must be true or false"),
    ] {
        let result = tool(&rig.app, name, arguments).await;
        assert_eq!(error(&result), words, "{name}");
    }
}

fn page(path: &str) -> String {
    std::fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join(path))
        .unwrap_or_else(|error| panic!("{path} must be readable: {error}"))
}

/// Every number a page states right before `tools` or `MCP tools`.
fn tool_counts(page: &str) -> Vec<u64> {
    let words: Vec<&str> = page.split_whitespace().collect();
    let mut counts = Vec::new();
    for (at, word) in words.iter().enumerate() {
        if at == 0 || word.trim_matches(|c: char| !c.is_alphanumeric()) != "tools" {
            continue;
        }
        let mut before = at - 1;
        if words[before] == "MCP" && before > 0 {
            before -= 1;
        }
        if let Ok(count) = words[before].parse::<u64>() {
            counts.push(count);
        }
    }
    counts
}

/// 092 US5-S9: the router lists 57 tools, and every page that states a count
/// states 57; the guide groups the four plan tools on their own.
#[tokio::test(start_paused = true)]
async fn the_router_lists_57_tools_and_every_page_that_counts_them_says_57() {
    let rig = ConsoleRig::new().await;
    let response = send(
        &rig.app,
        request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), StatusCode::OK);
    let rpc = body(response).await;
    assert_eq!(rpc["result"]["tools"].as_array().unwrap().len(), 57);

    for path in [
        "../../README.md",
        "../../docs/architecture.md",
        "../../docs/guide/quick-start.md",
        "../../docs/guide/console.md",
    ] {
        let counts = tool_counts(&page(path));
        assert!(!counts.is_empty(), "{path} states no number of tools");
        assert!(
            counts.iter().all(|count| *count == 57),
            "{path} states {counts:?} tools, not 57"
        );
    }

    let console = page("../../docs/guide/console.md");
    assert!(
        console.contains("The 57 tools fall into seven groups:"),
        "console.md's lead sentence does not name seven groups"
    );
    let row = console
        .lines()
        .find(|line| line.starts_with("| Imaging plan (4) |"))
        .expect("console.md's table has an Imaging plan (4) row");
    for name in [
        "set_imaging_plan",
        "get_imaging_plan",
        "start_imaging_plan",
        "stop_imaging_plan",
    ] {
        assert!(row.contains(&format!("`{name}`")), "{name} is not in {row}");
    }
}
