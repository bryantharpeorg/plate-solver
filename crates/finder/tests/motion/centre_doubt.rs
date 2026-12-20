//! US2-S1–S11 (093): a run does not step on an aim it doubts. Oracles: the simulator's
//! imaging truth and M42's catalogue place (arcsecond bounds below), the session's
//! `model.epoch` and `track.push` as read, the relation's own `set_aside` count in the
//! imaging view, the script's call log, 041's words and the README's text. Time is
//! injected and paused.
use std::{
    path::Path,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    },
    time::Duration,
};

use finder::{
    imaging::run::{
        script::Script, By, Centre, Failure, MountState, MountSteps, Reading, RunRequest,
        RunTarget, Runner, StepFuture,
    },
    session::FixedClock,
};
use serde_json::{json, Value};
use simulator::Optics;

use super::centre::{m42, Rig, FINDER_ARCSEC_PER_PX};

const RUN: &str = "/api/imaging/run";
const TRACK: &str = "/api/track";
const ENDED: &str =
    "Ended: M42 is 10.0′ from the sensor's centre and no new aim point could be measured.";

/// Move the simulator's eyepiece pixel `size` arcseconds along `angle` degrees in the
/// finder camera's frame, leaving the telescope where it is.
fn move_eyepiece(rig: &Rig, size: f64, angle: f64) {
    let optics = rig.sim.optics();
    let (x, y) = optics.eyepiece_px;
    let angle = angle.to_radians();
    rig.sim.set_optics(Optics {
        eyepiece_px: (
            x + size * angle.cos() / FINDER_ARCSEC_PER_PX,
            y + size * angle.sin() / FINDER_ARCSEC_PER_PX,
        ),
        ..optics
    });
}

/// Leave the finder camera where it is and the mount's true direction on the moved
/// eyepiece pixel, so that the finder camera's frame does not jump, and read as a push,
/// when Track next moves the mount.
fn settle_mount(rig: &Rig) {
    rig.sim.push_by(0.0, 0.0);
}

/// Hold Track on with the aim point 60″ from the eyepiece pixel, so that the first
/// reading moves it, then let three imaging solves 3 s apart measure it.
async fn measured_aim(rig: &Rig) {
    let (x, y) = rig.sim.optics().eyepiece_px;
    let angle = 30.0_f64.to_radians();
    rig.state
        .session()
        .set_aim(
            Some(finder::session::Aim {
                x: x + 60.0 * angle.cos() / FINDER_ARCSEC_PER_PX,
                y: y + 60.0 * angle.sin() / FINDER_ARCSEC_PER_PX,
            }),
            rig.now(),
        )
        .unwrap();
    rig.track_on().await;
    rig.sleep(30.0).await;
    for _ in 0..3 {
        rig.solve().await;
        rig.sleep(3.0).await;
    }
    rig.sleep(20.0).await;
}

async fn track_off(rig: &Rig) {
    rig.call("POST", TRACK, json!({"on": false})).await;
    rig.sleep(2.0).await;
}

/// A doubted aim of `size`″ at `angle`°: the relation measured the aim point, then, with
/// Track off, the telescope moved 2° and the eyepiece pixel moved. Answers the session's
/// `model.epoch` read just before Track was turned off.
async fn doubted(rig: &Rig, size: f64, angle: f64) -> u64 {
    measured_aim(rig).await;
    let epoch = rig.get("/api/session").await["model"]["epoch"]
        .as_u64()
        .unwrap();
    track_off(rig).await;
    rig.sim.push_by(0.0, 2.0);
    move_eyepiece(rig, size, angle);
    rig.sleep(3.0).await;
    epoch
}

/// What a run's first minutes looked like from the session and the imaging view.
struct Watched {
    run: Value,
    elapsed: f64,
    /// The first session read that held `track.push`.
    pushed: Option<Value>,
    /// The relation's `set_aside` count, each change in the order it was read.
    asides: Vec<u64>,
    epoch: u64,
}

/// Post the run, then read the session and the imaging view every 0.1 s until the run
/// reads `stacking` or `ended`, or `limit` seconds have passed.
async fn watch(rig: &Rig, limit: f64) -> Watched {
    rig.call("POST", RUN, json!({})).await;
    let posted = rig.now();
    let mut pushed = None;
    let mut asides = Vec::new();
    loop {
        let session = rig.get("/api/session").await;
        let imaging = rig.get("/api/imaging").await;
        if !session["track"]["push"].is_null() {
            pushed.get_or_insert(session.clone());
        }
        if let Some(n) = imaging["relation"]["set_aside"].as_u64() {
            if asides.last() != Some(&n) {
                asides.push(n);
            }
        }
        let elapsed = rig.now() - posted;
        if matches!(imaging["run"]["state"].as_str(), Some("stacking" | "ended")) || elapsed > limit
        {
            return Watched {
                run: imaging["run"].clone(),
                elapsed,
                pushed,
                asides,
                epoch: session["model"]["epoch"].as_u64().unwrap(),
            };
        }
        rig.sleep(0.1).await;
    }
}

fn assert_stacked(watched: &Watched, limit: f64) {
    let Watched { run, elapsed, .. } = watched;
    assert_eq!(run["state"], "stacking", "after {elapsed} s: {run}");
    assert!(
        *elapsed <= limit,
        "stacking took {elapsed} s, over {limit} s: {run}"
    );
    assert!(
        watched.pushed.is_none(),
        "a read held track.push: {:?}",
        watched.pushed
    );
}

// S1: the run waits on its own set-aside readings, makes no step and reads no push.
async fn doubted_run_stacks(size: f64, angle: f64) {
    let rig = Rig::new(17.0).await;
    let epoch = doubted(&rig, size, angle).await;
    let watched = watch(&rig, 120.0).await;
    assert_stacked(&watched, 120.0);
    let first = |n| watched.asides.iter().position(|&seen| seen == n);
    assert!(
        matches!((first(1), first(2)), (Some(one), Some(two)) if one < two),
        "set_aside read {:?} before stacking",
        watched.asides
    );
    assert!(
        watched.epoch <= epoch + 1,
        "model epoch {} after {epoch}",
        watched.epoch
    );
}

#[tokio::test(start_paused = true)]
async fn a_doubted_aim_of_360_at_30_stacks_without_a_push() {
    doubted_run_stacks(360.0, 30.0).await;
}

#[tokio::test(start_paused = true)]
async fn a_doubted_aim_of_614_at_30_stacks_without_a_push() {
    doubted_run_stacks(614.0, 30.0).await;
}

#[tokio::test(start_paused = true)]
async fn a_doubted_aim_of_900_at_200_stacks_without_a_push() {
    doubted_run_stacks(900.0, 200.0).await;
}

/// S2 and S3: a minute after stacking the run still stacks, on M42.
async fn stays_on_target(size: f64, angle: f64) {
    let rig = Rig::new(17.0).await;
    doubted(&rig, size, angle).await;
    let watched = watch(&rig, 120.0).await;
    assert_stacked(&watched, 120.0);
    rig.sleep(60.0).await;
    let run = rig.get("/api/imaging").await["run"].clone();
    assert_eq!(run["state"], "stacking", "{run}");
    assert!(rig.off(m42()) <= 20.0, "{} off M42", rig.off(m42()));
}

#[tokio::test(start_paused = true)]
async fn a_doubted_aim_of_614_leaves_the_run_on_m42_a_minute_later() {
    stays_on_target(614.0, 30.0).await;
}

#[tokio::test(start_paused = true)]
async fn a_doubted_aim_under_the_push_threshold_leaves_the_run_on_m42() {
    stays_on_target(200.0, 30.0).await;
}

// S4: slow finder camera frames cost the run solves, not its stacking.
#[tokio::test(start_paused = true)]
async fn slow_finder_frames_with_a_doubted_aim_still_stack() {
    let rig = Rig::new(17.0).await;
    doubted(&rig, 614.0, 30.0).await;
    rig.sim.set_frame_interval(Duration::from_secs(2));
    rig.sleep(3.0).await;
    let watched = watch(&rig, 180.0).await;
    assert_stacked(&watched, 180.0);
}

// S5: a real push while stacking still ends the run.
#[tokio::test(start_paused = true)]
async fn a_real_push_while_stacking_still_ends_the_run_pushed_away() {
    let rig = Rig::new(17.0).await;
    doubted(&rig, 0.0, 30.0).await;
    let watched = watch(&rig, 120.0).await;
    assert_stacked(&watched, 120.0);
    rig.sleep(15.0).await;
    rig.sim.push_by(0.0, -420.0 / 3600.0);
    let pushed = rig.now();
    let run = loop {
        let run = rig.get("/api/imaging").await["run"].clone();
        if run["state"] == "ended" || rig.now() - pushed > 10.0 {
            break run;
        }
        rig.sleep(0.1).await;
    };
    assert_eq!(run["state"], "ended", "{run}");
    assert_eq!(run["ended"]["reason"], "pushed_away", "{run}");
}

/// The mount part of a scripted run: counts its `centre` calls and answers `Ok(true)`,
/// passing every other call to the script's mount part.
struct CountingMount {
    mount: Arc<dyn MountSteps>,
    calls: AtomicUsize,
}

impl MountSteps for CountingMount {
    fn target(&self) -> Result<RunTarget, String> {
        self.mount.target()
    }

    fn point(&self, by: By) -> StepFuture<'_, Result<(), String>> {
        self.mount.point(by)
    }

    fn state(&self) -> MountState {
        self.mount.state()
    }

    fn repoint(&self) -> StepFuture<'_, Result<(), Failure>> {
        self.mount.repoint()
    }

    fn stop(&self) -> StepFuture<'_, ()> {
        self.mount.stop()
    }

    fn track_on(&self) -> bool {
        self.mount.track_on()
    }

    fn steady_between(&self, start: f64, end: f64) -> bool {
        self.mount.steady_between(start, end)
    }

    fn centre(&self) -> StepFuture<'_, Result<bool, Failure>> {
        Box::pin(async move {
            self.calls.fetch_add(1, Ordering::SeqCst);
            Ok(true)
        })
    }
}

fn solve(offset_arcsec: f64, reading: Reading) -> Result<Centre, Failure> {
    Ok(Centre {
        offset_arcsec,
        tolerance_arcsec: 90.0,
        near_arcsec: 450.0,
        aim_moved: false,
        reading,
    })
}

/// A scripted run with these solves queued, started and read until it reads `target`.
async fn scripted(
    solves: &[(f64, Reading)],
    target: &str,
) -> (
    Arc<Script>,
    Arc<CountingMount>,
    finder::imaging::run::RunView,
) {
    let script = Script::new();
    for &(offset, reading) in solves {
        script.push_solve(solve(offset, reading));
    }
    let mut steps = script.steps();
    let mount = Arc::new(CountingMount {
        mount: steps.mount,
        calls: AtomicUsize::new(0),
    });
    steps.mount = mount.clone();
    let runner = Runner::new(steps, Arc::new(FixedClock(1768528800.0)));
    runner.start(RunRequest::default(), By::Page).await.unwrap();
    for _ in 0..60 {
        tokio::time::sleep(Duration::from_secs(1)).await;
        let view = runner.view().unwrap();
        if view.state == target {
            return (script, mount, view);
        }
    }
    panic!("the run never read {target}: {:?}", runner.view());
}

fn count(script: &Script, prefix: &str) -> usize {
    script
        .calls()
        .iter()
        .filter(|call| call.starts_with(prefix))
        .count()
}

/// S6 to S8: the run gives up with no step after `solves` solves.
async fn gives_up_without_a_step(readings: &[Reading]) {
    let solves: Vec<_> = readings.iter().map(|&reading| (600.0, reading)).collect();
    let (script, mount, view) = scripted(&solves, "ended").await;
    assert_eq!(mount.calls.load(Ordering::SeqCst), 0);
    assert_eq!(count(&script, "solver.solve"), readings.len());
    assert_eq!(view.message, ENDED);
}

#[tokio::test(start_paused = true)]
async fn four_set_aside_solves_end_the_run_with_no_step() {
    gives_up_without_a_step(&[Reading::SetAside; 4]).await;
}

#[tokio::test(start_paused = true)]
async fn solves_without_a_reading_between_set_aside_ones_do_not_reset_the_idle_count() {
    use Reading::{None, SetAside};
    gives_up_without_a_step(&[SetAside, None, SetAside, None, SetAside, None, SetAside]).await;
}

#[tokio::test(start_paused = true)]
async fn four_solves_without_a_reading_after_a_set_aside_one_end_the_run_with_no_step() {
    use Reading::{None, SetAside};
    gives_up_without_a_step(&[SetAside, None, None, None, None]).await;
}

// S9: a held reading clears the doubt, and the run steps once as 057 has it.
#[tokio::test(start_paused = true)]
async fn a_held_reading_clears_the_doubt_and_the_run_steps_once() {
    let (_, mount, view) = scripted(
        &[
            (300.0, Reading::SetAside),
            (300.0, Reading::Held),
            (0.0, Reading::Held),
        ],
        "stacking",
    )
    .await;
    assert_eq!(mount.calls.load(Ordering::SeqCst), 1);
    assert_eq!(view.centring.as_ref().unwrap().tries, 1);
}

// S10: the README says it, whatever its line breaks.
#[test]
fn the_readme_says_the_run_waits_on_a_doubted_aim() {
    let readme = std::fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
        .expect("the finder's README must be readable");
    let readme = readme.split_whitespace().collect::<Vec<_>>().join(" ");
    for phrase in [
        "After the relation sets aside one of the run's own aim readings, the run makes no step",
        "four solves in a row that give the relation an aim reading and measure no new aim point, or four in a row that give it none",
    ] {
        assert!(readme.contains(phrase), "the README lacks: {phrase}");
    }
}

// S11: a set-aside reading from before the run is not the run's, so it still steps.
#[tokio::test(start_paused = true)]
async fn a_set_aside_reading_from_before_the_run_does_not_stop_it_stepping() {
    let rig = Rig::new(17.0).await;
    rig.track_on().await;
    rig.sleep(30.0).await;
    for _ in 0..3 {
        rig.solve().await;
        rig.sleep(3.0).await;
    }
    rig.sleep(20.0).await;
    track_off(&rig).await;
    move_eyepiece(&rig, 614.0, 30.0);
    settle_mount(&rig);
    rig.sleep(3.0).await;
    rig.track_on().await;
    rig.sleep(30.0).await;
    rig.solve().await;
    let imaging = rig.get("/api/imaging").await;
    assert_eq!(
        imaging["relation"]["last"]["outcome"], "set_aside",
        "{imaging}"
    );
    track_off(&rig).await;
    move_eyepiece(&rig, -614.0, 30.0);
    settle_mount(&rig);
    rig.sleep(3.0).await;
    rig.track_on().await;
    // The finder camera's frames stop and the tube is pushed 240″ along 30°, as
    // `Rig::displace(Cause::Push, 240.0, 30.0)` does, but keeping the measured aim point.
    rig.sleep(30.0).await;
    rig.sim.stop_frames();
    rig.sleep(2.0).await;
    let alt = rig.sim.telescope().camera.alt.to_radians();
    let angle = 30.0_f64.to_radians();
    rig.sim.push_by(
        240.0 * angle.cos() / 3600.0 / alt.cos(),
        240.0 * angle.sin() / 3600.0,
    );
    rig.sleep(2.0).await;
    let before = rig.get("/api/imaging").await;
    assert_eq!(before["relation"]["set_aside"], 1, "{before}");
    rig.call("POST", RUN, json!({})).await;
    let view = rig
        .wait("/api/imaging", |v| {
            matches!(v["run"]["state"].as_str(), Some("stacking" | "ended"))
        })
        .await;
    let run = &view["run"];
    assert_eq!(run["state"], "stacking", "{run}");
    assert_eq!(run["centring"]["tries"], 1, "{run}");
    assert!(
        run["centring"]["offset_arcsec"].as_f64().unwrap() <= 25.0,
        "{run}"
    );
    assert!(run.get("warnings").is_none(), "{run}");
    assert!(rig.off(m42()) <= 25.0, "{} off M42", rig.off(m42()));
    rig.call("POST", "/api/stop", Value::Null).await;
}
