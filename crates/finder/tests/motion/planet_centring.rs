//! 060 US5: centring holds each place at its moment; a nudge keeps that moment.
//! Oracles: the simulator's eyepiece ray and Astronomy Engine 2.1.19's Venus motion.
use std::time::Duration;

use finder::{model::separation, planets::Body, session::Session, targets};
use math_core::UnitVector;

use crate::support::tracker;

const VENUS_HOUR: f64 = 1_855_476_000.0;
// Astronomy Engine's motion over the half hour, in degrees of RA and Dec.
const VENUS_MOTION: (f64, f64) = (0.023424, -0.009020);

fn venus() -> &'static targets::Target {
    targets::planets()
        .iter()
        .find(|target| target.body == Some(Body::Venus))
        .unwrap()
}

fn arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    separation(a.0, a.1, b.0, b.1) * 3600.0
}

fn eyepiece(rig: &tracker::Rig) -> UnitVector {
    let direction = rig.mount.true_direction();
    tracker::equatorial(direction.alt, direction.az, rig.now())
}

async fn step_made(rig: &tracker::Rig) {
    for _ in 0..600 {
        if !rig.tracker.stepping() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert!(!rig.tracker.stepping(), "step did not finish within 60 s");
}

#[tokio::test(start_paused = true)]
async fn centring_holds_both_places_at_their_own_moments() {
    let rig = tracker::Rig::new(
        VENUS_HOUR,
        venus().at(VENUS_HOUR - 1800.0),
        Session::default(),
    )
    .await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let from = venus().place(VENUS_HOUR - 60.0);
    let to = venus().place(VENUS_HOUR);
    let before = eyepiece(&rig);
    rig.tracker
        .centre(
            (from.0 + 0.01, from.1, VENUS_HOUR - 60.0),
            (to.0, to.1, VENUS_HOUR),
            rig.model.clone(),
        )
        .await
        .unwrap();
    step_made(&rig).await;
    let after = eyepiece(&rig);
    let first = rig.tracker.target_at(VENUS_HOUR).unwrap();
    assert!((first.0 - to.0).abs() * 3600.0 < 1.0, "RA: {first:?}");
    assert!((first.1 - to.1).abs() * 3600.0 < 1.0, "Dec: {first:?}");

    // Both places move with Venus to the instant of the step, leaving only
    // -0.01 degrees of RA: about -35.83 arcseconds east and zero north.
    let moved = tracker::error(after, before);
    let east = -0.01 * 3600.0 * to.1.to_radians().cos();
    assert!(
        (moved[0] - east).abs() < 5.0,
        "east: {moved:?}, want {east}"
    );
    assert!(moved[1].abs() < 5.0, "north: {moved:?}");

    let until = rig.now() + 1800.0;
    while rig.now() < until {
        tokio::time::sleep(tracker::STEP).await;
    }
    let later = rig.tracker.target_at(VENUS_HOUR + 1800.0).unwrap();
    assert!(
        (later.0 - first.0 - VENUS_MOTION.0).abs() * 3600.0 < 1.0,
        "RA motion: {first:?} to {later:?}"
    );
    assert!(
        (later.1 - first.1 - VENUS_MOTION.1).abs() * 3600.0 < 1.0,
        "Dec motion: {first:?} to {later:?}"
    );
}

#[tokio::test(start_paused = true)]
async fn nudging_a_place_held_half_an_hour_ago_keeps_its_moment() {
    let rig = tracker::Rig::new(
        VENUS_HOUR,
        venus().at(VENUS_HOUR - 1800.0),
        Session::default(),
    )
    .await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    let before = rig.tracker.target().unwrap();
    rig.tracker
        .nudge(60.0, 0.0, rig.model.clone())
        .await
        .unwrap();
    step_made(&rig).await;
    let after = rig.tracker.target().unwrap();
    let moved = arcsec(before, after);
    assert!((moved - 60.0).abs() < 1.0, "nudge moved {moved} arcseconds");
}
