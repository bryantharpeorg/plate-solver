//! 060 US3-S2–S4: frame-time readers. Oracles: simulator optics/solves,
//! Astronomy Engine 2.1.19's literal Venus places, and 036's tracking_error.
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

use finder::{
    imaging::{
        self,
        run::{console, Centre, RunTarget},
        solver::{HintSource, ImagingSolve, Region, SolveFrame},
        steering::{
            tracking_error, ExposureAsk, GapFuture, Steered, Steering, Stepped, TrackingError,
        },
    },
    model::separation,
    samples::Samples,
    session::{FixedClock, Session},
    targets, AppState,
};
use scope_link::memory;
use serde_json::json;
use simulator::{mount::SimMount, SimNode, Simulator, Site, VirtualClock};

use crate::support::{goto::Stars, live, tracker, Scratch};

const VENUS_HOUR: f64 = 1_855_476_000.0;
const VENUS: (f64, f64) = (169.94273, 5.63197);
const VENUS_1800: (f64, f64) = (169.966152, 5.622949);

fn arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    separation(a.0, a.1, b.0, b.1) * 3600.0
}

fn run_target() -> RunTarget {
    RunTarget {
        id: "Venus".into(),
        name: "Venus".into(),
        ra_deg: VENUS.0,
        dec_deg: VENUS.1,
    }
}

struct ImagingRig {
    state: AppState,
    sim: Simulator,
    _scratch: Scratch,
}

impl ImagingRig {
    async fn ready() -> Self {
        let scratch = Scratch::new("planet-readers");
        let sim = Simulator::new(
            live::DB.clone(),
            Site::default(),
            VirtualClock::new(VENUS_HOUR + 3600.0),
        );
        sim.connect_mount(SimMount::new(sim.clock().clone()));
        sim.push_to(30.0, 120.0);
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
        let session = Session::default();
        session
            .edit(
                serde_json::from_value(json!({
                    "node": {"address": "scope.local:1", "token": "test-token"},
                    "site": {"lat_deg": 40, "lon_deg": -75}, "target": "Venus"
                }))
                .unwrap(),
                sim.clock().now(),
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
        for _ in 0..1000 {
            if state.imaging().unwrap().view().state == "ready"
                && state
                    .session()
                    .snapshot(sim.clock().now())
                    .pointing
                    .is_some()
            {
                return Self {
                    state,
                    sim,
                    _scratch: scratch,
                };
            }
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        panic!("the imaging rig never became ready");
    }

    async fn taken_and_solved(&self, target: &RunTarget) -> Centre {
        let camera = console::camera(&self.state);
        camera.hold().unwrap();
        let frame = camera.take().await.unwrap();
        let result = console::solver(&self.state).solve(&frame, target).await;
        camera.release();
        result.unwrap()
    }
}

#[tokio::test(start_paused = true)]
async fn centring_reads_venus_at_the_frames_mid_exposure() {
    let rig = ImagingRig::ready().await;
    let venus = targets::find("Venus").unwrap();
    let (ra, dec) = venus.place(rig.sim.clock().now());
    rig.sim.point_eyepiece_at(ra, dec);
    // Take at once: an untracked mount drifts if paused time elapses here.
    let target = run_target();
    let answer = rig.taken_and_solved(&target).await;
    let view = rig.state.imaging().unwrap().view();
    let frame = view.frame.unwrap();
    let solve = view.solve.unwrap();
    assert_eq!(solve.state, "solved");
    assert_eq!(frame.id, solve.frame_id);
    let mid = frame.start.unwrap() + frame.exposure_ms / 2000.0;
    let centre = (solve.ra_deg.unwrap(), solve.dec_deg.unwrap());
    let expected = arcsec(centre, venus.place(mid));
    assert!(
        (answer.offset_arcsec - expected).abs() < 1.0,
        "offset {} vs frame-time separation {expected} arcsec",
        answer.offset_arcsec
    );
    // The simulator's independent solve must be close to Venus then, far from
    // the RunTarget's hour-old place; Target::place alone is not the oracle.
    assert!(answer.offset_arcsec < 60.0, "{answer:?}");
    assert!(expected < 60.0, "solve offset {expected} arcsec");
    assert!(arcsec(centre, (target.ra_deg, target.dec_deg)) > 120.0);
    assert_eq!((target.ra_deg, target.dec_deg), VENUS);
}

#[tokio::test(start_paused = true)]
async fn last_solve_hint_survives_the_selected_planets_motion() {
    let rig = ImagingRig::ready().await;
    let target = run_target();
    rig.taken_and_solved(&target).await;
    let first = rig.state.imaging().unwrap().view().solve.unwrap();
    assert_eq!(first.state, "solved");
    assert_eq!(first.hint.source, HintSource::Pointing);
    rig.sim.stop_frames();
    tokio::time::sleep(Duration::from_secs(120)).await;
    rig.taken_and_solved(&target).await;
    let second = rig.state.imaging().unwrap().view().solve.unwrap();
    assert_eq!(second.state, "solved");
    assert_ne!(second.frame_id, first.frame_id);
    assert_eq!(second.hint.source, HintSource::LastSolve);
    assert_eq!(
        second.hint.position,
        Some((first.ra_deg.unwrap(), first.dec_deg.unwrap()))
    );
}

#[derive(Default)]
struct MovingTracker {
    asked: Mutex<Vec<f64>>,
}

impl MovingTracker {
    // A test-defined motion of 0.1 arcsecond east per second.
    fn place(time: f64) -> (f64, f64) {
        (
            VENUS.0 + (time - VENUS_HOUR) * 0.1 / (3600.0 * VENUS.1.to_radians().cos()),
            VENUS.1,
        )
    }
}

impl Steered for MovingTracker {
    fn target(&self) -> Option<(f64, f64)> {
        Some(VENUS)
    }
    fn target_at(&self, time: f64) -> Option<(f64, f64)> {
        self.asked.lock().unwrap().push(time);
        Some(Self::place(time))
    }
    fn steer(&self, _error: TrackingError) {}
    fn gap(&self) -> GapFuture {
        Box::pin(async { Stepped::default() })
    }
    fn release(&self) {}
    fn steered_by_subs(&self) -> bool {
        true
    }
}

#[tokio::test(start_paused = true)]
async fn steering_reads_the_subs_moment_and_track_exposes_that_place() {
    let start = VENUS_HOUR + 600.0;
    let mid = start + 2.5;
    let source = Arc::new(MovingTracker::default());
    let steering = Steering::new(Arc::new(FixedClock(start)));
    steering.set_source(Arc::new({
        let source = source.clone();
        move || Some(source.clone())
    }));
    let roi = Region {
        x: 0,
        y: 0,
        width: 1236,
        height: 822,
    };
    let go = steering
        .before_exposure(ExposureAsk {
            wanted_s: 5.0,
            shortest_s: 0.001,
            sensor: (1236, 822),
            roi,
            binning: 1,
        })
        .await;
    assert_eq!(go.exposure_s, 5.0);
    let frame = SolveFrame {
        path: "unused.fits".into(),
        width: 1236,
        height: 822,
        bits: 16,
        bayer: None,
        binning: 1,
        roi,
        start,
        exposure_s: 5.0,
    };
    let place = MovingTracker::place(mid);
    let solve = ImagingSolve::from_cd(
        place.0 + 0.002,
        place.1 - 0.001,
        [[-1.5e-4, 0.0], [0.0, -1.5e-4]],
        1236,
        822,
    );
    let expected = tracking_error(&solve, (618.0, 411.0), place, mid).unwrap();
    steering.accepted(&frame, &solve);
    assert_eq!(*source.asked.lock().unwrap(), [mid]);
    let last = steering.view().unwrap().last.unwrap();
    assert_eq!(last.time, mid);
    assert!((last.east_arcsec - expected.east_arcsec).abs() < 0.001);
    assert!((last.north_arcsec - expected.north_arcsec).abs() < 0.001);

    let rig = tracker::Rig::new(
        VENUS_HOUR,
        targets::find("Venus").unwrap().at(VENUS_HOUR),
        Session::default(),
    )
    .await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let future = Steered::target_at(&rig.tracker, VENUS_HOUR + 1800.0).unwrap();
    let now = rig.tracker.target().unwrap();
    assert!(arcsec(future, VENUS_1800) < 30.0, "future {future:?}");
    assert!(arcsec(now, VENUS_1800) > 60.0, "now {now:?}");
    rig.tracker.stop("test ended").await;
    assert_eq!(Steered::target_at(&rig.tracker, mid), None);
}
