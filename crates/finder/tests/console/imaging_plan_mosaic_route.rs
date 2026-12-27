//! 101 US8: the route that says how a mosaic would lie. Grids, covered skies, times
//! and refusals are literals: the spec's, which come from a calculation outside the
//! repository, or written out here. Console time follows paused tokio time.

use std::{path::Path, sync::Arc, time::Duration};

use axum::Router;
use finder::{
    imaging::{
        plan::{
            script::{Script, Scripted},
            Plan,
        },
        routes::mosaic_route,
        run::By,
    },
    samples::Samples,
    session::{Clock, Session},
    simulate::{ConsoleClock, SimulationTransport},
    AppState,
};
use serde_json::{json, Value};
use simulator::VirtualClock;

use crate::{
    finder_focus_hold::until,
    support::{live, Scratch},
};

const T: f64 = 1_768_528_800.0;
const ROUTE: &str = "/api/imaging/plan/mosaic";
const SIZE: &str = "a mosaic takes columns and rows from 1 to 20, and at least 2 panels";
const OBJECT: &str = "a mosaic's target must be a catalog object";
const TIMES: &str = "from and until take console Unix seconds, until after from";
const UNKNOWN_SIZE: &str =
    "the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin";
const NO_PLAN: &str = "this console runs no imaging plan";

/// The plan rig: a night that ends at `T + 30,000`, a frame of 45.1′ × 30.0′ whose up
/// lies 45° + 10° × h east of north, h hours after `T`, and every target up all night.
/// The route is served over its plan.
struct Rig {
    script: Arc<Script>,
    plan: Arc<Plan>,
    app: Router,
}

impl Rig {
    fn load(file: Option<&Path>) -> Self {
        let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
        let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
        script.set_frame([45.1, 30.0]);
        script.set_frame_up(|time| Some(45.0 + 10.0 * (time - T) / 3600.0));
        let plan = match file {
            Some(file) => Plan::with_file(script.steps(), clock, file),
            None => Plan::new(script.steps(), clock),
        };
        let app = mosaic_route(|plan: &Arc<Plan>| Some(plan.clone())).with_state(plan.clone());
        Self { script, plan, app }
    }

    fn new() -> Self {
        Self::load(None)
    }

    async fn ask(&self, query: &str) -> (u16, Value) {
        ask(&self.app, query).await
    }

    /// The answer to a question that is taken.
    async fn answer(&self, query: &str) -> Value {
        let (status, answer) = self.ask(query).await;
        assert_eq!(status, 200, "{query}: {answer}");
        answer
    }

    /// What `GET /api/imaging/plan` answers: the plan's view.
    fn view(&self) -> Value {
        serde_json::to_value(self.plan.view()).unwrap()
    }
}

async fn ask(app: &Router, query: &str) -> (u16, Value) {
    let path = format!("{ROUTE}?{query}");
    let (status, answer) = live::request(app, "GET", &path, Value::Null).await;
    (status.as_u16(), answer)
}

/// The M42 pair asked from `from` seconds after T, with `more` behind it.
fn pair(from: f64, more: &str) -> String {
    format!("target=M42&columns=2&rows=1&from={}{more}", T + from)
}

fn seconds(answer: &Value, key: &str) -> f64 {
    answer[key].as_f64().unwrap() - T
}

#[tokio::test(start_paused = true)]
async fn scenario_01_a_mosaic_is_laid_for_the_time_asked() {
    let rig = Rig::new();
    let answer = rig
        .answer(&pair(0.0, &format!("&until={}", T + 1680.0)))
        .await;
    assert_eq!(
        answer,
        json!({
            "target":"M42", "columns":2, "rows":1, "from":T, "until":T + 1680.0,
            "grid":{"angle_deg":47.3,"step_arcmin":[40.1,23.3],"fixed":false,"turn_deg":4.7},
            "covers_arcmin":[80.2,23.3],
        })
    );
}

#[tokio::test(start_paused = true)]
async fn scenario_02_without_until_it_takes_the_longest_time_within_20_degrees() {
    let rig = Rig::new();
    let answer = rig.answer(&pair(0.0, "")).await;
    assert!(seconds(&answer, "from").abs() <= 3.0, "{answer}");
    let until = seconds(&answer, "until");
    assert!((7140.0..=7200.0).contains(&until), "{answer}");
    let turn = answer["grid"]["turn_deg"].as_f64().unwrap();
    assert!((19.8..=20.0).contains(&turn), "{answer}");

    // A frame that does not turn: all the night has.
    rig.script.set_frame_up(|_| Some(45.0));
    let answer = rig.answer(&pair(0.0, "")).await;
    assert!(
        (seconds(&answer, "until") - 30_000.0).abs() <= 3.0,
        "{answer}"
    );
    assert_eq!(answer["grid"]["turn_deg"], 0, "{answer}");
}

#[tokio::test(start_paused = true)]
async fn scenario_03_the_times_are_cut_to_when_the_object_is_up() {
    let rig = Rig::new();
    rig.script.set_spans("M42", &[(T + 1000.0, T + 4600.0)]);
    let answer = rig.answer(&pair(0.0, "")).await;
    assert!((seconds(&answer, "from") - 1000.0).abs() <= 3.0, "{answer}");
    assert!(
        (seconds(&answer, "until") - 4600.0).abs() <= 3.0,
        "{answer}"
    );

    // Not high enough before the night's end, though it is after it.
    rig.script.set_spans("M42", &[(T + 31_000.0, T + 40_000.0)]);
    let answer = rig.answer(&pair(0.0, "")).await;
    assert_eq!(
        answer["grid"],
        json!({"angle_deg":0,"step_arcmin":[19,19],"fixed":false}),
        "{answer}"
    );
    assert_eq!(answer["from"], json!(T), "{answer}");
    assert_eq!(answer["until"], answer["from"], "{answer}");
    assert_eq!(answer["covers_arcmin"], json!([38, 19]), "{answer}");
}

#[tokio::test(start_paused = true)]
async fn scenario_04_the_route_changes_nothing() {
    let scratch = Scratch::new("imaging-plan-mosaic-route");
    let file = scratch.0.join("imaging-plan.json");
    let rig = Rig::load(Some(&file));
    // Asked of this plan as it is, the route answers and leaves all as it was.
    let asks_and_changes_nothing = |state: &'static str| {
        let (rig, file) = (&rig, &file);
        async move {
            let before = (rig.view(), rig.script.calls(), std::fs::read(file).ok());
            assert_eq!(before.0["state"].as_str().unwrap_or("none"), state);
            for query in [pair(0.0, ""), pair(86_400.0, "")] {
                rig.answer(&query).await;
            }
            let after = (rig.view(), rig.script.calls(), std::fs::read(file).ok());
            assert_eq!(after, before, "{state}");
        }
    };

    asks_and_changes_nothing("none").await;
    let items = json!({"items":[
        {"target":"M42","mosaic":{"columns":2,"rows":1},"duration_s":600}
    ]});
    rig.plan.set(rig.plan.validate(&items).unwrap()).unwrap();
    asks_and_changes_nothing("ready").await;
    rig.script.push(Scripted::Stacks { lead_s: 120.0 });
    rig.plan.start(By::Page).await.unwrap();
    tokio::time::sleep(Duration::from_secs(200)).await;
    asks_and_changes_nothing("running").await;
    rig.plan.stop(false);
    tokio::time::sleep(Duration::from_secs(10)).await;
    asks_and_changes_nothing("ended").await;
}

#[tokio::test(start_paused = true)]
async fn scenario_05_a_wrong_question_is_refused_in_words() {
    let rig = Rig::new();
    let refused = |query: String, words: &'static str| {
        let app = rig.app.clone();
        async move {
            let (status, answer) = ask(&app, &query).await;
            assert_eq!((status, &answer["error"]), (400, &json!(words)), "{query}");
        }
    };
    let from = T;
    refused(format!("target=M42&columns=1&rows=1&from={from}"), SIZE).await;
    refused(format!("target=M42&columns=21&rows=1&from={from}"), SIZE).await;
    refused(format!("target=M42&rows=2&from={from}"), SIZE).await;
    refused(
        format!("target=Jupiter&columns=2&rows=1&from={from}"),
        OBJECT,
    )
    .await;
    refused("target=M42&columns=2&rows=1".into(), TIMES).await;
    refused(pair(0.0, &format!("&until={from}")), TIMES).await;
    refused(pair(0.0, &format!("&until={}", from - 60.0)), TIMES).await;
    refused(pair(0.0, "&until=dawn"), TIMES).await;
    refused("target=M42&columns=2&rows=1&from=1e300".into(), TIMES).await;
    refused(pair(0.0, "&grid=1"), "unknown key grid").await;

    // Parts that do not know the frame's size.
    let clock: Arc<dyn Clock> = Arc::new(ConsoleClock(VirtualClock::new(T)));
    let script = Script::new(clock.clone(), T + 30_000.0, T + 34_000.0);
    let plan = Plan::new(script.steps(), clock);
    let app = mosaic_route(|plan: &Arc<Plan>| Some(plan.clone())).with_state(plan);
    let (status, answer) = ask(&app, &pair(0.0, "")).await;
    assert_eq!((status, &answer["error"]), (400, &json!(UNKNOWN_SIZE)));

    let app = finder::router(AppState::shared(live::DB.clone(), Samples::default()));
    let (status, answer) = ask(&app, &pair(0.0, "")).await;
    assert_eq!((status, &answer["error"]), (409, &json!(NO_PLAN)));
}

/// A simulated console on `folder`, with its imaging camera, its plan and the
/// session kept there.
async fn console(folder: &Path) -> Router {
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(Session::with_state_file(folder.join("session.json")).unwrap())
        .with_simulation(live::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live()
        .with_imaging(folder.join("imaging"))
        .with_imaging_run()
        .with_imaging_plan_file(folder.join("imaging-plan.json"));
    let app = finder::router(state);
    until(&app, "/api/imaging", |view| view["state"] == "ready").await;
    app
}

async fn get(app: &Router, path: &str) -> Value {
    let (status, body) = live::request(app, "GET", path, Value::Null).await;
    assert_eq!(status.as_u16(), 200, "{path}: {body}");
    body
}

/// The console's own route, over its real parts. A night asked for a later time
/// must leave tonight's pointing model, which goes at the next solar noon.
#[tokio::test(start_paused = true)]
async fn the_consoles_route_answers_for_a_later_night_and_leaves_the_session() {
    let scratch = Scratch::new("imaging-plan-mosaic-route-console");
    let session = json!({"site":{"lat_deg":40,"lon_deg":-75},"min_alt_deg":15,
        "model":{"syncs":[{"time":live::START,"axis":[0,0],
            "counts_per_revolution":[1620000,1620000],"az_deg":120,"alt_deg":50,"roll_deg":0,
            "rms_arcsec":1,"epoch":0}],
            "epochs":[{"ia":0,"ie":0}],"expires_at":live::START + 40_000.0,"rms_arcsec":2}});
    std::fs::write(scratch.0.join("session.json"), session.to_string()).unwrap();
    let later = format!(
        "target=M42&columns=2&rows=1&from={}",
        live::START + 86_400.0
    );

    let app = console(&scratch.0).await;
    let (status, answer) = ask(&app, &later).await;
    assert_eq!((status, &answer["error"]), (400, &json!(UNKNOWN_SIZE)));
    let camera = get(&app, "/api/imaging").await["camera"].clone();
    drop(app);

    // 1236 × 822 pixels at 2.197″ is 45.3′ by 30.1′, whose squares are 19.1′ a side.
    let relation = json!({
        "format":"imaging-relation/1",
        "camera":{"model":camera["model"],"serial":camera["serial"],"width":1236,
            "height":822,"pixel_um":camera["pixel_um"]},
        "scale":{"arcsec_per_px":2.197,"frame_id":1,"at":live::START}
    });
    let folder = scratch.0.join("imaging");
    std::fs::create_dir_all(&folder).unwrap();
    std::fs::write(folder.join("relation.json"), relation.to_string()).unwrap();

    let app = console(&scratch.0).await;
    let items = json!({"items":[{"target":"M42","duration_s":600}]});
    let (status, set) = live::request(&app, "PUT", "/api/imaging/plan", items).await;
    assert_eq!(status.as_u16(), 200, "{set}");
    assert_eq!(get(&app, "/api/session").await["model"]["syncs"], 1);
    let file = std::fs::read(scratch.0.join("imaging-plan.json")).unwrap();

    let (status, answer) = ask(&app, &later).await;
    assert_eq!(status, 200, "{answer}");
    assert_eq!(
        answer["grid"],
        json!({"angle_deg":0,"step_arcmin":[19.1,19.1],"fixed":false}),
        "{answer}"
    );
    // M42 stands in the south at that hour of the evening.
    assert_eq!(answer["from"], json!(live::START + 86_400.0), "{answer}");
    let longest = answer["until"].as_f64().unwrap() - answer["from"].as_f64().unwrap();
    assert!((3600.0..=43_200.0).contains(&longest), "{answer}");
    assert_eq!(longest % 60.0, 0.0, "{answer}");

    assert_eq!(get(&app, "/api/session").await["model"]["syncs"], 1);
    let plan = get(&app, "/api/imaging/plan").await;
    assert_eq!(plan["state"], set["state"], "{plan}");
    assert_eq!(plan["items"], set["items"], "{plan}");
    assert_eq!(
        std::fs::read(scratch.0.join("imaging-plan.json")).unwrap(),
        file
    );
}
