//! US3: literal pause words and bounds from the spec; counts from the running
//! stack/run. JSON and counts are exact. Time is externally paused tokio time.
use crate::support::{goto::Stars, live as support, mcp, Scratch};
use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver,
    samples::Samples,
    session::{Aim, Session},
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator, Site, VirtualClock};
use std::{sync::Arc, time::Duration};
use tokio::time::{sleep, Instant};

const RUN: &str = "/api/imaging/run";
const TICK: Duration = Duration::from_millis(100);
const RESTART: &str =
    "Track is restarting after the mount stopped answering (mount not connected).";
const ENDED: &str =
    "Track ended: the mount stopped answering (mount not connected). Turn Track on to go on.";
struct Rig {
    app: Router,
    sim: Simulator,
    mount: SimMount,
    _scratch: Scratch,
}

impl Rig {
    async fn new() -> Self {
        let scratch = Scratch::new("track-pause");
        let root = scratch.0.join("imaging");
        let sim = Simulator::new(
            support::DB.clone(),
            Site::default(),
            VirtualClock::new(support::START),
        );
        let mount = SimMount::new(sim.clock().clone());
        sim.connect_mount(mount.clone());
        sim.push_to(50.0, 120.0);
        sim.set_focus_error(0.0);
        let node = Arc::new(
            SimNode::new(sim.clone(), "test-token", Default::default())
                .unwrap()
                .with_frame_interval(Duration::from_millis(500)),
        );
        let transport = finder::link::Transport::connector(move || {
            let node = node.clone();
            async move {
                let (client, server) = tokio::io::duplex(64 * 1024);
                tokio::spawn(async move {
                    memory::serve_routes_on(server, node.service().routes())
                        .await
                        .unwrap();
                });
                Ok::<_, std::io::Error>(client)
            }
        });
        let session = Session::with_state_file(scratch.0.join("session.json")).unwrap();
        session
            .edit(
                serde_json::from_value(json!({
                    "node":{"address":"scope.local:1","token":"test-token"},
                    "site":{"lat_deg":40,"lon_deg":-75}, "target":"M42"
                }))
                .unwrap(),
                support::START,
            )
            .unwrap();
        let state = AppState::shared(support::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(support::ConsoleClock(sim.clock().clone())))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_imaging(&root)
            .with_imaging_solver(Arc::new(SimulatedSolver::new(sim.clone())))
            .with_imaging_run();
        let rig = Self {
            app: mcp::app(state.clone(), "127.0.0.1"),
            sim,
            mount,
            _scratch: scratch,
        };
        rig.wait("/api/imaging", |v| v["state"] == "ready").await;
        rig.wait("/api/session", |v| {
            v["model"]["syncs"].as_u64().is_some_and(|n| n > 0)
        })
        .await;
        let (x, y) = rig.sim.optics().eyepiece_px;
        state
            .session()
            .set_aim(Some(Aim { x, y }), rig.sim.clock().now())
            .unwrap();
        // Establish tonight's reference through the focus aid's own route.
        rig.ok("POST", "/api/imaging/focus", json!({})).await;
        rig.wait("/api/imaging", |v| {
            v["focus"]["record"]["tonight"].is_object()
        })
        .await;
        rig.ok("DELETE", "/api/imaging/focus", Value::Null).await;
        rig
    }

    async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, value) = support::request(&self.app, method, path, body).await;
        assert_eq!(status, 200, "{method} {path}: {value}");
        value
    }
    async fn get(&self, path: &str) -> Value {
        self.ok("GET", path, Value::Null).await
    }
    async fn wait(&self, path: &str, done: impl Fn(&Value) -> bool) -> Value {
        for _ in 0..9000 {
            let view = self.get(path).await;
            if done(&view) {
                return view;
            }
            tokio::time::sleep(TICK).await;
        }
        panic!("{path} did not reach its state: {}", self.get(path).await);
    }
    async fn start(&self, request: Value) {
        self.ok("POST", RUN, request).await;
    }
    async fn stacking(&self) -> Value {
        self.start(json!({})).await;
        let view = self
            .wait("/api/imaging", |v| {
                v["stack"]["stacked"].as_u64().unwrap_or(0) >= 1 || v["run"]["state"] == "ended"
            })
            .await;
        assert_eq!(view["run"]["state"], "stacking", "{view}");
        view
    }
}

impl Rig {
    async fn both(&self) -> (Value, Value) {
        (
            self.get("/api/session").await,
            self.get("/api/imaging").await,
        )
    }
    async fn stack_with_track(&self) -> Value {
        self.ok("POST", "/api/track", json!({"on":true})).await;
        self.wait("/api/session", |v| v["track"]["state"] == "tracking")
            .await;
        self.ok("PUT", "/api/imaging/settings", json!({"exposure_ms":1000}))
            .await;
        self.ok("POST", "/api/imaging/stack", json!({})).await;
        self.wait("/api/imaging", |v| {
            v["stack"]["stacked"].as_u64().unwrap_or(0) >= 1
        })
        .await
    }
    async fn track_off(&self, run_id: Option<&Value>) -> Value {
        let start = Instant::now();
        loop {
            let (session, imaging) = self.both().await;
            if let Some(id) = run_id {
                same_run(&imaging, id);
            }
            assert!(start.elapsed() <= Duration::from_secs(20), "{session}");
            if session["track"]["state"] == "off" {
                return imaging;
            }
            sleep(TICK).await;
        }
    }
    async fn restore(&self) {
        self.mount.set_answering(true);
        // The mount monitor must have described it before Track can be asked.
        let start = Instant::now();
        loop {
            let session = self.get("/api/session").await;
            if session["mount"]["connected"] == true {
                break;
            }
            assert!(start.elapsed() <= Duration::from_secs(5), "{session}");
            sleep(TICK).await;
        }
        self.ok("POST", "/api/track", json!({"on":true})).await;
    }
    async fn rises(&self, stacked: u64, seconds: u64) -> Value {
        let start = Instant::now();
        loop {
            let (_, imaging) = self.both().await;
            assert_eq!(imaging["stack"]["state"], "stacking", "{imaging}");
            assert!(start.elapsed() <= Duration::from_secs(seconds), "{imaging}");
            if count(&imaging, "stacked") > stacked {
                assert!(imaging["stack"].get("paused").is_none(), "{imaging}");
                return imaging;
            }
            sleep(TICK).await;
        }
    }
}
fn count(view: &Value, key: &str) -> u64 {
    view["stack"][key].as_u64().unwrap()
}
fn paused(view: &Value, words: &str) {
    assert_eq!(view["stack"]["state"], "stacking", "{view}");
    assert_eq!(
        view["stack"]["paused"],
        json!({"reason":"mount_error", "words":words}),
        "{view}"
    );
}
fn same_run(view: &Value, id: &Value) {
    assert_ne!(view["run"]["state"], "ended", "{view}");
    assert_eq!(&view["run"]["id"], id, "{view}");
}

// US3-S1: 6 s refusal; sample both views every 100 ms, freeze taken after
// the allowed 1 s drain and through the first tracking read. Bounds: 15/120 s.
#[tokio::test(start_paused = true)]
async fn a_stack_waits_through_restart_then_resumes() {
    let rig = Rig::new().await;
    rig.stack_with_track().await;
    rig.mount.set_answering(false);
    let start = Instant::now();
    let mut restarting_at = None;
    let mut saw_pause = false;
    let mut taken = None;
    let imaging = loop {
        if start.elapsed() >= Duration::from_secs(6) {
            rig.mount.set_answering(true);
        }
        let (session, imaging) = rig.both().await;
        if !matches!(
            session["track"]["state"].as_str(),
            Some("off" | "restarting")
        ) {
            assert!(
                imaging["stack"].get("paused").is_none(),
                "{session}: {imaging}"
            );
        }
        assert_eq!(imaging["stack"]["state"], "stacking", "{imaging}");
        if session["track"]["state"] == "restarting" {
            restarting_at.get_or_insert_with(Instant::now);
            if imaging["stack"]["paused"].is_object() {
                paused(&imaging, RESTART);
                saw_pause = true;
            }
        }
        if restarting_at.is_some_and(|at| at.elapsed() >= Duration::from_secs(1)) {
            let expected = taken.get_or_insert(count(&imaging, "taken"));
            assert_eq!(count(&imaging, "taken"), *expected, "{imaging}");
        }
        assert!(start.elapsed() <= Duration::from_secs(15), "{session}");
        if restarting_at.is_some() && session["track"]["state"] == "tracking" {
            break imaging;
        }
        sleep(TICK).await;
    };
    assert!(saw_pause && taken.is_some());
    rig.rises(count(&imaging, "stacked"), 120).await;
}

// US3-S2: an exhausted restart pauses for 30 s, then a fresh Track-on GoTo
// must not release a sub before tracking; same stack resumes within 300 s.
#[tokio::test(start_paused = true)]
async fn a_stack_waits_after_track_ends_and_through_track_on() {
    let rig = Rig::new().await;
    let initial = rig.stack_with_track().await;
    rig.mount.set_answering(false);
    let off = rig.track_off(None).await;
    let taken = count(&off, "taken");
    for _ in 0..30 {
        sleep(Duration::from_secs(1)).await;
        let (_, imaging) = rig.both().await;
        paused(&imaging, ENDED);
        assert_eq!(count(&imaging, "taken"), taken, "{imaging}");
        assert_eq!(imaging["stack"]["id"], initial["stack"]["id"]);
    }
    rig.restore().await;
    let start = Instant::now();
    let imaging = loop {
        let (session, imaging) = rig.both().await;
        assert_eq!(count(&imaging, "taken"), taken, "{imaging}");
        if !matches!(
            session["track"]["state"].as_str(),
            Some("off" | "restarting")
        ) {
            assert!(
                imaging["stack"].get("paused").is_none(),
                "{session}: {imaging}"
            );
        }
        assert_eq!(imaging["stack"]["state"], "stacking", "{imaging}");
        assert!(start.elapsed() <= Duration::from_secs(300), "{session}");
        if session["track"]["state"] == "tracking" {
            break imaging;
        }
        sleep(TICK).await;
    };
    let resumed = rig.rises(count(&imaging, "stacked"), 300).await;
    assert_eq!(resumed["stack"]["id"], initial["stack"]["id"]);
}

// US3-S3: the observer's explicit Track off releases a plain stack for 30 s.
#[tokio::test(start_paused = true)]
async fn observer_track_off_keeps_taking_untracked_without_paused() {
    let rig = Rig::new().await;
    rig.stack_with_track().await;
    rig.ok("POST", "/api/track", json!({"on":false})).await;
    let first = rig.get("/api/imaging").await;
    let mut last = first.clone();
    for _ in 0..30 {
        sleep(Duration::from_secs(1)).await;
        last = rig.get("/api/imaging").await;
        assert!(last["stack"].get("paused").is_none(), "{last}");
    }
    assert!(first["stack"].get("paused").is_none(), "{first}");
    assert!(count(&last, "taken") > count(&first, "taken"));
}

// US3-S4: use console run parts (not scripted), literal ended message with
// each read's own count; no ended state and the same run through recovery.
#[tokio::test(start_paused = true)]
async fn a_run_pauses_after_track_ends_and_resumes_the_same_run() {
    let rig = Rig::new().await;
    let initial = rig.stacking().await;
    let id = &initial["run"]["id"];
    rig.mount.set_answering(false);
    rig.track_off(Some(id)).await;
    for _ in 0..30 {
        sleep(Duration::from_secs(1)).await;
        let (_, imaging) = rig.both().await;
        same_run(&imaging, id);
        assert_eq!(imaging["run"]["state"], "paused_by_tracker", "{imaging}");
        assert_eq!(
            imaging["run"]["message"],
            format!(
                "Exposures paused: {ENDED} {} stacked so far.",
                imaging["run"]["subs"]["stacked"]
            )
        );
    }
    rig.restore().await;
    let start = Instant::now();
    loop {
        let (_, imaging) = rig.both().await;
        same_run(&imaging, id);
        assert!(start.elapsed() <= Duration::from_secs(300), "{imaging}");
        if imaging["run"]["state"] == "stacking" {
            break;
        }
        sleep(TICK).await;
    }
}

// US3-S5: a short fault uses the existing automatic-resume sentence and
// never ends the console run; sample both views at 100 ms for at most 120 s.
#[tokio::test(start_paused = true)]
async fn a_run_pauses_during_restart_and_resumes_by_itself() {
    let rig = Rig::new().await;
    let initial = rig.stacking().await;
    let id = &initial["run"]["id"];
    rig.mount.set_answering(false);
    let start = Instant::now();
    let mut restarting = false;
    let mut paused = false;
    let mut tracking_again = false;
    loop {
        if start.elapsed() >= Duration::from_secs(6) {
            rig.mount.set_answering(true);
        }
        let (session, imaging) = rig.both().await;
        same_run(&imaging, id);
        if session["track"]["state"] == "restarting" {
            restarting = true;
            if imaging["run"]["state"] == "paused_by_tracker" {
                assert!(
                    imaging["run"]["message"]
                        .as_str()
                        .unwrap()
                        .ends_with("stacked so far. They resume by themselves."),
                    "{imaging}"
                );
                paused = true;
            }
        }
        if restarting && session["track"]["state"] == "tracking" {
            tracking_again = true;
        }
        assert!(
            start.elapsed() <= Duration::from_secs(120),
            "{session}: {imaging}"
        );
        if tracking_again && imaging["run"]["state"] == "stacking" {
            break;
        }
        sleep(TICK).await;
    }
    assert!(paused);
}

// US3-S6: the MCP's success structuredContent carries the same exact view.
#[tokio::test(start_paused = true)]
async fn mcp_get_stack_carries_the_fault_pause() {
    let rig = Rig::new().await;
    rig.stack_with_track().await;
    rig.mount.set_answering(false);
    rig.track_off(None).await;
    let response = mcp::send(&rig.app, mcp::call("get_stack", json!({}))).await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    assert_ne!(rpc["result"]["isError"], true, "{rpc}");
    assert_eq!(
        rpc["result"]["structuredContent"]["paused"],
        json!({"reason":"mount_error", "words":ENDED})
    );
}

// US3-S7: committed observer documentation, exact words in the named rows.
#[test]
fn readme_describes_pauses_and_the_way_on() {
    let text = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    let stack = text
        .split("## Live stack\n")
        .nth(1)
        .unwrap()
        .split("\n## ")
        .next()
        .unwrap();
    assert!(stack.contains("`paused`"));
    assert!(stack.contains("Turn Track on to go on."));
    for (row, word) in [
        ("paused_by_tracker", "Track ended"),
        ("link_lost", "pauses"),
        ("mount_failed", "pauses"),
    ] {
        assert!(
            text.lines()
                .any(|line| line.starts_with(&format!("| `{row}` |")) && line.contains(word)),
            "missing {row}: {word}"
        );
    }
}

// FR-014: literal reasons and advice, including the two node guard aliases.
#[test]
fn track_words_name_each_reason_and_the_way_on() {
    for (reason, detail, why, advice) in [
        (
            "link_lost",
            None,
            "the scope link was lost",
            Some("Turn Track on to go on."),
        ),
        (
            "halted by a lost link",
            None,
            "the scope link was lost",
            Some("Turn Track on to go on."),
        ),
        (
            "mount_error",
            Some("mount not connected"),
            "the mount stopped answering (mount not connected)",
            Some("Turn Track on to go on."),
        ),
        ("sun_up", None, "the Sun is up", None),
        ("halted by the Sun guard", None, "the Sun is up", None),
        ("too_low", None, "the target is too low", None),
        (
            "the mount was power-cycled",
            None,
            "the mount was power-cycled",
            Some("Sync again, then turn Track on to go on."),
        ),
        (
            "other reason",
            None,
            "other reason",
            Some("Turn Track on to go on."),
        ),
    ] {
        assert_eq!(
            finder::session::track_words(reason, detail),
            (why.into(), advice)
        );
    }
}
