//! Oracles: inverse Rodrigues rotation for the place of the one sync, the
//! simulator's counts and true direction, and 106's failure words.
use crate::support::goto::{self as api, Rig, Stars};
use finder::{sky, targets::Target};
use scope_node::mount::Axis;
use simulator::mount::MountConfig;
use std::sync::Arc;

const CLUTCH: &str = "check the mount for a snag or a slipping clutch";

/// A mount whose base leans, pointing truly at `alt`, `az` with one sync there.
async fn one_sync(tilt: f64, toward: f64, alt: f64, az: f64) -> Rig {
    // At +4,500 counts each axis advances 1 degree less the 0.15 degree half
    // backlash, so the zero points lie 0.85 degrees below the unleaned place.
    let (a, h, w) = (az.to_radians(), alt.to_radians(), toward.to_radians());
    let v = [h.cos() * a.cos(), h.cos() * a.sin(), h.sin()];
    let k = [-w.sin(), w.cos(), 0.0];
    let (s, c) = (-tilt).to_radians().sin_cos();
    let dot = k[0] * v[0] + k[1] * v[1];
    let cross = [k[1] * v[2], -k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
    let v = [0, 1, 2].map(|i| c * v[i] + s * cross[i] + (1.0 - c) * dot * k[i]);
    let rig = super::tilt::rig_with(
        MountConfig {
            base_tilt_deg: tilt,
            base_tilt_toward_deg: toward,
            zero_points_deg: [
                v[1].atan2(v[0]).to_degrees() - 0.85,
                v[2].asin().to_degrees() - 0.85,
            ],
            backlash_deg: 0.3,
        },
        Arc::new(Stars),
    )
    .await;
    rig.move_to([4500, 4500]).await;
    for _ in 0..15 {
        rig.tick().await;
    }
    let truth = rig.mount.true_direction();
    assert!((truth.alt - alt).abs() < 0.001);
    assert!((truth.az - az).abs() < 0.001);
    rig.state.session().reset_model(false, rig.now()).unwrap();
    rig.sync().await;
    let model = rig.state.session().model(rig.now());
    assert_eq!(model.syncs.len(), 1);
    assert!(model.base_tilt.is_none());
    rig
}

fn place(rig: &Rig, alt: f64, az: f64) -> Target {
    let mut target = finder::targets::find("M42").unwrap().clone();
    let date = simulator::sky::horizontal_to_date(alt, az, simulator::Site::default(), rig.now());
    let (ra, dec) = simulator::sky::to_j2000(date, sky::julian_date(rig.now())).to_radec();
    target.ra_deg = ra.to_degrees();
    target.dec_deg = dec.to_degrees();
    target
}

/// Send the telescope to a place and return how the GoTo ended.
async fn go(rig: &Rig, alt: f64, az: f64) -> serde_json::Value {
    let target = place(rig, alt, az);
    rig.state
        .goto()
        .unwrap()
        .start_target(target)
        .await
        .unwrap();
    rig.finish(Some(15.0), true).await.pop().unwrap()
}

// US4-S1. The lean lies across the middle of the turn, either way round, where
// it changes the height most; one way works against the climb to 69 degrees.
// Each climb is a little more than the move's chord alone would excuse.
#[tokio::test(start_paused = true)]
async fn a_leaning_base_is_not_called_a_slipping_clutch() {
    for (turn, climb) in [(30.0, 3.0), (90.0, 7.0), (150.0, 9.0)] {
        for side in [90.0, -90.0] {
            let az = 107.2;
            let toward = az + turn / 2.0 + side;
            let rig = one_sync(4.4, toward, 69.0 - climb, az).await;
            let last = go(&rig, 69.0, az + turn).await;
            assert_eq!(last["state"], "done", "turn {turn} side {side}: {last}");
        }
    }
}

// US4-S2
#[tokio::test(start_paused = true)]
async fn a_level_base_with_one_sync_still_names_a_slipping_altitude_axis() {
    let rig = one_sync(0.0, 130.0, 30.0, 107.2).await;
    rig.mount.set_slip_per_move(Axis::Altitude, 360.0);
    let last = go(&rig, 70.0, 137.2).await;
    assert_eq!(last["state"], "failed", "{last}");
    let reason = last["reason"].as_str().unwrap();
    assert!(reason.starts_with("the altitude axis turned "), "{reason}");
    assert!(reason.ends_with(CLUTCH), "{reason}");
    assert!(rig.mount.true_direction().alt < 31.0);
}

// US4-S3. The azimuth turns 0.2 degrees as well: an unknown lean would be allowed
// 2.4 degrees of altitude for that, a known one is allowed none of it.
#[tokio::test(start_paused = true)]
async fn a_known_lean_still_names_four_arcminutes_of_slip() {
    let rig = Rig::new(api::START, 52.5, 107.2, true).await;
    rig.second().await;
    let from = rig.mount.true_direction();
    rig.mount.set_slip_per_move(Axis::Altitude, 360.0);
    let last = go(&rig, from.alt + 4.0 / 60.0, from.az + 0.2).await;
    assert_eq!(last["state"], "failed", "{last}");
    let reason = last["reason"].as_str().unwrap();
    let turn = reason
        .strip_prefix("the altitude axis turned ")
        .and_then(|rest| rest.split_once('′'))
        .expect(reason)
        .0;
    let turn: f64 = turn.parse().unwrap();
    assert!((turn - 4.0).abs() < 0.5, "{reason}");
    assert!(reason.ends_with(CLUTCH), "{reason}");
}
