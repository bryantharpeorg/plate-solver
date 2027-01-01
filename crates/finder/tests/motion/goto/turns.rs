//! 106 US1 and US2: every turn is counted the way it was made, and the
//! telescope may always turn back.
//! Oracles: the simulated mount's own azimuth counts, turned into degrees by
//! its counts per revolution, and the literal degrees of each scenario.
use crate::nudge::{nudge, rest};
use crate::support::{goto as api, mcp};
use api::Rig;
use finder::goto::AxisMove;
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

/// The azimuth count `degrees` of turning from where the telescope stands.
async fn position_at(rig: &Rig, degrees: f64) -> i32 {
    let per_revolution = rig.mount.axes()[0].counts_per_revolution;
    azimuth(rig).await + (degrees * f64::from(per_revolution) / 360.0).round() as i32
}

/// What the guards say of a direct move, without making it.
async fn checked(rig: &Rig, request: AxisMove) -> Result<(), String> {
    let goto = rig.state.goto().unwrap();
    goto.check_axis_move(request).await.map(|_| ())
}

/// What the guards say of a direct azimuth move of `degrees`.
async fn direct(rig: &Rig, degrees: f64) -> Result<(), String> {
    let request = AxisMove::Position {
        axis: scope_link::proto::Axis::Azimuth,
        position: position_at(rig, degrees).await,
    };
    checked(rig, request).await
}

fn refused_for_the_cables(answer: Result<(), String>) {
    let reason = answer.expect_err("the move was accepted");
    assert!(reason.contains("cable wind"), "{reason}");
}

/// Refused with the words of a refusal that only the count is against (FR-006).
fn refused_for_the_cables_alone(answer: Result<(), String>) {
    assert_eq!(answer, Err(ONLY_CABLE.into()));
}

// US2-S1: from 400 a GoTo that 100 degrees of turning back reaches goes that way.
#[tokio::test(start_paused = true)]
async fn a_goto_turns_back_from_beyond_one_turn() {
    let rig = ready(400.0).await;
    let from = azimuth(&rig).await;
    assert_eq!(rest_by(&rig, -100.0).await, Ok(()));
    wait(&rig, 2.0).await;
    let turned = turned_deg(&rig, from).await;
    assert!((turned + 100.0).abs() < 5.0, "turned {turned}");
    close(count(&rig), 400.0 + turned);
    close(count(&rig), 300.0);
}

// US2-S2: a move that ends beyond 360, or turns further out first, is refused.
#[tokio::test(start_paused = true)]
async fn beyond_one_turn_no_move_may_turn_further_out() {
    let rig = ready(400.0).await;
    let from = azimuth(&rig).await;
    // Further out, and back through zero to beyond one turn the other way.
    refused_for_the_cables_alone(direct(&rig, 30.0).await);
    refused_for_the_cables(direct(&rig, -770.0).await);
    // Further out first, then a long way back.
    let altitude = rig.mount.state(Axis::Altitude).await.position;
    let through = AxisMove::Through {
        first: [position_at(&rig, 10.0).await, altitude],
        last: [position_at(&rig, -100.0).await, altitude],
    };
    refused_for_the_cables_alone(checked(&rig, through).await);
    wait(&rig, 2.0).await;
    assert_eq!(azimuth(&rig).await, from, "a refused move turned the mount");
}

// US2-S3: the way back is still refused where it passes within 15° of the Sun.
#[tokio::test(start_paused = true)]
async fn the_way_back_keeps_clear_of_the_sun() {
    let rig = ready(0.0).await;
    rig.state
        .session()
        .edit(
            serde_json::from_value(json!({"min_alt_deg": 5})).unwrap(),
            rig.now(),
        )
        .unwrap();
    assert_eq!(rig.state.goto().unwrap().rest(10.0, 280.0).await, Ok(()));
    wait(&rig, 2.0).await;
    set_count(&rig, 400.0).await;
    // With the Sun far below the horizon the way back is free.
    assert_eq!(direct(&rig, -100.0).await, Ok(()));
    // Move the site west until the Sun has only just set: 2° down.
    let jd = finder::sky::julian_date(rig.now());
    let (ra, _) = finder::ephemeris::sun(jd);
    let meridian = ra - finder::sky::gmst_deg(jd);
    let (mut high, mut low) = (0.0_f64, 180.0_f64);
    for _ in 0..50 {
        let hour_angle = (high + low) / 2.0;
        let lon = (meridian + hour_angle + 180.0).rem_euclid(360.0) - 180.0;
        if api::sun_truth(40.0, lon, rig.now()).0 > -2.0 {
            high = hour_angle;
        } else {
            low = hour_angle;
        }
    }
    let lon = (meridian + high + 180.0).rem_euclid(360.0) - 180.0;
    let (sun_alt, sun_az) = api::sun_truth(40.0, lon, rig.now());
    // The way from 280 to 180 passes the Sun's azimuth, 12° above the Sun.
    assert!((sun_alt + 2.0).abs() < 0.01, "{sun_alt}");
    assert!((200.0..260.0).contains(&sun_az), "{sun_az}");
    rig.state
        .session()
        .edit(
            serde_json::from_value(json!({"site":{"lat_deg":40,"lon_deg":lon}})).unwrap(),
            rig.now(),
        )
        .unwrap();
    set_count(&rig, 400.0).await;
    refused_for_the_cables(direct(&rig, -100.0).await);
}

/// Ask for a direct azimuth move of `degrees` from the chat; whether it was accepted.
async fn asked(rig: &Rig, degrees: f64) -> bool {
    let position = position_at(rig, degrees).await;
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let arguments = json!({"axis": "azimuth", "position": position});
    let response = mcp::send(&app, mcp::call("goto_axis_position", arguments)).await;
    assert_eq!(response.status(), 200);
    mcp::body(response).await["result"]["isError"] != true
}

// US2-S4: from 400 the chat may move 30 degrees back, although it ends at 370,
// and not 30 degrees out.
#[tokio::test(start_paused = true)]
async fn a_direct_move_back_may_end_beyond_one_turn() {
    let rig = low().await;
    set_count(&rig, 400.0).await;
    let from = azimuth(&rig).await;
    assert!(!asked(&rig, 30.0).await);
    wait(&rig, 2.0).await;
    assert_eq!(azimuth(&rig).await, from);
    assert!(asked(&rig, -30.0).await);
    moved(&rig, 20.0).await;
    close(turned_deg(&rig, from).await, -30.0);
    close(count(&rig), 370.0);
}

// US2-S5: within one turn the limit is as it was.
#[tokio::test(start_paused = true)]
async fn within_one_turn_the_limit_stays() {
    let rig = ready(350.0).await;
    refused_for_the_cables_alone(direct(&rig, 20.0).await);
    assert_eq!(direct(&rig, 5.0).await, Ok(()));
}

// US2: a small step that turns back is accepted on either side, its approach
// from below included, and one that turns further out is refused.
#[tokio::test(start_paused = true)]
async fn a_small_step_may_turn_back_on_either_side() {
    for at in [400.0, -400.0_f64] {
        let rig = ready(at).await;
        let alt = rig.mount.true_direction().alt;
        let step = |degrees: f64| AxisMove::Offset {
            up_arcsec: 0.0,
            right_arcsec: degrees * 3600.0 * alt.to_radians().cos(),
        };
        let back = -2.0 * at.signum();
        assert_eq!(checked(&rig, step(back)).await, Ok(()), "{at}");
        refused_for_the_cables_alone(checked(&rig, step(-back)).await);
    }
}

// US2: a nudge that turns back is driven to its end, its approach from below
// included, and is not halted on the way.
#[tokio::test(start_paused = true)]
async fn a_nudge_that_turns_back_is_driven_to_its_end() {
    for direction in ["left", "up"] {
        let rig = ready(400.0).await;
        let from = azimuth(&rig).await;
        let (status, body) = nudge(&rig.app, direction, "coarse", "mount").await;
        assert_eq!(status, 200, "{direction}: {body}");
        let view = rest(&rig).await;
        assert_eq!(view["axis_move"]["state"], "done", "{direction}: {view}");
        let turned = turned_deg(&rig, from).await;
        // Left is 4′ of sky back; up leaves the azimuth where it was.
        let back = if direction == "left" { -0.067 } else { 0.0 };
        let across = rig.mount.true_direction().alt.to_radians().cos();
        assert!(
            (turned - back / across).abs() < 0.01,
            "{direction}: turned {turned}"
        );
        close(count(&rig), 400.0 + turned);
    }
}

// US2: wherever in the sky the leaning base puts the telescope, a step that
// turns back is accepted beyond one turn.
#[tokio::test(start_paused = true)]
async fn a_step_turns_back_anywhere_in_the_sky() {
    for (alt, az) in [(40.0, 300.0), (40.0, 26.0), (61.0, 26.0), (40.0, 205.0)] {
        let rig = Rig::new(START, alt, az, true).await;
        rig.sync().await;
        rig.second().await;
        wait(&rig, 3.0).await;
        set_count(&rig, 400.0).await;
        let up = rig.mount.true_direction().alt;
        for back in [0.2, 0.4, 0.7, 2.0] {
            let step = AxisMove::Offset {
                up_arcsec: 0.0,
                right_arcsec: -back * 3600.0 * up.to_radians().cos(),
            };
            let answer = checked(&rig, step).await;
            assert_eq!(answer, Ok(()), "{back} back at {alt} {az}");
        }
    }
}

// US2: Track's steps share the guard. In the western sky their approaches come
// from below in azimuth and from above in altitude; a step back is still made.
#[tokio::test(start_paused = true)]
async fn a_step_back_with_track_on_is_made_in_the_west() {
    for target in ["02h00m -05d00m", "00h00m +10d00m"] {
        let rig = ready(0.0).await;
        rig.target(target);
        assert_eq!(rig.call("/api/goto", false).await.0, 200);
        let progress = rig.finish(None, false).await;
        assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
        wait(&rig, 2.0).await;
        set_count(&rig, 365.0).await;
        let on = axum::http::Request::post("/api/track")
            .header("host", "localhost")
            .header("content-type", "application/json")
            .body(axum::body::Body::from(json!({"on": true}).to_string()))
            .unwrap();
        let response = tower::ServiceExt::oneshot(rig.app.clone(), on)
            .await
            .unwrap();
        assert_eq!(response.status(), 200);
        // Track takes presses once it holds its place.
        let mut answer = (axum::http::StatusCode::CONFLICT, Value::Null);
        for _ in 0..120 {
            wait(&rig, 5.0).await;
            answer = nudge(&rig.app, "left", "coarse", "mount").await;
            if answer.1["error"] != "Track is not tracking yet" {
                break;
            }
        }
        assert_eq!(answer.0, 200, "{target}: {}", answer.1);
        let before = count(&rig);
        wait(&rig, 10.0).await;
        assert_eq!(rig.view().await["track"]["state"], "tracking", "{target}");
        assert!(
            count(&rig) < before,
            "{target}: {before} to {}",
            count(&rig)
        );
    }
}

// US2: high in the sky a sync on the way shifts the fitted lean, and the step
// is still driven to its end.
#[tokio::test(start_paused = true)]
async fn a_step_up_high_in_the_sky_is_not_halted_by_a_sync() {
    let rig = ready(0.0).await;
    assert_eq!(rig.state.goto().unwrap().rest(70.0, 90.0).await, Ok(()));
    wait(&rig, 2.0).await;
    set_count(&rig, 400.0).await;
    let (status, body) = nudge(&rig.app, "up", "coarse", "mount").await;
    assert_eq!(status, 200, "{body}");
    let view = rest(&rig).await;
    assert_eq!(view["axis_move"]["state"], "done", "{view}");
}

// 106 US3: a refusal of the cable alone says so, and the observer can call the
// cables free.

const ONLY_CABLE: &str = "that would turn the telescope more than once round its cable";
const NO_PATH: &str = "no path keeps clear of the Sun guard, minimum altitude and cable wind";

/// `POST /api/goto/cable-free`: its status, and its error's words if any.
async fn cable_free(rig: &Rig) -> (u16, String) {
    let (status, body) = rig.call("/api/goto/cable-free", false).await;
    let error = body["error"].as_str().unwrap_or_default().to_owned();
    (status.as_u16(), error)
}

// US3-S1 and US3-S3: at 350 a move further out is refused for the cable alone;
// with the cables called free the same move is accepted.
#[tokio::test(start_paused = true)]
async fn a_refusal_of_the_cable_alone_says_so_and_cable_free_settles_it() {
    let rig = ready(350.0).await;
    let from = azimuth(&rig).await;
    assert_eq!(direct(&rig, 20.0).await, Err(ONLY_CABLE.into()));
    assert_eq!(azimuth(&rig).await, from);
    assert_eq!(cable_free(&rig).await, (200, String::new()));
    assert_eq!(count(&rig), 0.0);
    assert_eq!(direct(&rig, 20.0).await, Ok(()));
}

// FR-006: a GoTo, the second sync, a rest and a direct move from the chat are
// refused with the same words. So many turns round, no way back ends within one.
#[tokio::test(start_paused = true)]
async fn every_kind_of_move_says_that_it_is_the_cable() {
    let rig = ready(2000.0).await;
    assert_eq!(rest_by(&rig, 10.0).await, Err(ONLY_CABLE.into()));
    for path in ["/api/goto", "/api/model/second-sync"] {
        let (status, body) = rig.call(path, false).await;
        let answer = (status.as_u16(), &body["error"]);
        assert_eq!(answer, (409, &json!(ONLY_CABLE)), "{path}");
    }
    let position = position_at(&rig, 10.0).await;
    let app = mcp::app(rig.state.clone(), "127.0.0.1");
    let arguments = json!({"axis": "azimuth", "position": position});
    let response = mcp::send(&app, mcp::call("goto_axis_position", arguments)).await;
    let answer = mcp::body(response).await;
    assert_eq!(answer["result"]["isError"], true, "{answer}");
    assert!(answer.to_string().contains(ONLY_CABLE), "{answer}");
}

// FR-006: at 350 a setting target is only reached the long way round, and it is
// below the lowest height by then: that is the cable too.
#[tokio::test(start_paused = true)]
async fn a_target_too_low_by_the_long_way_says_that_it_is_the_cable() {
    let rig = ready(0.0).await;
    assert_eq!(rig.state.goto().unwrap().rest(40.0, 250.0).await, Ok(()));
    wait(&rig, 2.0).await;
    rig.target("23h40m +07d00m");
    set_count(&rig, 0.0).await;
    assert_eq!(rig.state.goto().unwrap().refusal().await, None);
    set_count(&rig, 350.0).await;
    let refusal = rig.state.goto().unwrap().refusal().await;
    assert_eq!(refusal.as_deref(), Some(ONLY_CABLE));
}

// US3-S2: more than one turn in one move is refused with the count at 0 too, so
// it keeps today's words.
#[tokio::test(start_paused = true)]
async fn a_move_that_free_cables_would_not_save_keeps_its_words() {
    let rig = ready(350.0).await;
    assert_eq!(direct(&rig, 432.0).await, Err(NO_PATH.into()));
}

// US3-S4: refused while the mount moves, and the count stays.
#[tokio::test(start_paused = true)]
async fn cable_free_is_refused_while_the_mount_moves() {
    let rig = ready(100.0).await;
    let goto = rig.state.goto().unwrap();
    let az = (rig.mount.true_direction().az + 90.0).rem_euclid(360.0);
    let resting = tokio::spawn(async move { goto.rest(40.0, az).await });
    while rig.stationary().await {
        rig.tick().await;
    }
    let before = count(&rig);
    assert_eq!(
        cable_free(&rig).await,
        (409, "the mount is already moving".into())
    );
    assert!(count(&rig) >= before);
    assert_eq!(resting.await.unwrap(), Ok(()));
    wait(&rig, 2.0).await;
    // A direct move from the chat is one too.
    assert!(asked(&rig, -30.0).await);
    assert_eq!(
        cable_free(&rig).await,
        (409, "the mount is already moving".into())
    );
    assert!(count(&rig) > 100.0);
}

// US3-S4: refused before the night's first sync.
#[tokio::test(start_paused = true)]
async fn cable_free_is_refused_before_the_first_sync() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.controls.stop_frames();
    let before = count(&rig);
    assert_eq!(
        cable_free(&rig).await,
        (409, "the night has no sync yet".into())
    );
    assert_eq!(count(&rig), before);
}

// FR-007: Track that is on counts as moving the mount.
#[tokio::test(start_paused = true)]
async fn cable_free_is_refused_while_track_is_on() {
    let (rig, _) = tracking_from(200.0).await;
    let before = count(&rig);
    assert_eq!(
        cable_free(&rig).await,
        (409, "the mount is already moving".into())
    );
    close(count(&rig), before);
}

// The next move counts from 0, with the finder silent as well.
#[tokio::test(start_paused = true)]
async fn after_cable_free_the_count_goes_on_from_0() {
    let rig = ready(350.0).await;
    silence(&rig).await;
    assert_eq!(cable_free(&rig).await.0, 200);
    let from = azimuth(&rig).await;
    assert_eq!(rest_by(&rig, 30.0).await, Ok(()));
    wait(&rig, 2.0).await;
    close(count(&rig), turned_deg(&rig, from).await);
}

// US3-S7: the README's API says what the count does and what the route does.
#[test]
fn the_readme_says_how_the_count_is_kept_and_freed() {
    let readme = include_str!("../../../README.md");
    let from = readme.find("\n## API\n").expect("no API section") + 1;
    let api = &readme[from..];
    let api = &api[..api[3..].find("\n## ").map_or(api.len(), |at| at + 3)];
    let words = api.split_whitespace().collect::<Vec<_>>().join(" ");
    for said in [
        "Turning back is always allowed",
        "The count of turns follows the motors",
        "| `POST /api/goto/cable-free` |",
        "sets the count of turns to 0 where the telescope stands",
    ] {
        assert!(words.contains(said), "README § API lacks {said:?}");
    }
}
