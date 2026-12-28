//! US6 of 099: the one problem of an accessory, and when dew is likely. Oracles: the
//! simulated box's literals, and times added up from the waits in plan.md § The console
//! (US5 to US8). Time is paused. Minutes that readings must add up to are lived, and the
//! eight hours are jumped, after which the link and the poll take up to 20 s.
use crate::support::{
    goto::Stars,
    live::{self, request, ConsoleClock, START},
    Scratch,
};
use axum::Router;
use finder::{imaging::Imaging, link::Transport, samples::Samples, session::Session, AppState};
use scope_link::memory;
use scope_node::accessories::synthetic::SyntheticDew;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator};
use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};
use tokio::time::{advance, sleep, Instant};

const EIGHT_HOURS: f64 = 8.0 * 3600.0;

pub(crate) async fn seconds(seconds: u64) {
    sleep(Duration::from_secs(seconds)).await;
}
pub(crate) fn no_current(sockets: &[&str]) -> Value {
    json!({"kind": "no_current", "sockets": sockets})
}
pub(crate) fn off(sockets: &[&str]) -> Value {
    json!({"kind": "off", "sockets": sockets})
}
pub(crate) fn only(kind: &str) -> Value {
    json!({ "kind": kind })
}

pub(crate) struct Rig {
    pub(crate) app: Router,
    pub(crate) dew: SyntheticDew,
    /// While somebody holds its lease the telescope is not at rest.
    pub(crate) imaging: Arc<Imaging>,
    sim: Simulator,
    /// Whether there is a way to the node.
    way: Arc<AtomicBool>,
    _root: Scratch,
}
impl Rig {
    /// A console with a mount, a finder camera and an imaging camera, at rest, whose
    /// node has the simulated box, unplugged.
    pub(crate) async fn new() -> Self {
        let root = Scratch::new("accessory-problems");
        let sim = live::sim();
        sim.connect_mount(SimMount::new(sim.clock().clone()));
        let node = SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_secs(2));
        let dew = node.dew_heaters();
        let way = Arc::new(AtomicBool::new(true));
        let (open, service) = (way.clone(), node.service());
        let transport = Transport::connector(move || {
            let (open, service) = (open.load(Ordering::Relaxed), service.clone());
            async move {
                if !open {
                    return Err(std::io::ErrorKind::ConnectionRefused.into());
                }
                let (client, server) = tokio::io::duplex(64 * 1024);
                tokio::spawn(memory::serve_routes_on(server, service.routes()));
                Ok::<_, std::io::Error>(client)
            }
        });
        let session = Session::default();
        let edit = json!({"node": {"address": "scope.local:1", "token": "test-token"},
            "site": {"lat_deg": 40, "lon_deg": -75}, "camera_settings": {"exposure_ms": 200}});
        let edit = serde_json::from_value(edit).unwrap();
        session.edit(edit, START).unwrap();
        let state = AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(ConsoleClock(sim.clock().clone())))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_imaging(&root.0)
            .with_accessories();
        let rig = Self {
            imaging: state.imaging().unwrap(),
            app: finder::router(state),
            dew,
            sim,
            way,
            _root: root,
        };
        seconds(15).await;
        rig
    }
    /// One without star frames, which cost time over minutes and are nobody's oracle here.
    pub(crate) async fn without_frames() -> Self {
        let rig = Self::new().await;
        rig.sim.stop_frames();
        rig
    }
    /// One whose box was read already.
    pub(crate) async fn reading() -> Self {
        let rig = Self::without_frames().await;
        rig.read().await;
        rig
    }
    /// Plug the box in, and come back once it is read.
    pub(crate) async fn read(&self) {
        self.dew.plug_in();
        self.within(30, "ready", Value::Null).await;
    }
    pub(crate) async fn ask(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, answer) = request(&self.app, method, path, body).await;
        assert_eq!(status, 200, "{method} {path}: {answer}");
        answer
    }
    pub(crate) async fn get(&self, path: &str) -> Value {
        self.ask("GET", path, Value::Null).await
    }
    /// The first entry of the list. Without a problem it has no such field.
    pub(crate) async fn entry(&self) -> Value {
        let entry = self.get("/api/accessories").await["accessories"][0].clone();
        assert_ne!(entry.get("problem"), Some(&Value::Null), "{entry}");
        entry
    }
    /// What is the matter now: null for nothing.
    pub(crate) async fn problem(&self) -> Value {
        self.entry().await["problem"].clone()
    }
    /// The entry once it has this state and this problem, within `limit` seconds.
    pub(crate) async fn within(&self, limit: u64, state: &str, problem: Value) -> Value {
        let end = Instant::now() + Duration::from_secs(limit);
        loop {
            let entry = self.entry().await;
            if entry["state"] == state && entry["problem"] == problem {
                return entry;
            }
            let late = Instant::now() >= end;
            assert!(!late, "not {state} with {problem} in {limit} s: {entry}");
            sleep(Duration::from_millis(100)).await;
        }
    }
    /// Come back right after a reading.
    async fn just_read(&self) {
        let last = self.entry().await["read_at"].clone();
        while self.entry().await["read_at"] == last {
            sleep(Duration::from_millis(100)).await;
        }
    }
    /// Come back when the box is started, with the console's time of that.
    async fn started(&self) -> f64 {
        let (before, limit) = (self.dew.starts(), Instant::now() + Duration::from_secs(30));
        while self.dew.starts() == before {
            assert!(Instant::now() < limit, "not started in 30 s");
            sleep(Duration::from_millis(100)).await;
        }
        self.now()
    }
    fn now(&self) -> f64 {
        self.sim.clock().now()
    }
    /// Jump to 10 s before the console's time `at`; the last 20 s before that are lived.
    async fn jump_to_just_before(&self, at: f64) {
        advance(Duration::from_secs_f64(at - 30.0 - self.now())).await;
        seconds(20).await;
        self.connected().await;
    }
    /// The way to the node is gone, and the link with it.
    pub(crate) async fn cut(&self) {
        self.way.store(false, Ordering::Relaxed);
        self.lose_the_link().await;
    }
    pub(crate) async fn mend(&self) {
        self.way.store(true, Ordering::Relaxed);
        self.connected().await;
    }
    /// The link is given up after a second of silence. The jump begins between two
    /// heartbeats: one sent at its very moment would be answered.
    async fn lose_the_link(&self) {
        let between = Duration::from_millis(100);
        sleep(between).await;
        advance(Duration::from_secs(2)).await;
        sleep(between).await;
        assert_eq!(self.linked().await, false);
    }
    async fn linked(&self) -> Value {
        self.get("/api/session").await["node"]["connected"].clone()
    }
    async fn connected(&self) {
        for _ in 0..200 {
            if self.linked().await == true {
                return;
            }
            sleep(Duration::from_millis(100)).await;
        }
        panic!("the scope link did not come back");
    }
    /// Give the box this problem: a box that was never plugged in on this console.
    pub(crate) async fn bring(&self, kind: &str) {
        let (dew, mut problem, mut state) = (&self.dew, only(kind), "ready");
        match kind {
            "vanished" => {
                dew.never_answer(true);
                dew.plug_in();
                self.started().await;
                seconds(10).await;
                dew.unplug();
                state = "not_plugged_in";
            }
            "no_driver" | "no_answer" => {
                dew.without_driver(kind == "no_driver");
                dew.never_answer(kind == "no_answer");
                dew.plug_in();
                state = "not_answering";
            }
            "held" => {
                for _ in 0..3 {
                    self.read().await;
                    dew.unplug();
                    self.within(10, "not_plugged_in", only("gone")).await;
                }
                dew.plug_in();
                state = "not_answering";
            }
            "gone" => {
                self.read().await;
                dew.unplug();
                state = "not_plugged_in";
            }
            "no_air" => {
                self.read().await;
                dew.pull_air_sensor();
            }
            "no_current" => {
                dew.set_by_hand(60.0, 60.0);
                self.read().await;
                dew.pull("A");
                problem = no_current(&["A"]);
            }
            "off" => {
                self.read().await;
                dew.set_by_hand(40.0, 0.0);
                problem = off(&["B"]);
            }
            _ => panic!("no problem is called {kind}"),
        }
        self.within(75, state, problem).await;
    }
}

/// Every problem there is.
pub(crate) const PROBLEMS: [&str; 8] = [
    "vanished",
    "no_driver",
    "held",
    "gone",
    "no_answer",
    "no_air",
    "no_current",
    "off",
];

#[tokio::test(start_paused = true)]
async fn us6_s1_dew_is_likely_within_five_degrees_of_the_dew_point() {
    let rig = Rig::reading().await;
    let steps = [
        (10.0, 3.0, false),
        (8.1, 3.0, false),
        (8.0, 3.0, true),
        (8.9, 3.0, true),
        (9.0, 3.0, true),
        (9.1, 3.0, false),
        (8.1, 3.0, false),
        // Five degrees too, though a little more in binary: 5.000000000000001.
        (8.3, 3.3, true),
    ];
    for (step, (air_c, dew_point_c, likely)) in steps.into_iter().enumerate() {
        rig.dew.set_air(air_c, 88.0, dew_point_c);
        seconds(10).await;
        let dew = &rig.entry().await["dew"];
        assert_eq!(dew["likely"], likely, "step {step}: {dew}");
    }

    // Between the two it is as it was, unless nobody has read the air for over 30 s. The
    // box is read every 5 s, so these are 30 s and 35 s from one reading to the next.
    rig.dew.set_air(8.9, 88.0, 3.0);
    for (without, likely) in [(28, true), (32, false)] {
        rig.just_read().await;
        rig.dew.pull_air_sensor();
        seconds(without).await;
        rig.dew.put_back_air_sensor();
        seconds(10).await;
        let dew = &rig.entry().await["dew"];
        assert_eq!(dew["likely"], likely, "{without} s without air: {dew}");
    }
}

#[tokio::test(start_paused = true)]
async fn us6_s2_a_heater_that_gets_no_current() {
    let rig = Rig::reading().await;
    rig.dew.set_by_hand(60.0, 60.0);
    seconds(10).await;
    rig.dew.pull("A");
    seconds(50).await;
    assert_eq!(rig.problem().await, Value::Null);
    seconds(25).await;
    assert_eq!(rig.problem().await, no_current(&["A"]));
    rig.dew.put_back("A");
    rig.within(10, "ready", Value::Null).await;

    // 44.7 % rounds to 45, and the view says so.
    rig.dew.set_air(20.0, 40.0, 6.0);
    rig.dew.set_by_hand(44.7, 44.7);
    rig.dew.pull("A");
    rig.dew.pull("B");
    for _ in 0..30 {
        seconds(10).await;
        let entry = rig.entry().await;
        assert_eq!(entry["dew"]["heaters"][0]["percent"].as_f64(), Some(45.0));
        assert_eq!(entry["problem"], Value::Null);
    }
    rig.dew.set_by_hand(45.0, 45.0);
    rig.within(75, "ready", no_current(&["A", "B"])).await;
}

#[tokio::test(start_paused = true)]
async fn us6_s2_what_was_found_stands_until_it_is_mended() {
    let rig = Rig::without_frames().await;
    rig.bring("no_current").await;
    rig.dew.set_by_hand(25.0, 25.0);
    for (minutes, problem) in [(9, no_current(&["A"])), (2, Value::Null)] {
        seconds(minutes * 60).await;
        assert_eq!(rig.problem().await, problem);
    }

    // The ten minutes are ones in a row, and a box that was not `ready` starts anew.
    rig.dew.set_by_hand(60.0, 60.0);
    rig.within(75, "ready", no_current(&["A"])).await;
    for level in [25.0, 60.0, 25.0] {
        rig.dew.set_by_hand(level, level);
        seconds(6 * 60).await;
        assert_eq!(rig.problem().await, no_current(&["A"]), "at {level} %");
    }
    rig.lose_the_link().await;
    rig.connected().await;
    rig.within(10, "ready", Value::Null).await;
}

#[tokio::test(start_paused = true)]
async fn us6_s3_a_heater_that_is_off_when_dew_is_likely() {
    let rig = Rig::reading().await;
    rig.dew.set_automatic_percent(0.0);
    seconds(10).await;
    let dew = &rig.entry().await["dew"];
    assert_eq!((&dew["auto"], &dew["likely"]), (&json!(true), &json!(true)));
    assert_eq!(dew["heaters"][1]["percent"].as_f64(), Some(0.0));
    assert_eq!(rig.problem().await, Value::Null);
    rig.dew.set_by_hand(40.0, 0.0);
    rig.within(10, "ready", off(&["B"])).await;
    rig.dew.set_by_hand(0.0, 0.0);
    rig.within(10, "ready", off(&["A", "B"])).await;
    rig.dew.set_air(20.0, 40.0, 6.0);
    rig.within(10, "ready", Value::Null).await;
}

#[tokio::test(start_paused = true)]
async fn us6_s4_an_air_sensor_that_is_missing() {
    let rig = Rig::reading().await;
    assert_eq!(rig.entry().await["dew"]["likely"], true);
    rig.dew.pull_air_sensor();
    seconds(10).await;
    let dew = &rig.entry().await["dew"];
    for field in ["air_c", "humidity", "dew_point_c"] {
        assert_eq!(dew.get(field), None, "{dew}");
    }
    assert_eq!(dew["likely"], false);
    seconds(40).await;
    assert_eq!(rig.problem().await, Value::Null);
    seconds(25).await;
    assert_eq!(rig.problem().await, only("no_air"));
    rig.dew.put_back_air_sensor();
    let entry = rig.within(10, "ready", Value::Null).await;
    assert_eq!(entry["dew"]["likely"], true);
}

#[tokio::test(start_paused = true)]
async fn us6_s5_a_box_that_worked_tonight_and_is_gone() {
    for (unplugged, state, later) in [
        (true, "not_plugged_in", Value::Null),
        (false, "not_answering", only("no_answer")),
    ] {
        let rig = Rig::reading().await;
        if unplugged {
            rig.dew.unplug();
        } else {
            rig.dew.set_answering(false);
        }
        let entry = rig.within(10, state, only("gone")).await;
        let forgotten = entry["read_at"].as_f64().unwrap() + EIGHT_HOURS;
        seconds(600).await;
        rig.within(0, state, only("gone")).await;
        rig.jump_to_just_before(forgotten).await;
        rig.within(0, state, only("gone")).await;
        seconds(11).await;
        rig.within(0, state, later).await;
    }
}

#[tokio::test(start_paused = true)]
async fn us6_s5_a_box_that_never_answered_and_one_that_is_held() {
    let rig = Rig::without_frames().await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.started().await;
    rig.within(5, "starting", Value::Null).await;
    seconds(60).await;
    rig.within(0, "not_answering", only("no_answer")).await;

    let rig = Rig::without_frames().await;
    rig.bring("held").await;
    seconds(60).await;
    rig.within(0, "not_answering", only("held")).await;
    assert_eq!(rig.dew.starts(), 3);
}

#[tokio::test(start_paused = true)]
async fn us6_s5_plugged_in_again_and_waiting_it_has_none() {
    // The console starts one that is held no more by itself, so it never waits.
    for kind in PROBLEMS.into_iter().filter(|kind| *kind != "held") {
        let rig = Rig::without_frames().await;
        rig.bring(kind).await;
        let _busy = rig.imaging.lease("the test").unwrap();
        rig.dew.unplug();
        seconds(10).await;
        rig.dew.plug_in();
        rig.within(10, "waiting", Value::Null).await;
        seconds(75).await;
        rig.within(0, "waiting", Value::Null).await;
    }
}

#[tokio::test(start_paused = true)]
async fn us6_s6_a_box_that_vanished_while_it_was_being_connected() {
    let rig = Rig::without_frames().await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.started().await;
    seconds(10).await;
    rig.dew.unplug();
    rig.within(10, "not_plugged_in", only("vanished")).await;
    // Nothing is said while nobody can ask, and it is said again afterwards.
    rig.cut().await;
    rig.within(0, "no_link", Value::Null).await;
    seconds(60).await;
    rig.within(0, "no_link", Value::Null).await;
    rig.mend().await;
    rig.within(10, "not_plugged_in", only("vanished")).await;
    rig.dew.plug_in();
    rig.started().await;
    rig.within(10, "starting", Value::Null).await;
    seconds(60).await;
    rig.dew.unplug();
    rig.within(10, "not_plugged_in", Value::Null).await;

    let rig = Rig::without_frames().await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    let start = rig.started().await;
    seconds(10).await;
    rig.dew.unplug();
    rig.within(10, "not_plugged_in", only("vanished")).await;
    rig.jump_to_just_before(start + EIGHT_HOURS).await;
    rig.within(0, "not_plugged_in", only("vanished")).await;
    seconds(11).await;
    rig.within(0, "not_plugged_in", Value::Null).await;
}

#[tokio::test(start_paused = true)]
async fn us6_s7_a_missing_driver() {
    let rig = Rig::without_frames().await;
    rig.dew.without_driver(true);
    rig.dew.plug_in();
    rig.started().await;
    rig.within(10, "not_answering", only("no_driver")).await;
    assert_eq!(rig.dew.starts(), 1);
}

#[tokio::test(start_paused = true)]
async fn us6_s8_one_problem_at_a_time() {
    let rig = Rig::reading().await;
    rig.dew.set_by_hand(60.0, 0.0);
    rig.dew.pull("A");
    seconds(120).await;
    let entry = rig.entry().await;
    assert_eq!(entry["dew"]["likely"], true);
    assert_eq!(entry["problem"], no_current(&["A"]));
    rig.dew.put_back("A");
    rig.within(10, "ready", off(&["B"])).await;
    rig.dew.pull_air_sensor();
    rig.dew.pull("A");
    seconds(120).await;
    assert_eq!(rig.problem().await, only("no_air"));
}
