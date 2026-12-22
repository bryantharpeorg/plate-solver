//! US1-S1–S5 and S9 (096): an imaging run goes back to its target after a push by hand,
//! over the script. Oracles: the specification's literal words, its times from P (the
//! first push), and the script's record of calls. Time is injected and paused.

use std::{fs, path::Path, sync::Arc, time::Duration};

use finder::{
    imaging::run::{
        script::{Script, Step},
        By, Centre, Ending, Failure, FocusCheck, MountState, Reading, RunRequest, RunView, Runner,
        Unit, Verdict,
    },
    session::FixedClock,
};
use tokio::time::{self, Instant};

const STILL: MountState = MountState::Pushed { still: true };
const MOVED: MountState = MountState::Pushed { still: false };
const STEADY: MountState = MountState::Tracking { steady: true };
const WAITING: &str = "The telescope was pushed by hand. It goes back to M42 by itself once it has been still for 1 minute. 12 stacked so far.";
const RETURNING: &str = "Going back to M42 after a push by hand. 12 stacked so far.";
const WENT_BACK: &str = "The telescope was pushed by hand, and went back to M42 by itself.";
const PUSHED_AWAY: &str = "Ended: the telescope was pushed away from M42, and the run ended before it was back on it. Start a new imaging run to go back to M42.";
const AWAY: &str = "While the telescope was away from M42:";

struct Play {
    script: Arc<Script>,
    runner: Arc<Runner>,
    /// P, and the run's own `elapsed_s` then.
    p: Instant,
    p_elapsed: f64,
}

impl Play {
    async fn start(script: Arc<Script>, request: RunRequest) -> Self {
        let runner = Runner::new(script.steps(), Arc::new(FixedClock(1768528800.0)));
        runner.start(request, By::Page).await.unwrap();
        time::sleep(Duration::from_secs(1)).await;
        Self {
            script,
            runner,
            p: Instant::now(),
            p_elapsed: 1.0,
        }
    }

    /// A run of M42 stacking with `stacked` subs.
    async fn stacking(stacked: u64, request: RunRequest) -> Self {
        let script = Script::new();
        script.set_stack(stacked, &[], false);
        let mut play = Self::start(script, request).await;
        assert_eq!(play.view().state, "stacking");
        play.push_now();
        play
    }

    /// The mount answers a push that is not still: it is P.
    fn push_now(&mut self) {
        self.p = Instant::now();
        self.p_elapsed = self.view().elapsed_s;
        self.script.set_mount(MOVED);
    }

    async fn at(&self, seconds: f64) {
        time::sleep_until(self.p + Duration::from_secs_f64(seconds)).await;
    }

    fn view(&self) -> RunView {
        self.runner.view().unwrap()
    }

    fn calls(&self, call: &str) -> usize {
        let calls = self.script.calls();
        calls.iter().filter(|made| made.starts_with(call)).count()
    }

    /// The position of the only call of this name.
    fn only(&self, call: &str) -> usize {
        assert_eq!(self.calls(call), 1, "{call}: {:?}", self.script.calls());
        let calls = self.script.calls();
        calls.iter().position(|made| made == call).unwrap()
    }

    fn warned(&self, words: &str) -> usize {
        let warnings = self.view().warnings;
        warnings.iter().filter(|kept| *kept == words).count()
    }

    /// Still at `from`, and asked for exactly one re-point within 1 s; the mount
    /// answers slewing from that ask.
    async fn still_and_asked(&self, from: f64) {
        self.at(from).await;
        let asked = self.calls("mount.repoint");
        self.script.hold(Step::Repoint);
        self.script.set_mount(STILL);
        self.at(from + 1.0).await;
        assert_eq!(self.calls("mount.repoint"), asked + 1);
        self.script.set_mount(MountState::Slewing);
        self.script.release(Step::Repoint);
    }

    /// Still from P + 65, slewing from the ask until P + 90, then steady.
    async fn goes_back(&self) {
        self.still_and_asked(65.0).await;
        self.at(90.0).await;
        self.script.set_mount(STEADY);
    }

    /// The run ends `reason` between `from` and `to` seconds after P.
    async fn ends_between(&self, reason: &str, from: f64, to: f64) -> RunView {
        self.at(to).await;
        let view = self.view();
        assert_eq!(view.state, "ended", "{view:?}");
        assert_eq!(view.ended.as_ref().unwrap().reason, reason, "{view:?}");
        let after = view.elapsed_s - self.p_elapsed;
        assert!(
            (from..=to).contains(&after),
            "ended {after} s after P: {view:?}"
        );
        view
    }
}

// US1-S1.
#[tokio::test(start_paused = true)]
async fn a_pushed_run_waits_goes_back_and_stacks_on() {
    let play = Play::stacking(12, RunRequest::default()).await;
    let before = play.calls("mount.");
    play.at(1.0).await;
    assert_eq!(play.view().state, "going_back");
    assert_eq!(play.view().message, WAITING);
    play.at(64.9).await;
    assert_eq!(play.calls("mount."), before);
    play.still_and_asked(65.0).await;
    play.at(80.0).await;
    assert_eq!(play.view().state, "going_back");
    assert_eq!(play.view().message, RETURNING);
    play.at(90.0).await;
    play.script.set_mount(STEADY);
    play.at(91.0).await;
    assert_eq!(play.view().state, "stacking");
    assert_eq!(play.calls("mount."), before + 1);
    assert_eq!(play.calls("stack.start M42"), 1);
    assert_eq!(play.calls("stack.stop"), 0);
    let repoint = play.only("mount.repoint");
    assert!(play.only("stack.pause") < repoint);
    assert!(play.only("stack.resume") > repoint);
    assert_eq!(play.warned(WENT_BACK), 1);
    assert_eq!(play.view().warnings.len(), 1);
}

// US1-S2, the first run: never still.
#[tokio::test(start_paused = true)]
async fn a_push_never_still_ends_the_run_at_ten_minutes_with_nothing_asked() {
    let play = Play::stacking(12, RunRequest::default()).await;
    let before = play.calls("mount.");
    play.at(599.5).await;
    assert_eq!(play.view().state, "going_back");
    let view = play.ends_between("pushed_away", 600.0, 602.0).await;
    assert_eq!(view.message, PUSHED_AWAY);
    assert!(view.ended.unwrap().saved);
    assert_eq!(play.calls("mount."), before);
}

// US1-S2, the second run: the limit finds the mount slewing back.
#[tokio::test(start_paused = true)]
async fn a_mount_slewing_back_at_the_limit_is_stopped() {
    let play = Play::stacking(12, RunRequest::default()).await;
    play.still_and_asked(595.0).await;
    let view = play.ends_between("pushed_away", 600.0, 602.0).await;
    assert_eq!(view.message, PUSHED_AWAY);
    assert!(play.only("mount.repoint") < play.only("mount.stop"));
}

// US1-S2, the third run: a second push has ten minutes of its own.
#[tokio::test(start_paused = true)]
async fn a_later_push_has_its_own_ten_minutes() {
    let play = Play::stacking(12, RunRequest::default()).await;
    play.goes_back().await;
    play.at(500.0).await;
    assert_eq!(play.view().state, "stacking");
    play.script.set_mount(MOVED);
    play.at(1099.5).await;
    assert_eq!(play.view().state, "going_back");
    let view = play.ends_between("pushed_away", 1100.0, 1102.0).await;
    assert_eq!(view.message, PUSHED_AWAY);
}

// US1-S2, the fourth run: a push gone before it was followed.
#[tokio::test(start_paused = true)]
async fn a_push_gone_again_asks_for_nothing_and_warns_of_nothing() {
    let play = Play::stacking(12, RunRequest::default()).await;
    play.at(5.0).await;
    play.script.set_mount(STEADY);
    play.at(6.0).await;
    assert_eq!(play.view().state, "stacking");
    assert_eq!(play.calls("mount.repoint"), 0);
    assert_eq!(play.calls("stack.resume"), 1);
    assert!(play.view().warnings.is_empty());
}

fn track_ended() -> MountState {
    MountState::Paused {
        reason: "failed after 5 corrections".into(),
        words: "Track ended: failed after 5 corrections. Turn Track on to go on.".into(),
    }
}

/// A run with nothing stacked whose way back Track fails after the ask at P + 65.
async fn a_way_back_that_fails() -> Play {
    let play = Play::stacking(0, RunRequest::default()).await;
    play.still_and_asked(65.0).await;
    play.script.set_mount(track_ended());
    play.at(70.0).await;
    assert_eq!(play.view().state, "going_back");
    assert_eq!(
        play.view().message,
        "The telescope was pushed by hand and could not go back to M42 by itself. Turn Track on to go back. 0 stacked so far."
    );
    assert_eq!(
        play.warned("Track ended: failed after 5 corrections. Turn Track on to go on."),
        1
    );
    play
}

// US1-S3, the first run.
#[tokio::test(start_paused = true)]
async fn a_failed_way_back_is_not_asked_again() {
    let play = a_way_back_that_fails().await;
    let view = play.ends_between("pushed_away", 600.0, 602.0).await;
    assert_eq!(view.message, PUSHED_AWAY);
    assert_eq!(play.calls("mount.repoint"), 1);
    assert_eq!(view.warnings.len(), 1);
}

// US1-S3, the second run.
#[tokio::test(start_paused = true)]
async fn a_run_stacks_again_once_someone_turns_track_on() {
    let play = a_way_back_that_fails().await;
    play.at(200.0).await;
    play.script.set_mount(STEADY);
    play.at(201.0).await;
    assert_eq!(play.view().state, "stacking");
    assert_eq!(play.calls("mount.repoint"), 1);
    assert_eq!(play.warned(WENT_BACK), 0, "it did not go back by itself");
}

// US1-S3, the third run.
#[tokio::test(start_paused = true)]
async fn a_refused_way_back_ends_the_run_at_once() {
    let play = Play::stacking(12, RunRequest::default()).await;
    play.script
        .fail_repoint(Failure::Mount("M42 is below the minimum altitude".into()));
    play.at(65.0).await;
    play.script.set_mount(STILL);
    let view = play.ends_between("pushed_away", 65.0, 67.0).await;
    assert_eq!(view.message, PUSHED_AWAY);
    assert_eq!(
        view.warnings,
        ["The telescope was not sent back to M42: M42 is below the minimum altitude."]
    );
}

/// The step of the run that is held when the push comes.
#[derive(Clone, Copy, PartialEq)]
enum Held {
    FirstFrame,
    FocusCheck,
    FocusPause,
    Solve,
    RecentreSolve,
}

fn recentre() -> Centre {
    Centre {
        offset_arcsec: 300.0,
        tolerance_arcsec: 90.0,
        near_arcsec: 450.0,
        aim_moved: true,
        reading: Reading::Held,
    }
}

/// A run of M42 waiting at that step; its mount has answered no push yet.
async fn held_at(held: Held) -> Play {
    let script = Script::new();
    match held {
        Held::FirstFrame => script.hold(Step::Take),
        Held::FocusCheck => script.hold(Step::Check),
        Held::FocusPause => script.push_focus(Ok(FocusCheck {
            verdict: Verdict::ClearlyOut,
            reading: Some(5.0),
            record: Some(3.0),
            unit: Unit::Arcsec,
        })),
        Held::Solve => script.hold(Step::Solve),
        Held::RecentreSolve => {
            script.push_solve(Ok(recentre()));
            script.hold(Step::Repoint);
        }
    }
    let play = Play::start(script, RunRequest::default()).await;
    if held == Held::RecentreSolve {
        assert_eq!(play.view().state, "centring");
        play.script.hold(Step::Solve);
        play.script.release(Step::Repoint);
        time::sleep(Duration::from_secs(1)).await;
        assert_eq!(play.calls("solver.solve"), 2);
    }
    let state = match held {
        Held::FirstFrame => "first_frame",
        Held::FocusCheck => "focus_check",
        Held::FocusPause => "focus_pause",
        Held::Solve => "solving",
        Held::RecentreSolve => "centring",
    };
    assert_eq!(play.view().state, state);
    play
}

/// US1-S4: going back by P + 1, then every step again from the first frame.
async fn a_push_before_the_stack_begins_the_steps_again(held: Held) {
    let mut play = held_at(held).await;
    let aborted = play.calls("camera.abort");
    let closed = play.calls("focus.close_aid");
    let asked = play.calls("mount.repoint");
    play.push_now();
    play.at(1.0).await;
    let view = play.view();
    assert_eq!(view.state, "going_back");
    assert!(view.pause_ends_at.is_none());
    if held == Held::FirstFrame {
        assert_eq!(play.calls("camera.abort"), aborted + 1);
    }
    if matches!(held, Held::FocusCheck | Held::FocusPause) {
        assert_eq!(play.calls("focus.close_aid"), closed + 1);
    }
    for step in [Step::Take, Step::Check, Step::Solve] {
        play.script.release(step);
    }
    play.goes_back().await;
    assert_eq!(play.calls("mount.repoint"), asked + 1);
    assert_eq!(play.calls("stack.start"), 0);
    let so_far = play.script.calls().len();
    play.at(91.0).await;
    assert_eq!(play.view().state, "stacking");
    let again: Vec<_> = play.script.calls()[so_far..]
        .iter()
        .filter_map(|call| {
            ["camera.take", "focus.check", "solver.solve", "stack.start"]
                .into_iter()
                .find(|step| call.starts_with(step))
        })
        .collect();
    assert_eq!(
        again,
        [
            "camera.take",
            "focus.check",
            "camera.take",
            "solver.solve",
            "stack.start"
        ]
    );
    assert_eq!(play.calls("stack.start M42"), 1);
    assert_eq!(play.calls("stack.pause"), 0);
    assert_eq!(play.warned(WENT_BACK), 1);
}

#[tokio::test(start_paused = true)]
async fn a_push_during_the_first_frame_begins_the_steps_again() {
    a_push_before_the_stack_begins_the_steps_again(Held::FirstFrame).await;
}

#[tokio::test(start_paused = true)]
async fn a_push_during_the_focus_check_begins_the_steps_again() {
    a_push_before_the_stack_begins_the_steps_again(Held::FocusCheck).await;
}

#[tokio::test(start_paused = true)]
async fn a_push_during_the_focus_pause_begins_the_steps_again() {
    a_push_before_the_stack_begins_the_steps_again(Held::FocusPause).await;
}

#[tokio::test(start_paused = true)]
async fn a_push_during_a_solve_begins_the_steps_again() {
    a_push_before_the_stack_begins_the_steps_again(Held::Solve).await;
}

#[tokio::test(start_paused = true)]
async fn a_push_during_a_recentres_solve_begins_the_steps_again() {
    a_push_before_the_stack_begins_the_steps_again(Held::RecentreSolve).await;
}

// US1-S4, the sixth run: never still.
#[tokio::test(start_paused = true)]
async fn a_push_before_the_stack_that_is_never_still_ends_with_no_stack() {
    let mut play = held_at(Held::Solve).await;
    play.push_now();
    let view = play.ends_between("pushed_away", 600.0, 602.0).await;
    assert_eq!(view.message, PUSHED_AWAY);
    assert!(!view.ended.unwrap().saved);
    assert_eq!(play.calls("stack."), 0);
    assert_eq!(play.calls("mount.repoint"), 0);
}

// US1-S4, the seventh run (FR-009): no move of the run's own while Track is not steady.
#[tokio::test(start_paused = true)]
async fn a_recentre_waits_for_a_steady_track_so_a_push_is_seen_first() {
    let mut play = held_at(Held::Solve).await;
    play.script.push_solve(Ok(recentre()));
    play.script
        .set_mount(MountState::Tracking { steady: false });
    play.script.release(Step::Solve);
    time::sleep(Duration::from_secs(5)).await;
    assert_eq!(play.calls("mount.repoint"), 0);
    play.push_now();
    play.at(64.9).await;
    assert_eq!(play.view().state, "going_back");
    assert_eq!(play.calls("mount.repoint"), 0);
    play.goes_back().await;
    play.at(91.0).await;
    assert_eq!(play.view().state, "stacking");
    assert_eq!(play.calls("mount.repoint"), 1);
}

/// A run going back, 30 s after its push.
async fn waiting_to_go_back(request: RunRequest) -> Play {
    let play = Play::stacking(12, request).await;
    play.at(30.0).await;
    assert_eq!(play.view().state, "going_back");
    play
}

fn assert_ended(view: &RunView, reason: &str, warnings: &[String]) {
    assert_eq!(view.state, "ended", "{view:?}");
    assert_eq!(view.ended.as_ref().unwrap().reason, reason);
    assert_eq!(view.warnings, warnings);
}

// US1-S5: a stop of the run while it waits, and while the mount slews back.
#[tokio::test(start_paused = true)]
async fn a_stop_while_waiting_ends_pushed_away_with_the_mount_left() {
    let play = waiting_to_go_back(RunRequest::default()).await;
    let view = play.runner.stop().await.unwrap();
    assert_ended(&view, "pushed_away", &[]);
    assert_eq!(view.message, PUSHED_AWAY);
    assert_eq!(play.calls("mount.stop"), 0);
    assert_eq!(play.calls("stack.stop"), 1);
}

#[tokio::test(start_paused = true)]
async fn a_stop_while_slewing_back_stops_the_mount_once() {
    let play = waiting_to_go_back(RunRequest::default()).await;
    play.still_and_asked(65.0).await;
    play.at(70.0).await;
    let view = play.runner.stop().await.unwrap();
    assert_ended(&view, "pushed_away", &[]);
    assert_eq!(play.calls("mount.stop"), 1);
}

#[tokio::test(start_paused = true)]
async fn the_consoles_stop_while_away_keeps_its_own_ending() {
    let play = waiting_to_go_back(RunRequest::default()).await;
    play.script.set_mount(MountState::Ended(Ending::Stopped));
    play.at(31.0).await;
    assert_ended(&play.view(), "stopped", &[]);
}

#[tokio::test(start_paused = true)]
async fn a_mount_ending_while_away_is_kept_as_a_warning() {
    let play = waiting_to_go_back(RunRequest::default()).await;
    play.script.set_mount(MountState::Ended(Ending::TooLow));
    play.at(31.0).await;
    assert_ended(
        &play.view(),
        "pushed_away",
        &[format!("{AWAY} M42 is below the minimum altitude.")],
    );
}

#[tokio::test(start_paused = true)]
async fn a_stack_that_fails_while_away_is_kept_as_a_warning() {
    let play = waiting_to_go_back(RunRequest::default()).await;
    play.script
        .end_stack(Some(Failure::Camera("the exposure failed twice".into())));
    play.at(31.0).await;
    assert_ended(
        &play.view(),
        "pushed_away",
        &[format!(
            "{AWAY} the imaging camera failed: the exposure failed twice."
        )],
    );
}

// US1-S5: the run's own limits wait until it is back.
#[tokio::test(start_paused = true)]
async fn the_runs_duration_waits_until_it_is_back() {
    let play = waiting_to_go_back(RunRequest {
        duration_s: Some(40.0),
        ..Default::default()
    })
    .await;
    play.at(60.0).await;
    assert_eq!(play.view().state, "going_back");
    play.goes_back().await;
    play.at(91.0).await;
    assert_ended(&play.view(), "duration_limit", &[WENT_BACK.into()]);
}

#[tokio::test(start_paused = true)]
async fn the_runs_last_sub_waits_until_it_is_back() {
    let play = waiting_to_go_back(RunRequest {
        subs: Some(13),
        ..Default::default()
    })
    .await;
    play.script.set_stack(13, &[], false);
    play.at(60.0).await;
    assert_eq!(play.view().state, "going_back");
    play.goes_back().await;
    play.at(91.0).await;
    assert_ended(&play.view(), "count_limit", &[WENT_BACK.into()]);
}

// US1-S9.
#[test]
fn readme_says_the_rule() {
    let readme = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
        .expect("finder's committed README must be readable");
    let run = readme.split_once("\n## An imaging run\n").unwrap().1;
    let run = run.split_once("\n## ").unwrap().0;
    let row = |word: &str| {
        let start = format!("| `{word}` |");
        run.lines()
            .find(|line| line.starts_with(&start))
            .unwrap_or_else(|| panic!("no table row for {word}"))
    };
    row("going_back");
    assert!(row("pushed_away")
        .contains("not back from a push within 10 minutes, or ended before it was"));
    let prose = run.split_whitespace().collect::<Vec<_>>().join(" ");
    assert!(prose.contains("During an imaging run, after a push by hand the telescope goes back to the target by itself once it has been still for 1 minute."));
    assert!(!prose.contains("Track follows the place left instead and the run ends"));
}
