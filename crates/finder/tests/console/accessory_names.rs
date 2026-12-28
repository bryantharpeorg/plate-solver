//! US7 of 099: what the console keeps of an accessory, and what somebody says of it.
//! Oracles: the simulated box's literals and its own count of starts, the scenarios'
//! times, and solar noon at 75° W on 2026-01-16, 17:10 UTC to the minute. Time is
//! paused; hours are jumped, after which the link and the poll take up to 20 s.
use crate::{
    accessory_problems::{no_current, off, only, seconds},
    support::{
        goto::Stars,
        live::{self, request, ConsoleClock, START},
        Scratch,
    },
};
use axum::{
    body::Body,
    http::{header, Request},
    Router,
};
use finder::{link::Transport, samples::Samples, session::Session, AppState};
use scope_link::memory;
use scope_node::{accessories::synthetic::SyntheticDew, service::NodeService};
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator, Site, VirtualClock};
use std::{
    fs,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    task::JoinSet,
    time::{advance, sleep, Instant},
};

const BOX: &str = "/api/accessories/simulated-dew-heaters";
const USE: &str = "/api/accessories/simulated-dew-heaters/use";
const HOUR: f64 = 3600.0;
const NO_NODE: &str = "the scope node is not connected";

struct Rig {
    /// The console, which reads `folder` when it starts.
    app: Router,
    dew: SyntheticDew,
    sim: Simulator,
    /// The node there is a way to, if any, and the cables to it.
    node: Arc<Mutex<Option<NodeService>>>,
    cables: Arc<Mutex<JoinSet<()>>>,
    folder: Scratch,
}
impl Rig {
    /// A console at rest that has read a list without the box, at the site 40° N, 75° W
    /// or at none.
    async fn at(start: f64, site: Value) -> Self {
        let folder = Scratch::new("accessory-names");
        let sim = Simulator::new(live::DB.clone(), Site::default(), VirtualClock::new(start));
        sim.connect_mount(SimMount::new(sim.clock().clone()));
        sim.push_to(30.0, 330.0);
        let edit = json!({"node": {"address": "scope.local:1", "token": "test-token"},
            "site": site, "camera_settings": {"exposure_ms": 200}});
        let session = Session::with_state_file(folder.0.join("session.json")).unwrap();
        let edit = serde_json::from_value(edit).unwrap();
        session.edit(edit, start).unwrap();
        let mut rig = Self {
            app: Router::new(),
            dew: SyntheticDew::new("simulated-dew-heaters"),
            sim,
            node: Arc::default(),
            cables: Arc::default(),
            folder,
        };
        rig.start_the_node();
        rig.start_the_console();
        seconds(15).await;
        rig.sim.stop_frames();
        rig
    }
    async fn new() -> Self {
        Self::at(START, json!({"lat_deg": 40, "lon_deg": -75})).await
    }
    /// One whose box was read already.
    async fn reading() -> Self {
        let rig = Self::new().await;
        rig.read().await;
        rig
    }
    /// Another node with the same box; every connection to the last one is gone.
    fn start_the_node(&self) {
        let node = SimNode::new(self.sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500))
            .with_dew_heaters(vec![self.dew.clone()]);
        self.lead_to(Some(node.service()));
    }
    fn lead_to(&self, node: Option<NodeService>) {
        *self.node.lock().unwrap() = node;
        *self.cables.lock().unwrap() = JoinSet::new();
    }
    /// Another console on the same folder and the same way to the node.
    fn start_the_console(&mut self) {
        // The last one ends before the next one begins.
        self.app = Router::new();
        let (node, cables) = (self.node.clone(), self.cables.clone());
        let transport = Transport::connector(move || {
            let (node, cables) = (node.lock().unwrap().clone(), cables.clone());
            async move {
                let node = node.ok_or(std::io::ErrorKind::ConnectionRefused)?;
                let (client, mut near) = tokio::io::duplex(64 * 1024);
                let (mut far, server) = tokio::io::duplex(64 * 1024);
                tokio::spawn(memory::serve_routes_on(server, node.routes()));
                cables.lock().unwrap().spawn(async move {
                    let _ = tokio::io::copy_bidirectional(&mut near, &mut far).await;
                });
                Ok::<_, std::io::Error>(client)
            }
        });
        let session = Session::with_state_file(self.folder.0.join("session.json")).unwrap();
        let state = AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(ConsoleClock(self.sim.clock().clone())))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_accessories_file(self.folder.0.join("accessories.json"));
        self.app = finder::router(state);
    }
    async fn ask(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, answer) = request(&self.app, method, path, body).await;
        assert_eq!(status, 200, "{method} {path}: {answer}");
        answer
    }
    async fn list(&self) -> Value {
        self.ask("GET", "/api/accessories", Value::Null).await
    }
    async fn entry(&self) -> Value {
        self.list().await["accessories"][0].clone()
    }
    /// A write that is taken: it answers the list, of which this is the only entry.
    async fn write(&self, method: &str, path: &str, body: Value) -> Value {
        let list = self.ask(method, path, body).await;
        assert_eq!(list, self.list().await);
        list["accessories"][0].clone()
    }
    async fn put(&self, body: Value) -> Value {
        self.write("PUT", BOX, body).await
    }
    /// A write that is refused: with these words, when some are given.
    async fn refused(&self, method: &str, path: &str, body: Value, status: u16, words: &str) {
        let (answered, answer) = request(&self.app, method, path, body.clone()).await;
        assert_eq!(answered, status, "{method} {path} {body}: {answer}");
        let error = answer["error"].as_str().expect("a JSON error");
        assert!(!error.is_empty());
        assert!(words.is_empty() || error == words, "{error}");
    }
    /// The entry once it has this state and this problem, within `limit` seconds.
    async fn within(&self, limit: u64, state: &str, problem: Value) -> Value {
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
    /// The box's state, whatever its problem, within `limit` seconds.
    async fn state(&self, limit: u64, state: &str) {
        let end = Instant::now() + Duration::from_secs(limit);
        while self.entry().await["state"] != state {
            let entry = self.entry().await;
            assert!(Instant::now() < end, "not {state} in {limit} s: {entry}");
            sleep(Duration::from_millis(100)).await;
        }
    }
    async fn read(&self) {
        self.dew.plug_in();
        self.within(30, "ready", Value::Null).await;
    }
    /// Come back when the box has been started `starts` times, within `limit` seconds.
    async fn started(&self, starts: usize, limit: u64) {
        let end = Instant::now() + Duration::from_secs(limit);
        while self.dew.starts() < starts {
            assert!(Instant::now() < end, "no start {starts} in {limit} s");
            sleep(Duration::from_millis(100)).await;
        }
        assert_eq!(self.dew.starts(), starts);
    }
    async fn connected(&self) {
        for _ in 0..200 {
            let session = self.ask("GET", "/api/session", Value::Null).await;
            if session["node"]["connected"] == true {
                return;
            }
            sleep(Duration::from_millis(100)).await;
        }
        panic!("the scope link did not come back");
    }
    /// Jump to the console's time `at`; the last 20 s before that are lived. The jump
    /// begins between two heartbeats: one sent at its very moment would be answered, and
    /// every one that was left out sent after it.
    async fn jump_to(&self, at: f64) {
        sleep(Duration::from_millis(100)).await;
        advance(Duration::from_secs_f64(at - 20.0 - self.now())).await;
        seconds(20).await;
        self.connected().await;
    }
    fn now(&self) -> f64 {
        self.sim.clock().now()
    }
    /// The words of its row on Status; none without one.
    async fn words(&self) -> Option<String> {
        let status = self.ask("GET", "/api/status", Value::Null).await;
        let groups = status["status"]["groups"].as_array().unwrap();
        let group = groups.iter().find(|group| group["name"] == "Accessories")?;
        Some(group["rows"][0]["words"].as_str().unwrap().into())
    }
    async fn track(&self) {
        self.sim.start_frames();
        seconds(5).await;
        let here = json!({"on": true, "here": true});
        self.ask("POST", "/api/track", here).await;
        self.sim.stop_frames();
    }
    async fn stop(&self) {
        self.ask("POST", "/api/stop", Value::Null).await;
    }
}

fn names(entry: &Value) -> Vec<Option<&str>> {
    let heaters = entry["dew"]["heaters"].as_array().unwrap();
    let names = heaters.iter().map(|heater| heater.get("name"));
    let names = names.map(|name| name.map(|name| name.as_str().unwrap()));
    names.collect()
}
fn both() -> Value {
    json!({"names": {"A": "Secondary mirror", "B": "Finder camera"}})
}

#[tokio::test(start_paused = true)]
async fn us7_s1_names() {
    let rig = Rig::reading().await;
    assert_eq!(names(&rig.entry().await), [None, None]);
    let entry = rig.put(both()).await;
    let given = [Some("Secondary mirror"), Some("Finder camera")];
    assert_eq!(names(&entry), given);
    let entry = rig.put(json!({"names": {"B": "Guide scope"}})).await;
    assert_eq!(
        names(&entry),
        [Some("Secondary mirror"), Some("Guide scope")]
    );

    rig.dew.set_by_hand(60.0, 60.0);
    rig.dew.pull("A");
    rig.within(75, "ready", no_current(&["A"])).await;
    let words = "Heater A (Secondary mirror) gets no current · check its plug";
    assert_eq!(rig.words().await.unwrap(), words);
    rig.dew.pull("B");
    rig.within(75, "ready", no_current(&["A", "B"])).await;
    let words =
        "Heater A (Secondary mirror) and heater B (Guide scope) get no current · check their plugs";
    assert_eq!(rig.words().await.unwrap(), words);
    rig.put(json!({"names": {"A": "Heater A"}})).await;
    let words = "Heater A and heater B (Guide scope) get no current · check their plugs";
    assert_eq!(rig.words().await.unwrap(), words);

    // 24 letters, each of two bytes, and spaces around them that do not count.
    let longest = "ä".repeat(24);
    let padded = format!("  {longest} ");
    let entry = rig.put(json!({"names": {"A": padded}})).await;
    assert_eq!(names(&entry)[0], Some(longest.as_str()));
}

#[tokio::test(start_paused = true)]
async fn us7_s2_nothing_hangs_there() {
    let rig = Rig::reading().await;
    rig.dew.set_by_hand(60.0, 60.0);
    rig.dew.pull("B");
    rig.within(75, "ready", no_current(&["B"])).await;
    let entry = rig.put(json!({"names": {"B": ""}})).await;
    assert_eq!(names(&entry), [None, Some("")]);
    rig.within(10, "ready", Value::Null).await;
    seconds(75).await;
    rig.within(0, "ready", Value::Null).await;

    // What was found stood until then, and does not come back with another name.
    rig.dew.set_by_hand(25.0, 25.0);
    seconds(10).await;
    rig.put(json!({"names": {"B": "Guide scope"}})).await;
    rig.within(0, "ready", Value::Null).await;
    rig.put(json!({"names": {"B": ""}})).await;

    rig.dew.set_by_hand(60.0, 0.0);
    seconds(10).await;
    let entry = rig.within(0, "ready", Value::Null).await;
    assert_eq!(entry["dew"]["likely"], true);
    // The other one is still judged.
    rig.dew.set_by_hand(0.0, 0.0);
    rig.within(10, "ready", off(&["A"])).await;
    rig.put(json!({"names": {"A": ""}})).await;
    rig.dew.pull_air_sensor();
    seconds(75).await;
    rig.within(0, "ready", Value::Null).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s3_it_is_remembered() {
    let mut rig = Rig::reading().await;
    rig.put(both()).await;
    rig.dew.unplug();
    rig.within(10, "not_plugged_in", only("gone")).await;
    rig.start_the_console();
    let entry = rig.within(10, "not_plugged_in", Value::Null).await;
    let known = json!({"id": "simulated-dew-heaters", "kind": "dew_heaters", "seen": false,
        "model": "Pegasus Pocket Powerbox Micro", "state": "not_plugged_in"});
    assert_eq!(entry, known);

    let file = rig.folder.0.join("accessories.json");
    let kept: Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    let one = json!({"id": "simulated-dew-heaters", "kind": "dew_heaters", "seen": false,
        "model": "Pegasus Pocket Powerbox Micro", "starting": false, "names": both()["names"]});
    let expected = json!({"format": "accessories/1", "accessories": [one]});
    assert_eq!(kept, expected);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = fs::metadata(&file).unwrap().permissions().mode();
        assert_eq!(mode & 0o777, 0o600);
    }

    rig.read().await;
    let entry = rig.entry().await;
    assert_eq!(
        names(&entry),
        [Some("Secondary mirror"), Some("Finder camera")]
    );
    let session = fs::read_to_string(rig.folder.0.join("session.json")).unwrap();
    for word in ["simulated-dew-heaters", "Secondary", "Finder camera"] {
        assert!(!session.contains(word), "{word} in {session}");
    }

    // Polls that change nothing write nothing.
    let written = || fs::metadata(&file).unwrap().modified().unwrap();
    let before = written();
    seconds(60).await;
    assert_eq!(written(), before);
}

#[tokio::test(start_paused = true)]
async fn us7_s4_new_until_somebody_has_looked() {
    let mut rig = Rig::new().await;
    rig.read().await;
    assert_eq!(rig.entry().await["seen"], false);
    assert_eq!(rig.put(json!({"seen": true})).await["seen"], true);
    rig.start_the_console();
    assert_eq!(rig.entry().await["seen"], true);
    rig.state(20, "ready").await;
    assert_eq!(rig.entry().await["seen"], true);
}

#[tokio::test(start_paused = true)]
async fn us7_s5_try_again() {
    let rig = Rig::new().await;
    for _ in 0..2 {
        rig.dew.plug_in();
        rig.state(30, "ready").await;
        rig.dew.unplug();
        rig.state(10, "not_plugged_in").await;
    }
    let words = "it is not plugged in";
    rig.refused("POST", USE, json!({}), 409, words).await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.started(3, 30).await;
    // While it is starting nothing more is asked of it.
    assert_eq!(rig.write("POST", USE, json!({})).await["state"], "starting");
    rig.state(40, "not_answering").await;
    seconds(60).await;
    assert_eq!(rig.dew.starts(), 3);

    let entry = rig.write("POST", USE, Value::Null).await;
    assert_eq!(
        (&entry["state"], entry.get("problem")),
        (&json!("waiting"), None)
    );
    rig.started(4, 20).await;
    seconds(120).await;
    assert_eq!(rig.entry().await["state"], "not_answering");
    assert_eq!(rig.dew.starts(), 4);

    // The rest it needs all the same, and a lost link does not take it back.
    rig.dew.never_answer(false);
    rig.track().await;
    rig.write("POST", USE, json!({})).await;
    seconds(20).await;
    rig.within(0, "waiting", Value::Null).await;
    let node = rig.node.lock().unwrap().clone();
    rig.lead_to(None);
    rig.state(10, "no_link").await;
    rig.refused("POST", USE, json!({}), 409, NO_NODE).await;
    rig.lead_to(node);
    rig.connected().await;
    rig.within(10, "waiting", Value::Null).await;
    assert_eq!(rig.dew.starts(), 4);
    rig.stop().await;
    seconds(8).await;
    assert_eq!(rig.dew.starts(), 4);
    rig.started(5, 12).await;
    rig.state(10, "ready").await;
    assert_eq!(rig.write("POST", USE, json!({})).await["state"], "ready");
    seconds(60).await;
    assert_eq!(rig.dew.starts(), 5);

    // One that was asked for and has not gone out goes with the box.
    rig.track().await;
    rig.dew.unplug();
    rig.state(10, "not_plugged_in").await;
    rig.dew.plug_in();
    rig.within(10, "not_answering", only("held")).await;
    rig.write("POST", USE, json!({})).await;
    rig.dew.unplug();
    rig.state(10, "not_plugged_in").await;
    rig.dew.plug_in();
    rig.stop().await;
    seconds(60).await;
    rig.within(0, "not_answering", only("held")).await;
    assert_eq!(rig.dew.starts(), 5);
}

#[tokio::test(start_paused = true)]
async fn us7_s6_forget_it() {
    let none = json!({"accessories": []});
    let mut rig = Rig::reading().await;
    for (starts, problem) in [(1, Value::Null), (2, only("gone"))] {
        assert_eq!(rig.dew.starts(), starts);
        rig.put(both()).await;
        rig.put(json!({"seen": true})).await;
        let words = "unplug it first";
        rig.refused("DELETE", BOX, Value::Null, 409, words).await;
        let node = rig.node.lock().unwrap().clone();
        rig.dew.unplug();
        rig.within(10, "not_plugged_in", only("gone")).await;
        if problem.is_null() {
            rig.start_the_console();
        }
        rig.within(10, "not_plugged_in", problem).await;
        rig.lead_to(None);
        rig.state(10, "no_link").await;
        rig.refused("DELETE", BOX, Value::Null, 409, NO_NODE).await;
        rig.lead_to(node);
        rig.connected().await;
        rig.state(10, "not_plugged_in").await;

        assert_eq!(rig.ask("DELETE", BOX, Value::Null).await, none);
        seconds(10).await;
        assert_eq!(rig.list().await, none);
        rig.start_the_console();
        seconds(15).await;
        assert_eq!(rig.list().await, none);
        rig.read().await;
        let entry = rig.entry().await;
        assert_eq!(names(&entry), [None, None]);
        assert_eq!(entry["seen"], false);
    }

    // Its starts still count: this console has made one of its three.
    for starts in [4, 5] {
        rig.dew.unplug();
        rig.state(10, "not_plugged_in").await;
        assert_eq!(rig.ask("DELETE", BOX, Value::Null).await, none);
        rig.read().await;
        assert_eq!(rig.dew.starts(), starts);
    }
    rig.dew.unplug();
    rig.state(10, "not_plugged_in").await;
    rig.ask("DELETE", BOX, Value::Null).await;
    rig.dew.plug_in();
    rig.within(10, "not_answering", only("held")).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s7_what_is_refused() {
    let mut rig = Rig::reading().await;
    rig.put(both()).await;
    let stands = |mut entry: Value| {
        entry.as_object_mut().unwrap().remove("read_at");
        entry
    };
    let before = stands(rig.entry().await);
    for body in [
        json!({}),
        json!([]),
        json!({"seen": false}),
        json!({"names": {}}),
        json!({"names": {"C": "Eyepiece"}}),
        json!({"names": {"A": " "}}),
        json!({"tonight": 0}),
        json!({"names": {"A": "x".repeat(25)}}),
        json!({"name": "x"}),
        // What is right beside what is wrong is not taken either.
        json!({"names": {"A": "Eyepiece", "C": "Eyepiece"}}),
        json!({"names": {"A": "Eyepiece"}, "seen": false}),
        json!({"tonight": false, "names": {"A": "x".repeat(25)}}),
    ] {
        rig.refused("PUT", BOX, body, 400, "").await;
        assert_eq!(stands(rig.entry().await), before);
    }

    let seen = json!({"seen": true});
    for (method, path, body) in [
        ("PUT", BOX, seen.clone()),
        ("POST", USE, json!({})),
        ("DELETE", BOX, Value::Null),
    ] {
        let unknown = path.replace("simulated-dew-heaters", "another");
        rig.refused(method, &unknown, body.clone(), 404, "").await;
        let foreign = Request::builder()
            .method(method)
            .uri(path)
            .header(header::HOST, "127.0.0.1")
            .header(header::ORIGIN, "http://elsewhere.example")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap();
        let answer = tower::ServiceExt::oneshot(rig.app.clone(), foreign).await;
        assert_eq!(answer.unwrap().status(), 403, "{method} {path}");
        assert_eq!(stands(rig.entry().await), before);
    }

    rig.dew.unplug();
    rig.start_the_console();
    rig.within(10, "not_plugged_in", Value::Null).await;
    let words = "it has not been read yet";
    rig.refused("PUT", BOX, both(), 409, words).await;
    let with_both = json!({"names": {"A": "Eyepiece"}, "seen": true});
    rig.refused("PUT", BOX, with_both, 409, words).await;
    assert_eq!(rig.entry().await["seen"], false);
    assert_eq!(rig.put(seen).await["seen"], true);
}

#[test]
fn us7_s9_the_readme_says_so() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md");
    let readme = fs::read_to_string(path).unwrap();
    let section = |name: &str| {
        let (_, text) = readme.split_once(&format!("\n## {name}\n")).unwrap();
        text.split_once("\n## ").unwrap().0
    };
    let accessories: Vec<_> = section("Accessories").split_whitespace().collect();
    let accessories = accessories.join(" ");
    for words in [
        "4. **One press leaves it out for the night.**",
        "the first solar noon that comes six hours or more after that was said",
        "eighteen hours without a site",
        "| `left_out` | ",
        "`accessories.json` in the state folder",
        "its kind and model, its names, whether somebody has seen it, when it was left out, and whether a start is under way",
        "`accessories.json.bad`",
    ] {
        assert!(accessories.contains(words), "missing {words:?}");
    }
    for route in [
        "PUT /api/accessories/{id}",
        "POST /api/accessories/{id}/use",
        "DELETE /api/accessories/{id}",
    ] {
        let row = format!("| `{route}` | ");
        let found = section("API").lines().any(|line| line.starts_with(&row));
        assert!(found, "missing {row:?}");
    }
}

/// The node ends while the box is being connected, and the console with it or not. Then
/// the box is started when somebody asks, or once it has been out. That it was out
/// before that start, as one that was read earlier was, does not count.
async fn is_not_repeated(console_too: bool, asked: bool) {
    let mut rig = Rig::new().await;
    if !asked {
        rig.read().await;
        rig.dew.unplug();
        rig.state(10, "not_plugged_in").await;
    }
    let starts = rig.dew.starts() + 1;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.started(starts, 30).await;
    seconds(10).await;
    if console_too {
        rig.dew.unplug();
        rig.start_the_node();
        rig.start_the_console();
        rig.dew.plug_in();
    } else {
        rig.start_the_node();
        rig.connected().await;
    }
    seconds(10).await;
    for _ in 0..50 {
        rig.within(0, "not_answering", only("held")).await;
        seconds(1).await;
    }
    assert_eq!(rig.dew.starts(), starts);

    rig.dew.never_answer(false);
    if asked {
        rig.write("POST", USE, json!({})).await;
    } else {
        rig.dew.unplug();
        seconds(10).await;
        rig.dew.plug_in();
    }
    rig.within(30, "ready", Value::Null).await;
    assert_eq!(rig.dew.starts(), starts + 1);

    // It was `ready` when both ended.
    rig.start_the_node();
    rig.start_the_console();
    rig.within(30, "ready", Value::Null).await;
    assert_eq!(rig.dew.starts(), starts + 2);
}

#[tokio::test(start_paused = true)]
async fn us7_s10_both_ended_and_somebody_asks() {
    is_not_repeated(true, true).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s10_both_ended_and_it_is_plugged_in_anew() {
    is_not_repeated(true, false).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s10_the_node_alone_ended_and_somebody_asks() {
    is_not_repeated(false, true).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s10_the_node_alone_ended_and_it_is_plugged_in_anew() {
    is_not_repeated(false, false).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s10_a_start_that_ended_well_enough_is_repeated() {
    // Still there half a minute after its start, though it never answered: nothing came
    // down, so the next computer connects it once more.
    let mut rig = Rig::new().await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.started(1, 30).await;
    seconds(40).await;
    rig.start_the_node();
    rig.start_the_console();
    rig.started(2, 30).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s10_no_start_before_it_is_written_down() {
    let rig = Rig::new().await;
    // A folder in the place of the temporary file: no write goes well, not even root's.
    let blocked = rig.folder.0.join("accessories.json.tmp");
    fs::create_dir(&blocked).unwrap();
    rig.dew.plug_in();
    seconds(60).await;
    rig.within(0, "waiting", Value::Null).await;
    assert_eq!(rig.dew.starts(), 0);
    for (method, path, body) in [
        ("PUT", BOX, json!({"seen": true})),
        ("PUT", BOX, json!({"tonight": false})),
    ] {
        rig.refused(method, path, body, 500, "").await;
    }
    let entry = rig.within(0, "waiting", Value::Null).await;
    assert_eq!(entry["seen"], false);
    fs::remove_dir(&blocked).unwrap();
    rig.within(10, "ready", Value::Null).await;
    assert_eq!(rig.dew.starts(), 1);
}

#[tokio::test(start_paused = true)]
async fn us7_s11_not_tonight() {
    let mut rig = Rig::reading().await;
    rig.dew.set_by_hand(60.0, 0.0);
    rig.within(10, "ready", off(&["B"])).await;
    let said = rig.now();
    let entry = rig.put(json!({"tonight": false})).await;
    let left_out = |entry: &Value| {
        assert_eq!(entry["state"], "left_out", "{entry}");
        assert_eq!((entry.get("dew"), entry.get("problem")), (None, None));
    };
    left_out(&entry);
    assert_eq!(rig.words().await, None);
    let stands = rig.dew.reading();
    let levels: Vec<_> = stands.heaters.iter().map(|heater| heater.percent).collect();
    assert_eq!((stands.automatic, levels), (false, vec![60.0, 0.0]));
    let words = "it is left out for tonight";
    rig.refused("POST", USE, json!({}), 409, words).await;

    rig.dew.unplug();
    seconds(10).await;
    left_out(&rig.entry().await);
    rig.dew.plug_in();
    seconds(60).await;
    left_out(&rig.entry().await);
    rig.start_the_console();
    left_out(&rig.entry().await);
    seconds(60).await;
    left_out(&rig.entry().await);
    rig.jump_to(said + 14.0 * HOUR).await;
    left_out(&rig.entry().await);
    assert_eq!(rig.dew.starts(), 1);
    rig.jump_to(said + 16.0 * HOUR).await;
    rig.state(30, "ready").await;
    assert_eq!(rig.dew.starts(), 2);
}

#[tokio::test(start_paused = true)]
async fn us7_s11_tonight_after_all() {
    let mut rig = Rig::reading().await;
    rig.dew.set_by_hand(60.0, 0.0);
    rig.within(10, "ready", off(&["B"])).await;
    rig.put(json!({"tonight": false})).await;
    seconds(60).await;
    assert_eq!(rig.entry().await["state"], "left_out");
    rig.put(json!({"tonight": true})).await;
    rig.within(10, "ready", off(&["B"])).await;
    rig.start_the_console();
    assert_eq!(rig.entry().await["state"], "no_link");
    rig.within(20, "ready", off(&["B"])).await;
    assert_eq!(rig.dew.starts(), 1);

    // A start that was asked for goes with the night, and does not come back with it.
    rig.track().await;
    rig.dew.set_answering(false);
    rig.state(10, "not_answering").await;
    rig.write("POST", USE, json!({})).await;
    rig.put(json!({"tonight": false})).await;
    rig.stop().await;
    seconds(30).await;
    rig.put(json!({"tonight": true})).await;
    seconds(30).await;
    rig.within(0, "not_answering", only("gone")).await;
    assert_eq!(rig.dew.starts(), 1);
}

/// Left out at `start`, it still is after `still` hours, and is not after `no_more`.
async fn ends_between(start: f64, site: Value, still: f64, no_more: f64) {
    let rig = Rig::at(start, site).await;
    rig.read().await;
    let said = rig.now();
    rig.put(json!({"tonight": false})).await;
    rig.jump_to(said + still * HOUR).await;
    assert_eq!(rig.entry().await["state"], "left_out", "after {still} h");
    rig.jump_to(said + no_more * HOUR).await;
    rig.state(30, "ready").await;
}

#[tokio::test(start_paused = true)]
async fn us7_s11_said_two_hours_before_solar_noon() {
    let site = json!({"lat_deg": 40, "lon_deg": -75});
    ends_between(START + 13.0 * HOUR, site, 24.0, 28.0).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s11_said_without_a_site() {
    ends_between(START, Value::Null, 17.0, 19.0).await;
}

#[tokio::test(start_paused = true)]
async fn us7_s11_one_that_vanished_is_spoken_of_all_the_same() {
    let rig = Rig::new().await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.started(1, 30).await;
    seconds(5).await;
    rig.put(json!({"tonight": false})).await;
    rig.within(0, "left_out", Value::Null).await;
    seconds(5).await;
    rig.dew.unplug();
    rig.within(10, "left_out", only("vanished")).await;
    let words = "Went away while it was being connected · check its cables, and if it stays away, restart the scope node's computer";
    assert_eq!(rig.words().await.unwrap(), words);
}
