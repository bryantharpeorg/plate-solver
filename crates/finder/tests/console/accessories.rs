//! US5 of 099: the console finds the simulated box, and connects it at the right
//! moment. Oracles: the box's literals (spec.md § User Scenarios), its own count of
//! starts, and the scenarios' times. Readings agree within 0.001. Time is paused;
//! hours are jumped, and what follows a jump waits up to 20 s for the link and the poll.
use crate::support::{
    goto::Stars,
    live::{self, request, ConsoleClock, START},
    mcp, Scratch,
};
use axum::Router;
use finder::{
    imaging::{run::script::Script, simulated::SimulatedSolver, Imaging, Lease},
    link::Transport,
    samples::Samples,
    session::Session,
    AppState,
};
use scope_link::memory;
use scope_node::{
    accessories::{
        synthetic::{self, SyntheticDew},
        Accessories, Model,
    },
    clock::SystemClock,
    service::NodeService,
    synthetic::SyntheticCamera,
    Settings,
};
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    task::JoinSet,
    time::{advance, sleep, Instant},
};

const ID: &str = "simulated-dew-heaters";
const HOUR: u64 = 3600;

/// The way to the node: which one is there now, if any, and the cables to it.
#[derive(Clone, Default)]
struct Way {
    node: Arc<Mutex<Option<NodeService>>>,
    cables: Arc<Mutex<JoinSet<()>>>,
}
impl Way {
    /// Every connection there was is gone, and new ones lead to `node`.
    fn lead_to(&self, node: Option<NodeService>) {
        *self.node.lock().unwrap() = node;
        *self.cables.lock().unwrap() = JoinSet::new();
    }
    fn transport(&self) -> Transport {
        let way = self.clone();
        Transport::connector(move || {
            let way = way.clone();
            async move {
                let node = way.node.lock().unwrap().clone();
                let node = node.ok_or(std::io::ErrorKind::ConnectionRefused)?;
                let (client, mut near) = tokio::io::duplex(64 * 1024);
                let (mut far, server) = tokio::io::duplex(64 * 1024);
                tokio::spawn(memory::serve_routes_on(server, node.routes()));
                way.cables.lock().unwrap().spawn(async move {
                    let _ = tokio::io::copy_bidirectional(&mut near, &mut far).await;
                });
                Ok::<_, std::io::Error>(client)
            }
        })
    }
}

fn session(node: Value) -> Session {
    let session = Session::default();
    let edit = json!({"node": node, "site": {"lat_deg": 40, "lon_deg": -75}, "target": "M42",
        "camera_settings": {"exposure_ms": 200, "gain": 1}});
    session
        .edit(serde_json::from_value(edit).unwrap(), START)
        .unwrap();
    session
}
fn paired() -> Session {
    session(json!({"address": "scope.local:1", "token": "test-token"}))
}

struct Rig {
    app: Router,
    sim: Simulator,
    way: Way,
    dew: SyntheticDew,
    imaging: Arc<Imaging>,
    lease: Mutex<Option<Lease>>,
    _root: Scratch,
}
impl Rig {
    /// A console with a mount, an imaging camera, scripted runs and a plan, at rest
    /// for 15 s and more, whose node has the simulated box, unplugged.
    async fn new() -> Self {
        let root = Scratch::new("accessories");
        let sim = live::sim();
        sim.connect_mount(SimMount::new(sim.clock().clone()));
        // M42 is more than 90° away from here.
        sim.push_to(30.0, 330.0);
        let node = Self::node(&sim);
        let dew = node.dew_heaters();
        let way = Way::default();
        way.lead_to(Some(node.service()));
        let state = AppState::shared(live::DB.clone(), Samples::default())
            .with_session(paired())
            .with_clock(Arc::new(ConsoleClock(sim.clock().clone())))
            .with_link(way.transport())
            .with_live_solver(Arc::new(Stars))
            .with_imaging(&root.0)
            .with_imaging_solver(Arc::new(SimulatedSolver::new(sim.clone())))
            .with_imaging_run_steps(Script::new().steps())
            .with_imaging_plan()
            .with_accessories();
        let rig = Self {
            imaging: state.imaging().unwrap(),
            lease: Mutex::default(),
            app: mcp::app(state, "127.0.0.1"),
            sim,
            way,
            dew,
            _root: root,
        };
        // The console looks at the telescope at whole seconds: what is short and begins
        // from now on lies between two looks.
        sleep(Duration::from_millis(15_200)).await;
        let view = rig.get("/api/session").await;
        assert!(view["model"]["syncs"].as_u64().unwrap() > 0, "{view}");
        assert_eq!(view["imaging"]["state"], "ready", "{view}");
        // No scenario needs another star frame, and hours of them take a while.
        node.service().controls().stop_frames();
        rig
    }
    fn node(sim: &Simulator) -> SimNode {
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500))
    }
    async fn ask(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, answer) = request(&self.app, method, path, body).await;
        assert_eq!(status, 200, "{method} {path}: {answer}");
        answer
    }
    async fn get(&self, path: &str) -> Value {
        self.ask("GET", path, Value::Null).await
    }
    /// The only entry of the list, which has `dew` in the state `ready` and no other.
    async fn only(&self) -> Value {
        let list = self.get("/api/accessories").await;
        let entry = list["accessories"][0].clone();
        assert_eq!(list, json!({"accessories": [entry]}));
        assert_eq!(entry["state"] == "ready", entry.get("dew").is_some());
        entry
    }
    async fn state(&self) -> String {
        self.only().await["state"].as_str().unwrap().into()
    }
    /// The entry once it has this state, within `seconds`.
    async fn within(&self, seconds: u64, state: &str) -> Value {
        let end = Instant::now() + Duration::from_secs(seconds);
        loop {
            let list = self.get("/api/accessories").await;
            if list["accessories"][0]["state"] == state {
                return self.only().await;
            }
            assert!(Instant::now() < end, "not {state} in {seconds} s: {list}");
            sleep(Duration::from_millis(100)).await;
        }
    }
    async fn connected(&self) {
        for _ in 0..200 {
            if self.get("/api/session").await["node"]["connected"] == true {
                return;
            }
            sleep(Duration::from_millis(100)).await;
        }
        panic!("the scope link did not come back");
    }
    async fn jump(&self, by: Duration) {
        advance(by).await;
        sleep(Duration::from_secs(20)).await;
        self.connected().await;
    }
}

fn close(value: &Value, expected: f64) {
    let read = value.as_f64().unwrap_or(f64::NAN);
    assert!((read - expected).abs() <= 0.001, "{value} for {expected}");
}

#[tokio::test(start_paused = true)]
async fn us5_s1_it_is_there_by_itself() {
    let rig = Rig::new().await;
    rig.dew.plug_in();
    sleep(Duration::from_secs(30)).await;
    let entry = rig.only().await;
    assert_eq!(entry["id"], ID);
    assert_eq!(entry["kind"], "dew_heaters");
    assert_eq!(entry["model"], "Pegasus Pocket Powerbox Micro");
    assert_eq!(entry["state"], "ready");
    let age = rig.sim.clock().now() - entry["read_at"].as_f64().unwrap();
    assert!((0.0..=10.0).contains(&age), "read {age} s ago");
    let dew = &entry["dew"];
    assert_eq!(dew["auto"], true);
    close(&dew["air_c"], 4.0);
    close(&dew["humidity"], 88.0);
    close(&dew["dew_point_c"], 2.2);
    let heaters = dew["heaters"].as_array().unwrap();
    assert_eq!(heaters.len(), 2);
    for (heater, (socket, amps)) in heaters.iter().zip([("A", 0.3), ("B", 0.1)]) {
        assert_eq!(heater["socket"], socket);
        close(&heater["percent"], 40.0);
        close(&heater["amps"], amps);
    }
    assert_eq!(rig.dew.starts(), 1);

    // As the box keeps half heat, and with its air sensor out.
    rig.dew.set_by_hand(49.8039, 0.0);
    rig.dew.pull_air_sensor();
    sleep(Duration::from_secs(10)).await;
    let dew = &rig.only().await["dew"];
    close(&dew["heaters"][0]["percent"], 50.0);
    let read: Vec<_> = dew.as_object().unwrap().keys().collect();
    assert_eq!(read, ["auto", "heaters", "likely"]);
}

/// What the telescope can be at: the scenario's nine, moves of 0.3 s every 4 s, a
/// night's list that waits, and an imaging camera that is held and takes no frame.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Work {
    GoTo,
    Track,
    Move,
    ShortMoves,
    Nudges,
    Photographs,
    Run,
    Plan,
    WaitingPlan,
    Darks,
    LongExposure,
    Held,
}
impl Work {
    async fn begin(self, rig: &Rig) {
        let post = |path, body| rig.ask("POST", path, body);
        match self {
            Self::GoTo => {
                post("/api/goto", Value::Null).await;
                let view = rig.get("/api/session").await;
                let to_go = view["guidance"]["separation_deg"].as_f64();
                assert!(to_go.is_some_and(|degrees| degrees > 90.0), "{view}");
            }
            Self::Track => drop(post("/api/track", json!({"on": true, "here": true})).await),
            Self::Move | Self::ShortMoves => {
                let seconds = if self == Self::Move { 30.0 } else { 0.3 };
                let arguments = json!({"axis": "azimuth", "deg_per_s": 0.5, "duration_s": seconds});
                let answer = mcp::send(&rig.app, mcp::call("move_axis", arguments)).await;
                let answer = mcp::body(answer).await;
                let started = &answer["result"]["structuredContent"]["started"];
                assert_eq!(started, true, "{answer}");
            }
            Self::Nudges => {
                let ask = json!({"direction": "right", "step": "fine", "view": "mount"});
                post("/api/mount/nudge", ask).await;
            }
            Self::Photographs | Self::LongExposure => {
                let long = self == Self::LongExposure;
                let ms = if long { 60_000 } else { 100 };
                let settings = json!({ "exposure_ms": ms });
                rig.ask("PUT", "/api/imaging/settings", settings).await;
                post("/api/imaging/frame", Value::Null).await;
            }
            Self::Run => drop(post("/api/imaging/run", json!({})).await),
            Self::Plan | Self::WaitingPlan => {
                // M42 is up at the start, and M13 rises hours later.
                let runs = self == Self::Plan;
                let target = if runs { "M42" } else { "M13" };
                let list = json!({"items": [{"target": target, "duration_s": 3600}]});
                rig.ask("PUT", "/api/imaging/plan", list).await;
                let plan = post("/api/imaging/plan/start", json!({})).await;
                let state = if runs { "running" } else { "waiting" };
                assert_eq!(plan["state"], state, "{plan}");
            }
            Self::Darks => {
                let settings = json!({"exposure_ms": 9000});
                rig.ask("PUT", "/api/imaging/settings", settings).await;
                let set = json!({"count": 5, "anyway": true});
                post("/api/imaging/calibration/darks", set).await;
            }
            Self::Held => {
                let lease = rig.imaging.lease("the test").unwrap();
                *rig.lease.lock().unwrap() = Some(lease);
            }
        }
    }
    /// Whether the console's own views still have it going on.
    async fn goes_on(self, rig: &Rig) -> bool {
        let view = rig.get("/api/session").await;
        let imaging = &view["imaging"];
        match self {
            Self::GoTo => view["goto"]["state"] == "slewing",
            Self::Track => view["track"]["state"] == "tracking",
            Self::Move | Self::ShortMoves | Self::Nudges => view["axis_move"]["state"] == "moving",
            Self::Photographs | Self::LongExposure => {
                matches!(
                    imaging["frame"]["state"].as_str(),
                    Some("exposing" | "receiving")
                )
            }
            Self::Run => imaging["run"]["ended"].is_null(),
            Self::Plan | Self::WaitingPlan => {
                rig.get("/api/imaging/plan").await["state"] != "ended"
            }
            Self::Darks => {
                let set = &imaging["calibration"]["set"]["state"];
                matches!(set.as_str(), Some("offset" | "frames"))
            }
            Self::Held => rig.imaging.holder().is_some(),
        }
    }
    /// Ends it, and comes back once the telescope is at rest.
    async fn end(self, rig: &Rig) {
        let (method, path, body) = match self {
            Self::GoTo | Self::Track | Self::Move => ("POST", "/api/stop", Value::Null),
            // The last one ends by itself.
            Self::ShortMoves | Self::Nudges | Self::Photographs => {
                ("GET", "/api/session", Value::Null)
            }
            Self::LongExposure => ("POST", "/api/imaging/abort", Value::Null),
            Self::Run => ("DELETE", "/api/imaging/run", Value::Null),
            Self::Plan | Self::WaitingPlan => {
                ("POST", "/api/imaging/plan/stop", json!({"rest": false}))
            }
            Self::Darks => {
                let view = rig.get("/api/imaging/calibration").await;
                let set = view["set"]["id"].as_str().unwrap().to_owned();
                let path = format!("/api/imaging/calibration/{set}");
                rig.ask("DELETE", &path, Value::Null).await;
                ("GET", "/api/session", Value::Null)
            }
            Self::Held => {
                *rig.lease.lock().unwrap() = None;
                ("GET", "/api/session", Value::Null)
            }
        };
        rig.ask(method, path, body).await;
        for _ in 0..100 {
            if !self.goes_on(rig).await {
                return;
            }
            sleep(Duration::from_millis(100)).await;
        }
        panic!("{self:?} did not end");
    }
}

/// `works` in turn, each on a console of its own.
async fn waits_for_the_end_of(works: &[Work]) {
    for work in works.iter().copied() {
        let rig = Rig::new().await;
        // What is short is done again every 4 s, and is not going on at each read.
        let again = matches!(work, Work::ShortMoves | Work::Nudges | Work::Photographs);
        work.begin(&rig).await;
        rig.dew.plug_in();
        for second in 1..=20 {
            sleep(Duration::from_secs(1)).await;
            if again && second % 4 == 0 {
                work.begin(&rig).await;
            }
            if second % 10 == 0 {
                assert!(again || work.goes_on(&rig).await, "{work:?} at {second} s");
                assert_eq!(rig.state().await, "waiting", "{work:?} at {second} s");
                assert_eq!(rig.dew.starts(), 0, "{work:?} at {second} s");
            }
        }
        work.end(&rig).await;
        sleep(Duration::from_secs(8)).await;
        assert_eq!(rig.dew.starts(), 0, "8 s after {work:?}");
        rig.within(22, "ready").await;
        assert_eq!(rig.dew.starts(), 1, "{work:?}");
    }
}

#[tokio::test(start_paused = true)]
async fn us5_s2_never_while_the_mount_is_at_something() {
    let works = [
        Work::GoTo,
        Work::Track,
        Work::Move,
        Work::ShortMoves,
        Work::Nudges,
    ];
    waits_for_the_end_of(&works).await;
}

#[tokio::test(start_paused = true)]
async fn us5_s2_never_while_the_imaging_camera_is_at_something() {
    let works = [
        Work::Photographs,
        Work::Darks,
        Work::LongExposure,
        Work::Held,
    ];
    waits_for_the_end_of(&works).await;
}

#[tokio::test(start_paused = true)]
async fn us5_s2_never_during_a_run_or_a_list_that_runs_or_waits() {
    waits_for_the_end_of(&[Work::Run, Work::Plan, Work::WaitingPlan]).await;
}

#[tokio::test(start_paused = true)]
async fn us5_s3_at_most_three_times_in_six_hours() {
    let rig = Rig::new().await;
    rig.dew.plug_in();
    while rig.dew.starts() == 0 {
        sleep(Duration::from_millis(100)).await;
    }
    let first = Instant::now();
    for (starts, away) in [(1, 30 * 60), (2, 60), (3, 60)] {
        rig.within(30, "ready").await;
        assert_eq!(rig.dew.starts(), starts);
        rig.dew.unplug();
        rig.within(10, "not_plugged_in").await;
        rig.jump(Duration::from_secs(away)).await;
        rig.dew.plug_in();
    }
    assert!(first.elapsed() < Duration::from_secs(HOUR));
    rig.within(10, "not_answering").await;
    for _ in 0..60 {
        sleep(Duration::from_secs(1)).await;
        assert_eq!(rig.state().await, "not_answering");
    }
    let six_hours = Duration::from_secs(6 * HOUR);
    rig.jump(six_hours - first.elapsed() - Duration::from_secs(25))
        .await;
    assert!(first.elapsed() < six_hours);
    assert_eq!(rig.state().await, "not_answering");
    assert_eq!(rig.dew.starts(), 3);
    rig.within(30, "ready").await;
    assert_eq!(rig.dew.starts(), 4);
    assert!(first.elapsed() >= six_hours);

    // The second start is half an hour younger, so none is left again.
    rig.dew.unplug();
    sleep(Duration::from_secs(60)).await;
    rig.dew.plug_in();
    sleep(Duration::from_secs(60)).await;
    assert_eq!(rig.state().await, "not_answering");
    assert_eq!(rig.dew.starts(), 4);
}

#[tokio::test(start_paused = true)]
async fn us5_s4_a_silent_box_is_left_alone() {
    let rig = Rig::new().await;
    rig.dew.plug_in();
    let read_at = rig.within(30, "ready").await["read_at"].as_f64();
    rig.dew.set_answering(false);
    let entry = rig.within(10, "not_answering").await;
    assert!(entry["read_at"].as_f64() >= read_at, "{entry}");
    rig.jump(Duration::from_secs(HOUR)).await;
    assert_eq!(rig.state().await, "not_answering");
    assert_eq!(rig.dew.starts(), 1);
    rig.dew.set_answering(true);
    rig.within(10, "ready").await;
    assert_eq!(rig.dew.starts(), 1);
}

#[tokio::test(start_paused = true)]
async fn us5_s5_out_and_in_again() {
    let rig = Rig::new().await;
    rig.dew.plug_in();
    rig.within(30, "ready").await;
    rig.dew.unplug();
    rig.within(10, "not_plugged_in").await;
    rig.dew.plug_in();
    rig.within(30, "ready").await;
    assert_eq!(rig.dew.starts(), 2);
    rig.dew.unplug();
    sleep(Duration::from_millis(500)).await;
    rig.dew.plug_in();
    // Its old readings count until the console has seen it, and no longer.
    while rig.dew.starts() == 2 {
        sleep(Duration::from_millis(100)).await;
    }
    assert_eq!(rig.state().await, "starting");
    rig.within(30, "ready").await;
    assert_eq!(rig.dew.starts(), 3);
    assert_eq!(rig.dew.running(), 1);

    // The accessories ask the console whether it rests, and do not keep it alive.
    let Rig { app, imaging, .. } = rig;
    let left = Arc::downgrade(&imaging);
    drop((app, imaging));
    sleep(Duration::from_secs(10)).await;
    assert!(left.upgrade().is_none());
}

#[tokio::test(start_paused = true)]
async fn us5_s6_a_lost_link_has_no_readings() {
    let rig = Rig::new().await;
    rig.dew.plug_in();
    rig.within(30, "ready").await;
    let node = rig.way.node.lock().unwrap().clone();
    rig.way.lead_to(None);
    rig.within(10, "no_link").await;
    sleep(Duration::from_secs(60)).await;
    assert_eq!(rig.state().await, "no_link");
    rig.way.lead_to(node);
    rig.connected().await;
    rig.within(10, "ready").await;
    assert_eq!(rig.dew.starts(), 1);

    let anew = Rig::node(&rig.sim).with_dew_heaters(vec![rig.dew.clone()]);
    rig.way.lead_to(Some(anew.service()));
    while rig.dew.starts() == 1 {
        sleep(Duration::from_millis(100)).await;
        assert!(rig.sim.clock().now() < START + 300.0, "not started again");
    }
    rig.within(10, "ready").await;
    sleep(Duration::from_secs(60)).await;
    assert_eq!(rig.dew.starts(), 2);
}

#[tokio::test(start_paused = true)]
async fn us5_s7_nothing_plugged_in_is_nothing() {
    let none = json!({"accessories": []});
    let bare = || AppState::shared(live::DB.clone(), Samples::default());
    let console = |session: Session, way: &Way| {
        let state = bare().with_session(session).with_link(way.transport());
        finder::router(state.with_accessories())
    };
    let node = || {
        let clock = Arc::new(SystemClock);
        let camera = SyntheticCamera::new(clock.clone());
        NodeService::new(camera, clock, "test-token", Settings::default()).unwrap()
    };
    // A box of a kind that this console does not know.
    let dew = SyntheticDew::new(ID);
    let boxes = Arc::new(Mutex::new(vec![dew.clone()]));
    let model = Model {
        kind: "focuser",
        ..synthetic::model(boxes)
    };
    let names = {
        let dew = dew.clone();
        move || synthetic::names(std::slice::from_ref(&dew))
    };
    let focuser = node().with_accessories(Accessories::new(names, vec![model]));
    dew.plug_in();

    let ways = [Way::default(), Way::default(), Way::default()];
    ways[1].lead_to(Some(focuser));
    // A node that was built before accessories.
    ways[2].lead_to(Some(node()));
    let consoles = [
        finder::router(bare()),
        finder::router(bare().with_accessories()),
        console(session(Value::Null), &ways[0]),
        console(paired(), &ways[1]),
        console(paired(), &ways[2]),
    ];
    sleep(Duration::from_secs(30)).await;
    for (which, app) in consoles.iter().enumerate() {
        let (status, list) = request(app, "GET", "/api/accessories", Value::Null).await;
        assert_eq!((status.as_u16(), &list), (200, &none), "console {which}");
        let (_, view) = request(app, "GET", "/api/session", Value::Null).await;
        assert_eq!(view["node"]["connected"] == true, which > 2, "{view}");
    }
    assert_eq!(dew.starts(), 0);

    let rig = Rig::new().await;
    assert_eq!(rig.get("/api/accessories").await, none);
}

#[test]
fn us5_s9_the_readme_says_so() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md");
    let readme = std::fs::read_to_string(path).unwrap();
    let sections: Vec<_> = readme.split("\n## ").collect();
    let at = |name: &str| {
        let heading = format!("{name}\n");
        let found = sections.iter().position(|s| s.starts_with(&heading));
        found.unwrap_or_else(|| panic!("no section {name}"))
    };
    let section = sections[at("Accessories")].replace('\n', " ");
    assert_eq!(at("Accessories"), at("Status") + 1);
    assert_eq!(at("Red light"), at("Accessories") + 1);
    for words in [
        "1. **Plug it in, and that is all.**",
        "2. **Ask once, and only what nobody can know but the owner.**",
        "3. **An accessory that is missing or silent never holds up a night.**",
        "| `no_link` |",
        "| `not_plugged_in` |",
        "| `waiting` |",
        "| `starting` |",
        "| `ready` |",
        "| `not_answering` |",
        "once the telescope has rested for 10 s",
        "also while it waits for its hour or is paused",
        "at most three times in any six hours",
        "every 5 s",
    ] {
        assert!(section.contains(words), "missing {words:?}");
    }
    let row = "| `GET /api/accessories` | ";
    assert!(sections[at("API")].lines().any(|l| l.starts_with(row)));
}
