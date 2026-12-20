//! US2: GoTo rests the telescope at a direction on the sky under every GoTo
//! guard, with no frame waited for and no correction, and the cable wind can
//! be read and restored for tonight only.
//! Oracles: the simulator's true eyepiece direction and exact axis counts, and
//! the session's own route refusals.
use crate::support::goto as api;
use api::Rig;
use scope_node::mount::{Axis, Mount};
use serde_json::json;
use std::time::Duration;

const START: f64 = 1_768_528_800.0;

async fn positions(rig: &Rig) -> [i32; 2] {
    [
        rig.mount.state(Axis::Azimuth).await.position,
        rig.mount.state(Axis::Altitude).await.position,
    ]
}

// US2-S1: the rest reaches the direction, both axes still, and progress is
// done with no correction and no target id.
#[tokio::test(start_paused = true)]
async fn rest_moves_to_a_direction_and_reports_done_with_no_correction() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.second().await;
    let goto = rig.state.goto().unwrap();
    assert_eq!(goto.rest(16.0, 0.0).await, Ok(()));
    assert!(rig.stationary().await);
    let truth = rig.mount.true_direction();
    assert!((truth.alt - 16.0).abs() <= 0.5, "{truth:?}");
    assert!(truth.az.min(360.0 - truth.az) <= 1.0, "{truth:?}");
    let progress = goto.progress().expect("rest progress");
    assert_eq!(progress.state, "done", "{progress:?}");
    assert_eq!(progress.correction, 0);
    assert!(progress.target_id.is_none(), "{progress:?}");
}

// US2-S2: a Sun 5° up refuses the rest before anything moves.
#[tokio::test(start_paused = true)]
async fn sun_up_refuses_the_rest_without_moving() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    let (ra, dec) = finder::ephemeris::sun(finder::sky::julian_date(rig.now()));
    let lon = (ra - finder::sky::gmst_deg(finder::sky::julian_date(rig.now())) + 180.0)
        .rem_euclid(360.0)
        - 180.0;
    rig.state
        .session()
        .edit(
            serde_json::from_value(
                json!({"site":{"lat_deg":dec+85.0,"lon_deg":lon},"target":"M31"}),
            )
            .unwrap(),
            rig.now(),
        )
        .unwrap();
    assert!((api::sun_truth(dec + 85.0, lon, rig.now()).0 - 5.0).abs() < 1e-6);
    let before = positions(&rig).await;
    assert_eq!(
        rig.state.goto().unwrap().rest(16.0, 0.0).await,
        Err("Sun is up".to_string())
    );
    for _ in 0..15 {
        rig.tick().await;
        assert!(rig.stationary().await);
        assert_eq!(positions(&rig).await, before);
    }
}

// US2-S3: without a nightly sync the rest is refused as the route is.
#[tokio::test(start_paused = true)]
async fn no_sync_refuses_the_rest() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.controls.stop_frames();
    for _ in 0..5 {
        rig.tick().await;
    }
    rig.state.session().reset_model(false, rig.now()).unwrap();
    assert!(rig.state.session().model(rig.now()).syncs.is_empty());
    let before = positions(&rig).await;
    assert_eq!(
        rig.state.goto().unwrap().rest(16.0, 0.0).await,
        Err("the night has no sync yet".to_string())
    );
    for _ in 0..15 {
        rig.tick().await;
        assert!(rig.stationary().await);
        assert_eq!(positions(&rig).await, before);
    }
}

// US2-S4: a rest below the minimum altitude at arrival is refused with nothing moved.
#[tokio::test(start_paused = true)]
async fn below_minimum_altitude_refuses_the_rest_without_moving() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    let before = positions(&rig).await;
    assert_eq!(
        rig.state.goto().unwrap().rest(10.0, 0.0).await,
        Err("target is below the minimum altitude at arrival".to_string())
    );
    for _ in 0..15 {
        rig.tick().await;
        assert!(rig.stationary().await);
        assert_eq!(positions(&rig).await, before);
    }
}

// US2-S5: Stop halts a rest as it halts a GoTo, answering GoTo's own reason.
#[tokio::test(start_paused = true)]
async fn stop_halts_a_rest_and_answers_its_reason() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    let goto = rig.state.goto().unwrap();
    let rest = {
        let goto = goto.clone();
        tokio::spawn(async move { goto.rest(16.0, 0.0).await })
    };
    let started = rig.now();
    while rig.now() - started < 2.0 {
        rig.tick().await;
    }
    assert_eq!(rig.view().await["goto"]["state"], "slewing");
    assert!(!rig.stationary().await);
    assert_eq!(rig.call("/api/stop", false).await.0, 200);
    let result = rest.await.unwrap();
    let progress = goto.progress().expect("rest progress");
    assert_eq!(result, Err(progress.reason.clone().unwrap()));
    assert!(
        matches!(progress.state, "halted" | "failed"),
        "{progress:?}"
    );
    for _ in 0..30 {
        if rig.stationary().await {
            break;
        }
        rig.tick().await;
    }
    assert!(rig.stationary().await);
}

// US2-S6: no finder camera frame is waited for after the move ends.
#[tokio::test(start_paused = true)]
async fn rest_waits_for_no_frame_after_the_axes_stop() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.controls.stop_frames();
    for _ in 0..5 {
        rig.tick().await;
    }
    let goto = rig.state.goto().unwrap();
    let rest = {
        let goto = goto.clone();
        tokio::spawn(async move { goto.rest(16.0, 0.0).await })
    };
    let mut moved = false;
    for _ in 0..200 {
        if !rig.stationary().await {
            moved = true;
            break;
        }
        if rest.is_finished() {
            break;
        }
        rig.tick().await;
    }
    assert!(moved, "rest never moved: {:?}", goto.progress());
    let mut still_at = None;
    for _ in 0..6000 {
        if rig.stationary().await {
            still_at = Some(rig.now());
            break;
        }
        rig.tick().await;
    }
    let still_at = still_at.expect("axes never stopped");
    let mut answered = None;
    for _ in 0..200 {
        if rest.is_finished() {
            answered = Some(rig.now());
            break;
        }
        rig.tick().await;
    }
    let answered = answered.expect("rest never answered");
    assert!(
        answered - still_at <= 2.0,
        "rest answered {} s after the axes stopped",
        answered - still_at
    );
    assert_eq!(rest.await.unwrap(), Ok(()));
}

// US2-S7: a rest asked at once after a stopped GoTo waits for still axes and
// an idle GoTo, then moves to the direction.
#[tokio::test(start_paused = true)]
async fn rest_after_a_stopped_goto_moves_to_the_direction() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.second().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let started = rig.now();
    while rig.now() - started < 2.0 {
        rig.tick().await;
    }
    assert!(!rig.stationary().await, "GoTo never moved");
    assert_eq!(rig.call("/api/stop", false).await.0, 200);
    // The axes brake at 3°/s², so a rest asked at once meets an axis still
    // moving: this is the wait the test is for. Nothing is awaited since the Stop.
    assert!(
        !rig.stationary().await,
        "negative control: an axis must still move when the rest is asked"
    );
    let result = rig.state.goto().unwrap().rest(16.0, 0.0).await;
    assert_eq!(result, Ok(()), "{:?}", rig.view().await["goto"]);
    let truth = rig.mount.true_direction();
    assert!((truth.alt - 16.0).abs() <= 0.5, "{truth:?}");
    assert!(rig.stationary().await);
}

// US2-S8: the reach margin is 2 × approach, and a rest at 16° is allowed
// where a GoTo to a target at 15.3° is refused on approach.
#[tokio::test(start_paused = true)]
async fn reach_margin_is_one_degree_and_rest_reaches_sixteen() {
    assert_eq!(finder::goto::REACH_MARGIN_DEG, 1.0);
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    rig.site_for_altitude("M42", 15.3);
    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 409, "{body}");
    assert!(
        body["error"]
            .as_str()
            .unwrap()
            .contains("approach would go below the minimum altitude"),
        "{body}"
    );
    assert_eq!(rig.state.goto().unwrap().rest(16.0, 0.0).await, Ok(()));
}

// US2-S9: the wind record is restored only for the model's own night.
#[tokio::test(start_paused = true)]
async fn wind_round_trips_only_on_the_same_night() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    for _ in 0..10 {
        rig.tick().await;
    }
    let goto = rig.state.goto().unwrap();
    let first = goto.wind();
    assert!(first.night.is_some(), "{first:?}");
    let mut other_night = first.clone();
    other_night.travel_deg = 300.0;
    other_night.night = other_night.night.map(|night| night + 86_400.0);
    goto.restore_wind(other_night);
    assert_eq!(goto.wind(), first);
    let mut tonight = first.clone();
    tonight.travel_deg = 300.0;
    goto.restore_wind(tonight);
    let second = goto.wind();
    assert!((second.travel_deg - 300.0).abs() < 0.01, "{second:?}");
    assert_eq!(second.last_az_deg, first.last_az_deg);
    assert_eq!(second.night, first.night);
}

// US2-S10: a Stop during the wait for a busy GoTo moves nothing, and a rest
// from an earlier Stop count answers the observer stopped it without moving.
#[tokio::test(start_paused = true)]
async fn stop_during_the_wait_prevents_the_rest() {
    let rig = Rig::new(START, 40.0, 120.0, true).await;
    rig.sync().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    for _ in 0..100 {
        if !rig.stationary().await {
            break;
        }
        rig.tick().await;
    }
    assert!(!rig.stationary().await, "GoTo never moved");
    let goto = rig.state.goto().unwrap();
    let rest = {
        let goto = goto.clone();
        tokio::spawn(async move { goto.rest(16.0, 0.0).await })
    };
    tokio::time::sleep(Duration::from_secs(1)).await;
    assert_eq!(rig.call("/api/stop", false).await.0, 200);
    assert_eq!(
        rest.await.unwrap(),
        Err("the observer stopped it".to_string())
    );
    for _ in 0..600 {
        let truth = rig.mount.true_direction();
        assert!(
            (truth.alt - 16.0).abs() >= 5.0,
            "the telescope came near 16°: {truth:?}"
        );
        rig.tick().await;
    }
    for _ in 0..100 {
        if rig.stationary().await {
            break;
        }
        rig.tick().await;
    }
    assert!(rig.stationary().await);
    let n = goto.stop_count();
    let before = positions(&rig).await;
    assert_eq!(rig.call("/api/stop", false).await.0, 200);
    assert_eq!(
        goto.rest_since(n, 16.0, 0.0).await,
        Err("the observer stopped it".to_string())
    );
    for _ in 0..100 {
        rig.tick().await;
        assert!(rig.stationary().await);
        assert_eq!(positions(&rig).await, before);
    }
}
