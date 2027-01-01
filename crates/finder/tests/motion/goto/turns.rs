//! 106 US1: every turn is counted the way it was made.
//! Oracles: the simulated mount's own azimuth counts, turned into degrees by
//! its counts per revolution, and the literal degrees of each scenario.
use crate::support::{goto as api, mcp};
use api::Rig;
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};

const START: f64 = 1_768_528_800.0;
/// The approach and the model's error, degrees.
const TOLERANCE: f64 = 1.0;

/// Put the night's count of turns at `degrees`.
pub async fn set_count(rig: &Rig, degrees: f64) {
    let goto = rig.state.goto().unwrap();
    let mut record = goto.wind();
    record.travel_deg = degrees;
    goto.restore_wind(record);
    assert_eq!(count(rig), degrees, "the count was not restored");
}

/// The count of turns, degrees.
pub fn count(rig: &Rig) -> f64 {
    rig.state.goto().unwrap().wind().travel_deg
}

/// The degrees the mount has turned in azimuth, by its own counts, since its
/// azimuth axis read `from`.
pub async fn turned_deg(rig: &Rig, from: i32) -> f64 {
    let per_revolution = rig.mount.axes()[0].counts_per_revolution;
    f64::from(azimuth(rig).await - from) * 360.0 / f64::from(per_revolution)
}

/// The azimuth axis's count.
pub async fn azimuth(rig: &Rig) -> i32 {
    rig.mount.state(Axis::Azimuth).await.position
}

fn close(actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() <= TOLERANCE,
        "{actual} is not {expected}"
    );
}

async fn wait(rig: &Rig, seconds: f64) {
    let until = rig.now() + seconds;
    while rig.now() < until {
        rig.tick().await;
    }
}

/// Both syncs made and the telescope at rest, its count at `degrees`.
async fn ready(degrees: f64) -> Rig {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.second().await;
    wait(&rig, 3.0).await;
    set_count(&rig, degrees).await;
    rig
}

async fn silence(rig: &Rig) {
    rig.controls.stop_frames();
    wait(rig, 3.0).await;
}

async fn settle(rig: &Rig) {
    for _ in 0..1200 {
        if rig.stationary().await {
            wait(rig, 1.0).await;
            return;
        }
        rig.tick().await;
    }
    panic!("mount did not settle");
}

/// `ready`, then low in the sky, where the base's lean moves the azimuth of a
/// long turn by well under the tolerance.
async fn low() -> Rig {
    let rig = ready(0.0).await;
    let az = rig.mount.true_direction().az;
    assert_eq!(rig.state.goto().unwrap().rest(20.0, az).await, Ok(()));
    wait(&rig, 2.0).await;
    set_count(&rig, 0.0).await;
    rig
}

/// Rest `by` degrees of azimuth from where the telescope truly points.
async fn rest_by(rig: &Rig, by: f64) -> Result<(), String> {
    let az = (rig.mount.true_direction().az + by).rem_euclid(360.0);
    rig.state.goto().unwrap().rest(40.0, az).await
}

/// The long way from -300: 100 degrees lower is about 260 degrees up.
async fn long_way(rig: &Rig) -> f64 {
    let from = azimuth(rig).await;
    assert_eq!(rest_by(rig, -100.0).await, Ok(()));
    wait(rig, 2.0).await;
    let turned = turned_deg(rig, from).await;
    assert!((turned - 260.0).abs() < 5.0, "turned {turned}");
    close(count(rig), -300.0 + turned);
    turned
}

// US1-S1 and US1-S2: with the finder silent the long turn is counted as made,
// and the next moves are accepted.
#[tokio::test(start_paused = true)]
async fn a_silent_long_turn_is_counted_and_the_next_moves_are_accepted() {
    let rig = ready(-300.0).await;
    silence(&rig).await;
    long_way(&rig).await;
    rig.controls.start_frames();
    wait(&rig, 3.0).await;
    for by in [20.0, -20.0, 60.0] {
        assert_eq!(rest_by(&rig, by).await, Ok(()), "{by}");
        wait(&rig, 2.0).await;
    }
}

// US1-S3: with the finder solving on the way the count is the same.
#[tokio::test(start_paused = true)]
async fn a_solved_long_turn_is_counted_the_same() {
    let rig = ready(-300.0).await;
    long_way(&rig).await;
}

async fn tool(rig: &Rig, name: &str, arguments: Value) {
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let response = mcp::send(&app, mcp::call(name, arguments)).await;
    assert_eq!(response.status(), 200);
    let answer = mcp::body(response).await;
    assert!(answer.get("error").is_none(), "{answer}");
    assert_ne!(answer["result"]["isError"], true, "{answer}");
}

/// Wait out a direct move of under `seconds`. It reads no session view, which
/// would itself read the motors of a resting telescope and count them.
async fn moved(rig: &Rig, seconds: f64) {
    wait(rig, seconds).await;
    assert!(rig.stationary().await, "the direct move did not end");
}

// US1-S4: a direct move from the chat of 200 degrees counts 200.
#[tokio::test(start_paused = true)]
async fn a_direct_move_is_counted_with_the_finder_silent() {
    let rig = low().await;
    silence(&rig).await;
    let from = azimuth(&rig).await;
    let per_revolution = rig.mount.axes()[0].counts_per_revolution;
    let to = from - (200.0 * f64::from(per_revolution) / 360.0) as i32;
    tool(
        &rig,
        "goto_axis_position",
        json!({"axis": "azimuth", "position": to}),
    )
    .await;
    moved(&rig, 70.0).await;
    close(turned_deg(&rig, from).await, -200.0);
    close(count(&rig), -200.0);
}

// FR-001: a rate brakes after its last tick, and that is counted too.
#[tokio::test(start_paused = true)]
async fn a_rate_is_counted_with_its_braking() {
    let rig = low().await;
    silence(&rig).await;
    // Braking from 3.4°/s at 3°/s² covers 1.9°: more than the tolerance.
    let from = azimuth(&rig).await;
    tool(
        &rig,
        "move_axis",
        json!({"axis": "azimuth", "deg_per_s": 3.4, "duration_s": 10.0}),
    )
    .await;
    moved(&rig, 15.0).await;
    let turned = turned_deg(&rig, from).await;
    // The speeding up and the braking cover as much as each other.
    close(turned, 34.0);
    close(count(&rig), turned);
}

// US1-S5: a long turn that a Stop ends halfway counts what the mount turned.
#[tokio::test(start_paused = true)]
async fn a_stopped_turn_is_counted_as_far_as_it_got() {
    let rig = ready(0.0).await;
    silence(&rig).await;
    let from = azimuth(&rig).await;
    let goto = rig.state.goto().unwrap();
    let az = (rig.mount.true_direction().az + 120.0).rem_euclid(360.0);
    let rest = tokio::spawn(async move { goto.rest(40.0, az).await });
    while turned_deg(&rig, from).await.abs() < 60.0 {
        rig.tick().await;
    }
    assert_eq!(rig.call("/api/stop", false).await.0, 200);
    assert!(rest.await.unwrap().is_err());
    settle(&rig).await;
    let turned = turned_deg(&rig, from).await;
    assert!((60.0..90.0).contains(&turned), "turned {turned}");
    close(count(&rig), turned);
}

/// Track the selected target from a count of `from_count`, the finder solving,
/// and say where the azimuth axis was when Track began.
async fn tracking_from(from_count: f64) -> (Rig, i32) {
    let rig = ready(0.0).await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let progress = rig.finish(None, false).await;
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    wait(&rig, 2.0).await;
    set_count(&rig, from_count).await;
    let from = azimuth(&rig).await;
    let request = axum::http::Request::post("/api/track")
        .header("host", "localhost")
        .header("content-type", "application/json")
        .body(axum::body::Body::from(json!({"on": true}).to_string()))
        .unwrap();
    let response = tower::ServiceExt::oneshot(rig.app.clone(), request)
        .await
        .unwrap();
    assert_eq!(response.status(), 200);
    wait(&rig, 2.0).await;
    assert_eq!(rig.view().await["track"]["state"], "tracking");
    (rig, from)
}

/// Track from a count of 200 with the finder silent for ten minutes.
async fn tracking_from_200() -> (Rig, i32) {
    let (rig, from) = tracking_from(200.0).await;
    rig.controls.stop_frames();
    wait(&rig, 600.0).await;
    assert_eq!(rig.view().await["track"]["state"], "tracking");
    (rig, from)
}

// US1-S6: Track begins with the console's count, and a Stop gives back what
// Track turned before it returns.
#[tokio::test(start_paused = true)]
async fn track_starts_from_the_count_and_hands_it_back_when_stopped() {
    let (rig, from) = tracking_from_200().await;
    rig.state.session().stop_tracking().await;
    let turned = turned_deg(&rig, from).await;
    assert!(turned.abs() > 1.2, "Track turned only {turned}");
    close(count(&rig), 200.0 + turned);
}

// FR-003: a Track that ends by itself hands the count back at that moment.
#[tokio::test(start_paused = true)]
async fn track_that_ends_by_itself_hands_the_count_back() {
    let (rig, from) = tracking_from_200().await;
    // The count follows the motors while Track runs.
    close(count(&rig), 200.0 + turned_deg(&rig, from).await);
    rig.state
        .session()
        .edit(
            serde_json::from_value(json!({"min_alt_deg": 80})).unwrap(),
            rig.now(),
        )
        .unwrap();
    wait(&rig, 3.0).await;
    let turned = turned_deg(&rig, from).await;
    assert!(turned.abs() > 1.2, "Track turned only {turned}");
    close(count(&rig), 200.0 + turned);
    let view = rig.view().await;
    assert_eq!(view["track"]["state"], "off", "{view}");
}

// FR-002: a push by hand of more than half a turn during Track, solved on the
// way, is counted the way it was made once Track has ended.
#[tokio::test(start_paused = true)]
async fn a_push_past_half_a_turn_during_track_stays_counted() {
    for settle in [1.0, 20.0] {
        let (rig, from) = tracking_from(0.0).await;
        wait(&rig, 20.0).await;
        for _ in 0..10 {
            let truth = rig.mount.true_direction();
            rig.mount
                .push_to(truth.alt, (truth.az + 20.0).rem_euclid(360.0));
            wait(&rig, 1.5).await;
        }
        wait(&rig, settle).await;
        rig.state.session().stop_tracking().await;
        let turned = turned_deg(&rig, from).await;
        close(count(&rig), 200.0 + turned);
        wait(&rig, 5.0).await;
        close(count(&rig), 200.0 + turned);
    }
}

// US1-S7: a push by hand with the motors still is counted by the solves.
#[tokio::test(start_paused = true)]
async fn a_push_by_hand_is_counted_by_the_solves() {
    let rig = ready(0.0).await;
    let from = azimuth(&rig).await;
    let truth = rig.mount.true_direction();
    rig.mount
        .push_to(truth.alt, (truth.az + 90.0).rem_euclid(360.0));
    wait(&rig, 5.0).await;
    assert_eq!(azimuth(&rig).await, from, "the motors stayed still");
    close(count(&rig), 90.0);
}

/// Track `target`, high in the sky, from a count of `from_count`.
async fn tracking_high(target: &str, from_count: f64) -> Rig {
    let rig = ready(0.0).await;
    rig.target(target);
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let progress = rig.finish(None, false).await;
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    wait(&rig, 2.0).await;
    set_count(&rig, from_count).await;
    rig.state
        .session()
        .start_tracking(
            std::sync::Arc::new(api::ConsoleClock(rig.sim.clock().clone())),
            rig.state.link().unwrap(),
            rig.state.goto().unwrap(),
            false,
        )
        .await
        .unwrap();
    // High up, Track may first send the telescope to the target once more.
    for _ in 0..1200 {
        rig.tick().await;
        if rig.view().await["track"]["state"] == "tracking" {
            return rig;
        }
    }
    panic!("Track did not begin: {}", rig.view().await["track"]);
}

/// The short way from one azimuth to another, degrees.
fn short_way(from: f64, to: f64) -> f64 {
    (to - from + 180.0).rem_euclid(360.0) - 180.0
}

// US1-S6 high in the sky, where the base's lean moves the azimuth most: a Track
// that climbs from 77 to 86 degrees is counted as the telescope truly turned.
#[tokio::test(start_paused = true)]
async fn a_track_that_climbs_high_is_counted_as_turned() {
    for silent in [false, true] {
        let rig = tracking_high("05h50m +41d00m", 0.0).await;
        // The finder's solves have counted the turn so far; what the true
        // azimuth turns from here is what the count must grow by.
        let (from_count, from) = (count(&rig), rig.mount.true_direction());
        if silent {
            // The motors alone, against their own counts' climb.
            rig.controls.stop_frames();
        } else {
            // A solve every ten seconds follows the sky well enough.
            rig.controls
                .set_frame_interval(std::time::Duration::from_secs(10));
        }
        tokio::time::sleep(std::time::Duration::from_secs(2880)).await;
        let to = rig.mount.true_direction();
        assert!(
            to.alt - from.alt > 5.0,
            "climbed {} to {}",
            from.alt,
            to.alt
        );
        let before = count(&rig);
        rig.state.session().stop_tracking().await;
        // The read at the end adds no turn that the reads on the way did not.
        close(count(&rig), before);
        // Silent, the lean itself is between the motors' azimuth and the true
        // one; solved, the solves have taken it out.
        if !silent {
            close(count(&rig) - from_count, short_way(from.az, to.az));
        }
    }
}

// US1-S6 and FR-003: an overhead pass is planned with the count as it is, so it
// is never taken past one full turn.
#[tokio::test(start_paused = true)]
async fn an_overhead_pass_stays_within_one_turn() {
    let rig = tracking_high("04h58m +40d00m", -187.0).await;
    // A solve every ten seconds: each frame drawn and solved costs real time.
    rig.controls
        .set_frame_interval(std::time::Duration::from_secs(10));
    let mut az = rig.mount.true_direction().az;
    let mut turned = count(&rig);
    let mut most = 0.0_f64;
    for _ in 0..9000 {
        rig.tick().await;
        let now = rig.mount.true_direction().az;
        turned += short_way(az, now);
        az = now;
        most = if turned.abs() > most.abs() {
            turned
        } else {
            most
        };
    }
    assert!(most.abs() <= 360.0, "turned to {most}");
    assert!(
        (turned - count(&rig)).abs() < 2.0,
        "{turned} {}",
        count(&rig)
    );
    assert!(turned > -100.0, "the pass did not turn back: {turned}");
}
