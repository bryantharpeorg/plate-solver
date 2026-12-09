//! Oracles: M42's catalogue place, Orion, the coordinate formatters and IAU
//! boundaries, and the simulator's true ray within 60 arcseconds. Refusals and
//! JSON shapes are exact; all waits use injected, paused time.
use std::{sync::Arc, time::Duration};

use axum::{http::StatusCode, Router};
use finder::{
    constellation,
    imaging::{
        self,
        run::{console, script::Script, Steps},
    },
    model::separation,
    samples::Samples,
    session::{Aim, Session},
    sky, targets, AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator, Site, VirtualClock};

use crate::support::{
    goto::{Rig, Stars},
    live::{self, request},
    tracker, Scratch,
};

const START: f64 = live::START;
const TICK: Duration = Duration::from_millis(100);

async fn here(app: &Router) -> (StatusCode, Value) {
    request(app, "POST", "/api/track", json!({"on":true,"here":true})).await
}

async fn get(app: &Router, path: &str) -> Value {
    let (status, view) = request(app, "GET", path, Value::Null).await;
    assert_eq!(status, 200, "{view}");
    view
}

async fn until(app: &Router, path: &str, seconds: usize, check: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..seconds * 10 {
        let view = get(app, path).await;
        if check(&view) {
            return view;
        }
        tokio::time::sleep(TICK).await;
    }
    panic!("{path} never reached its state: {}", get(app, path).await);
}

async fn seconds(rig: &Rig, count: usize) {
    for _ in 0..count * 10 {
        rig.tick().await;
    }
}

/// Point the eyepiece at a known place, then wait for its live solve.
async fn track_rig(target: Option<&str>, north_deg: f64) -> Rig {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    let m42 = targets::find("M42").unwrap();
    rig.sim
        .point_eyepiece_at(m42.ra_deg, m42.dec_deg + north_deg);
    rig.sync().await;
    let (status, view) = request(&rig.app, "PUT", "/api/session", json!({"target":target})).await;
    assert_eq!(status, 200, "{view}");
    until(&rig.app, "/api/session", 10, |v| {
        let (ra, dec) = place(&v["pointing"]);
        separation(ra, dec, m42.ra_deg, m42.dec_deg + north_deg) * 3600.0 <= 60.0
    })
    .await;
    rig
}

fn place(value: &Value) -> (f64, f64) {
    (
        value["ra_deg"].as_f64().expect("place ra_deg"),
        value["dec_deg"].as_f64().expect("place dec_deg"),
    )
}

/// As push.rs reads it: the simulator's ray, independent of Track's target.
fn true_place(rig: &Rig) -> (f64, f64) {
    let direction = rig.mount.true_direction();
    let vector = tracker::equatorial(direction.alt, direction.az, rig.now());
    let (ra, dec) = vector.to_radec();
    (ra.to_degrees(), dec.to_degrees())
}

fn track_identity(view: &Value) -> Value {
    let track = &view["track"];
    json!({"state":track["state"], "wanted":track["wanted"],
        "target":track["target"], "ended_reason":track["ended_reason"]})
}

#[tokio::test(start_paused = true)]
async fn here_names_the_held_place_with_solve_text_and_orion() {
    let rig = track_rig(None, 0.0).await;
    let (status, first) = here(&rig.app).await;
    assert_eq!(status, 200, "{first}");
    let (ra, dec) = place(&first["track"]["target"]);
    assert_eq!(
        first["track"]["here"],
        json!({"ra_deg":ra, "dec_deg":dec,
            "ra_text":sky::format_ra(ra), "dec_text":sky::format_dec(dec),
            "constellation":{"abbr":"Ori", "name":"Orion"}})
    );
    let (status, second) = here(&rig.app).await;
    assert_eq!(status, 200, "{second}");
    assert_eq!(second["track"]["here"], first["track"]["here"]);
    // Once off, the view falls back to the place pressed.
    let (status, stopped) = request(&rig.app, "POST", "/api/track", json!({"on":false})).await;
    assert_eq!(status, 200, "{stopped}");
    assert_eq!(stopped["track"]["state"], "off");
    assert_eq!(stopped["track"]["here"], first["track"]["here"]);
}

#[tokio::test(start_paused = true)]
async fn here_follows_a_two_degree_push_and_can_hold_it_again() {
    let rig = track_rig(None, 0.0).await;
    let (status, first) = here(&rig.app).await;
    assert_eq!(status, 200, "{first}");
    let (first_ra, first_dec) = place(&first["track"]["here"]);
    seconds(&rig, 30).await;
    rig.mount.push_by(0.0, -2.0);
    let followed = until(&rig.app, "/api/session", 120, |v| {
        v["track"]["push"]["state"] == "following"
    })
    .await;
    assert_eq!(followed["track"]["state"], "tracking", "{followed}");
    assert_eq!(followed["track"]["target"]["id"], "here");
    let (ra, dec) = place(&followed["track"]["push"]);
    assert_eq!(place(&followed["track"]["here"]), (ra, dec));
    assert_eq!(
        followed["track"]["here"]["constellation"],
        serde_json::to_value(constellation::containing(ra, dec)).unwrap()
    );
    for _ in 0..60 {
        seconds(&rig, 1).await;
        let (true_ra, true_dec) = true_place(&rig);
        assert!(
            separation(ra, dec, true_ra, true_dec) * 3600.0 <= 60.0,
            "left the followed place at {}: {true_ra} {true_dec} vs {ra} {dec}",
            rig.now()
        );
        assert!(
            separation(true_ra, true_dec, first_ra, first_dec) > 1.9,
            "returned to the first held place at {}",
            rig.now()
        );
        let view = rig.view().await;
        assert_eq!(view["track"]["state"], "tracking", "{view}");
        assert_eq!(view["track"]["target"]["id"], "here");
    }
    let (status, again) = here(&rig.app).await;
    assert_eq!(status, 200, "{again}");
    assert!(again["track"].get("push").is_none(), "{again}");
    assert_eq!(again["track"]["target"]["id"], "here");
    let (held_ra, held_dec) = place(&again["track"]["here"]);
    assert!(separation(held_ra, held_dec, ra, dec) * 3600.0 <= 60.0);
}

#[tokio::test(start_paused = true)]
async fn here_holds_off_target_until_goto_hands_track_the_selected_target() {
    let rig = track_rig(Some("M42"), 3.0).await;
    let m42 = targets::find("M42").unwrap();
    let (status, first) = here(&rig.app).await;
    assert_eq!(status, 200, "{first}");
    assert!(first.get("goto").is_none(), "{first}");
    assert_eq!(first["track"]["target"]["id"], "here");
    let (ra, dec) = place(&first["track"]["here"]);
    assert!(separation(ra, dec, m42.ra_deg, m42.dec_deg + 3.0) * 3600.0 <= 60.0);
    assert!(separation(ra, dec, m42.ra_deg, m42.dec_deg) > 2.9);
    let (status, selected) =
        request(&rig.app, "PUT", "/api/session", json!({"target":"M78"})).await;
    assert_eq!(status, 200, "{selected}");
    assert_eq!(selected["track"]["target"]["id"], "here");
    assert_eq!(selected["track"]["wanted"], true);
    let (status, started) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{started}");
    assert_eq!(started, json!({"started":true}));
    let moving = rig.view().await;
    assert!(matches!(
        moving["goto"]["state"].as_str(),
        Some("slewing" | "solving" | "correcting")
    ));
    let (status, refused) = here(&rig.app).await;
    assert_eq!(status, 409, "{refused}");
    assert_eq!(refused, json!({"error":"the mount is already moving"}));
    assert_eq!(rig.view().await["track"]["target"]["messier"], "M78");
    let finished = until(&rig.app, "/api/session", 500, |v| {
        v["track"]["state"] == "tracking"
    })
    .await;
    assert_eq!(finished["track"]["target"]["messier"], "M78");
    assert!(finished["track"].get("here").is_none(), "{finished}");
}

#[test]
fn readme_lists_here_and_its_place_text_and_constellation() {
    let readme =
        std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md")).unwrap();
    assert!(readme.contains(
        "track: {wanted, state, target, ended_reason?, ended_detail?, readout?, push?, here?}"
    ));
    assert!(readme.contains(
        r#"{"ra_deg":…,"dec_deg":…,"ra_text":…,"dec_text":…,"constellation":{"abbr":…,"name":…}}"#
    ));
}

/// The real console mount, camera and solver with scripted focus and stack,
/// built as motion/imaging_run.rs builds its run rig.
struct RunRig {
    app: Router,
    _scratch: Scratch,
}

impl RunRig {
    async fn new() -> Self {
        let scratch = Scratch::new("here-view-run");
        let sim = Simulator::new(live::DB.clone(), Site::default(), VirtualClock::new(START));
        let mount = SimMount::new(sim.clock().clone());
        sim.connect_mount(mount);
        sim.push_to(50.0, 120.0);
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
                START,
            )
            .unwrap();
        let state = AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_imaging(scratch.0.join("imaging"))
            .with_imaging_solver(Arc::new(imaging::simulated::SimulatedSolver::new(
                sim.clone(),
            )));
        let script = Script::new();
        let scripted = script.steps();
        let steps = Steps {
            mount: console::mount(&state),
            camera: console::camera(&state),
            solver: console::solver(&state),
            focus: scripted.focus,
            stack: scripted.stack,
        };
        let state = state.with_imaging_run_steps(steps);
        let app = finder::router(state.clone());
        until(&app, "/api/imaging", 900, |v| v["state"] == "ready").await;
        until(&app, "/api/session", 900, |v| {
            v["model"]["syncs"].as_u64().is_some_and(|n| n > 0)
        })
        .await;
        let (x, y) = sim.optics().eyepiece_px;
        state
            .session()
            .set_aim(Some(Aim { x, y }), sim.clock().now())
            .unwrap();
        Self {
            app,
            _scratch: scratch,
        }
    }
}

#[tokio::test(start_paused = true)]
async fn an_imaging_run_refuses_here_and_keeps_stacking_with_track_unchanged() {
    let rig = RunRig::new().await;
    let (status, started) = request(&rig.app, "POST", "/api/imaging/run", json!({})).await;
    assert_eq!(status, 200, "{started}");
    let stacking = until(&rig.app, "/api/imaging", 900, |v| {
        matches!(v["run"]["state"].as_str(), Some("stacking" | "ended"))
    })
    .await;
    assert_eq!(stacking["run"]["state"], "stacking", "{stacking}");
    let before = get(&rig.app, "/api/session").await;
    assert_eq!(before["track"]["state"], "tracking", "{before}");
    let (status, refused) = here(&rig.app).await;
    assert_eq!(status, 409, "{refused}");
    assert_eq!(
        refused,
        json!({"error":"an imaging run is already running"})
    );
    let after = get(&rig.app, "/api/session").await;
    assert_eq!(track_identity(&after), track_identity(&before));
    let run = get(&rig.app, "/api/imaging").await;
    assert_eq!(run["run"]["id"], stacking["run"]["id"]);
    assert_eq!(run["run"]["state"], "stacking", "{run}");
}

#[tokio::test(start_paused = true)]
async fn stale_and_uploaded_refusals_preserve_an_existing_here_hold() {
    let rig = track_rig(None, 0.0).await;
    let (status, held) = here(&rig.app).await;
    assert_eq!(status, 200, "{held}");
    rig.controls.stop_frames();
    seconds(&rig, 6).await;
    let before = rig.view().await;
    assert_eq!(before["track"]["state"], "tracking", "{before}");
    let (status, stale) = here(&rig.app).await;
    assert_eq!(status, 409, "{stale}");
    assert_eq!(
        stale,
        json!({"error":"the finder camera's last live solve is more than 5 s old"})
    );
    assert_eq!(track_identity(&rig.view().await), track_identity(&before));
    let pointing = rig.state.session().snapshot(rig.now()).pointing.unwrap();
    rig.state.session().record_pointing(
        pointing.frame,
        pointing.ra_deg,
        pointing.dec_deg,
        rig.now(),
    );
    let (status, uploaded) = here(&rig.app).await;
    assert_eq!(status, 409, "{uploaded}");
    assert_eq!(
        uploaded,
        json!({"error":"the finder camera has no live solve yet"})
    );
    assert_eq!(track_identity(&rig.view().await), track_identity(&before));
    seconds(&rig, 1).await;
    assert!(!rig.stationary().await, "the refusal stopped the mount");
}
