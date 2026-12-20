//! US11: the console keeps its plan in its state folder with GoTo's cable wind,
//! changes the rest choice by its route, and the README and docs say what a
//! running plan does.
//! Oracles: the saved plan file, GoTo's wind record, the console's routes and
//! the committed pages. The wind tolerance is 0.01°; the rest is exact.

use std::{fs, ops::Deref, path::Path};

use finder::{goto::WindRecord, imaging::run::script::Script, session::Session};
use serde_json::{json, Value};

use crate::support::{goto, live, Scratch};

const PLAN: &str = "/api/imaging/plan";
const START: &str = "/api/imaging/plan/start";
const REST: &str = "/api/imaging/plan/rest_at_end";
const RUNNING: &str = "an imaging plan is running: stop it first";

struct Rig {
    mount_rig: goto::Rig,
}

impl Deref for Rig {
    type Target = goto::Rig;

    fn deref(&self) -> &Self::Target {
        &self.mount_rig
    }
}

impl Rig {
    /// The console rig on `folder`: its session file and its plan file live there.
    async fn with_session(folder: &Path) -> Self {
        let session = Session::with_state_file(folder.join("session.json")).unwrap();
        let mut mount_rig = goto::Rig::with_session(live::START, 40.0, 120.0, true, session).await;
        let root = folder.join("imaging");
        fs::create_dir_all(&root).unwrap();
        let script = Script::new();
        mount_rig.state = mount_rig
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan_file(folder.join("imaging-plan.json"));
        mount_rig.app = finder::router(mount_rig.state.clone());
        mount_rig.sync().await;
        Self { mount_rig }
    }

    async fn send(&self, method: &str, path: &str, body: Value) -> (u16, Value) {
        let (status, answer) = live::request(&self.app, method, path, body).await;
        (status.as_u16(), answer)
    }

    async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, answer) = self.send(method, path, body).await;
        assert_eq!(status, 200, "{answer}");
        answer
    }

    fn wind(&self) -> WindRecord {
        self.state.goto().expect("GoTo is built").wind()
    }
}

fn two_items() -> Value {
    json!({"items":[{"target":"M42","duration_s":3600},{"target":"M45","until_set":true}]})
}

// S1: a plan and GoTo's cable wind survive a restart on the same state folder.
#[tokio::test(start_paused = true)]
async fn scenario_01_a_restarted_console_keeps_the_plan_and_goto_wind() {
    let scratch = Scratch::new("imaging-plan-kept");
    let folder = scratch.0.clone();
    {
        let rig = Rig::with_session(&folder).await;
        let night = rig
            .state
            .session()
            .model(rig.now())
            .expires_at
            .expect("a sync sets the pointing model's night");
        rig.state.goto().unwrap().restore_wind(WindRecord {
            travel_deg: 300.0,
            last_az_deg: None,
            night: Some(night),
        });
        assert!((rig.wind().travel_deg - 300.0).abs() <= 0.01);
        rig.ok(
            "PUT",
            PLAN,
            json!({"items":[{"target":"M42","duration_s":3600}]}),
        )
        .await;
        let view = rig.ok("POST", START, json!({})).await;
        assert!(
            matches!(view["state"].as_str(), Some("running" | "waiting")),
            "{view}"
        );
    }
    let saved: Value = serde_json::from_slice(
        &fs::read(folder.join("imaging-plan.json")).expect("the console keeps its plan"),
    )
    .unwrap();
    assert_eq!(saved["wind"]["travel_deg"], 300.0, "{saved}");

    let second = Rig::with_session(&folder).await;
    assert!(
        (second.wind().travel_deg - 300.0).abs() <= 0.01,
        "{:?}",
        second.wind()
    );
    let (status, answer) = second.send("POST", "/api/imaging/frame", Value::Null).await;
    assert_eq!(status, 409, "{answer}");
    assert_eq!(answer["error"], RUNNING, "{answer}");
    drop(second);

    // A wind saved for another night is not restored.
    let path = folder.join("imaging-plan.json");
    let mut saved: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    let night = saved["wind"]["night"]
        .as_f64()
        .expect("the saved wind names its night")
        + 86_400.0;
    saved["wind"]["night"] = json!(night);
    fs::write(&path, serde_json::to_vec(&saved).unwrap()).unwrap();
    let third = Rig::with_session(&folder).await;
    assert!(third.wind().travel_deg.abs() <= 0.01, "{:?}", third.wind());
}

/// A committed page, relative to this crate's folder, with each run of white space as one space.
fn page(relative: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join(relative);
    let text = fs::read_to_string(&path)
        .unwrap_or_else(|error| panic!("{} must be readable: {error}", path.display()));
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

// S2: the README and both docs pages say what a running plan does.
#[test]
fn scenario_02_the_readme_and_docs_say_what_a_running_plan_does() {
    let readme = page("README.md");
    assert!(
        readme.contains("After a console restart the plan carries on by itself"),
        "crates/finder/README.md lacks the restart paragraph"
    );
    assert!(
        readme.contains("| `PUT /api/imaging/plan/rest_at_end` |"),
        "crates/finder/README.md lacks the rest choice's API row"
    );

    let architecture = page("../../docs/architecture.md");
    assert!(
        architecture.contains("54 tools"),
        "docs/architecture.md lacks 54 tools"
    );
    assert!(
        !architecture.contains("50 tools"),
        "docs/architecture.md still says 50 tools"
    );

    let safety = page("../../docs/safety-and-security.md");
    for (name, text) in [
        ("docs/architecture.md", &architecture),
        ("docs/safety-and-security.md", &safety),
    ] {
        assert!(
            text.contains("An imaging plan carries on with no page connected"),
            "{name} lacks the settled decision"
        );
        for stale in ["still an open decision", "still an open design decision"] {
            assert!(!text.contains(stale), "{name} still says {stale:?}");
        }
    }
    for sentence in [
        "A running imaging plan moves the telescope by itself",
        "a GoTo for each run",
        "the rest at dawn or after any ending but Stop and a push by hand, unless the plan is set not to rest",
        "A console restarted before sunrise carries the plan on by itself: an ending under way goes on at once, its rest included, and a running plan starts its next run about a minute later",
        "Stop ends the plan with nothing moved",
        "A plan set not to rest leaves the tube where it points at dawn",
        "Cap the tube before sunrise.",
        // The six sentences pairing_docs.rs:120-128 pins.
        "**The console asks every other device for a token, over plain HTTP.**",
        "it listens on every network its computer joins.",
        "**The token crosses the air in the clear** on every request,",
        "**Any device, and any web page open in a browser on that network, can stop the mount.**",
        "**Every request but Stop must name an allowed host,** from the console's own computer too,",
        "**`/mcp` takes the same token from another device.**",
    ] {
        assert!(
            safety.contains(sentence),
            "docs/safety-and-security.md lacks {sentence:?}"
        );
    }
}

// S3: the rest choice's route validates its boolean, answers the view and refuses without a plan.
#[tokio::test(start_paused = true)]
async fn scenario_03_the_rest_choice_route_changes_the_rest() {
    let scratch = Scratch::new("imaging-plan-kept-rest");
    let rig = Rig::with_session(&scratch.0).await;
    rig.ok("PUT", PLAN, two_items()).await;
    let view = rig.ok("PUT", REST, json!({"rest_at_end":false})).await;
    assert_eq!(view["rest_at_end"], false, "{view}");
    let read = rig.ok("GET", PLAN, Value::Null).await;
    assert_eq!(read["rest_at_end"], false, "{read}");

    for body in [json!({}), json!({"rest_at_end":"no"})] {
        let (status, answer) = rig.send("PUT", REST, body.clone()).await;
        assert_eq!(status, 400, "{body}: {answer}");
        assert_eq!(
            answer["error"], "rest_at_end must be true or false",
            "{body}: {answer}"
        );
    }

    rig.ok("POST", START, json!({})).await;
    let view = rig.ok("PUT", REST, json!({"rest_at_end":true})).await;
    assert_eq!(view["rest_at_end"], true, "{view}");
    assert!(
        matches!(view["state"].as_str(), Some("running" | "waiting")),
        "{view}"
    );
    drop(rig);

    let bare = Scratch::new("imaging-plan-kept-bare");
    let rig = Rig::with_session(&bare.0).await;
    let (status, answer) = rig.send("PUT", REST, json!({"rest_at_end":false})).await;
    assert_eq!(status, 409, "{answer}");
    assert_eq!(answer["error"], "no imaging plan is set", "{answer}");
}
