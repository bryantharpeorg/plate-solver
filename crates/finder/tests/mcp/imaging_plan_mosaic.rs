//! 095 US3: MCP's tools and the documents say how to run a mosaic. Oracles: the
//! spec's pinned words and panel names, the stacked time a view showed before the
//! plan was carried on, and paused time.

use std::sync::Arc;

use axum::http::StatusCode;
use finder::imaging::run::script::Script;
use serde_json::{json, Value};

use crate::support::{goto, live, mcp::*, Scratch};

const ALL_DONE: &str = "every target has had its share: plan the list again";

/// A console over MCP with an imaging plan, on the simulated mount, whose runs'
/// parts are scripted.
struct Rig {
    console: goto::Rig,
    _scratch: Scratch,
}

impl Rig {
    async fn new() -> Self {
        let mut console = goto::Rig::new(live::START, 40.0, 120.0, true).await;
        let scratch = Scratch::new("mcp-imaging-plan-mosaic");
        let root = scratch.0.join("imaging");
        std::fs::create_dir_all(&root).unwrap();
        let script: Arc<Script> = Script::new();
        console.state = console
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan();
        console.app = app(console.state.clone(), "127.0.0.1");
        console.sync().await;
        Self {
            console,
            _scratch: scratch,
        }
    }

    /// One tool call's result, after the second that frees the rate limit.
    async fn tool(&self, name: &str, arguments: Value) -> Value {
        tokio::time::sleep(std::time::Duration::from_secs(1)).await;
        let response = send(&self.console.app, call(name, arguments)).await;
        assert_eq!(response.status(), StatusCode::OK);
        let rpc = body(response).await;
        assert!(rpc.get("error").is_none(), "{rpc}");
        rpc["result"].clone()
    }

    /// The plan a tool call answers.
    async fn plan_from(&self, name: &str, arguments: Value) -> Value {
        let result = self.tool(name, arguments).await;
        assert_ne!(result["isError"], true, "{result}");
        let plan = result["structuredContent"]["plan"].clone();
        assert!(plan.is_object(), "{result}");
        plan
    }

    async fn wait(&self, seconds: f64, check: impl Fn(&Value) -> bool) -> Value {
        let until = self.console.now() + seconds;
        loop {
            let (status, view) =
                live::request(&self.console.app, "GET", "/api/imaging/plan", Value::Null).await;
            assert_eq!(status, StatusCode::OK, "{view}");
            if check(&view) {
                return view;
            }
            assert!(
                self.console.now() < until,
                "plan did not reach its state: {view}"
            );
            self.console.tick().await;
        }
    }

    /// Stop the plan without a rest once its first target has stacked `seconds`.
    async fn stop_once_stacked(&self, seconds: f64) -> Value {
        self.wait(seconds + 60.0, |view| stacked_s(view) >= seconds)
            .await;
        self.plan_from("stop_imaging_plan", json!({"rest":false}))
            .await;
        self.wait(60.0, |view| view["state"] == "ended").await
    }
}

fn stacked_s(view: &Value) -> f64 {
    view["items"][0]["stacked_s"].as_f64().unwrap()
}

fn error(result: &Value) -> &str {
    assert_eq!(result["isError"], true, "{result}");
    result["content"][0]["text"].as_str().unwrap()
}

/// The answer that starts nothing because the line-up is not done.
fn warns_of_line_up(result: &Value) {
    let content = &result["structuredContent"];
    assert_eq!(content["started"], false, "{result}");
    assert!(
        content["warnings"]
            .as_array()
            .unwrap()
            .iter()
            .any(|warning| warning["step"] == "line_up"),
        "{result}"
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_01_a_mosaic_set_over_mcp_is_two_panels_and_one_mosaic() {
    let rig = Rig::new().await;
    let set = rig
        .plan_from(
            "set_imaging_plan",
            json!({"items":[{
                "target":"M42",
                "mosaic":{"columns":2,"rows":1,"step_arcmin":19},
                "duration_s":1200
            }]}),
        )
        .await;
    let names: Vec<_> = set["items"]
        .as_array()
        .unwrap()
        .iter()
        .map(|item| item["name"].as_str().unwrap())
        .collect();
    assert_eq!(names, ["M42 9.5' E", "M42 9.5' W"]);
    assert_eq!(set["mosaics"].as_array().unwrap().len(), 1, "{set}");

    let got = rig.plan_from("get_imaging_plan", json!({})).await;
    assert_eq!(got["items"], set["items"]);
    assert_eq!(got["mosaics"], set["mosaics"]);
}

#[tokio::test]
async fn scenario_02_the_tool_list_says_what_a_mosaic_and_carry_on_are() {
    let app = app(state(), "127.0.0.1");
    let response = send(
        &app,
        request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), StatusCode::OK);
    let list = body(response).await;
    let named = |name: &str| {
        list["result"]["tools"]
            .as_array()
            .unwrap()
            .iter()
            .find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("{name} is listed"))
    };

    let set = named("set_imaging_plan");
    let description = set["description"].as_str().unwrap();
    for words in [
        "mosaic makes an item a grid of panels around a catalog object",
        "join them outside it",
    ] {
        assert!(description.contains(words), "{words:?}: {description}");
    }

    // A schema is inline or a reference into the input schema's definitions.
    let schema = &set["inputSchema"];
    let followed = |at: &Value| match at["$ref"].as_str() {
        Some(reference) => schema
            .pointer(reference.trim_start_matches('#'))
            .unwrap_or_else(|| panic!("no definition {reference}: {schema}"))
            .clone(),
        None => at.clone(),
    };
    let item = followed(&schema["properties"]["items"]["items"]);
    let mosaic = followed(&item["properties"]["mosaic"]);
    for key in ["columns", "rows", "step_arcmin", "half", "leave_out"] {
        assert!(
            mosaic["properties"][key]["description"]
                .as_str()
                .is_some_and(|words| !words.is_empty()),
            "{key} is not described: {schema}"
        );
    }
    assert_eq!(mosaic["required"], json!(["columns", "rows"]), "{schema}");

    let start = named("start_imaging_plan");
    let description = start["description"].as_str().unwrap();
    let words =
        "carry_on true starts an ended plan again with what each target has already stacked";
    assert!(description.contains(words), "{description}");
    let schema = &start["inputSchema"];
    assert_eq!(schema["properties"]["carry_on"]["type"], "boolean");
    assert!(!schema["required"]
        .as_array()
        .is_some_and(|keys| keys.contains(&json!("carry_on"))));
}

#[tokio::test(start_paused = true)]
async fn scenario_03_carry_on_keeps_the_stacked_time_and_is_refused_when_all_is_done() {
    let rig = Rig::new().await;
    rig.plan_from(
        "set_imaging_plan",
        json!({"items":[{"target":"M42","duration_s":330}]}),
    )
    .await;
    rig.plan_from("start_imaging_plan", json!({})).await;
    let ended = rig.stop_once_stacked(5.0).await;
    let stacked = stacked_s(&ended);
    assert!((5.0..30.0).contains(&stacked), "{ended}");
    assert_eq!(ended["items"][0]["done"], false, "{ended}");

    // An imaging session with no aim point: its line-up is not done.
    for (method, path, request) in [
        ("PUT", "/api/setup/kind", json!({"kind":"imaging"})),
        ("POST", "/api/setup/reset", json!({"what":"aim_point"})),
    ] {
        let (status, setup) = live::request(&rig.console.app, method, path, request).await;
        assert_eq!(status, StatusCode::OK, "{setup}");
    }
    let (_, checklist) = live::request(&rig.console.app, "GET", "/api/setup", Value::Null).await;
    let line_up = checklist["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == "line_up")
        .unwrap();
    assert_eq!(line_up["state"], "not_done", "{checklist}");

    let result = rig
        .tool("start_imaging_plan", json!({"carry_on":"yes"}))
        .await;
    assert_eq!(error(&result), "carry_on must be true or false");
    warns_of_line_up(
        &rig.tool("start_imaging_plan", json!({"carry_on":true}))
            .await,
    );
    rig.wait(1.0, |view| view["state"] == "ended").await;

    let carried = rig
        .plan_from("start_imaging_plan", json!({"carry_on":true,"anyway":true}))
        .await;
    assert_eq!(carried["state"], "running", "{carried}");
    assert_eq!(stacked_s(&carried), stacked, "{carried}");

    // Less than 300 s of the 330 s share is left, so the target has had it.
    let ended = rig.stop_once_stacked(35.0).await;
    assert_eq!(ended["items"][0]["done"], true, "{ended}");
    let result = rig
        .tool("start_imaging_plan", json!({"carry_on":true}))
        .await;
    assert_eq!(error(&result), ALL_DONE);
    assert!(
        result["structuredContent"]["warnings"].is_null(),
        "{result}"
    );
    // The same plan started from zero is warned, so the refusal came first.
    warns_of_line_up(&rig.tool("start_imaging_plan", json!({})).await);
    rig.wait(1.0, |view| view["state"] == "ended").await;
}

/// The text with its line breaks and runs of spaces collapsed.
fn joined(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[test]
fn scenario_04_the_readme_says_how_to_run_a_mosaic() {
    let readme = include_str!("../../README.md");
    let at = readme
        .find("\n## An imaging plan\n")
        .expect("## An imaging plan");
    let section = &readme[at + 1..];
    let section = joined(section.find("\n## ").map_or(section, |end| &section[..end]));
    for words in [
        "A mosaic is one item that becomes a grid of panels",
        "spaced so that they meet whatever angle the frame is at",
        "numbered from the north-east corner",
        "\"carry_on\":true",
        "Changing the list starts the count again",
        "A panel that could not be centred can leave a gap",
        "The console does not join the panels",
    ] {
        assert!(
            section.contains(words),
            "README § An imaging plan lacks {words:?}"
        );
    }
}

#[test]
fn scenario_05_the_glossary_defines_mosaic_and_panel() {
    let glossary = include_str!("../../../../GLOSSARY.md");
    let at = |heading: &str| {
        glossary
            .find(&format!("\n{heading}\n"))
            .unwrap_or_else(|| panic!("{heading}"))
    };
    let (plan, rest) = (at("**Imaging plan**:"), at("**Rest**:"));
    for (heading, begins) in [
        (
            "**Mosaic**:",
            "A picture larger than one imaging frame, made of panels.",
        ),
        ("**Panel**:", "One imaging frame's place in a mosaic"),
    ] {
        let entry = at(heading);
        assert!(plan < entry && entry < rest, "{heading} is out of place");
        let words = &glossary[entry + heading.len() + 2..];
        assert!(words.starts_with(begins), "{heading} must begin {begins:?}");
    }
    let crop = &glossary[at("**Crop** (of a preview frame):") + 1..];
    let crop = joined(&crop[..crop.find("\n\n").expect("the Crop entry's end")]);
    assert!(crop.contains("Bayer mosaic"), "{crop}");
}

/// FR-007: `PRODUCT.md` and the console tour say what a mosaic is here, how it is
/// carried on and that its panels are joined elsewhere.
#[test]
fn the_product_and_the_tour_name_the_mosaic() {
    let product = include_str!("../../../../PRODUCT.md");
    let built = product
        .find("\n## Capabilities and Constraints\n")
        .expect("## Capabilities and Constraints");
    let out = product.find("\n- Still out:").expect("the Still out entry");
    let built = joined(&product[built..out]);
    let tour = include_str!("../../../../docs/console-tour.md");
    let at = tour.find("\n### The imaging plan\n").expect("the section");
    let tour = &tour[at + 1..];
    let tour = joined(tour.find("\n## ").map_or(tour, |end| &tour[..end]));
    for (page, text) in [("PRODUCT.md", built), ("the console tour", tour)] {
        for words in [
            "grid of panels",
            "carry_on",
            "The console does not join the panels",
        ] {
            assert!(text.contains(words), "{page} lacks {words:?}");
        }
    }
}
