//! US4 oracles: the simulator's physical eyepiece, seeded Gaussian measurement
//! noise, and catalog-rendered pixels solved through finder::solve. Time is paused.
use crate::support::live as support;

use finder::{
    link::{LinkManager, Transport},
    model::{separation, Model},
    session::{Session, Site},
    solve::{self, GrayImage, SolveOptions},
    targets::{self, Target},
    tracking::Tracker,
};
use math_core::UnitVector;
use scope_link::{memory, proto};
use scope_node::{
    clock::NodeClock,
    mount::{Axis, AxisInfo, AxisState, Mount, MountFuture},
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
use support::{ConsoleClock, DB, START};

const STEP: Duration = Duration::from_millis(50);
const AXES: [Axis; 2] = [Axis::Azimuth, Axis::Altitude];
type Receipts = Arc<Mutex<Vec<(f64, Axis, f64)>>>;

struct NodeTime(VirtualClock);
impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}
#[derive(Clone)]
struct Recorded {
    mount: SimMount,
    clock: VirtualClock,
    rates: Receipts,
}
impl Mount for Recorded {
    fn axes(&self) -> [AxisInfo; 2] {
        self.mount.axes()
    }
    fn state(&self, axis: Axis) -> MountFuture<'_, AxisState> {
        self.mount.state(axis)
    }
    fn goto(&self, axis: Axis, position: i32) -> MountFuture<'_, ()> {
        self.mount.goto(axis, position)
    }
    fn rate(&self, axis: Axis, rate: f64) -> MountFuture<'_, ()> {
        Box::pin(async move {
            self.rates
                .lock()
                .unwrap()
                .push((self.clock.now(), axis, rate));
            self.mount.rate(axis, rate).await;
        })
    }
    fn stop_all(&self) -> MountFuture<'_, ()> {
        self.mount.stop_all()
    }
}

// Saemundsson (Meeus 16.4), independent of the controller's implementation.
// The simulator has geometric optics. Its physical ray is compared with the
// target's apparent ray, as in US3, for both truth and rendered measurements.
fn apparent(target: &Target, time: f64) -> (f64, f64) {
    let (alt, az) = simulator::sky::horizontal(target.vector(), simulator::Site::default(), time);
    (
        alt + 1.02 / (alt + 10.3 / (alt + 5.11)).to_radians().tan() / 60.0,
        az,
    )
}
fn equatorial(alt: f64, az: f64, time: f64) -> UnitVector {
    simulator::sky::to_j2000(
        simulator::sky::horizontal_to_date(alt, az, simulator::Site::default(), time),
        simulator::sky::julian_date(time),
    )
}
fn error(aim: UnitVector, target: UnitVector) -> [f64; 2] {
    let (ra, dec) = target.to_radec();
    let (a, d) = aim.to_radec();
    [
        (((a - ra).to_degrees() + 180.0).rem_euclid(360.0) - 180.0) * dec.cos() * 3600.0,
        (d - dec).to_degrees() * 3600.0,
    ]
}

struct Rig {
    clock: VirtualClock,
    sim: Simulator,
    mount: SimMount,
    model: Model,
    rates: Receipts,
    tracker: Tracker,
}
impl Rig {
    async fn new(rate_error: f64) -> Self {
        let clock = VirtualClock::new(START);
        let target = targets::find("M42").unwrap();
        let mut model = Model::default();
        model.load_known_terms(1.0, 130.0, [0.0; 2]);
        let (alt, az) = apparent(target, START);
        let zeros = model.inverse(az, alt, [360; 2]).unwrap();
        let mount = SimMount::with_config(
            clock.clone(),
            MountConfig {
                base_tilt_deg: 1.0,
                base_tilt_toward_deg: 130.0,
                zero_points_deg: zeros,
                backlash_deg: 0.0,
            },
        );
        mount.set_rate_error(rate_error);
        let truth = mount.truth();
        model.load_known_terms(
            truth.base_tilt_deg,
            truth.base_tilt_toward_deg,
            truth.zero_points_deg,
        );
        let sim = Simulator::new(DB.clone(), simulator::Site::default(), clock.clone());
        sim.connect_mount(mount.clone());
        let rates = Receipts::default();
        let controls = NodeControls::default();
        controls.stop_frames();
        let node = NodeService::with_controls_and_mount(
            SimCamera::new(sim.clone()),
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
        let session = Arc::new(Session::default());
        session
            .edit(
                serde_json::from_value(serde_json::json!({
                    "node":{"address":"scope.local:1","token":"test-token"}
                }))
                .unwrap(),
                START,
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
        let tracker = Tracker::new(
            console,
            link,
            model.clone(),
            Site {
                lat_deg: 40.0,
                lon_deg: -75.0,
            },
            15.0,
        );
        tracker.start(target.clone()).await.unwrap();
        Self {
            clock,
            sim,
            mount,
            model,
            rates,
            tracker,
        }
    }
    fn now(&self) -> f64 {
        self.clock.now()
    }
    async fn seconds(&self, seconds: usize) {
        for _ in 0..seconds * 20 {
            tokio::time::sleep(STEP).await;
        }
        assert_eq!(self.tracker.state().state, "tracking");
    }
    fn target_ray(&self) -> UnitVector {
        let (alt, az) = apparent(targets::find("M42").unwrap(), self.now());
        equatorial(alt, az, self.now())
    }
    fn truth_error(&self) -> [f64; 2] {
        let d = self.mount.true_direction();
        error(equatorial(d.alt, d.az, self.now()), self.target_ray())
    }
    fn true_error_arcsec(&self) -> f64 {
        let d = self.mount.true_direction();
        let (alt, az) = apparent(targets::find("M42").unwrap(), self.now());
        separation(d.az, d.alt, az, alt) * 3600.0
    }
    fn rendered_error(&self, id: u64) -> [f64; 2] {
        let optics = self.sim.optics();
        let stars = self
            .sim
            .field_stars(200.0, 1.0)
            .into_iter()
            .map(|(_, s)| s)
            .collect::<Vec<_>>();
        assert!(stars.len() >= 10, "the rendered field must contain stars");
        let pixels = simulator::render::render(&optics, &stars, 200.0, 1.0, 13, id);
        let (report, solved) = solve::solve_frame_with_frame(
            &DB,
            &GrayImage {
                pixels,
                width: optics.width as usize,
                height: optics.height as usize,
            },
            &SolveOptions {
                fov: Some(optics.fov_deg),
                ..Default::default()
            },
        );
        let solved = solved.unwrap_or_else(|| panic!("rendered solve failed: {report:?}"));
        let aim = solved.unproject(optics.eyepiece_px).unwrap();
        error(aim, self.target_ray())
    }
    fn feed_forward(&self, time: f64) -> [f64; 2] {
        let counts = self.mount.axes().map(|a| a.counts_per_revolution);
        let positions = [time, time + 1.0].map(|t| {
            let (alt, az) = apparent(targets::find("M42").unwrap(), t);
            self.model.inverse(az, alt, counts).unwrap()
        });
        [0, 1].map(|i| {
            let delta = (positions[1][i] - positions[0][i]) * 360.0 / f64::from(counts[i]);
            (if i == 0 {
                (delta + 180.0).rem_euclid(360.0) - 180.0
            } else {
                delta
            }) * 3600.0
        })
    }
    fn assert_rates(&self, since: f64, correction: [f64; 2]) {
        let rates = self.rates.lock().unwrap();
        for (i, axis) in AXES.into_iter().enumerate() {
            let axis_rates = rates
                .iter()
                .filter(|(t, a, _)| *t >= since && *a == axis)
                .collect::<Vec<_>>();
            assert!(!axis_rates.is_empty(), "connected mount must receive rates");
            for (time, _, rate) in axis_rates {
                let expected = self.feed_forward(*time)[i] + correction[i];
                assert!(
                    (rate * 3600.0 - expected).abs() <= 0.001,
                    "{axis:?}: {} vs {expected} arcsec/s",
                    rate * 3600.0
                );
            }
        }
    }
}

// Local seeded xorshift64 + Box-Muller: independent Gaussian draws, sigma 3 arcsec
// on each tangent-plane coordinate. Never draw from the simulator's private RNG.
struct Noise(u64);
impl Noise {
    fn uniform(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        ((self.0 >> 11) as f64 + 0.5) / (1_u64 << 53) as f64
    }
    fn pair(&mut self) -> [f64; 2] {
        let radius = 3.0 * (-2.0 * self.uniform().ln()).sqrt();
        let (s, c) = (std::f64::consts::TAU * self.uniform()).sin_cos();
        [radius * c, radius * s]
    }
}
#[derive(Clone, Copy)]
enum Feed {
    None,
    Noise,
    Rendered,
}
struct Run {
    errors: Vec<[f64; 2]>,
    corrected: bool,
    final_error: f64,
}
async fn run(feed: Feed, seconds: usize) -> Run {
    let rig = Rig::new(0.01).await;
    let mut noise = Noise(42);
    let mut errors = Vec::new();
    let mut corrected = false;
    for n in 0..seconds / 2 {
        let measured = match feed {
            Feed::None => None,
            Feed::Noise => {
                let truth = rig.truth_error();
                let noise = noise.pair();
                Some([truth[0] + noise[0], truth[1] + noise[1]])
            }
            Feed::Rendered => Some(rig.rendered_error(n as u64)),
        };
        if let Some([east, north]) = measured {
            rig.tracker.pointing(east, north);
            corrected |= rig
                .tracker
                .state()
                .tracking_offset
                .iter()
                .any(|v| *v != 0.0);
        }
        rig.seconds(2).await;
        errors.push(rig.truth_error());
    }
    assert!(rig.rates.lock().unwrap().len() >= seconds * 2);
    let final_error = rig.true_error_arcsec();
    rig.tracker.stop("stopped").await;
    Run {
        errors,
        corrected,
        final_error,
    }
}
fn rms(values: impl Iterator<Item = f64>) -> f64 {
    let values: Vec<_> = values.collect();
    assert!(!values.is_empty());
    (values.iter().map(|v| v * v).sum::<f64>() / values.len() as f64).sqrt()
}

#[tokio::test(start_paused = true)]
async fn one_percent_fast_mount_drifts_open_loop_and_holds_with_finder_corrections() {
    let open = run(Feed::None, 600).await;
    assert!(
        open.final_error > 60.0,
        "feed-forward drift {} arcsec",
        open.final_error
    );
    let closed = run(Feed::Noise, 600).await;
    assert!(
        closed.corrected,
        "a disconnected or inactive loop cannot pass"
    );
    let error = rms(closed.errors[60..].iter().map(|e| e[0].hypot(e[1])));
    eprintln!(
        "open-loop drift {} arcsec; closed-loop last-eight-minute RMS {error} arcsec",
        open.final_error
    );
    assert!(error <= 20.0, "last eight minutes RMS {error} arcsec");
}

#[tokio::test(start_paused = true)]
async fn errors_inside_the_dead_zone_move_no_proportional_term() {
    let rig = Rig::new(0.0).await;
    for _ in 0..60 {
        let [east, north] = rig.truth_error();
        assert!(east.hypot(north) < 1.6);
        rig.tracker.pointing(east, north);
        let corrections = correction_window(&rig).await;
        assert!(rig
            .tracker
            .state()
            .tracking_offset
            .iter()
            .all(|rate| rate.abs() <= 0.05));
        assert!(
            corrections.iter().all(|(_, rate)| rate.abs() <= 0.05),
            "{corrections:?}"
        );
    }
    rig.tracker.stop("stopped").await;
}

#[tokio::test(start_paused = true)]
async fn rendered_solves_and_noisy_truth_apply_corrections_and_agree_within_five_arcseconds() {
    let rendered = run(Feed::Rendered, 120).await;
    let noisy = run(Feed::Noise, 120).await;
    assert!(
        rendered.corrected && noisy.corrected,
        "both paths must apply corrections"
    );
    let difference = rms(rendered
        .errors
        .iter()
        .zip(&noisy.errors)
        .map(|(a, b)| (a[0] - b[0]).hypot(a[1] - b[1])));
    eprintln!("rendered/noisy true eyepiece difference {difference} arcsec RMS");
    assert!(
        difference <= 5.0,
        "true eyepiece errors differ by {difference} arcsec RMS"
    );
}

#[tokio::test(start_paused = true)]
async fn held_integral_applies_in_deadband_is_clamped_and_clears_on_stop_and_restart() {
    let rig = Rig::new(0.0).await;
    rig.tracker.pointing(0.0, 0.0);
    rig.seconds(2).await;
    rig.tracker.pointing(100.0, -50.0);
    let held = rig.tracker.state().tracking_offset;
    assert!(held.iter().any(|v| *v != 0.0));
    rig.tracker.pointing(100.0, -50.0);
    assert_eq!(
        rig.tracker.state().tracking_offset,
        held,
        "duplicate instants do not integrate twice"
    );
    rig.tracker.pointing(0.3, 0.4);
    rig.tracker.pointing(f64::NAN, 0.0);
    let since = rig.now() + 0.01;
    rig.seconds(4).await;
    assert_eq!(rig.tracker.state().tracking_offset, held);
    rig.assert_rates(since, held);
    for _ in 0..5 {
        rig.tracker.pointing(10000.0, -10000.0);
        rig.seconds(2).await;
    }
    // Five per cent of the Meeus sidereal rate, 360 deg per sidereal day.
    let limit = 0.05 * 360.985_647_366_29 * 3600.0 / 86400.0;
    for offset in rig.tracker.state().tracking_offset {
        assert!((offset.abs() - limit).abs() < 1e-9);
    }
    rig.tracker.stop("stopped").await;
    assert_eq!(rig.tracker.state().tracking_offset, [0.0; 2]);
    rig.tracker.pointing(1000.0, 1000.0);
    assert_eq!(rig.tracker.state().tracking_offset, [0.0; 2]);
    rig.tracker
        .start(targets::find("M42").unwrap().clone())
        .await
        .unwrap();
    let since = rig.now() + 0.01;
    rig.seconds(2).await;
    rig.assert_rates(since, [0.0; 2]);
    rig.tracker.stop("stopped").await;
}

#[tokio::test(start_paused = true)]
async fn solves_at_the_five_second_cadence_hold_the_design_rate_error() {
    let rig = Rig::new(0.01).await;
    let mut noise = Noise(42);
    let mut errors = Vec::new();
    for n in 0..120 {
        let truth = rig.truth_error();
        let noise = noise.pair();
        rig.tracker
            .pointing(truth[0] + noise[0], truth[1] + noise[1]);
        rig.seconds(5).await;
        if n >= 24 {
            errors.push(rig.true_error_arcsec());
        }
    }
    assert!(rig
        .tracker
        .state()
        .tracking_offset
        .iter()
        .any(|v| *v != 0.0));
    let error = rms(errors.into_iter());
    assert!(error <= 20.0, "five-second cadence RMS {error} arcsec");
    rig.tracker.stop("stopped").await;
}

#[tokio::test(start_paused = true)]
async fn pi_rotates_equatorial_error_into_axes_and_uses_the_measured_interval() {
    let rig = Rig::new(0.0).await;
    rig.tracker.pointing(0.0, 0.0);
    rig.seconds(2).await;
    let target = targets::find("M42").unwrap();
    let time = rig.now();
    let (ra, dec) = (target.ra_deg, target.dec_deg);
    // Independently differentiate the simulator's horizon transform at the
    // target, for an aim-point error of (+12, -16) arcsec. This pins rotation,
    // axis order, sign and sec(E), rather than only the resulting RMS.
    let reference = simulator::sky::horizontal(target.vector(), simulator::Site::default(), time);
    let displaced = UnitVector::from_radec(
        (ra + 12.0 / 3600.0 / dec.to_radians().cos()).to_radians(),
        (dec - 16.0 / 3600.0).to_radians(),
    );
    let measured = simulator::sky::horizontal(displaced, simulator::Site::default(), time);
    let axis_error = [
        ((measured.1 - reference.1 + 180.0).rem_euclid(360.0) - 180.0) * 3600.0,
        (measured.0 - reference.0) * 3600.0,
    ];
    rig.tracker.pointing(12.0, -16.0);
    let offset = rig.tracker.state().tracking_offset;
    for i in 0..2 {
        // The differential uses geometric E whereas PI uses apparent E.
        // At M42 here their secants differ by <0.001; allow 0.002 arcsec/s.
        assert!((offset[i] - (-0.6 * axis_error[i] / 60.0)).abs() <= 0.002);
    }
    let since = rig.now();
    rig.seconds(1).await;
    let rates = rig.rates.lock().unwrap().clone();
    for (i, axis) in AXES.into_iter().enumerate() {
        let (t, _, rate) = rates
            .iter()
            .rev()
            .find(|(t, a, _)| *t >= since && *a == axis)
            .unwrap();
        let correction = rate * 3600.0 - rig.feed_forward(*t)[i];
        assert!((correction - (-0.6 * axis_error[i] / 2.0 + offset[i])).abs() <= 0.002);
    }
    rig.tracker.stop("stopped").await;
}

// 074 US2 windows exclude the ticks at both pointing instants: t + 0.01 through
// t + 1.99 s. Corrections are the node's received rates minus this rig's own
// simulator/model feed-forward, in axis arcseconds per second.
async fn correction_window(rig: &Rig) -> Vec<(usize, f64)> {
    let since = rig.now() + 0.01;
    tokio::time::sleep(Duration::from_secs_f64(1.99)).await;
    let until = rig.now();
    let corrections = {
        let rates = rig.rates.lock().unwrap();
        let mut corrections = Vec::new();
        for (i, axis) in AXES.into_iter().enumerate() {
            let received: Vec<_> = rates
                .iter()
                .filter(|(t, a, _)| *t >= since && *t <= until && *a == axis)
                .collect();
            assert!(!received.is_empty(), "no rate for {axis:?} in the window");
            corrections.extend(
                received
                    .into_iter()
                    .map(|(t, _, rate)| (i, rate * 3600.0 - rig.feed_forward(*t)[i])),
            );
        }
        corrections
    };
    tokio::time::sleep(Duration::from_secs_f64(0.01)).await;
    corrections
}

// S1 oracle: twenty successive distances of 2″ give 2 / (2 sqrt(ln 2));
// default multiple 3. Numerical tolerance 1e-6″, corrections at most 0.05″/s.
#[tokio::test(start_paused = true)]
async fn alternating_one_arcsecond_measures_noise_without_proportional_corrections() {
    let rig = Rig::new(0.0).await;
    for n in 0..21 {
        rig.tracker
            .pointing(if n % 2 == 0 { 1.0 } else { -1.0 }, 0.0);
        let corrections = correction_window(&rig).await;
        if n > 0 {
            assert!(
                corrections.iter().all(|(_, rate)| rate.abs() <= 0.05),
                "{corrections:?}"
            );
        }
    }
    let state = rig.tracker.state();
    assert!((state.noise_arcsec.unwrap() - 1.2011224).abs() <= 1e-6);
    assert!((state.dead_zone_arcsec - 3.6033672).abs() <= 1e-6);
    rig.tracker.stop("stopped").await;
}

// S2 oracle: 0.4 / (2 sqrt(ln 2)), bounded below by two simulator counts:
// 2 * 1,296,000 / 1,620,000 = 1.6″ (tolerance 1e-9″).
#[tokio::test(start_paused = true)]
async fn small_noise_keeps_the_two_count_floor() {
    let rig = Rig::new(0.0).await;
    for n in 0..21 {
        rig.tracker
            .pointing(if n % 2 == 0 { 0.2 } else { -0.2 }, 0.0);
        rig.seconds(2).await;
    }
    let state = rig.tracker.state();
    assert!((state.noise_arcsec.unwrap() - 0.2402245).abs() <= 1e-6);
    assert!((state.dead_zone_arcsec - 1.6).abs() <= 1e-9);
    rig.tracker.stop("stopped").await;
}

// S3 oracle: independently differentiate the simulator's horizon transform
// for (1, 0) east/north, then accumulate -0.6/60 nine times. Geometric versus
// apparent elevation permits 0.002″/s, also for each received correction.
#[tokio::test(start_paused = true)]
async fn rate_learns_from_every_measured_interval_inside_the_dead_zone() {
    let rig = Rig::new(0.0).await;
    for n in 0..10 {
        rig.tracker.pointing(1.0, 0.0);
        let offset = rig.tracker.state().tracking_offset;
        let corrections = correction_window(&rig).await;
        if n > 0 {
            for (i, rate) in corrections {
                assert!(
                    (rate - offset[i]).abs() <= 0.002,
                    "axis {i}: {rate} vs {offset:?}"
                );
            }
        }
    }
    let target = targets::find("M42").unwrap();
    let displaced = UnitVector::from_radec(
        (target.ra_deg + 1.0 / 3600.0 / target.dec_deg.to_radians().cos()).to_radians(),
        target.dec_deg.to_radians(),
    );
    let site = simulator::Site::default();
    let reference = simulator::sky::horizontal(target.vector(), site, rig.now());
    let measured = simulator::sky::horizontal(displaced, site, rig.now());
    let axis_error = [
        ((measured.1 - reference.1 + 180.0).rem_euclid(360.0) - 180.0) * 3600.0,
        (measured.0 - reference.0) * 3600.0,
    ];
    for (i, axis_error) in axis_error.into_iter().enumerate() {
        assert!(
            (rig.tracker.state().tracking_offset[i] - (-0.6 / 60.0 * 9.0 * axis_error)).abs()
                <= 0.002
        );
    }
    rig.tracker.stop("stopped").await;
}

// S4: after the 2″ pair median, 2.5″ is inside and 4″ outside the 3.6″
// dead zone. Compare the window's azimuth corrections with the offset read
// immediately after that pointing: <=0.05 inside, at least one >0.1″/s outside.
#[tokio::test(start_paused = true)]
async fn measured_dead_zone_separates_proportional_correction_from_learning() {
    let rig = Rig::new(0.0).await;
    for n in 0..21 {
        rig.tracker
            .pointing(if n % 2 == 0 { 1.0 } else { -1.0 }, 0.0);
        rig.seconds(2).await;
    }
    assert!((rig.tracker.state().dead_zone_arcsec - 3.6033672).abs() <= 1e-6);
    rig.tracker.pointing(2.5, 0.0);
    let offset = rig.tracker.state().tracking_offset[0];
    let inside = correction_window(&rig).await;
    assert!(inside
        .iter()
        .filter(|(i, _)| *i == 0)
        .all(|(_, rate)| (rate - offset).abs() <= 0.05));
    rig.tracker.pointing(4.0, 0.0);
    let offset = rig.tracker.state().tracking_offset[0];
    let outside = correction_window(&rig).await;
    assert!(outside
        .iter()
        .any(|(i, rate)| *i == 0 && (rate - offset).abs() > 0.1));
    rig.tracker.stop("stopped").await;
}

// S5: 12 s gaps supply no eligible pairs. A follow forgets the measured
// 2 s pairs too; both read no noise and the 1.6″ floor within 1e-9″.
#[tokio::test(start_paused = true)]
async fn long_gaps_and_follow_leave_no_noise_pairs() {
    let rig = Rig::new(0.0).await;
    for n in 0..8 {
        rig.tracker
            .pointing(if n % 2 == 0 { 1.0 } else { -1.0 }, 0.0);
        rig.seconds(12).await;
    }
    assert_eq!(rig.tracker.state().noise_arcsec, None);
    assert!((rig.tracker.state().dead_zone_arcsec - 1.6).abs() <= 1e-9);
    for n in 0..21 {
        rig.tracker
            .pointing(if n % 2 == 0 { 1.0 } else { -1.0 }, 0.0);
        rig.seconds(2).await;
    }
    assert!(rig.tracker.state().noise_arcsec.is_some());
    let target = targets::find("M42").unwrap();
    rig.tracker.follow(target.ra_deg, target.dec_deg).unwrap();
    assert_eq!(rig.tracker.state().noise_arcsec, None);
    assert!((rig.tracker.state().dead_zone_arcsec - 1.6).abs() <= 1e-9);
    rig.tracker.stop("stopped").await;
}

// 074 US3: axis error comes from the simulator's horizon transform, independent
// of Track's rotation. As in pi_rotates above, geometric/apparent secants allow
// 0.002″/s when testing the small-error rate law.
fn trim_axis_error(rig: &Rig, east: f64, north: f64) -> [f64; 2] {
    let target = targets::find("M42").unwrap();
    let displaced = UnitVector::from_radec(
        (target.ra_deg + east / 3600.0 / target.dec_deg.to_radians().cos()).to_radians(),
        (target.dec_deg + north / 3600.0).to_radians(),
    );
    let site = simulator::Site::default();
    let reference = simulator::sky::horizontal(target.vector(), site, rig.now());
    let measured = simulator::sky::horizontal(displaced, site, rig.now());
    [
        ((measured.1 - reference.1 + 180.0).rem_euclid(360.0) - 180.0) * 3600.0,
        (measured.0 - reference.0) * 3600.0,
    ]
}

// Every correction is a pair of received axis rates minus the rig's independent
// feed-forward, in ″/s. Require both axes and at least one tick in the window.
fn trim_corrections(rig: &Rig, since: f64, until: f64) -> Vec<(f64, [f64; 2])> {
    let rates = rig.rates.lock().unwrap();
    let axes = AXES.map(|axis| {
        rates
            .iter()
            .filter(|(t, a, _)| *t >= since && *t <= until && *a == axis)
            .collect::<Vec<_>>()
    });
    assert!(!axes[0].is_empty(), "no rates in the correction window");
    assert_eq!(axes[0].len(), axes[1].len(), "both axes must receive rates");
    axes[0]
        .iter()
        .zip(&axes[1])
        .map(|(az, alt)| {
            assert!((az.0 - alt.0).abs() < 0.001, "axis ticks must pair");
            let base = rig.feed_forward(az.0);
            (az.0, [az.2 * 3600.0 - base[0], alt.2 * 3600.0 - base[1]])
        })
        .collect()
}

fn trim_on_sky(time: f64, axes: [f64; 2]) -> [f64; 2] {
    let elevation = apparent(targets::find("M42").unwrap(), time).0.to_radians();
    [axes[0] * elevation.cos(), axes[1]]
}

// US3-S1: the window is t + 0.01 through t + 1.99 s (correction_window).
// Every axis correction is -0.1 times the independent axis error plus the
// offset read immediately after the pointing, within 0.002″/s.
#[tokio::test(start_paused = true)]
async fn trim_removes_a_tenth_of_the_error_each_second() {
    let rig = Rig::new(0.0).await;
    rig.tracker.pointing(0.0, 0.0);
    rig.seconds(2).await;
    let axis_error = trim_axis_error(&rig, 12.0, -16.0);
    rig.tracker.pointing(12.0, -16.0);
    let offset = rig.tracker.state().tracking_offset;
    for (i, correction) in correction_window(&rig).await {
        let expected = -0.1 * axis_error[i] + offset[i];
        assert!(
            (correction - expected).abs() <= 0.002,
            "axis {i}: {correction} vs {expected}″/s"
        );
    }
    rig.tracker.stop("stopped").await;
}

// US3-S2: after initial settling, one zero pointing holds the place. In the
// t + 0.01 to t + 1.99 s window after (600, 0), every proportional vector
// (correction less offset) is 10.0″/s on the sky within 0.01 and opposes error.
#[tokio::test(start_paused = true)]
async fn trim_caps_the_whole_sky_vector_against_the_error() {
    let rig = Rig::new(0.0).await;
    rig.seconds(3).await;
    assert!(rig.tracker.steady());
    rig.tracker.pointing(0.0, 0.0);
    rig.seconds(2).await;
    let axis_error = trim_axis_error(&rig, 600.0, 0.0);
    let at = rig.now();
    rig.tracker.pointing(600.0, 0.0);
    let offset = rig.tracker.state().tracking_offset;
    correction_window(&rig).await;
    let error = trim_on_sky(at, axis_error);
    for (_, correction) in trim_corrections(&rig, at + 0.01, at + 1.99) {
        let sky = trim_on_sky(at, [correction[0] - offset[0], correction[1] - offset[1]]);
        assert!((sky[0].hypot(sky[1]) - 10.0).abs() <= 0.01, "{sky:?}");
        assert!(
            sky[0] * error[0] + sky[1] * error[1] < 0.0,
            "{sky:?} vs {error:?}"
        );
    }
    rig.tracker.stop("stopped").await;
}

// Simulator truth, read each second, with the existing independent seed-42
// Gaussian noise handed over at the requested cadence, for the whole run.
async fn trim_noisy_run(cadence: usize, seconds: usize) -> (Rig, Vec<f64>) {
    let rig = Rig::new(0.01).await;
    let mut noise = Noise(42);
    let mut errors = Vec::new();
    for n in 0..seconds {
        if n % cadence == 0 {
            let truth = rig.truth_error();
            let noise = noise.pair();
            rig.tracker
                .pointing(truth[0] + noise[0], truth[1] + noise[1]);
        }
        rig.seconds(1).await;
        errors.push(rig.true_error_arcsec());
    }
    (rig, errors)
}

// US3-S3: 600 s, 1 % fast, solved every 2 s. The simulator's last eight
// minutes of true errors have RMS <=20″. Every recorded correction, including
// its learned offset, is <=11.1″/s on the sky (10 plus the two 5 % axis limits).
#[tokio::test(start_paused = true)]
async fn trim_holds_a_fast_mount_with_bounded_rates_at_two_second_cadence() {
    let (rig, errors) = trim_noisy_run(2, 600).await;
    let error = rms(errors[120..].iter().copied());
    assert!(error <= 20.0, "last eight minutes RMS {error}″");
    for (time, correction) in trim_corrections(&rig, START, rig.now()) {
        let sky = trim_on_sky(time, correction);
        assert!(sky[0].hypot(sky[1]) <= 11.1, "{sky:?}″/s at {time}");
    }
    rig.tracker.stop("stopped").await;
}

// US3-S4: an 8 s interval must not hold a proportional rate beyond 6 s.
// In the window t + 6.01 through t + 7.99 s, every correction equals the
// offset read just after (12, -16), within 0.002″/s on each axis.
#[tokio::test(start_paused = true)]
async fn trim_expires_after_six_seconds_without_another_pointing() {
    let rig = Rig::new(0.0).await;
    rig.tracker.pointing(0.0, 0.0);
    rig.seconds(8).await;
    rig.tracker.pointing(12.0, -16.0);
    let offset = rig.tracker.state().tracking_offset;
    rig.seconds(6).await;
    for (i, correction) in correction_window(&rig).await {
        assert!(
            (correction - offset[i]).abs() <= 0.002,
            "axis {i}: {correction} vs {}″/s",
            offset[i]
        );
    }
    rig.tracker.stop("stopped").await;
}

// US3-S5: same independent noisy truth, 1 % fast for 1200 s, solved every
// 30 s. The true error's last ten minutes have RMS <=20″.
#[tokio::test(start_paused = true)]
async fn trim_holds_a_fast_mount_with_thirty_seconds_between_pointings() {
    let (rig, errors) = trim_noisy_run(30, 1200).await;
    let error = rms(errors[600..].iter().copied());
    assert!(error <= 20.0, "last ten minutes RMS {error}″");
    assert!(rig.rates.lock().unwrap().len() >= 2400);
    rig.tracker.stop("stopped").await;
}
