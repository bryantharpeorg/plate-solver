//! 060 US2-S3 to S6: GoTo and Track follow moving targets in paused time.
//! Oracles: Astronomy Engine 2.1.19's saved places/motion and simulator optics.
use std::time::Duration;

use finder::{model::separation, planets::Body, session::Session, targets};
use math_core::UnitVector;
use serde_json::json;

use crate::support::{goto, live, tracker};

const VENUS_HOUR: f64 = 1_855_476_000.0;
const VENUS: (f64, f64) = (169.94273, 5.63197);
const VENUS_1200: (f64, f64) = (169.958344, 5.625956);
const VENUS_1800: (f64, f64) = (169.966152, 5.622949);
const JUPITER: (f64, f64) = (110.5762, 22.3651);

fn entry(body: Body) -> &'static targets::Target {
    targets::planets()
        .iter()
        .find(|target| target.body == Some(body))
        .unwrap()
}

fn arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    separation(a.0, a.1, b.0, b.1) * 3600.0
}

fn eyepiece(rig: &goto::Rig) -> (f64, f64) {
    let place = rig.sim.telescope().eyepiece;
    (place.ra, place.dec)
}

// Saemundsson's refraction and the simulator's horizon transform, independent
// of Track's rates: the no-frame tracker rig exposes its physical mount ray.
fn tracker_error(rig: &tracker::Rig, place: (f64, f64)) -> f64 {
    let (alt, az) = simulator::sky::horizontal(
        UnitVector::from_radec(place.0.to_radians(), place.1.to_radians()),
        simulator::Site::default(),
        rig.now(),
    );
    let apparent = alt + 1.02 / (alt + 10.3 / (alt + 5.11)).to_radians().tan() / 60.0;
    let d = rig.mount.true_direction();
    let error = tracker::error(
        tracker::equatorial(d.alt, d.az, rig.now()),
        tracker::equatorial(apparent, az, rig.now()),
    );
    error[0].hypot(error[1])
}

#[tokio::test(start_paused = true)]
async fn goto_aims_at_jupiter_in_the_session_and_from_its_j2000_entry() {
    let rig = goto::Rig::new(goto::START, 50.0, 120.0, true).await;
    rig.second().await;
    rig.target("Jupiter");
    let (status, body) = rig.call("/api/goto", false).await;
    assert_eq!(status, 200, "{body}");
    let progress = rig.finish(Some(15.0), true).await;
    let last = progress.last().unwrap();
    assert_eq!(last["state"], "done", "{last}");
    assert!(last["error_arcsec"].as_f64().unwrap() < 60.0, "{last}");
    assert!(arcsec(eyepiece(&rig), entry(Body::Jupiter).place(rig.now())) < 60.0);
    assert!(arcsec(eyepiece(&rig), JUPITER) < 210.0);

    // This entry's stored fields are its place at J2000.0, not at the GoTo.
    rig.state
        .goto()
        .unwrap()
        .start_target(entry(Body::Jupiter).clone())
        .await
        .unwrap();
    let progress = rig.finish(Some(15.0), true).await;
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    assert!(arcsec(eyepiece(&rig), JUPITER) < 210.0);
    let view = rig.view().await;
    assert!(
        view["guidance"]["separation_deg"].as_f64().unwrap() < 0.05,
        "{view}"
    );
}

#[tokio::test(start_paused = true)]
async fn track_rates_follow_venus_for_half_an_hour_without_pointings() {
    let rig = tracker::Rig::new(
        VENUS_HOUR,
        entry(Body::Venus).at(VENUS_HOUR),
        Session::default(),
    )
    .await;
    // The mount has no rate error; no pointing or feedback is supplied.
    while rig.now() < VENUS_HOUR + 1800.0 {
        tokio::time::sleep(tracker::STEP).await;
    }
    assert_eq!(rig.tracker.state().state, "tracking");
    let moving = tracker_error(&rig, VENUS_1800);
    let fixed = tracker_error(&rig, VENUS);
    assert!(moving < 30.0, "moving Venus error {moving} arcsec");
    assert!(fixed > 60.0, "initial Venus error {fixed} arcsec");
}

#[tokio::test(start_paused = true)]
async fn live_track_and_its_view_follow_venus_for_twenty_minutes() {
    let rig = goto::Rig::new(VENUS_HOUR, 20.4, 100.3, true).await;
    let (ra, dec) = entry(Body::Venus).place(rig.now());
    rig.sim.point_eyepiece_at(ra, dec);
    rig.sync().await;
    rig.target("Venus");
    let (status, body) = live::request(&rig.app, "POST", "/api/track", json!({"on": true})).await;
    assert_eq!(status, 200, "{body}");
    // Two-second frames retain the live feedback cadence with fewer live solves.
    rig.controls.set_frame_interval(Duration::from_secs(2));
    while rig.now() < VENUS_HOUR + 1200.0 {
        rig.tick().await;
    }
    let view = rig.view().await;
    assert_eq!(view["track"]["state"], "tracking", "{view}");
    let moving = arcsec(eyepiece(&rig), VENUS_1200);
    let fixed = arcsec(eyepiece(&rig), VENUS);
    assert!(moving < 30.0, "moving Venus error {moving} arcsec");
    assert!(fixed > 30.0, "initial Venus error {fixed} arcsec");
    let target = &view["track"]["target"];
    assert!(
        arcsec(
            (
                target["ra_deg"].as_f64().unwrap(),
                target["dec_deg"].as_f64().unwrap()
            ),
            VENUS_1200,
        ) < 30.0,
        "{target}"
    );
}

#[tokio::test(start_paused = true)]
async fn a_followed_place_is_held_now_and_moves_on_with_venus() {
    let target = entry(Body::Venus).at(VENUS_HOUR);
    let followed = (target.ra_deg + 0.1, target.dec_deg - 0.05);
    let rig = tracker::Rig::new(VENUS_HOUR, target, Session::default()).await;
    tokio::time::sleep(Duration::from_secs(5)).await;
    rig.tracker.follow(followed.0, followed.1).unwrap();
    let first = rig.tracker.target().unwrap();
    assert!((first.0 - followed.0).abs() < 1e-9);
    assert!((first.1 - followed.1).abs() < 1e-9);
    let until = rig.now() + 1800.0;
    while rig.now() < until {
        tokio::time::sleep(tracker::STEP).await;
    }
    let later = rig.tracker.target().unwrap();
    // Astronomy Engine's half-hour motion, within one arcsecond in each axis.
    assert!((later.0 - first.0 - 0.023424).abs() * 3600.0 < 1.0);
    assert!((later.1 - first.1 + 0.009020).abs() * 3600.0 < 1.0);
}
