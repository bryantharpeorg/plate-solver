//! 092 US1: the console's Stop halts the mount before it writes the plan file.
//! Oracles: the plan file's `stop_marked`, the plan script's recorded calls, GoTo's
//! Stop count and the plan's view. Time is the console's virtual clock in paused
//! tokio time; only S3's blocked `disk()` waits on the wall clock, 5 s at most and
//! only when the code is wrong. The run's ending is allowed 2 s after it is reported.

use std::{
    fs,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    time::Duration,
};

use finder::{
    imaging::{
        plan::{
            self, rule,
            script::{Script, Scripted},
            By, Disk, Plan, PlanSteps, RunReport, RunRequest, StepFuture,
        },
        run::{script::Script as RunScript, Ending, MountState},
    },
    session::Clock,
    simulate::ConsoleClock,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::support::{goto, live, Scratch};

const T: f64 = 1_768_528_800.0;

/// The plan file's `stop_marked`, read as JSON.
fn marked(file: &Path) -> bool {
    let saved: Value = serde_json::from_slice(&fs::read(file).expect("the plan file exists"))
        .expect("the plan file is JSON");
    saved["stop_marked"]
        .as_bool()
        .expect("the plan file has stop_marked")
}

struct Rig {
    clock: Arc<dyn Clock>,
    script: Arc<Script>,
    plan: Arc<Plan>,
    file: PathBuf,
    _scratch: Scratch,
}

impl Rig {
    /// A plan of `M42` over a file in a scratch folder, on the parts `wrap` makes of the script.
    fn new(wrap: impl FnOnce(&Arc<Script>) -> Arc<dyn PlanSteps>) -> Self {
        let scratch = Scratch::new("imaging-plan-stop-first");
        let file = scratch.0.join("imaging-plan.json");
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        let plan = Plan::with_file(wrap(&script), clock.clone(), &file);
        plan.set(
            plan::validate(&json!({"items": [{"target": "M42", "duration_s": 3600}]})).unwrap(),
        )
        .unwrap();
        Self {
            clock,
            script,
            plan,
            file,
            _scratch: scratch,
        }
    }

    fn plain() -> Self {
        Self::new(|script| script.steps())
    }

    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view().unwrap()).unwrap()
    }

    async fn until(&self, seconds: f64) {
        let left = T + seconds - self.clock.now();
        assert!(left >= 0.0);
        tokio::time::sleep(Duration::from_secs_f64(left)).await;
    }

    /// `M42` started at T, its scripted run stacking from 120 s until stopped, then T + 200.
    async fn running(&self) {
        self.script.push(Scripted::Stacks { lead_s: 120.0 });
        self.plan.start(By::Page).await.unwrap();
        self.until(200.0).await;
        assert_eq!(self.view()["state"], "running");
        assert!(!marked(&self.file));
    }
}

// S1: the halt runs before the file is written; the plan then ends stopped, with nothing moved.
#[tokio::test(start_paused = true)]
async fn scenario_01_the_halt_reads_the_file_before_the_stop_is_written() {
    let rig = Rig::plain();
    rig.running().await;
    let first_read = Arc::new(Mutex::new(None));
    let halt = {
        let (file, script, first_read) = (rig.file.clone(), rig.script.clone(), first_read.clone());
        async move {
            *first_read.lock().unwrap() = Some(marked(&file));
            script.end_run("stopped", true);
            tokio::time::sleep(Duration::from_secs(5)).await;
            "halted"
        }
    };
    assert_eq!(rig.plan.observer_stop(halt).await, "halted");
    assert_eq!(
        *first_read.lock().unwrap(),
        Some(false),
        "the halt must run before the plan file is written"
    );
    assert!(
        marked(&rig.file),
        "the file holds the Stop once it answered"
    );

    rig.until(210.0).await;
    let view = rig.view();
    assert_eq!(view["state"], "ended", "{view}");
    assert_eq!(view["ended"]["reason"], "stopped", "{view}");
    assert_eq!(view["ended"]["rested"], false, "{view}");
    assert_eq!(&rig.script.calls()[1..], ["cooler_off"]);
}

// S2: a halt that awaits nothing leaves the Stop on disk by the time it answers.
#[tokio::test(start_paused = true)]
async fn scenario_02_a_halt_that_awaits_nothing_still_leaves_the_stop_on_disk() {
    let rig = Rig::plain();
    rig.running().await;
    let answer = rig.plan.observer_stop(async { "halted" }).await;
    assert_eq!(answer, "halted");
    assert!(marked(&rig.file));
}

/// The plan script's parts, but the next `disk()` once armed blocks until released.
struct Blocking {
    script: Arc<Script>,
    armed: AtomicBool,
    blocked: AtomicBool,
    entered: mpsc::Sender<()>,
    release: Mutex<mpsc::Receiver<()>>,
}

impl PlanSteps for Blocking {
    fn night(&self, now: f64) -> Result<rule::Night, String> {
        self.script.night(now)
    }
    fn spans(&self, target: &str, from: f64, to: f64) -> Vec<(f64, f64)> {
        self.script.spans(target, from, to)
    }
    fn lowest_alt_deg(&self) -> f64 {
        self.script.lowest_alt_deg()
    }
    fn busy(&self) -> Option<String> {
        self.script.busy()
    }
    fn start(&self, target: &str, request: RunRequest) -> StepFuture<'_, Result<String, String>> {
        self.script.start(target, request)
    }
    fn run(&self) -> Option<RunReport> {
        self.script.run()
    }
    fn stop_run(&self) -> StepFuture<'_, ()> {
        self.script.stop_run()
    }
    fn go_anyway(&self) -> Result<(), String> {
        self.script.go_anyway()
    }
    fn track_on(&self) -> bool {
        self.script.track_on()
    }
    fn track_off(&self) -> StepFuture<'_, ()> {
        self.script.track_off()
    }
    fn stop_count(&self) -> u64 {
        self.script.stop_count()
    }
    fn rest(&self, since: u64, alt: f64, az: f64) -> StepFuture<'_, Result<(), String>> {
        self.script.rest(since, alt, az)
    }
    fn rest_az_deg(&self) -> f64 {
        self.script.rest_az_deg()
    }
    fn cooler_off(&self, known: Option<Value>) -> StepFuture<'_, Result<(), String>> {
        self.script.cooler_off(known)
    }
    fn disk(&self) -> Disk {
        if self.armed.swap(false, Ordering::SeqCst) {
            self.blocked.store(true, Ordering::SeqCst);
            let _ = self.entered.send(());
            // Released by the halt; the wall-clock bound only ends a wrong Stop.
            let _ = self
                .release
                .lock()
                .unwrap()
                .recv_timeout(Duration::from_secs(5));
            self.blocked.store(false, Ordering::SeqCst);
        }
        self.script.disk()
    }
}

// S3: a Stop does not wait for the plan's lock: the halt runs while `view()` holds it.
#[tokio::test(start_paused = true)]
async fn scenario_03_the_halt_does_not_wait_for_the_plans_lock() {
    let (entered_tx, entered_rx) = mpsc::channel();
    let (release_tx, release_rx) = mpsc::channel::<()>();
    let parts: Arc<Mutex<Option<Arc<Blocking>>>> = Arc::default();
    let rig = Rig::new(|script| {
        let blocking = Arc::new(Blocking {
            script: script.clone(),
            armed: AtomicBool::new(false),
            blocked: AtomicBool::new(false),
            entered: entered_tx,
            release: Mutex::new(release_rx),
        });
        *parts.lock().unwrap() = Some(blocking.clone());
        blocking
    });
    let parts = parts.lock().unwrap().clone().unwrap();
    rig.running().await;

    parts.armed.store(true, Ordering::SeqCst);
    let viewer = {
        let plan = rig.plan.clone();
        std::thread::spawn(move || plan.view())
    };
    entered_rx
        .recv_timeout(Duration::from_secs(5))
        .expect("view() reached disk() holding the plan's lock");
    assert!(parts.blocked.load(Ordering::SeqCst));

    let blocked_in_halt = Arc::new(Mutex::new(None));
    let halt = {
        let (parts, blocked_in_halt) = (parts.clone(), blocked_in_halt.clone());
        async move {
            *blocked_in_halt.lock().unwrap() = Some(parts.blocked.load(Ordering::SeqCst));
            release_tx.send(()).unwrap();
            "halted"
        }
    };
    assert_eq!(rig.plan.observer_stop(halt).await, "halted");
    assert_eq!(
        *blocked_in_halt.lock().unwrap(),
        Some(true),
        "the halt must run while disk() still holds the plan's lock"
    );
    assert!(marked(&rig.file));
    viewer.join().unwrap().expect("the plan is set");
}

/// The console rig on a scratch state folder, with a plan file and the run script's parts.
struct Console {
    rig: goto::Rig,
    script: Arc<RunScript>,
    file: PathBuf,
    _scratch: Scratch,
}

impl Console {
    async fn new() -> Self {
        let mut rig = goto::Rig::new(live::START, 40.0, 120.0, true).await;
        let scratch = Scratch::new("imaging-plan-stop-first-console");
        let file = scratch.0.join("imaging-plan.json");
        let root = scratch.0.join("imaging");
        fs::create_dir_all(&root).unwrap();
        let script = RunScript::new();
        rig.state = rig
            .state
            .with_imaging(root)
            .with_imaging_run_steps(script.steps())
            .with_imaging_plan_file(&file);
        rig.app = finder::router(rig.state.clone());
        rig.sync().await;
        Self {
            rig,
            script,
            file,
            _scratch: scratch,
        }
    }

    async fn ok(&self, method: &str, path: &str, body: Value) -> Value {
        let (status, answer) = live::request(&self.rig.app, method, path, body).await;
        assert_eq!(status.as_u16(), 200, "{answer}");
        answer
    }

    /// The plan's view, polled every 0.1 s for at most `seconds` of console time.
    async fn wait(&self, seconds: f64, check: impl Fn(&Value) -> bool) -> Value {
        let until = self.rig.now() + seconds;
        loop {
            let view = self.ok("GET", "/api/imaging/plan", Value::Null).await;
            if check(&view) {
                return view;
            }
            assert!(self.rig.now() < until, "the plan did not get there: {view}");
            self.rig.tick().await;
        }
    }

    async fn stacking(&self) {
        let until = self.rig.now() + 2.0;
        loop {
            let run = self.rig.state.imaging_runner().unwrap().view();
            if run.is_some_and(|run| run.state == "stacking") {
                return;
            }
            assert!(self.rig.now() < until, "the run did not reach stacking");
            self.rig.tick().await;
        }
    }
}

// S4: the page's Stop reaches GoTo before the plan file holds it, then the plan ends stopped.
#[tokio::test(start_paused = true)]
async fn scenario_04_the_consoles_stop_reaches_goto_before_the_file_is_written() {
    let console = Console::new().await;
    console
        .ok(
            "PUT",
            "/api/imaging/plan",
            json!({"items":[{"target":"M42","duration_s":3600},{"target":"M45","until_set":true}]}),
        )
        .await;
    console
        .ok("POST", "/api/imaging/plan/start", json!({}))
        .await;
    console.stacking().await;
    assert!(!marked(&console.file));

    // The observer task is woken by GoTo's Stop generation at the moment the halt's
    // first poll advances it, so it runs before anything the plan's Stop yielded to.
    let goto = console.rig.state.goto().expect("GoTo is built");
    let before = goto.stop_count();
    let mut generations = goto.stops();
    let seen = {
        let (goto, file) = (goto.clone(), console.file.clone());
        tokio::spawn(async move {
            generations.changed().await.unwrap();
            (goto.stop_count(), marked(&file))
        })
    };
    let stop = {
        let app = console.rig.app.clone();
        tokio::spawn(async move { live::request(&app, "POST", "/api/stop", Value::Null).await })
    };
    let (count, marked_then) = seen.await.unwrap();
    assert_ne!(count, before, "GoTo's Stop count must have risen");
    assert!(!marked_then, "GoTo had its Stop before the plan file did");

    let (status, answer) = stop.await.unwrap();
    assert_eq!(status.as_u16(), 200, "{answer}");
    assert_eq!(answer["stopped"], true, "{answer}");
    assert!(
        marked(&console.file),
        "the file holds the Stop when it answers"
    );

    console.script.set_mount(MountState::Ended(Ending::Stopped));
    let view = console.wait(2.0, |view| view["state"] == "ended").await;
    assert_eq!(view["ended"]["reason"], "stopped", "{view}");
    assert_eq!(view["ended"]["rested"], false, "{view}");
}
