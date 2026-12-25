//! A console restart in the middle of a list, and each of its runs, keeps how
//! its photos are taken (077 FR-034 and FR-035, amended 2026-12-24). Oracles:
//! settings written out here, the plan's file, the scripted parts' recorded
//! calls and the changes a scope node's camera is asked for. Console time follows paused tokio time;
//! a poll allows 2 s, a try to put the settings back comes every 5 s.

use std::{
    fs,
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};

use axum::Router;
use finder::{
    imaging::{
        plan::{
            self,
            script::{Script, Scripted},
            Plan,
        },
        run::By,
        SettingsEdit,
    },
    link::Transport,
    samples::Samples,
    session::{Clock, Session},
    simulate::ConsoleClock,
    AppState,
};
use scope_link::memory;
use scope_node::{
    clock::NodeClock,
    imaging::{
        synthetic::SyntheticImagingCamera, Exposure, ImagingCamera, ImagingError, ImagingFrame,
        ImagingFuture, ImagingInfo, ImagingSettings, ImagingStatus,
    },
    service::NodeService,
    synthetic::SyntheticCamera,
    Settings,
};
use serde_json::{json, Value};
use simulator::{mount::SimMount, VirtualClock};

use crate::support::{live, Scratch};

const T: f64 = 1_768_528_800.0;
const AWAY: &str = "the scope node is not connected";

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
}

impl Rig {
    /// Scripted parts at console time `at`, whose plan is kept in `file`.
    fn load(file: &Path, at: f64) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(at)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::with_file(script.steps(), clock.clone(), file);
        Self {
            clock,
            script,
            plan,
        }
    }

    /// The same with an hour of M42 on the list and the camera set to `settings`.
    fn new(file: &Path, settings: Option<Value>) -> Self {
        let rig = Self::load(file, T);
        rig.script.set_camera(settings);
        let items = json!({"items":[{"target":"M42","duration_s":3600}]});
        rig.plan.set(plan::validate(&items).unwrap()).unwrap();
        rig
    }

    async fn until(&self, at: f64) {
        let left = at - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    /// When a call that begins with `name` was made, with its words.
    fn calls(&self, name: &str) -> Vec<(f64, String)> {
        let calls = self.script.timed_calls().into_iter();
        calls.filter(|(_, call)| call.starts_with(name)).collect()
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }
}

fn read(file: &Path) -> Value {
    serde_json::from_slice(&fs::read(file).unwrap()).unwrap()
}

/// How somebody set the camera for the list, and how it comes up when the
/// telescope's computer has started again.
fn asked() -> Value {
    json!({"exposure_ms":10_000.0,"gain":200.0,"cooler_on":true})
}
fn fresh() -> Value {
    json!({"exposure_ms":1_000.0,"gain":120.0,"cooler_on":false})
}

/// A list cut 1320 s into its first run, its file holding `asked`.
async fn cut(file: &Path) {
    let rig = Rig::new(file, Some(asked()));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 1320.0).await;
    assert_eq!(read(file)["camera_settings"], asked());
}

fn near(actual: f64, expected: f64) {
    assert!((actual - expected).abs() <= 2.0, "{actual} != {expected}");
}

#[tokio::test(start_paused = true)]
async fn the_file_holds_what_was_set_between_runs_and_nothing_a_run_sets() {
    let scratch = Scratch::new("imaging-plan-camera");
    let file = scratch.0.join("imaging-plan.json");
    // Not ready yet: there is nothing to keep, and the file says nothing of it.
    let rig = Rig::new(&file, None);
    rig.script.set_spans("M42", &[(T + 100.0, T + 20_000.0)]);
    rig.script.push(Scripted::Ends {
        lead_s: 10.0,
        stack_s: 600.0,
        reason: "duration_limit",
        subs: 60,
        saved: true,
    });
    rig.script.push(Scripted::Stacks { lead_s: 10.0 });
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 5.0).await;
    assert!(read(&file).get("camera_settings").is_none());

    rig.script.set_camera(Some(fresh()));
    rig.until(T + 10.0).await;
    assert_eq!(read(&file)["camera_settings"], fresh());
    // Set otherwise while the list waits, it is that from then on.
    rig.script.set_camera(Some(asked()));
    rig.until(T + 15.0).await;
    assert_eq!(read(&file)["camera_settings"], asked());

    // A photograph near the zenith takes shorter photos for a while.
    rig.until(T + 200.0).await;
    assert_eq!(rig.view()["current"]["run"], "run-1");
    rig.script
        .set_camera(Some(json!({"exposure_ms":2_500.0,"gain":200.0})));
    rig.until(T + 300.0).await;
    assert_eq!(read(&file)["camera_settings"], asked());
    // Nor is what is known given up while the camera is away between two runs.
    rig.script.set_camera(None);
    rig.until(T + 800.0).await;
    assert_eq!(rig.view()["current"]["run"], "run-2");
    assert_eq!(read(&file)["camera_settings"], asked());
    // And the next photograph began with them.
    let back = rig.calls("restore_camera_settings");
    assert_eq!(back.len(), 1, "{back:?}");
    assert_eq!(back[0].1, format!("restore_camera_settings {}", asked()));
    assert!(back[0].0 <= rig.calls("start ")[1].0);
}

#[tokio::test(start_paused = true)]
async fn the_file_is_not_written_again_while_nothing_changes() {
    let scratch = Scratch::new("imaging-plan-camera");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::new(&file, Some(asked()));
    rig.script.set_spans("M42", &[(T + 5_000.0, T + 20_000.0)]);
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 5.0).await;
    fs::remove_file(&file).unwrap();
    rig.until(T + 1_000.0).await;
    assert!(
        !file.exists(),
        "a waiting list writes only what has changed"
    );
}

#[tokio::test(start_paused = true)]
async fn a_restart_puts_them_back_once_as_soon_as_the_camera_is_there() {
    let scratch = Scratch::new("imaging-plan-camera");
    let file = scratch.0.join("imaging-plan.json");
    cut(&file).await;

    let at = T + 1400.0;
    let rig = Rig::load(&file, at);
    rig.script.set_camera(Some(fresh()));
    rig.script.fail_camera(Some(AWAY));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.until(at + 21.0).await;
    let tries = rig.calls("restore_camera_settings");
    assert!((4..=5).contains(&tries.len()), "{tries:?}");
    near(tries[0].0, at);
    // What the console begins with has not taken its place, not even for the next restart.
    assert_eq!(read(&file)["camera_settings"], asked());
    drop(rig);

    let rig = Rig::load(&file, at);
    rig.script.set_camera(Some(fresh()));
    rig.script.fail_camera(Some(AWAY));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.until(at + 21.0).await;
    let before = rig.calls("restore_camera_settings").len();
    rig.script.fail_camera(None);
    rig.until(at + 28.0).await;
    let tries = rig.calls("restore_camera_settings");
    assert_eq!(tries.len(), before + 1, "{tries:?}");
    let words = format!("restore_camera_settings {}", asked());
    assert_eq!(tries.last().unwrap().1, words);

    // From then on somebody's own change counts, and the run begins when it would have.
    let other = json!({"exposure_ms":20_000.0,"gain":90.0});
    rig.script.set_camera(Some(other.clone()));
    rig.until(at + 62.0).await;
    let starts = rig.calls("start ");
    assert_eq!(starts.len(), 1);
    near(starts[0].0, at + 60.0);
    assert_eq!(rig.calls("restore_camera_settings").len(), before + 1);
    assert_eq!(read(&file)["camera_settings"], other);
}

#[tokio::test(start_paused = true)]
async fn a_run_waits_for_them_and_counts_as_refused_without() {
    for comes_back in [true, false] {
        let scratch = Scratch::new("imaging-plan-camera");
        let file = scratch.0.join("imaging-plan.json");
        cut(&file).await;
        let at = T + 1400.0;
        let rig = Rig::load(&file, at);
        rig.script.set_camera(Some(fresh()));
        rig.script.fail_camera(Some(AWAY));
        rig.script.push(Scripted::Stacks { lead_s: 120.0 });
        rig.until(at + 70.0).await;
        assert!(rig.calls("start ").is_empty());
        near(rig.view()["next"]["at"].as_f64().unwrap(), at + 120.0);
        if comes_back {
            rig.script.fail_camera(None);
            rig.until(at + 122.0).await;
            let starts = rig.calls("start ");
            assert_eq!(starts.len(), 1);
            near(starts[0].0, at + 120.0);
            assert_eq!(rig.view()["state"], "running");
        } else {
            rig.until(at + 358.0).await;
            assert_ne!(rig.view()["state"], "ended");
            rig.until(at + 363.0).await;
            let view = rig.view();
            assert_eq!(view["ended"]["reason"], "refused", "{view}");
            let words = view["ended"]["message"].as_str().unwrap();
            assert!(words.contains(AWAY), "{words}");
            assert!(rig.calls("start ").is_empty());
        }
    }
}

#[tokio::test(start_paused = true)]
async fn an_ending_wins_over_what_was_still_to_be_put_back() {
    // The console's Stop, the plan's own, and the end of the night.
    for ending in ["stopped", "plan_stopped", "night_end"] {
        let scratch = Scratch::new("imaging-plan-camera");
        let file = scratch.0.join("imaging-plan.json");
        cut(&file).await;
        let dawn = ending == "night_end";
        let at = if dawn { T + 31_000.0 } else { T + 1400.0 };
        let rig = Rig::load(&file, at);
        rig.script.set_camera(Some(fresh()));
        if !dawn {
            rig.script.fail_camera(Some(AWAY));
            rig.until(at + 12.0).await;
        }
        let tries = rig.calls("restore_camera_settings").len();
        assert_eq!(tries == 0, dawn, "{ending}");
        match ending {
            "stopped" => rig.plan.observer_stopped(),
            "plan_stopped" => drop(rig.plan.stop(true)),
            _ => {}
        }
        rig.script.fail_camera(None);
        rig.until(at + 600.0).await;
        assert_eq!(rig.view()["ended"]["reason"], ending);
        assert_eq!(rig.calls("restore_camera_settings").len(), tries);
        assert!(rig.calls("start ").is_empty());
    }
}

#[tokio::test(start_paused = true)]
async fn a_stop_while_they_are_on_their_way_starts_no_run() {
    let scratch = Scratch::new("imaging-plan-camera");
    let file = scratch.0.join("imaging-plan.json");
    cut(&file).await;
    let at = T + 1400.0;
    let rig = Rig::load(&file, at);
    rig.script.set_camera(Some(fresh()));
    rig.script.fail_camera(Some(AWAY));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    // The camera answers again just before the run is due, and takes its time.
    rig.until(at + 58.0).await;
    let before = rig.calls("restore_camera_settings").len();
    rig.script.fail_camera(None);
    rig.script.set_camera_delay(20.0);
    rig.until(at + 65.0).await;
    let tries = rig.calls("restore_camera_settings");
    assert_eq!(tries.len(), before + 1, "{tries:?}");
    near(tries[before].0, at + 60.0);
    rig.plan.observer_stopped();
    rig.until(at + 600.0).await;
    assert_eq!(rig.view()["ended"]["reason"], "stopped");
    assert!(rig.calls("start ").is_empty());
    // The cooler that has just been switched on again does not stay on.
    assert_eq!(rig.script.calls().last().unwrap(), "cooler_off");
}

#[tokio::test(start_paused = true)]
async fn an_ending_under_way_and_a_file_without_them_ask_nothing_of_the_camera() {
    let scratch = Scratch::new("imaging-plan-camera");
    let file = scratch.0.join("imaging-plan.json");
    cut(&file).await;
    let running = read(&file);

    let mut saved = running.clone();
    saved["stop_marked"] = json!(true);
    fs::write(&file, saved.to_string()).unwrap();
    let rig = Rig::load(&file, T + 1400.0);
    rig.until(T + 1500.0).await;
    assert_eq!(rig.view()["ended"]["reason"], "stopped");
    assert!(rig.calls("restore_camera_settings").is_empty());
    drop(rig);

    let mut saved = running.clone();
    saved["state"] = json!("resting");
    saved["ended"] = json!({"reason":"night_end","at":T,"message":"The imaging plan ended.",
        "rest":true,"rested":false,"track_off":false,"rest_done":false,"cooler_off":false});
    fs::write(&file, saved.to_string()).unwrap();
    let rig = Rig::load(&file, T + 1400.0);
    rig.until(T + 1500.0).await;
    assert_eq!(rig.view()["ended"]["reason"], "night_end");
    assert!(rig.calls("restore_camera_settings").is_empty());
    drop(rig);

    // Written before this was kept: the list goes on as it did then.
    let mut saved = running;
    saved.as_object_mut().unwrap().remove("camera_settings");
    fs::write(&file, saved.to_string()).unwrap();
    let rig = Rig::load(&file, T + 1400.0);
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.until(T + 1462.0).await;
    assert_eq!(rig.calls("start ").len(), 1);
    assert!(rig.calls("restore_camera_settings").is_empty());
}

#[tokio::test(start_paused = true)]
async fn a_restart_after_the_end_still_sees_to_a_cooler_left_on() {
    let scratch = Scratch::new("imaging-plan-camera");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::new(&file, Some(asked()));
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.script.fail_cooler(AWAY);
    rig.plan.start(By::Page).await.unwrap();
    rig.until(T + 1320.0).await;
    rig.plan.stop(true);
    rig.until(T + 1360.0).await;
    let rests = "The imaging plan was stopped. The telescope rests due north at 16°";
    let left_on = format!("{rests}; the cooler could not be turned off: {AWAY}.");
    let saved = read(&file);
    assert_eq!(saved["ended"]["message"], left_on);
    assert_eq!(saved["ended"]["cooler_off"], false);
    drop(rig);

    let rig = Rig::load(&file, T + 1400.0);
    assert_eq!(rig.view()["ended"]["message"], left_on);
    assert_eq!(rig.view()["ended"]["cooler_due"], true);
    rig.until(T + 1800.0).await;
    let calls = rig.calls("");
    assert_eq!(calls.len(), 1, "{calls:?}");
    assert_eq!(calls[0].1, "cooler_off");
    near(calls[0].0, T + 1460.0);
    let view = rig.view();
    let off = format!("{rests}, with the cooler off.");
    assert_eq!(view["ended"]["message"], off);
    assert_eq!(view["message"], off);
    assert!(view["ended"]["cooler_due"].is_null(), "{view}");
    let saved = read(&file);
    assert_eq!(saved["ended"]["cooler_off"], true);
    assert_eq!(saved["ended"]["message"], off);
    drop(rig);

    // Then there is nothing left to do.
    let rig = Rig::load(&file, T + 1900.0);
    rig.until(T + 2300.0).await;
    assert!(rig.script.calls().is_empty());
}

#[tokio::test(start_paused = true)]
async fn a_list_carried_on_after_a_restart_has_them_put_back_before_its_run() {
    for carried in [false, true] {
        let scratch = Scratch::new("imaging-plan-camera");
        let file = scratch.0.join("imaging-plan.json");
        cut(&file).await;
        let rig = Rig::load(&file, T + 1400.0);
        rig.plan.stop(true);
        rig.until(T + 1410.0).await;
        assert_eq!(rig.view()["state"], "ended");
        drop(rig);

        let rig = Rig::load(&file, T + 1500.0);
        rig.script.set_camera(Some(fresh()));
        rig.script.push(Scripted::Stacks { lead_s: 120.0 });
        rig.until(T + 1510.0).await;
        assert!(rig.script.calls().is_empty());
        if carried {
            rig.plan.carry_on(By::Mcp).await.unwrap();
        } else {
            // Started from zero it is a new night, photographed as the camera is set now.
            rig.plan.start(By::Mcp).await.unwrap();
        }
        rig.until(T + 1515.0).await;
        let calls = rig.script.calls();
        let restored = format!("restore_camera_settings {}", asked());
        let run = calls.last().unwrap();
        assert!(run.starts_with("start M42"), "{calls:?}");
        assert_eq!(calls[..calls.len() - 1], vec![restored; carried.into()]);
        let kept = if carried { asked() } else { fresh() };
        assert_eq!(read(&file)["camera_settings"], kept);
    }
}

// ---------------------------------------------------------------- the console's own camera

/// The scope node's stand-in camera, and every change it is asked for.
#[derive(Clone)]
struct Camera {
    inner: Arc<Mutex<Arc<SyntheticImagingCamera>>>,
    clock: Arc<NodeTime>,
    asked: Arc<Mutex<Vec<ImagingSettings>>>,
    /// It has no power, and answers nothing.
    away: Arc<AtomicBool>,
    /// Its cooler cannot be switched on.
    no_cooler: Arc<AtomicBool>,
    /// It takes 2 s to be set.
    slow: Arc<AtomicBool>,
}

impl Camera {
    fn asked(&self) -> Vec<ImagingSettings> {
        std::mem::take(&mut self.asked.lock().unwrap())
    }

    fn inner(&self) -> Result<Arc<SyntheticImagingCamera>, ImagingError> {
        if self.away.load(Ordering::SeqCst) {
            return Err(ImagingError::Failed("the camera is away".into()));
        }
        Ok(self.inner.lock().unwrap().clone())
    }

    /// With its power back it knows nothing of how it was set.
    fn comes_back_anew(&self) {
        *self.inner.lock().unwrap() = Arc::new(SyntheticImagingCamera::new(self.clock.clone()));
        self.away.store(false, Ordering::SeqCst);
    }
}

impl ImagingCamera for Camera {
    fn describe(&self) -> ImagingFuture<'_, ImagingInfo> {
        Box::pin(async { self.inner()?.describe().await })
    }
    fn status(&self) -> ImagingFuture<'_, ImagingStatus> {
        Box::pin(async { self.inner()?.status().await })
    }
    fn apply<'a>(&'a self, edit: &'a ImagingSettings) -> ImagingFuture<'a, ImagingSettings> {
        if *edit != ImagingSettings::default() {
            self.asked.lock().unwrap().push(edit.clone());
        }
        if edit.cooler_on == Some(true) && self.no_cooler.load(Ordering::SeqCst) {
            return Box::pin(async { Err(ImagingError::Failed("no power for the cooler".into())) });
        }
        Box::pin(async {
            if self.slow.load(Ordering::SeqCst) {
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
            self.inner()?.apply(edit).await
        })
    }
    fn expose<'a>(&'a self, exposure: &'a Exposure) -> ImagingFuture<'a, ImagingFrame> {
        Box::pin(async { self.inner()?.expose(exposure).await })
    }
    fn abort(&self) -> ImagingFuture<'_, ()> {
        Box::pin(async { self.inner()?.abort().await })
    }
}

/// The scope node's clock reads the console's virtual one.
struct NodeTime(VirtualClock);
impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

/// A console on `folder` with the scope node's camera, a new one unless one is
/// given: a camera of its own comes up at its own settings.
async fn console(folder: &Path, camera: Option<Camera>) -> (Router, Camera) {
    let (state, camera) = console_state(folder, camera);
    (finder::router(state), camera)
}

fn console_state(folder: &Path, camera: Option<Camera>) -> (AppState, Camera) {
    let sim = live::sim();
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    sim.push_to(50.0, 120.0);
    let clock = Arc::new(NodeTime(sim.clock().clone()));
    let camera = camera.unwrap_or_else(|| Camera {
        inner: Arc::new(Mutex::new(Arc::new(SyntheticImagingCamera::new(
            clock.clone(),
        )))),
        clock: clock.clone(),
        asked: Arc::default(),
        away: Arc::default(),
        no_cooler: Arc::default(),
        slow: Arc::default(),
    });
    let node = NodeService::new(
        SyntheticCamera::new(clock.clone()),
        clock,
        "test-token",
        Settings::default(),
    )
    .unwrap()
    .with_imaging(camera.clone());
    let link = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move { memory::serve_routes_on(server, node.routes()).await });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::with_state_file(folder.join("session.json")).unwrap();
    let paired = json!({"node":{"address":"scope.local:1","token":"test-token"},
        "site":{"lat_deg":40,"lon_deg":-75}});
    session
        .edit(serde_json::from_value(paired).unwrap(), live::START)
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(link)
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_run()
        .with_imaging_plan_file(folder.join("imaging-plan.json"));
    (state, camera)
}

async fn ask(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (status, answer) = live::request(app, method, path, body).await;
    assert_eq!(status.as_u16(), 200, "{path}: {answer}");
    answer
}

/// The settings in force some seconds after the console has come up.
async fn settled(app: &Router) -> Value {
    tokio::time::sleep(Duration::from_secs(12)).await;
    ask(app, "GET", "/api/imaging", Value::Null).await["settings"].clone()
}

/// A list that waits for M13 to rise, with the camera set to `edit`.
async fn waiting(app: &Router, edit: Value) -> Value {
    tokio::time::sleep(Duration::from_secs(3)).await;
    ask(app, "PUT", "/api/imaging/settings", edit).await;
    let items = json!({"items":[{"target":"M13","duration_s":3600}]});
    ask(app, "PUT", "/api/imaging/plan", items).await;
    let plan = ask(app, "POST", "/api/imaging/plan/start", json!({})).await;
    assert_eq!(plan["state"], "waiting", "{plan}");
    settled(app).await
}

#[tokio::test(start_paused = true)]
async fn a_camera_that_came_up_anew_is_set_as_it_was() {
    let region = json!({"x":8,"y":4,"width":32,"height":24});
    let sensor = json!({"x":0,"y":0,"width":64,"height":48});
    for (edit, in_force) in [
        (
            json!({"exposure_ms":10_000,"gain":200,"offset":30,"binning":2,"roi":region,
                "cooler_on":true,"set_temp_c":-10,"forward_kib_per_s":512,"save_at_node":true}),
            json!({"exposure_ms":10_000.0,"gain":200.0,"offset":30.0,"binning":2,"roi":region,
                "cooler_on":true,"set_temp_c":-10.0,"forward_kib_per_s":512,"save_at_node":true}),
        ),
        // The whole sensor, no limit, and a cooler that nobody has switched on.
        (
            json!({"exposure_ms":20_000,"gain":90,"offset":30}),
            json!({"exposure_ms":20_000.0,"gain":90.0,"offset":30.0,"binning":1,"roi":sensor,
                "cooler_on":false,"set_temp_c":null,"forward_kib_per_s":null,"save_at_node":false}),
        ),
        // Only the binning differs from how the camera comes up.
        (
            json!({"binning":2}),
            json!({"exposure_ms":1_000.0,"gain":100.0,"offset":10.0,"binning":2,"roi":sensor,
                "cooler_on":false,"set_temp_c":null,"forward_kib_per_s":null,"save_at_node":false}),
        ),
    ] {
        let scratch = Scratch::new("imaging-plan-camera");
        let (app, _) = console(&scratch.0, None).await;
        assert_eq!(waiting(&app, edit).await, in_force);
        drop(app);

        let (app, camera) = console(&scratch.0, None).await;
        assert_eq!(settled(&app).await, in_force);
        // All of it in one change.
        let asked = camera.asked();
        assert_eq!(asked.len(), 1, "{asked:?}");
        // A camera may move its region with the binning: it is told both.
        if asked[0].binning.is_some() {
            assert!(asked[0].roi.is_some(), "{asked:?}");
        }
    }
}

#[tokio::test(start_paused = true)]
async fn what_somebody_sets_before_they_are_back_stays() {
    // The cooler works again after a while, or somebody does without it.
    for without in [false, true] {
        let scratch = Scratch::new("imaging-plan-camera");
        let (app, _) = console(&scratch.0, None).await;
        let edit = json!({"exposure_ms":10_000,"gain":200,"offset":30,"cooler_on":true});
        let mut expected = waiting(&app, edit).await;
        drop(app);

        let (app, camera) = console(&scratch.0, None).await;
        camera.no_cooler.store(true, Ordering::SeqCst);
        assert_eq!(settled(&app).await["exposure_ms"], 1_000.0);
        // Two changes, one of them to just what the camera came up with.
        let gain = json!({"gain":100});
        ask(&app, "PUT", "/api/imaging/settings", gain).await;
        let mut own = json!({"exposure_ms":20_000});
        if without {
            own["cooler_on"] = json!(false);
        }
        ask(&app, "PUT", "/api/imaging/settings", own).await;
        camera.no_cooler.store(without, Ordering::SeqCst);

        expected["exposure_ms"] = json!(20_000.0);
        expected["gain"] = json!(100.0);
        expected["cooler_on"] = json!(!without);
        assert_eq!(settled(&app).await, expected);
        assert_eq!(expected["offset"], 30.0);
        let file = read(&scratch.0.join("imaging-plan.json"));
        assert_eq!(file["camera_settings"], expected);
    }
}

#[tokio::test(start_paused = true)]
async fn nothing_is_read_while_something_holds_the_camera() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (state, _) = console_state(&scratch.0, None);
    let _app = finder::router(state.clone());
    tokio::time::sleep(Duration::from_secs(3)).await;
    let steps = plan::console::steps(&state);
    let exposure = || {
        steps
            .camera_settings()
            .map(|kept| kept["exposure_ms"].clone())
    };
    assert_eq!(exposure(), Some(json!(1_000.0)));
    let lease = state.imaging().unwrap().lease("the stack").unwrap();
    let shorter = SettingsEdit {
        exposure_ms: Some(500.0),
        ..SettingsEdit::default()
    };
    lease.set(shorter).await.unwrap();
    assert_eq!(exposure(), None);
    drop(lease);
    assert_eq!(exposure(), Some(json!(500.0)));
}

#[tokio::test(start_paused = true)]
async fn what_a_run_left_otherwise_goes_back_and_what_somebody_set_since_stays() {
    // Without the link, the focus check of a run cannot give its region back.
    for own in [false, true] {
        let scratch = Scratch::new("imaging-plan-camera");
        let (state, camera) = console_state(&scratch.0, None);
        let app = finder::router(state.clone());
        tokio::time::sleep(Duration::from_secs(3)).await;
        // Asked for before the list kept it, this is no later word.
        let edit = json!({"exposure_ms":10_000,"gain":200,"roi":null,"cooler_on":true});
        ask(&app, "PUT", "/api/imaging/settings", edit).await;
        let mut expected = settled(&app).await;
        let steps = plan::console::steps(&state);
        let kept = steps.camera_settings().unwrap();
        assert_eq!(kept, expected);

        let lease = state.imaging().unwrap().lease("the focus aid").unwrap();
        let checking = json!({"exposure_ms":1_000,"roi":{"x":8,"y":4,"width":16,"height":12}});
        let checking = serde_json::from_value(checking).unwrap();
        lease.set(checking).await.unwrap();
        drop(lease);
        assert_ne!(settled(&app).await, expected);
        if own {
            let edit = json!({"exposure_ms":20_000,"gain":90});
            ask(&app, "PUT", "/api/imaging/settings", edit).await;
            expected["exposure_ms"] = json!(20_000.0);
            expected["gain"] = json!(90.0);
        }
        camera.asked();
        assert_eq!(steps.restore_camera_settings(kept).await, Ok(()));
        assert_eq!(settled(&app).await, expected);
        // Only the region is asked of the camera, which still has the rest.
        let asked = camera.asked();
        assert_eq!(asked.len(), 1, "{asked:?}");
        assert!(asked[0].roi.is_some() && asked[0].gain.is_none() && asked[0].cooler_on.is_none());
    }
}

#[tokio::test(start_paused = true)]
async fn a_camera_that_comes_back_anew_between_two_photographs_is_set_as_it_was() {
    // M13 has yet to rise. M42 is up, and its start is refused: no mount is aligned.
    for (target, says) in [("M13", "Waiting for"), ("M42", "it is tried again")] {
        let scratch = Scratch::new("imaging-plan-camera");
        let (app, camera) = console(&scratch.0, None).await;
        tokio::time::sleep(Duration::from_secs(3)).await;
        let edit = json!({"exposure_ms":10_000,"gain":200,"offset":30,"cooler_on":true,
            "set_temp_c":-10});
        ask(&app, "PUT", "/api/imaging/settings", edit).await;
        let items = json!({"items":[{"target":target,"duration_s":3600}]});
        ask(&app, "PUT", "/api/imaging/plan", items).await;
        ask(&app, "POST", "/api/imaging/plan/start", json!({})).await;
        let mut expected = settled(&app).await;
        assert_eq!(expected["gain"], 200.0);
        let plan = ask(&app, "GET", "/api/imaging/plan", Value::Null).await;
        let message = plan["message"].as_str().unwrap();
        assert!(message.contains(says), "{message}");

        camera.away.store(true, Ordering::SeqCst);
        tokio::time::sleep(Duration::from_secs(20)).await;
        let view = ask(&app, "GET", "/api/imaging", Value::Null).await;
        assert!(view["settings"].is_null(), "{view}");
        camera.comes_back_anew();
        assert_eq!(settled(&app).await, expected, "{target}");
        let file = read(&scratch.0.join("imaging-plan.json"));
        assert_eq!(file["camera_settings"], expected);

        // From then on somebody's own change counts again.
        let own = json!({"gain":90});
        ask(&app, "PUT", "/api/imaging/settings", own).await;
        expected["gain"] = json!(90.0);
        assert_eq!(settled(&app).await, expected);
    }
}

#[tokio::test(start_paused = true)]
async fn a_camera_that_kept_its_settings_is_asked_for_none_of_them() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (app, camera) = console(&scratch.0, None).await;
    let set = waiting(
        &app,
        json!({"exposure_ms":10_000,"gain":200,"cooler_on":true,"set_temp_c":-10}),
    )
    .await;
    assert_eq!(camera.asked().len(), 1);
    drop(app);

    let (app, camera) = console(&scratch.0, Some(camera)).await;
    assert_eq!(settled(&app).await, set);
    assert_eq!(set["exposure_ms"], 10_000.0);
    assert_eq!(camera.asked(), []);
}

#[tokio::test(start_paused = true)]
async fn settings_that_cannot_be_read_do_not_hold_up_the_list() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (state, _) = console_state(&scratch.0, None);
    let steps = plan::console::steps(&state);
    let unreadable = json!({"exposure_ms":"ten seconds"});
    assert_eq!(steps.restore_camera_settings(unreadable).await, Ok(()));
}

#[tokio::test(start_paused = true)]
async fn what_the_list_puts_back_is_nobodys_word() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (state, camera) = console_state(&scratch.0, None);
    let app = finder::router(state.clone());
    tokio::time::sleep(Duration::from_secs(3)).await;
    let edit = json!({"exposure_ms":10_000,"gain":200,"cooler_on":true,"set_temp_c":-10});
    ask(&app, "PUT", "/api/imaging/settings", edit).await;
    let steps = plan::console::steps(&state);
    let kept = steps.camera_settings().unwrap();
    // It loses its power, and once more just after everything was put back.
    for _ in 0..2 {
        camera.away.store(true, Ordering::SeqCst);
        tokio::time::sleep(Duration::from_secs(20)).await;
        camera.comes_back_anew();
        assert_eq!(settled(&app).await["gain"], 100.0);
        assert_eq!(steps.restore_camera_settings(kept.clone()).await, Ok(()));
        assert_eq!(settled(&app).await, kept);
    }
}

#[tokio::test(start_paused = true)]
async fn what_was_said_of_the_cooler_before_the_ending_is_over_with_it() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (state, _) = console_state(&scratch.0, None);
    let app = finder::router(state.clone());
    tokio::time::sleep(Duration::from_secs(3)).await;
    let path = "/api/imaging/settings";
    ask(&app, "PUT", path, json!({"cooler_on":true,"set_temp_c":-5})).await;
    let steps = plan::console::steps(&state);
    let kept = steps.camera_settings().unwrap();
    // Set colder while the list puts the telescope away, and then the list ends.
    ask(&app, "PUT", path, json!({"cooler_on":true,"set_temp_c":-8})).await;
    assert_eq!(steps.cooler_off(None).await, Ok(()));
    assert_eq!(settled(&app).await["cooler_on"], false);
    assert_eq!(steps.restore_camera_settings(kept).await, Ok(()));
    let settings = settled(&app).await;
    assert_eq!(settings["cooler_on"], true);
    assert_eq!(settings["set_temp_c"], -8.0);
}

/// The plan of a list stopped by its own button, the telescope to be put away.
async fn end(app: &Router) -> Value {
    ask(app, "POST", "/api/imaging/plan/stop", json!({"rest":true})).await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let plan = ask(app, "GET", "/api/imaging/plan", Value::Null).await;
    assert_eq!(plan["state"], "ended", "{plan}");
    plan
}

/// A list that ends while its camera is away with the cooler on. The camera is back
/// soon after, somebody sets `own`, and a minute after the ending the cooler is on as
/// `stays` says.
async fn ends_without_its_camera(own: Value, stays: bool) {
    let scratch = Scratch::new("imaging-plan-camera");
    let (app, camera) = console(&scratch.0, None).await;
    waiting(&app, json!({"cooler_on":true,"set_temp_c":-10})).await;
    camera.away.store(true, Ordering::SeqCst);
    tokio::time::sleep(Duration::from_secs(15)).await;
    let plan = end(&app).await;
    let message = plan["ended"]["message"].as_str().unwrap();
    assert!(
        message.contains("The cooler could not be turned off: the imaging camera"),
        "{message}"
    );
    let file = scratch.0.join("imaging-plan.json");
    assert_eq!(read(&file)["ended"]["cooler_off"], false);

    camera.away.store(false, Ordering::SeqCst);
    assert_eq!(settled(&app).await["cooler_on"], true);
    ask(&app, "PUT", "/api/imaging/settings", own).await;
    tokio::time::sleep(Duration::from_secs(50)).await;
    let view = ask(&app, "GET", "/api/imaging", Value::Null).await;
    assert_eq!(view["settings"]["cooler_on"], stays);
    assert_eq!(read(&file)["ended"]["cooler_off"], true);
    let plan = ask(&app, "GET", "/api/imaging/plan", Value::Null).await;
    let message = plan["ended"]["message"].as_str().unwrap();
    assert_eq!(message.contains("cooler"), stays, "{message}");
    assert!(plan["ended"]["cooler_due"].is_null(), "{plan}");
}

#[tokio::test(start_paused = true)]
async fn a_cooler_goes_off_once_the_camera_of_an_ended_list_is_back() {
    // Another setting is no word on the cooler.
    ends_without_its_camera(json!({"gain":90}), false).await;
}

#[tokio::test(start_paused = true)]
async fn a_cooler_somebody_switched_on_after_the_end_stays_on() {
    ends_without_its_camera(json!({"cooler_on":true}), true).await;
}

#[tokio::test(start_paused = true)]
async fn a_list_begun_without_the_camera_still_knows_of_its_cooler() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (app, camera) = console(&scratch.0, None).await;
    waiting(&app, json!({"cooler_on":true,"set_temp_c":-10})).await;
    camera.away.store(true, Ordering::SeqCst);
    tokio::time::sleep(Duration::from_secs(15)).await;
    end(&app).await;
    // The same list from zero has none of what was kept with the one before.
    ask(&app, "POST", "/api/imaging/plan/start", json!({})).await;
    let plan = end(&app).await;
    let message = plan["ended"]["message"].as_str().unwrap();
    assert!(
        message.contains("The cooler could not be turned off"),
        "{message}"
    );
    assert_eq!(plan["ended"]["cooler_due"], true);
    camera.away.store(false, Ordering::SeqCst);
    tokio::time::sleep(Duration::from_secs(62)).await;
    let view = ask(&app, "GET", "/api/imaging", Value::Null).await;
    assert_eq!(view["settings"]["cooler_on"], false);
}

#[tokio::test(start_paused = true)]
async fn nothing_takes_the_camera_while_its_cooler_is_switched_off_late() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (state, camera) = console_state(&scratch.0, None);
    let app = finder::router(state.clone());
    tokio::time::sleep(Duration::from_secs(3)).await;
    let edit = json!({"cooler_on":true,"set_temp_c":-10});
    ask(&app, "PUT", "/api/imaging/settings", edit).await;
    let (steps, imaging) = (plan::console::steps(&state), state.imaging().unwrap());
    // Somebody has just switched it on.
    assert_eq!(steps.cooler_off_later(None).await, Ok(false));
    steps.camera_settings().unwrap();
    // Something holds the camera.
    let lease = imaging.lease("the stack").unwrap();
    assert_eq!(steps.cooler_off_later(None).await, Ok(false));
    drop(lease);
    assert!(imaging.view().settings.unwrap().cooler_on);

    camera.slow.store(true, Ordering::SeqCst);
    let later = tokio::spawn(async move { steps.cooler_off_later(None).await });
    tokio::time::sleep(Duration::from_secs(1)).await;
    let refused = imaging.lease("the stack").err().unwrap().message;
    assert_eq!(refused, "the imaging camera is held by the imaging plan");
    assert_eq!(later.await.unwrap(), Ok(true));
    assert!(!imaging.view().settings.unwrap().cooler_on);
    assert!(imaging.lease("the stack").is_ok());
}

#[tokio::test(start_paused = true)]
async fn a_cooler_that_was_not_on_is_not_worth_a_word_when_the_camera_is_away() {
    let scratch = Scratch::new("imaging-plan-camera");
    let (app, camera) = console(&scratch.0, None).await;
    waiting(&app, json!({"gain":200})).await;
    camera.away.store(true, Ordering::SeqCst);
    tokio::time::sleep(Duration::from_secs(20)).await;
    let plan = end(&app).await;
    assert!(!plan.to_string().contains("ooler"), "{plan}");
    let file = read(&scratch.0.join("imaging-plan.json"));
    assert_eq!(file["ended"]["cooler_off"], true);
}

#[tokio::test(start_paused = true)]
async fn a_list_carried_on_has_the_camera_as_it_was_but_for_what_somebody_set() {
    for own in [false, true] {
        let scratch = Scratch::new("imaging-plan-camera");
        let (app, _) = console(&scratch.0, None).await;
        let edit = json!({"exposure_ms":10_000,"gain":200,"cooler_on":true,"set_temp_c":-10});
        let mut expected = waiting(&app, edit).await;
        end(&app).await;
        assert_eq!(settled(&app).await["cooler_on"], false);
        drop(app);

        // The camera has lost its power meanwhile.
        let (app, _) = console(&scratch.0, None).await;
        assert_eq!(settled(&app).await["exposure_ms"], 1_000.0);
        if own {
            let edit = json!({"exposure_ms":20_000,"cooler_on":false});
            ask(&app, "PUT", "/api/imaging/settings", edit).await;
            expected["exposure_ms"] = json!(20_000.0);
            expected["cooler_on"] = json!(false);
        }
        let plan = json!({"carry_on":true});
        ask(&app, "POST", "/api/imaging/plan/start", plan).await;
        assert_eq!(settled(&app).await, expected);
        assert_eq!(expected["gain"], 200.0);
        let file = read(&scratch.0.join("imaging-plan.json"));
        assert_eq!(file["camera_settings"], expected);
    }
}
