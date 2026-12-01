//! 067 US1: field timing, with simulator eyepiece and catalog places as oracles.
//! Frame truth is sampled every 0.1 s (nearest read within 0.051 s); acceptance
//! is 15 arcseconds. Jupiter also agrees within 210 arcseconds with Astronomy
//! Engine 2.1.19's J2000 place at START: (110.5762°, +22.3651°).
use crate::support::goto::{self as api, Rig};
use finder::{
    api::AppState,
    link::Transport,
    live::{SolveFuture, Solver},
    samples::Samples,
    session::{Aim, Session},
    solve::SolveOptions,
    targets,
};
use scope_link::{memory, proto};
use scope_node::{
    clock::NodeClock,
    mount::{Axis, AxisInfo, AxisState, Mount, MountFuture},
    service::{NodeControls, NodeService},
};
use serde_json::{json, Value};
use simulator::{
    mount::{MountConfig, SimMount},
    SimCamera, Simulator, VirtualClock,
};
use std::{
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};
use tokio::task::JoinHandle;

#[derive(Default)]
struct Late {
    on: AtomicBool,
    empty_every: AtomicU64,
    empty_frames: AtomicU64,
}
impl Solver for Late {
    fn solve(&self, mut frame: proto::StarFrame, options: SolveOptions) -> SolveFuture<'_> {
        Box::pin(async move {
            if self.on.load(Ordering::SeqCst) {
                tokio::time::sleep(Duration::from_secs(1)).await;
            }
            let every = self.empty_every.load(Ordering::SeqCst);
            if every > 0 && frame.id.is_multiple_of(every) {
                frame.centroids.clear();
                self.empty_frames.fetch_add(1, Ordering::SeqCst);
            }
            api::Stars.solve(frame, options).await
        })
    }
}

// Commands are accepted at once, but the axes start 0.8 s later. Read moving
// while waiting; a replacement, rate or stop cancels the waiting command.
struct Slow {
    inner: api::Recorded,
    on: AtomicBool,
    waiting: Mutex<[Option<JoinHandle<()>>; 2]>,
}
impl Slow {
    fn cancel(&self, axis: Axis) {
        if let Some(task) = self.waiting.lock().unwrap()[axis.index()].take() {
            task.abort();
        }
    }
}
impl Mount for Slow {
    fn axes(&self) -> [AxisInfo; 2] {
        self.inner.axes()
    }
    fn state(&self, axis: Axis) -> MountFuture<'_, AxisState> {
        Box::pin(async move {
            let mut state = self.inner.state(axis).await;
            if self.waiting.lock().unwrap()[axis.index()]
                .as_ref()
                .is_some_and(|task| !task.is_finished())
            {
                state.moving = true;
            }
            state
        })
    }
    fn goto(&self, axis: Axis, position: i32) -> MountFuture<'_, ()> {
        Box::pin(async move {
            self.cancel(axis);
            if self.on.load(Ordering::SeqCst) {
                let inner = self.inner.clone();
                self.waiting.lock().unwrap()[axis.index()] = Some(tokio::spawn(async move {
                    tokio::time::sleep(Duration::from_millis(800)).await;
                    inner.goto(axis, position).await;
                }));
            } else {
                self.inner.goto(axis, position).await;
            }
        })
    }
    fn rate(&self, axis: Axis, rate: f64) -> MountFuture<'_, ()> {
        Box::pin(async move {
            self.cancel(axis);
            self.inner.rate(axis, rate).await;
        })
    }
    fn stop_all(&self) -> MountFuture<'_, ()> {
        Box::pin(async move {
            for axis in [Axis::Azimuth, Axis::Altitude] {
                self.cancel(axis);
            }
            self.inner.stop_all().await;
        })
    }
}

struct Field {
    rig: Rig,
    slow: Arc<Slow>,
    late: Arc<Late>,
}
struct NodeTime(VirtualClock);
impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}
async fn field_rig(config: MountConfig) -> Field {
    let clock = VirtualClock::new(api::START);
    let sim = Simulator::new(api::DB.clone(), simulator::Site::default(), clock.clone());
    let mount = SimMount::with_config(clock.clone(), config);
    sim.connect_mount(mount.clone());
    let stops = Arc::new(Mutex::new(Vec::new()));
    let slow = Arc::new(Slow {
        inner: api::Recorded {
            mount: mount.clone(),
            clock: clock.clone(),
            stops: stops.clone(),
        },
        on: AtomicBool::new(false),
        waiting: Mutex::new([None, None]),
    });
    let late = Arc::new(Late::default());
    let node = NodeService::with_controls_and_mount(
        SimCamera::new(sim.clone()),
        Arc::new(NodeTime(clock.clone())),
        "test-token",
        Default::default(),
        NodeControls::default(),
        Some(slow.clone()),
    )
    .unwrap();
    let controls = node.controls();
    controls.set_frame_interval(Duration::from_millis(500));
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, node.routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node":{"address":"scope.local:1","token":"test-token"},
                "site":{"lat_deg":40,"lon_deg":-75}, "target":"M42",
                "camera_settings":{"exposure_ms":200,"gain":1}
            }))
            .unwrap(),
            api::START,
        )
        .unwrap();
    session
        .set_aim(Some(Aim { x: 700.0, y: 420.0 }), api::START)
        .unwrap();
    let state = AppState::shared(api::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(api::ConsoleClock(clock)))
        .with_link(transport)
        .with_live_solver(late.clone());
    let app = finder::router(state.clone());
    let rig = Rig {
        sim,
        mount,
        state,
        app,
        stops,
        controls,
    };
    for _ in 0..100 {
        if rig.state.link().unwrap().status().borrow().connected {
            return Field { rig, slow, late };
        }
        rig.tick().await;
    }
    panic!("scope node did not connect");
}
impl Field {
    async fn second(exposure_ms: u64) -> Self {
        let field = field_rig(MountConfig {
            base_tilt_deg: 1.0,
            base_tilt_toward_deg: 130.0,
            zero_points_deg: [120.0, 50.0],
            backlash_deg: 0.3,
        })
        .await;
        field.rig.second().await;
        field.slow.on.store(true, Ordering::SeqCst);
        field.late.on.store(true, Ordering::SeqCst);
        field.timing(exposure_ms).await;
        field
    }
    async fn timing(&self, exposure_ms: u64) {
        self.rig
            .state
            .session()
            .edit(
                serde_json::from_value(json!({
                    "camera_settings":{"exposure_ms":exposure_ms,"gain":1}
                }))
                .unwrap(),
                self.rig.now(),
            )
            .unwrap();
        self.rig
            .controls
            .set_frame_interval(Duration::from_millis(exposure_ms + 850));
        self.wait(6).await;
    }
    async fn wait(&self, seconds: usize) {
        for _ in 0..seconds * 10 {
            self.rig.tick().await;
        }
    }
    async fn forced_goto(&self, name: &str) -> Run {
        self.rig.target(name);
        let (status, body) = self.rig.call("/api/goto", false).await;
        assert_eq!(status, 200, "{body}");
        let mut samples = Vec::new();
        let mut pushed = false;
        let mut last_rest = 0;
        let mut solving = None;
        let progress = self
            .rig
            .finish_with(Some(15.0), true, |value| {
                if value["state"] == "solving" {
                    let correction = value["correction"].as_u64().unwrap();
                    if solving != Some(correction) {
                        last_rest = samples.len();
                        solving = Some(correction);
                    }
                    if !pushed {
                        self.rig.mount.push_by(0.1, 0.0);
                        pushed = true;
                    }
                }
                let truth = self.rig.sim.telescope().eyepiece;
                samples.push((self.rig.now(), (truth.ra, truth.dec)));
            })
            .await;
        assert!(pushed, "no correction forced: {progress:?}");
        Run {
            progress,
            samples,
            last_rest,
        }
    }
}

struct Run {
    progress: Vec<Value>,
    samples: Vec<(f64, (f64, f64))>,
    last_rest: usize,
}
impl Run {
    fn last(&self) -> &Value {
        self.progress.last().unwrap()
    }
    fn done(&self) {
        assert_eq!(self.last()["state"], "done", "{:?}", self.progress);
        let correction = self.last()["correction"].as_u64().unwrap();
        assert!((1..=2).contains(&correction), "{:?}", self.progress);
    }
    fn frame_time(&self) -> f64 {
        self.last()["frame_time"].as_f64().unwrap()
    }
    fn at_frame(&self) -> (f64, f64) {
        // Keep the frame id as evidence that this is a measuring sync, and
        // fail if no read covers its mid-exposure; never substitute end truth.
        assert!(self.last()["frame_id"].as_u64().is_some());
        let time = self.frame_time();
        let sample = self
            .samples
            .iter()
            .min_by(|a, b| (a.0 - time).abs().total_cmp(&(b.0 - time).abs()))
            .unwrap();
        assert!((sample.0 - time).abs() < 0.051, "{sample:?}, frame {time}");
        sample.1
    }
    fn catalog_frame(&self, name: &str) {
        let target = targets::find(name).unwrap();
        let error = arcsec(self.at_frame(), (target.ra_deg, target.dec_deg));
        assert!(error < 15.0, "{name}: frame error {error} arcsec");
    }
}

// Independent great-circle distance from the chord of two unit vectors.
fn arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    let vector = |(ra, dec): (f64, f64)| {
        let (r, d) = (ra.to_radians(), dec.to_radians());
        [d.cos() * r.cos(), d.cos() * r.sin(), d.sin()]
    };
    let (a, b) = (vector(a), vector(b));
    let chord = (0..3).map(|i| (a[i] - b[i]).powi(2)).sum::<f64>().sqrt();
    2.0 * (chord / 2.0).asin().to_degrees() * 3600.0
}

#[tokio::test(start_paused = true)]
async fn m77_lands_at_its_measuring_frame_after_one_correction() {
    let field = Field::second(1000).await;
    let run = field.forced_goto("M77").await;
    run.done();
    assert_eq!(run.last()["correction"], 1);
    assert!(run.last()["error_arcsec"].as_f64().unwrap() < 15.0);
    run.catalog_frame("M77");
}

#[tokio::test(start_paused = true)]
async fn different_exposures_and_declinations_land_at_the_measuring_frame() {
    let field = Field::second(500).await;
    for (index, (name, exposure)) in [("M81", 500), ("M42", 2000), ("M45", 1000)]
        .into_iter()
        .enumerate()
    {
        if index > 0 {
            field.timing(exposure).await;
        }
        let run = field.forced_goto(name).await;
        run.done();
        run.catalog_frame(name);
    }
}

#[tokio::test(start_paused = true)]
async fn jupiter_lands_at_its_place_at_the_measuring_frame() {
    let field = Field::second(1000).await;
    let run = field.forced_goto("Jupiter").await;
    run.done();
    let truth = run.at_frame();
    let place = targets::find("Jupiter").unwrap().place(run.frame_time());
    let error = arcsec(truth, place);
    assert!(error < 15.0, "Jupiter: frame error {error} arcsec");
    let error = arcsec(truth, (110.5762, 22.3651));
    assert!(
        error < 210.0,
        "Jupiter: Astronomy Engine error {error} arcsec"
    );
}

#[tokio::test(start_paused = true)]
async fn slow_frames_and_unsolved_frames_still_measure_the_same_move() {
    let field = Field::second(1500).await;
    field
        .rig
        .controls
        .set_frame_interval(Duration::from_secs(6));
    field.late.empty_every.store(3, Ordering::SeqCst);
    field.wait(12).await;
    for name in ["M77", "M42"] {
        let run = field.forced_goto(name).await;
        run.done();
        assert!(run.last()["error_arcsec"].as_f64().unwrap() < 15.0);
        let target = targets::find(name).unwrap();
        let least = run.samples[run.last_rest..]
            .iter()
            .map(|sample| arcsec(sample.1, (target.ra_deg, target.dec_deg)))
            .fold(f64::INFINITY, f64::min);
        assert!(least < 15.0, "{name}: nearest after rest {least} arcsec");
    }
    assert!(field.late.empty_frames.load(Ordering::SeqCst) > 0);
}
