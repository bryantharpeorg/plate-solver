//! 093 US1: Track turns an axis's gear round where its corrected rate turns.
//! Oracles: the simulator's true telescope direction against the target's apparent
//! place (Saemundsson, Meeus 16.4), the rates `Recorded` logs at the mount, and the
//! README's own words. Bounds are the N14 diagnosis's simulator measurements with margin.
use crate::support::tracker::{
    apparent, equatorial, error, turning_point, ConsoleClock, Recorded, AXES, DB, START,
};
use crate::support::Scratch;
use finder::{
    imaging::steering::TrackingError,
    link::{LinkManager, Transport},
    model::separation,
    session::{Session, Site},
    targets::{self, Target},
    tracking::Tracker,
};
use scope_link::{memory, proto};
use scope_node::{
    clock::NodeClock,
    mount::{Axis, Mount},
    service::{NodeControls, NodeService},
};
use simulator::{
    mount::{MountConfig, SimMount},
    SimCamera, Simulator, VirtualClock,
};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

const STEP: Duration = Duration::from_millis(50);
const PLAY_DEG: f64 = 0.0044;
const TOWARD_DEG: f64 = 210.0;
const MODEL_TILT_DEG: f64 = 2.24;
const TILT_GAP_DEG: f64 = 4.5;
const POINTING_EVERY_S: f64 = 1.6;
const SAMPLE_EVERY_S: f64 = 0.5;
const BEFORE_S: f64 = 1500.0;
const AFTER_S: f64 = 1800.0;
const WINDOW_BEFORE_S: f64 = 600.0;

struct NodeTime(VirtualClock);
impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

/// A 64-bit linear congruential generator and Box-Muller's cosine branch.
struct Noise(u64);
impl Noise {
    fn uniform(&mut self) -> f64 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 11) as f64 / (1_u64 << 53) as f64
    }
    /// One arcsecond of sigma.
    fn gaussian(&mut self) -> f64 {
        let radius = (-2.0 * (1.0 - self.uniform()).ln()).sqrt();
        radius * (std::f64::consts::TAU * self.uniform()).cos()
    }
}

/// What the test reads of the simulated sky: nothing the tracker computes.
#[derive(Clone)]
struct Sky {
    clock: VirtualClock,
    mount: SimMount,
    target: Target,
}
impl Sky {
    fn now(&self) -> f64 {
        self.clock.now()
    }
    fn truth_error(&self) -> [f64; 2] {
        let d = self.mount.true_direction();
        let (alt, az) = apparent(&self.target, self.now());
        error(
            equatorial(d.alt, d.az, self.now()),
            equatorial(alt, az, self.now()),
        )
    }
    fn distance(&self) -> f64 {
        let d = self.mount.true_direction();
        let (alt, az) = apparent(&self.target, self.now());
        separation(d.az, d.alt, az, alt) * 3600.0
    }
}

struct Rig {
    _folder: Scratch,
    sky: Sky,
    maximum: f64,
    tracker: Arc<Tracker>,
    rates: Arc<Mutex<Vec<(f64, Axis, f64)>>>,
}

/// The crossing rig: the session holds 0.0044 degrees of play for each axis, the
/// simulator's mount the same, tilted `tilt` degrees toward 210; the model 2.24.
async fn rig(id: &str, tilt: f64) -> Rig {
    let target = targets::find(id).unwrap().clone();
    let maximum = turning_point(&target, 1, START - 32.0 * 86_400.0, true);
    let start = maximum - BEFORE_S;
    let folder = Scratch::new("tracking-crossing");
    let path = folder.0.join("session.json");
    std::fs::write(
        &path,
        r#"{"site":null,"target":null,"min_alt_deg":15,"backlash":{"az_deg":0.0044,"alt_deg":0.0044}}"#,
    )
    .unwrap();
    let session = Arc::new(Session::with_state_file(&path).unwrap());
    let clock = VirtualClock::new(start - 1.5);
    let (alt, az) = apparent(&target, start);
    let mut truth = session.model(start);
    truth.load_known_terms(tilt, TOWARD_DEG, [0.0; 2]);
    let mut model = session.model(start);
    model.load_known_terms(MODEL_TILT_DEG, TOWARD_DEG, [0.0; 2]);
    let axis = truth.inverse(az, alt, [360; 2]).unwrap();
    let model_axis = model.inverse(az, alt, [360; 2]).unwrap();
    let mount = SimMount::with_config(
        clock.clone(),
        MountConfig {
            base_tilt_deg: tilt,
            base_tilt_toward_deg: TOWARD_DEG,
            zero_points_deg: axis.map(|a| a - 0.5 + PLAY_DEG / 2.0),
            backlash_deg: PLAY_DEG,
        },
    );
    // Drive both axes at 0.5 degrees a second for one second: both gears end loaded
    // on their positive flank, and the tube is on the target.
    for axis in AXES {
        mount.rate(axis, 0.5).await;
    }
    tokio::time::sleep(Duration::from_secs(1)).await;
    mount.stop_all().await;
    tokio::time::sleep(Duration::from_millis(500)).await;
    model.load_known_terms(MODEL_TILT_DEG, TOWARD_DEG, model_axis.map(|z| z - 0.5));
    let sim = Simulator::new(DB.clone(), simulator::Site::default(), clock.clone());
    sim.connect_mount(mount.clone());
    let rates = Arc::new(Mutex::new(Vec::new()));
    let controls = NodeControls::default();
    controls.stop_frames();
    let node = NodeService::with_controls_and_mount(
        SimCamera::new(sim),
        Arc::new(NodeTime(clock.clone())),
        "test-token",
        Default::default(),
        controls,
        Some(Arc::new(Recorded {
            mount: mount.clone(),
            clock: clock.clone(),
            rates: rates.clone(),
        })),
    )
    .unwrap();
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                let routes = tonic::service::Routes::new(node.clone().into_server())
                    .add_service(
                        proto::scope_node_mount_server::ScopeNodeMountServer::with_interceptor(
                            node.clone(),
                            scope_link::TokenInterceptor::new("test-token"),
                        ),
                    )
                    .add_service(proto::scope_node_stop_server::ScopeNodeStopServer::new(
                        node,
                    ));
                memory::serve_routes_on(server, routes).await.unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    session
        .edit(
            serde_json::from_value(serde_json::json!({
                "node":{"address":"scope.local:1","token":"test-token"}
            }))
            .unwrap(),
            start,
        )
        .unwrap();
    let console = Arc::new(ConsoleClock(clock.clone()));
    let link = Arc::new(LinkManager::start(session, console.clone(), transport));
    for _ in 0..100 {
        if link.status().borrow().connected {
            break;
        }
        tokio::time::sleep(Duration::from_millis(1)).await;
    }
    assert!(link.status().borrow().connected);
    let tracker = Arc::new(Tracker::new(
        console,
        link,
        model,
        Site {
            lat_deg: 40.0,
            lon_deg: -75.0,
        },
        15.0,
    ));
    tracker.start(target.clone()).await.unwrap();
    Rig {
        _folder: folder,
        sky: Sky {
            clock,
            mount,
            target,
        },
        maximum,
        tracker,
        rates,
    }
}

/// Seconds from a sub's start (the tracker's `gap()` answering) to its middle, where
/// the sub's true error is read.
const SUB_MIDDLE_S: f64 = 2.5;
/// Seconds from a sub's middle to its end, where the next `gap()` is asked.
const SUB_END_S: f64 = 4.0;
/// Seconds from a sub's end to the moment its solve steers the tracker.
const STEER_AFTER_SUB_S: f64 = 2.5;
/// Seconds after Track's start before the first sub.
const SUBS_FROM_S: f64 = 60.0;

/// Every sub solving: from 60 s after the start, each sub starts when the tracker's
/// `gap()` answers, its middle comes 2.5 s on (the instant its true error is read, the
/// error `Tracker::steer` is stamped with) and it ends 4 s after that. That true error
/// steers the tracker 2.5 s after the sub ends, while the next sub is already under
/// way; the test adds no error of its own.
async fn subs(sky: Sky, tracker: Arc<Tracker>, start: f64) {
    while sky.now() < start + SUBS_FROM_S {
        tokio::time::sleep(STEP).await;
    }
    loop {
        tracker.gap().await;
        tokio::time::sleep(Duration::from_secs_f64(SUB_MIDDLE_S)).await;
        let (middle, e) = (sky.now(), sky.truth_error());
        tokio::time::sleep(Duration::from_secs_f64(SUB_END_S)).await;
        let tracker = tracker.clone();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_secs_f64(STEER_AFTER_SUB_S)).await;
            tracker.steer(TrackingError {
                time: middle,
                east_arcsec: e[0],
                north_arcsec: e[1],
            });
        });
    }
}

struct Outcome {
    worst: f64,
    worst_at: f64,
    state: &'static str,
    takeups: usize,
    first_down: Option<f64>,
}

/// Track from 25 min before the altitude maximum to 30 min after it. The test keeps the
/// largest distance and the take-ups over the whole span and asserts after it.
async fn cross(id: &str, tilt: f64, with_subs: bool) -> Outcome {
    let rig = rig(id, tilt).await;
    let (start, maximum) = (rig.sky.now(), rig.maximum);
    let helper = with_subs.then(|| tokio::spawn(subs(rig.sky.clone(), rig.tracker.clone(), start)));
    let mut noise = Noise(7);
    let (mut next_pointing, mut next_sample) = (start, maximum);
    let (mut worst, mut worst_at) = (0.0_f64, maximum);
    while rig.sky.now() <= maximum + AFTER_S {
        let now = rig.sky.now();
        if now >= next_pointing {
            let e = rig.sky.truth_error();
            rig.tracker
                .pointing(e[0] + noise.gaussian(), e[1] + noise.gaussian());
            next_pointing += POINTING_EVERY_S;
        }
        if now >= next_sample {
            let distance = rig.sky.distance();
            if distance > worst {
                (worst, worst_at) = (distance, now - maximum);
            }
            next_sample += SAMPLE_EVERY_S;
        }
        tokio::time::sleep(STEP).await;
    }
    if let Some(helper) = helper {
        helper.abort();
    }
    let state = rig.tracker.state().state;
    rig.tracker.stop("stopped").await;
    let log = rig.rates.lock().unwrap();
    let take_up = |rate: f64| rate == 0.5 || rate == -0.5;
    let takeups = log
        .iter()
        .filter(|(t, axis, rate)| {
            *axis == Axis::Altitude
                && take_up(*rate)
                && (maximum - WINDOW_BEFORE_S..=maximum + AFTER_S).contains(t)
        })
        .count();
    let first_down = log
        .iter()
        .find(|(_, axis, rate)| *axis == Axis::Altitude && *rate == -0.5)
        .map(|(t, ..)| t - maximum);
    println!(
        "{id} tilt {tilt} subs {with_subs}: worst {worst:.1} arcsec at {worst_at:.1} s after the \
         maximum, {takeups} altitude take-ups from -10 min to +30 min, first -0.5 at {first_down:?} s",
    );
    Outcome {
        worst,
        worst_at,
        state,
        takeups,
        first_down,
    }
}

fn holds(outcome: &Outcome, bound: f64) {
    assert!(
        outcome.worst <= bound,
        "{:.1} arcsec at {:.1} s after the maximum",
        outcome.worst,
        outcome.worst_at
    );
    assert_eq!(outcome.state, "tracking");
    assert!(
        (1..=3).contains(&outcome.takeups),
        "{} altitude take-ups",
        outcome.takeups
    );
}

// US1-S1: the tilt gap, finder camera only.
#[tokio::test(start_paused = true)]
async fn tilt_gap_finder_camera_only_m78_stays_within_20_arcsec() {
    holds(&cross("M78", TILT_GAP_DEG, false).await, 20.0);
}
#[tokio::test(start_paused = true)]
async fn tilt_gap_finder_camera_only_ngc_2359_stays_within_20_arcsec() {
    holds(&cross("NGC 2359", TILT_GAP_DEG, false).await, 20.0);
}

// US1-S2: the tilt gap, every sub solving.
#[tokio::test(start_paused = true)]
async fn tilt_gap_every_sub_m78_stays_within_20_arcsec() {
    holds(&cross("M78", TILT_GAP_DEG, true).await, 20.0);
}
#[tokio::test(start_paused = true)]
async fn tilt_gap_every_sub_ngc_2359_stays_within_20_arcsec() {
    holds(&cross("NGC 2359", TILT_GAP_DEG, true).await, 20.0);
}

// US1-S3: the take-up for the descent waits for the corrected rate.
#[tokio::test(start_paused = true)]
async fn tilt_gap_m78_turns_the_altitude_gear_over_400_s_after_the_maximum() {
    let first = cross("M78", TILT_GAP_DEG, false).await.first_down;
    assert!(first.is_some_and(|t| t > 400.0), "first -0.5 at {first:?}");
}
#[tokio::test(start_paused = true)]
async fn tilt_gap_ngc_2359_turns_the_altitude_gear_over_400_s_after_the_maximum() {
    let first = cross("NGC 2359", TILT_GAP_DEG, false).await.first_down;
    assert!(first.is_some_and(|t| t > 400.0), "first -0.5 at {first:?}");
}

// US1-S4: the plain mount, both feeds.
#[tokio::test(start_paused = true)]
async fn plain_mount_finder_camera_only_m78_stays_within_15_arcsec() {
    holds(&cross("M78", MODEL_TILT_DEG, false).await, 15.0);
}
#[tokio::test(start_paused = true)]
async fn plain_mount_finder_camera_only_ngc_2359_stays_within_15_arcsec() {
    holds(&cross("NGC 2359", MODEL_TILT_DEG, false).await, 15.0);
}
#[tokio::test(start_paused = true)]
async fn plain_mount_every_sub_m78_stays_within_15_arcsec() {
    holds(&cross("M78", MODEL_TILT_DEG, true).await, 15.0);
}
#[tokio::test(start_paused = true)]
async fn plain_mount_every_sub_ngc_2359_stays_within_15_arcsec() {
    holds(&cross("NGC 2359", MODEL_TILT_DEG, true).await, 15.0);
}

// US1-S5: the README says where Track turns a gear round.
#[test]
fn readme_says_track_turns_where_the_corrected_rate_turns() {
    let readme = include_str!("../../../README.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    let sentence = "Track turns an axis's gear round only once the pointing model's rate for that \
                    axis plus the rate Track adds to it has had the other sign at every turn for \
                    45 s, not where the model's rate alone changes sign";
    assert!(readme.contains(sentence), "README lacks: {sentence}");
}
