//! US4 of 096: Status says when the cooler is not holding its set point.
//! Oracles: the literal readings the test's camera reports, and the spec's
//! words and times. Readings and words are exact. Every wait is on paused time,
//! counted from the read that first shows the camera ready.

use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

use axum::Router;
use finder::{link::Transport, samples::Samples, session::Session, AppState};
use scope_link::memory;
use scope_node::{
    clock::NodeClock,
    imaging::{
        synthetic::SyntheticImagingCamera, Exposure, ImagingCamera, ImagingError, ImagingFrame,
        ImagingFuture, ImagingInfo, ImagingSettings, ImagingStatus,
    },
    service::{NodeControls, NodeService},
    synthetic::SyntheticCamera,
    Settings,
};
use serde_json::{json, Value};
use simulator::VirtualClock;
use tokio::time::{self, Instant};

use crate::{
    status_parts::row,
    support::{live, Scratch},
};

/// What the camera reports, as the test sets it.
#[derive(Clone, Copy)]
struct Reading {
    temp_c: f64,
    power: Option<f64>,
    cooler_on: bool,
    set_temp_c: f64,
    /// The next status read fails, and only that one.
    fail_once: bool,
    /// Every status read fails.
    silent: bool,
}

/// The cooler on, set to -10.0 °C.
fn cooler(temp_c: f64, power: Option<f64>) -> Reading {
    Reading {
        temp_c,
        power,
        cooler_on: true,
        set_temp_c: -10.0,
        fail_once: false,
        silent: false,
    }
}

/// The night's fault: full power, and the reading stuck far below the set point.
fn stuck() -> Reading {
    cooler(-24.2, Some(100.0))
}

struct Camera {
    camera: SyntheticImagingCamera,
    reading: Arc<Mutex<Reading>>,
}

impl ImagingCamera for Camera {
    fn describe(&self) -> ImagingFuture<'_, ImagingInfo> {
        self.camera.describe()
    }
    fn status(&self) -> ImagingFuture<'_, ImagingStatus> {
        Box::pin(async move {
            let mut status = self.camera.status().await?;
            let mut reading = self.reading.lock().unwrap();
            if std::mem::take(&mut reading.fail_once) || reading.silent {
                return Err(ImagingError::Failed("the camera fell over".into()));
            }
            status.temp_c = Some(reading.temp_c);
            status.cooler_power = reading.power;
            status.set_temp_c = Some(reading.set_temp_c);
            Ok(status)
        })
    }
    fn apply<'a>(&'a self, settings: &'a ImagingSettings) -> ImagingFuture<'a, ImagingSettings> {
        Box::pin(async move {
            let mut applied = self.camera.apply(settings).await?;
            let mut reading = self.reading.lock().unwrap();
            reading.cooler_on = settings.cooler_on.unwrap_or(reading.cooler_on);
            reading.set_temp_c = settings.set_temp_c.unwrap_or(reading.set_temp_c);
            applied.cooler_on = Some(reading.cooler_on);
            applied.set_temp_c = Some(reading.set_temp_c);
            Ok(applied)
        })
    }
    fn expose<'a>(&'a self, exposure: &'a Exposure) -> ImagingFuture<'a, ImagingFrame> {
        self.camera.expose(exposure)
    }
    fn abort(&self) -> ImagingFuture<'_, ()> {
        self.camera.abort()
    }
}

struct NodeTime(VirtualClock);
impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

struct Console {
    app: Router,
    reading: Arc<Mutex<Reading>>,
    connected: Instant,
    _root: Scratch,
}

/// A console on a node whose imaging camera reports `reading`, once ready.
async fn console(reading: Reading) -> Console {
    let root = Scratch::new("status-cooler");
    let sim = live::sim();
    let clock = Arc::new(NodeTime(sim.clock().clone()));
    let reading = Arc::new(Mutex::new(reading));
    let node = NodeService::with_controls(
        SyntheticCamera::new(clock.clone()),
        clock.clone(),
        "test-token",
        Settings::default(),
        NodeControls::default(),
    )
    .unwrap()
    .with_imaging(Camera {
        camera: SyntheticImagingCamera::new(clock),
        reading: reading.clone(),
    });
    // Heartbeats hold the link: star frames only cost time over 45 minutes.
    node.controls().set_frame_interval(Duration::from_secs(60));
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
            serde_json::from_value(
                json!({"node": {"address": "scope.local:1", "token": "test-token"}}),
            )
            .unwrap(),
            live::START,
        )
        .unwrap();
    let app = finder::router(
        AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
            .with_link(transport)
            .with_imaging(&root.0),
    );
    for _ in 0..600 {
        let (code, imaging) = live::request(&app, "GET", "/api/imaging", Value::Null).await;
        assert_eq!(code, 200);
        if imaging["state"] == "ready" {
            return Console {
                app,
                reading,
                connected: Instant::now(),
                _root: root,
            };
        }
        time::sleep(Duration::from_millis(100)).await;
    }
    panic!("the imaging camera never became ready");
}

impl Console {
    /// Wait until `seconds` after the camera connected.
    async fn at(&self, seconds: u64) {
        time::sleep_until(self.connected + Duration::from_secs(seconds)).await;
    }

    async fn camera_row(&self) -> Value {
        let (code, body) = live::request(&self.app, "GET", "/api/status", Value::Null).await;
        assert_eq!(code, 200);
        row(&body["status"], "imaging_camera")
            .expect("an imaging camera row")
            .clone()
    }

    async fn edit(&self, body: Value) {
        let (code, answer) = live::request(&self.app, "PUT", "/api/imaging/settings", body).await;
        assert_eq!(code, 200, "{answer}");
    }
}

fn up(words: &str) -> Value {
    json!({"key": "imaging_camera", "name": "Imaging camera",
        "model": "synthetic imaging camera", "state": "up", "words": words})
}

/// The row of a cooler that is not holding `set`, reading `temp`.
fn not_holding(temp: &str, set: &str) -> Value {
    json!({"key": "imaging_camera", "name": "Imaging camera",
        "model": "synthetic imaging camera", "state": "look",
        "words": format!("Ready · {temp} °C, cooler on · not holding its set point of {set} °C"),
        "short": "cooler not holding"})
}

#[tokio::test(start_paused = true)]
async fn us4_s1_a_stuck_reading_is_flagged_after_three_minutes() {
    let console = console(stuck()).await;
    console.at(170).await;
    assert_eq!(
        console.camera_row().await,
        up("Ready · -24.2 °C, cooler on")
    );
    console.at(190).await;
    assert_eq!(console.camera_row().await, not_holding("-24.2", "-10.0"));
}

#[tokio::test(start_paused = true)]
async fn us4_s2_a_slow_cool_down_is_never_flagged() {
    let console = console(Reading {
        cooler_on: false,
        ..cooler(18.0, Some(100.0))
    })
    .await;
    console
        .edit(json!({"cooler_on": true, "set_temp_c": -10.0}))
        .await;
    let turned_on = Instant::now();
    for read in 1..=270_u32 {
        time::sleep_until(turned_on + Duration::from_secs(10) * read).await;
        let row = console.camera_row().await;
        assert_eq!(row["state"], "up", "read {read}: {row}");
        assert!(row["words"].as_str().unwrap().ends_with("cooler on"));
        console.reading.lock().unwrap().temp_c = 18.0 - 0.6 * f64::from(read / 6);
    }
    // The fall really happened: 45 steps of 0.6 °C.
    time::sleep(Duration::from_secs(5)).await;
    assert_eq!(console.camera_row().await, up("Ready · -9.0 °C, cooler on"));
}

#[tokio::test(start_paused = true)]
async fn us4_s3_three_degrees_above_is_not_flagged() {
    let console = console(cooler(-7.0, Some(100.0))).await;
    console.at(600).await;
    assert_eq!(console.camera_row().await, up("Ready · -7.0 °C, cooler on"));
}

#[tokio::test(start_paused = true)]
async fn us4_s4_the_flag_goes_when_its_reason_does() {
    let consoles = [
        console(stuck()).await,
        console(stuck()).await,
        console(stuck()).await,
    ];
    for console in &consoles {
        console.at(190).await;
        assert_eq!(console.camera_row().await, not_holding("-24.2", "-10.0"));
    }
    let [warmed, turned_off, set_again] = &consoles;
    warmed.reading.lock().unwrap().temp_c = -10.6;
    turned_off.edit(json!({"cooler_on": false})).await;
    set_again.edit(json!({"set_temp_c": -20.0})).await;
    let changed = Instant::now();
    time::sleep(Duration::from_secs(5)).await;
    assert_eq!(warmed.camera_row().await, up("Ready · -10.6 °C, cooler on"));
    assert_eq!(
        turned_off.camera_row().await,
        up("Ready · -24.2 °C, cooler off")
    );
    assert_eq!(
        set_again.camera_row().await,
        up("Ready · -24.2 °C, cooler on")
    );
    time::sleep_until(changed + Duration::from_secs(170)).await;
    assert_eq!(
        set_again.camera_row().await,
        up("Ready · -24.2 °C, cooler on")
    );
    time::sleep_until(changed + Duration::from_secs(190)).await;
    assert_eq!(set_again.camera_row().await, not_holding("-24.2", "-20.0"));
}

#[tokio::test(start_paused = true)]
async fn us4_s5_below_the_set_point_needs_a_cooler_drawing_power() {
    let consoles = [
        console(cooler(-17.0, Some(0.0))).await,
        console(cooler(-17.0, None)).await,
        console(cooler(-2.0, None)).await,
    ];
    for console in &consoles {
        console.at(600).await;
    }
    let [idle, unreported, above] = &consoles;
    assert_eq!(idle.camera_row().await, up("Ready · -17.0 °C, cooler on"));
    assert_eq!(
        unreported.camera_row().await,
        up("Ready · -17.0 °C, cooler on")
    );
    assert_eq!(above.camera_row().await, not_holding("-2.0", "-10.0"));
}

#[tokio::test(start_paused = true)]
async fn us4_s6_one_failed_read_does_not_start_the_time_again() {
    let console = console(stuck()).await;
    console.at(100).await;
    console.reading.lock().unwrap().fail_once = true;
    console.at(103).await;
    assert_eq!(console.camera_row().await["state"], "down");
    console.at(200).await;
    assert_eq!(console.camera_row().await, not_holding("-24.2", "-10.0"));
}

/// FR-020: 30 s without a read start the 180 s again.
#[tokio::test(start_paused = true)]
async fn us4_a_minute_without_a_read_starts_the_time_again() {
    let console = console(stuck()).await;
    console.at(100).await;
    console.reading.lock().unwrap().silent = true;
    console.at(160).await;
    assert_eq!(console.camera_row().await["state"], "down");
    console.reading.lock().unwrap().silent = false;
    // Reads answer again between 160 s and 167 s.
    for seconds in [200, 330] {
        console.at(seconds).await;
        assert_eq!(
            console.camera_row().await,
            up("Ready · -24.2 °C, cooler on"),
            "at {seconds} s"
        );
    }
    console.at(360).await;
    assert_eq!(console.camera_row().await, not_holding("-24.2", "-10.0"));
}
