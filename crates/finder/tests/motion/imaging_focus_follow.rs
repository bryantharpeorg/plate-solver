//! Focusing follows the sky (103 US1), on the rig of `imaging_focus_altitude`:
//! the simulated mount, finder camera and imaging camera, ready and synced, at
//! 50° up, with Track off. Focusing starts with `{"star":true}`. Oracles: the
//! simulator's true direction of the main telescope and its axes, which don't
//! come from Track, and the words and times of spec.md, written here. Times are
//! console seconds on the virtual clock.

use std::{path::Path, sync::Arc, time::Duration};

use axum::{http::StatusCode, Router};
use finder::{
    imaging::simulated::SimulatedSolver,
    model::separation,
    samples::Samples,
    session::{Aim, Clock, Session},
    AppState,
};
use scope_link::memory;
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator, Site, VirtualClock};

use crate::support::{goto::Stars, live as support, mcp, stop::Log, tracker, Scratch};

const TICK: Duration = Duration::from_millis(100);
const FOCUS: &str = "/api/imaging/focus";
const SESSION: &str = "/api/session";
const IMAGING: &str = "/api/imaging";
const STALE: &str = "the finder camera's last live solve is more than 5 s old";

struct Rig {
    app: Router,
    sim: Simulator,
    state: AppState,
    clock: Arc<dyn Clock>,
    journal: Log,
    _scratch: Scratch,
}

impl Rig {
    /// Ready and synced, with the aim at the eyepiece pixel, a live solve made
    /// with that aim, and Track off.
    async fn new(name: &str) -> Self {
        let rig = Self::unsynced(name, true).await;
        rig.wait(SESSION, |v| {
            v["model"]["syncs"].as_u64().is_some_and(|n| n > 0)
        })
        .await;
        rig.set_aim();
        let aimed = rig.now();
        rig.wait(SESSION, |v| {
            v["pointing"]["time"]
                .as_f64()
                .is_some_and(|t| t > aimed + 1.0)
        })
        .await;
        rig
    }

    /// Ready, with a mount and no wait for a sync. With `frames` false the
    /// finder's frames are stopped before the console has seen one.
    async fn unsynced(name: &str, frames: bool) -> Self {
        let scratch = Scratch::new(name);
        let sim = Simulator::new(
            support::DB.clone(),
            Site::default(),
            VirtualClock::new(support::START),
        );
        sim.connect_mount(SimMount::new(sim.clock().clone()));
        sim.push_to(50.0, 120.0);
        sim.set_focus_error(0.0);
        if !frames {
            sim.stop_frames();
        }
        let node = Arc::new(
            SimNode::new(sim.clone(), "test-token", Default::default())
                .unwrap()
                .with_frame_interval(Duration::from_millis(500)),
        );
        let transport = finder::link::Transport::connector(move || {
            let node = node.clone();
            async move {
                let (client, server) = tokio::io::duplex(64 * 1024);
                let service = node.service();
                tokio::spawn(async move {
                    memory::serve_routes_on(server, service.routes())
                        .await
                        .unwrap();
                });
                Ok::<_, std::io::Error>(client)
            }
        });
        let session = Session::default();
        let site = Site::default();
        session
            .edit(
                serde_json::from_value(json!({
                    "node": {"address": "scope.local:1", "token": "test-token"},
                    "site": {"lat_deg": site.lat_deg, "lon_deg": site.lon_deg},
                    "target": "M42"
                }))
                .unwrap(),
                support::START,
            )
            .unwrap();
        let journal = Log::default();
        let clock: Arc<dyn Clock> = Arc::new(support::ConsoleClock(sim.clock().clone()));
        let state = AppState::shared(support::DB.clone(), Samples::default())
            .with_session(session)
            .with_journal(journal.clone())
            .with_clock(clock.clone())
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_imaging(scratch.0.join("imaging"))
            .with_imaging_solver(Arc::new(SimulatedSolver::new(sim.clone())))
            .with_focal_length_mm(1800.0);
        let rig = Self {
            app: finder::router(state.clone()),
            sim,
            state,
            clock,
            journal,
            _scratch: scratch,
        };
        rig.wait(IMAGING, |v| v["state"] == "ready").await;
        rig.wait(SESSION, |v| v["mount"]["connected"] == true).await;
        rig
    }

    fn set_aim(&self) {
        let (x, y) = self.sim.optics().eyepiece_px;
        self.state
            .session()
            .set_aim(Some(Aim { x, y }), self.now())
            .unwrap();
    }

    fn now(&self) -> f64 {
        self.sim.clock().now()
    }

    async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, value) = support::request(&self.app, method, path, body).await;
        assert_eq!(status, StatusCode::OK, "{method} {path}: {value}");
        value
    }

    async fn get(&self, path: &str) -> Value {
        self.ok("GET", path, Value::Null).await
    }

    async fn wait(&self, path: &str, done: impl Fn(&Value) -> bool) -> Value {
        self.within(900.0, path, done).await
    }

    /// Read `path` every 100 ms until `done`, for at most `seconds`.
    async fn within(&self, seconds: f64, path: &str, done: impl Fn(&Value) -> bool) -> Value {
        let from = self.now();
        loop {
            let view = self.get(path).await;
            if done(&view) {
                return view;
            }
            assert!(
                self.now() - from < seconds,
                "{path} did not reach its state within {seconds} s: {view}\n{}",
                self.journal.text()
            );
            tokio::time::sleep(TICK).await;
        }
    }

    async fn start_focusing(&self) -> Value {
        self.ok("POST", FOCUS, json!({"star": true})).await
    }

    async fn end_focusing(&self) {
        self.ok("DELETE", FOCUS, Value::Null).await;
    }

    /// `focus.aid.follow`, `null` when the aid has none.
    async fn follow(&self) -> Value {
        self.get(IMAGING).await["focus"]["aid"]["follow"].clone()
    }

    async fn waits_for(&self, reason: &str) {
        let waiting = json!({"state": "waiting", "reason": reason});
        self.within(2.0, IMAGING, |v| v["focus"]["aid"]["follow"] == waiting)
            .await;
    }

    /// Track is tracking the place here and the aid says it follows, both in
    /// one read, within `seconds`.
    async fn follows_within(&self, seconds: f64) -> Value {
        self.within(seconds, SESSION, |v| {
            v["track"]["state"] == "tracking"
                && v["track"]["target"]["id"] == "here"
                && v["imaging"]["focus"]["aid"]["follow"] == json!({"state": "following"})
        })
        .await
    }

    /// Each axis's position and whether it moves, from the simulated mount.
    async fn axes(&self) -> [(i32, bool); 2] {
        let mount = self.sim.mount().unwrap();
        let azimuth = mount.state(Axis::Azimuth).await;
        let altitude = mount.state(Axis::Altitude).await;
        [
            (azimuth.position, azimuth.moving),
            (altitude.position, altitude.moving),
        ]
    }

    /// The J2000 place the main telescope truly points at.
    fn true_place(&self) -> (f64, f64) {
        let direction = self.sim.mount().unwrap().true_direction();
        let (ra, dec) = tracker::equatorial(direction.alt, direction.az, self.now()).to_radec();
        (ra.to_degrees(), dec.to_degrees())
    }

    fn focus_lines(&self) -> Vec<String> {
        self.journal
            .text()
            .lines()
            .filter(|line| line.starts_with("focus:"))
            .map(str::to_owned)
            .collect()
    }
}

/// US1-S1: within 5 s of the start Track is tracking the place here, asked for
/// by the page, and from 30 s after that the true place stays within 60″ of it
/// for 60 s.
#[tokio::test(start_paused = true)]
async fn focusing_with_track_off_follows_the_sky_where_it_points() {
    let rig = Rig::new("focus-follow-s1").await;
    assert!(rig.get(SESSION).await.get("track").is_none());

    rig.start_focusing().await;
    let view = rig.follows_within(5.0).await;
    assert_eq!(view["track"]["wanted"], true, "{view}");
    assert_eq!(view["motion"]["by"], "page", "{view}");
    assert!(view.get("goto").is_none(), "{view}");

    tokio::time::sleep(Duration::from_secs(30)).await;
    for _ in 0..60 {
        tokio::time::sleep(Duration::from_secs(1)).await;
        let view = rig.get(SESSION).await;
        let target = &view["track"]["target"];
        let (ra, dec) = rig.true_place();
        let off = separation(
            target["ra_deg"].as_f64().unwrap(),
            target["dec_deg"].as_f64().unwrap(),
            ra,
            dec,
        ) * 3600.0;
        assert!(off <= 60.0, "{off}″ from the place followed: {view}");
    }
}

/// A tool call that must succeed, and its structured answer.
async fn chat(app: &Router, name: &str, arguments: Value) -> Value {
    let response = mcp::send(app, mcp::call(name, arguments)).await;
    assert_eq!(response.status(), StatusCode::OK, "{name}");
    let rpc = mcp::body(response).await;
    assert_ne!(rpc["result"]["isError"], true, "{name}: {rpc}");
    rpc["result"]["structuredContent"].clone()
}

/// FR-001, FR-002 and FR-004 for the chat: `set_focus_aid` with `star` answers
/// with `follow` without waiting, and within 5 s Track is tracking the place
/// here, asked for as `mcp`, until the chat stops it. Without `star` it starts
/// no Track.
#[tokio::test(start_paused = true)]
async fn focusing_started_from_the_chat_follows_the_sky_too() {
    let rig = Rig::new("focus-follow-chat").await;
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let plain = chat(&app, "set_focus_aid", json!({"on": true})).await;
    assert!(plain["aid"].get("follow").is_none(), "{plain}");
    tokio::time::sleep(Duration::from_secs(3)).await;
    assert!(rig.get(SESSION).await.get("track").is_none());
    chat(&app, "set_focus_aid", json!({"on": false})).await;

    let start = chat(&app, "set_focus_aid", json!({"on": true, "star": true})).await;
    assert_eq!(
        start["aid"]["follow"],
        json!({"state": "waiting"}),
        "{start}"
    );
    let view = rig.follows_within(5.0).await;
    assert_eq!(view["motion"]["by"], "mcp", "{view}");

    chat(&app, "set_tracking", json!({"on": false})).await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    assert_eq!(rig.follow().await, json!({"state": "off"}));
    assert_eq!(rig.get(SESSION).await["track"]["wanted"], false);
}

/// S2's run: the finder's frames stopped for 6 s, focusing started, and after
/// 10 s the frames back.
async fn stale_solves_then_frames_back(rig: &Rig) {
    rig.sim.stop_frames();
    tokio::time::sleep(Duration::from_secs(6)).await;

    rig.start_focusing().await;
    rig.waits_for(STALE).await;

    // The refusals neither end nor delay the aid.
    rig.within(5.0, IMAGING, |v| {
        v["focus"]["aid"]["readings"]
            .as_u64()
            .is_some_and(|n| n > 0)
    })
    .await;
    tokio::time::sleep(Duration::from_secs(10)).await;
    assert!(rig.get(SESSION).await.get("track").is_none());
    assert_eq!(
        rig.follow().await,
        json!({"state": "waiting", "reason": STALE})
    );

    let back = rig.now();
    rig.sim.start_frames();
    rig.within(10.0, SESSION, |v| {
        v["pointing"]["time"].as_f64().is_some_and(|t| t > back)
    })
    .await;
    rig.follows_within(5.0).await;
}

/// US1-S2: old solves do not stop the start; it waits with their words and
/// follows by itself within 5 s of the first live solve.
#[tokio::test(start_paused = true)]
async fn old_solves_make_it_wait_and_it_follows_by_itself_once_frames_are_back() {
    let rig = Rig::new("focus-follow-s2").await;
    stale_solves_then_frames_back(&rig).await;
}

/// US1-S3: before the night's first sync it says so, and follows after it.
#[tokio::test(start_paused = true)]
async fn with_no_sync_it_waits_for_the_first_one_and_then_follows() {
    let rig = Rig::unsynced("focus-follow-s3", false).await;
    rig.set_aim();
    assert!(rig.state.session().model(rig.now()).syncs.is_empty());

    rig.start_focusing().await;
    rig.waits_for("the night has no sync yet").await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    assert!(rig.get(SESSION).await.get("track").is_none());

    rig.sim.start_frames();
    rig.wait(SESSION, |v| {
        v["model"]["syncs"].as_u64().is_some_and(|n| n > 0)
    })
    .await;
    rig.follows_within(5.0).await;
}

/// US1-S4: a Track already on M42 stays on M42 while focusing.
#[tokio::test(start_paused = true)]
async fn a_track_on_m42_keeps_m42() {
    let rig = Rig::new("focus-follow-s4").await;
    rig.ok("POST", "/api/track", json!({"on": true})).await;
    rig.wait(SESSION, |v| v["track"]["state"] == "tracking")
        .await;

    rig.start_focusing().await;
    for _ in 0..300 {
        let view = rig.get(SESSION).await;
        assert_eq!(view["track"]["target"]["messier"], "M42", "{view}");
        assert_eq!(view["track"]["wanted"], true, "{view}");
        tokio::time::sleep(TICK).await;
    }
    assert_eq!(rig.follow().await, json!({"state": "following"}));
}

/// US1-S5: after Stop, and after Track off, the mount rests with follow off
/// while the aid goes on, until the observer asks for the place here.
#[tokio::test(start_paused = true)]
async fn a_stop_keeps_track_off_until_it_is_asked_for() {
    let rig = Rig::new("focus-follow-s5").await;
    rig.start_focusing().await;
    rig.follows_within(5.0).await;

    for (path, body) in [
        ("/api/stop", Value::Null),
        ("/api/track", json!({"on": false})),
    ] {
        rig.ok("POST", path, body).await;
        assert_eq!(rig.follow().await, json!({"state": "off"}), "{path}");
        tokio::time::sleep(TICK).await;
        let rest = rig.axes().await;
        for _ in 0..300 {
            let view = rig.get(SESSION).await;
            assert_eq!(view["track"]["wanted"], false, "{path}: {view}");
            let aid = &view["imaging"]["focus"]["aid"];
            assert_eq!(aid["follow"], json!({"state": "off"}), "{path}: {view}");
            assert_ne!(aid["state"], "ended", "{path}: {view}");
            let axes = rig.axes().await;
            assert_eq!(axes, rest, "{path}");
            assert!(!axes[0].1 && !axes[1].1, "{path}: {axes:?}");
            tokio::time::sleep(TICK).await;
        }

        rig.ok("POST", "/api/track", json!({"on": true, "here": true}))
            .await;
        rig.follows_within(2.0).await;
    }
}

/// US1-S6: a focusing started after a Stop follows.
#[tokio::test(start_paused = true)]
async fn focusing_started_again_after_a_stop_follows() {
    let rig = Rig::new("focus-follow-s6").await;
    rig.start_focusing().await;
    rig.follows_within(5.0).await;
    rig.ok("POST", "/api/stop", Value::Null).await;
    assert_eq!(rig.follow().await, json!({"state": "off"}));

    rig.end_focusing().await;
    tokio::time::sleep(Duration::from_secs(2)).await;
    rig.start_focusing().await;
    rig.follows_within(5.0).await;
}

/// US1-S7: a start decided before a Stop answers `stopped` and sends the mount
/// no rate.
#[tokio::test(start_paused = true)]
async fn a_start_decided_before_a_stop_answers_stopped() {
    let rig = Rig::new("focus-follow-s7-start").await;
    let session = rig.state.session();
    let decided = session.track_generation();
    rig.ok("POST", "/api/stop", Value::Null).await;
    tokio::time::sleep(TICK).await;
    let rest = rig.axes().await;

    let answer = session
        .start_tracking_decided(
            rig.clock.clone(),
            rig.state.link().unwrap(),
            rig.state.goto().unwrap(),
            true,
            Some(decided),
        )
        .await;

    assert_eq!(answer, Err("stopped".into()));
    tokio::time::sleep(Duration::from_secs(5)).await;
    assert!(rig.get(SESSION).await.get("track").is_none());
    assert_eq!(rig.axes().await, rest);
    assert!(!rest[0].1 && !rest[1].1, "{rest:?}");
}

/// US1-S7, the console's own ask: it has decided to ask and waits behind the
/// motion lock, which a session read holds while the stalled mount answers its
/// GoTo check. A Stop comes then; the ask goes on and nothing starts. The stall
/// is short, so that the console does not take the mount for lost and refuse
/// the ask for that.
#[tokio::test(start_paused = true)]
async fn a_stop_wins_over_the_consoles_ask_under_way() {
    let rig = Rig::new("focus-follow-s7-ask").await;
    let rest = rig.axes().await;
    rig.sim
        .mount()
        .unwrap()
        .stall_for(Duration::from_millis(500));
    let app = rig.app.clone();
    let read = tokio::spawn(async move {
        support::request(&app, "GET", SESSION, Value::Null).await;
    });
    tokio::time::sleep(Duration::from_millis(10)).await;

    rig.start_focusing().await;
    tokio::time::sleep(Duration::from_millis(10)).await;
    assert!(!read.is_finished(), "the read holds the motion lock");
    // Asked, and not answered yet.
    assert_eq!(rig.follow().await, json!({"state": "waiting"}));

    rig.ok("POST", "/api/stop", Value::Null).await;
    read.await.unwrap();
    for _ in 0..50 {
        let view = rig.get(SESSION).await;
        assert!(view.get("track").is_none(), "{view}");
        tokio::time::sleep(TICK).await;
    }
    assert_eq!(rig.axes().await, rest);
    assert_eq!(rig.follow().await, json!({"state": "off"}));
}

/// US1-S8: a GoTo under way is waited for, ends `done`, and is followed within
/// 5 s.
#[tokio::test(start_paused = true)]
async fn a_goto_under_way_is_waited_for_and_then_followed() {
    let rig = Rig::new("focus-follow-s8").await;
    rig.ok("POST", "/api/goto", Value::Null).await;

    rig.start_focusing().await;
    rig.waits_for("the mount is already moving").await;

    let view = rig
        .wait(SESSION, |v| {
            matches!(
                v["goto"]["state"].as_str(),
                Some("done" | "failed" | "halted")
            )
        })
        .await;
    assert_eq!(view["goto"]["state"], "done", "{view}");
    rig.follows_within(5.0).await;
}

/// US1-S9: an aid without `star` and a focus check start no Track and have no
/// `follow`.
#[tokio::test(start_paused = true)]
async fn an_aid_without_star_and_a_check_follow_nothing() {
    let rig = Rig::new("focus-follow-s9").await;
    for body in [json!({}), json!({"check": true})] {
        let start = rig.ok("POST", FOCUS, body.clone()).await;
        assert!(start["focus"]["aid"].get("follow").is_none(), "{start}");
        for _ in 0..150 {
            let view = rig.get(SESSION).await;
            assert!(view.get("track").is_none(), "{body}: {view}");
            let aid = &view["imaging"]["focus"]["aid"];
            assert!(aid.get("follow").is_none(), "{body}: {view}");
            tokio::time::sleep(TICK).await;
        }
        rig.end_focusing().await;
    }
}

/// US1-S10: an aid that has ended asks no more, and one that was followed
/// leaves Track on.
#[tokio::test(start_paused = true)]
async fn the_asking_ends_with_the_aid_and_leaves_track_on() {
    let rig = Rig::new("focus-follow-s10").await;
    rig.sim.stop_frames();
    tokio::time::sleep(Duration::from_secs(6)).await;
    rig.start_focusing().await;
    rig.waits_for(STALE).await;
    rig.end_focusing().await;
    rig.sim.start_frames();
    for _ in 0..300 {
        let view = rig.get(SESSION).await;
        assert!(view.get("track").is_none(), "{view}");
        assert!(view["imaging"]["focus"]["aid"].get("follow").is_none());
        tokio::time::sleep(TICK).await;
    }

    rig.start_focusing().await;
    rig.follows_within(5.0).await;
    rig.end_focusing().await;
    for _ in 0..100 {
        let view = rig.get(SESSION).await;
        assert_eq!(view["track"]["state"], "tracking", "{view}");
        assert_eq!(view["track"]["wanted"], true, "{view}");
        assert!(view["imaging"]["focus"]["aid"].get("follow").is_none());
        tokio::time::sleep(TICK).await;
    }
}

/// FR-006: an ask that waits behind the motion lock when the aid ends starts
/// nothing once it has the lock. The lock is held as in US1-S7.
#[tokio::test(start_paused = true)]
async fn an_ask_under_way_when_the_aid_ends_starts_nothing() {
    let rig = Rig::new("focus-follow-ended-ask").await;
    let rest = rig.axes().await;
    rig.sim
        .mount()
        .unwrap()
        .stall_for(Duration::from_millis(500));
    let app = rig.app.clone();
    let read = tokio::spawn(async move {
        support::request(&app, "GET", SESSION, Value::Null).await;
    });
    tokio::time::sleep(Duration::from_millis(10)).await;

    rig.start_focusing().await;
    tokio::time::sleep(Duration::from_millis(10)).await;
    assert_eq!(rig.follow().await, json!({"state": "waiting"}));

    rig.end_focusing().await;
    assert!(!read.is_finished(), "the aid ended while the ask waited");
    read.await.unwrap();
    for _ in 0..50 {
        let view = rig.get(SESSION).await;
        assert!(view.get("track").is_none(), "{view}");
        tokio::time::sleep(TICK).await;
    }
    assert_eq!(rig.axes().await, rest);
}

/// US1-S11: the journal says once why it did not follow and once that it does.
#[tokio::test(start_paused = true)]
async fn the_journal_says_each_reason_once_and_following_once() {
    let rig = Rig::new("focus-follow-s11").await;
    stale_solves_then_frames_back(&rig).await;
    tokio::time::sleep(Duration::from_secs(10)).await;

    assert_eq!(
        rig.focus_lines(),
        [
            "focus: not following the sky: \
             the finder camera's last live solve is more than 5 s old",
            "focus: following the sky",
        ]
    );
}

/// US1-S12: the README's `## Focus` says it.
#[test]
fn the_readme_says_focusing_follows_the_sky() {
    let readme = std::fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
        .expect("the finder's README must be readable");
    let focus = readme
        .lines()
        .skip_while(|line| *line != "## Focus")
        .skip(1)
        .take_while(|line| !line.starts_with("## "))
        .collect::<Vec<_>>()
        .join(" ");
    for words in [
        "While it follows a focus star, the console keeps the telescope following the sky where it points",
        "A Stop while focusing keeps Track off",
    ] {
        assert!(focus.contains(words), "## Focus lacks {words:?}");
    }
    let route = readme
        .lines()
        .find(|line| line.starts_with("| `POST /api/imaging/focus` |"))
        .unwrap();
    assert!(route.contains("`focus.aid.follow`"), "{route}");
}

/// FR-003 and FR-007: after a Track it saw running has ended by itself, it
/// says that ending's words and does not ask for 10 s.
#[tokio::test(start_paused = true)]
async fn a_track_that_ends_by_itself_is_asked_for_again_after_ten_seconds() {
    let rig = Rig::new("focus-follow-ended").await;
    rig.start_focusing().await;
    rig.follows_within(5.0).await;

    let mount = rig.sim.mount().unwrap();
    mount.set_answering(false);
    rig.within(30.0, SESSION, |v| v["track"]["wanted"] == false)
        .await;
    let ended = rig.now();
    mount.set_answering(true);
    rig.within(2.0, IMAGING, |v| {
        let follow = &v["focus"]["aid"]["follow"];
        follow["state"] == "waiting"
            && follow["reason"]
                .as_str()
                .is_some_and(|reason| reason.starts_with("the mount stopped answering"))
    })
    .await;
    while rig.now() - ended < 9.5 {
        let view = rig.get(SESSION).await;
        assert_eq!(view["track"]["wanted"], false, "{view}");
        tokio::time::sleep(TICK).await;
    }
    rig.follows_within(5.0).await;
}
