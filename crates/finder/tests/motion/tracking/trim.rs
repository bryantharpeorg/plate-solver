//! 074 US3: the simulator's physical eyepiece is the oracle, in paused time.
//! Sky distances use separation's 2 asin(d/2); bounds are 450″ and 60″.
use crate::support::tracker::{equatorial, error, Rig, START, STEP};
use finder::{model::separation, session::Session, targets};
use math_core::UnitVector;

fn true_place(rig: &Rig) -> UnitVector {
    let direction = rig.mount.true_direction();
    equatorial(direction.alt, direction.az, rig.now())
}

fn distance(a: UnitVector, b: UnitVector) -> f64 {
    let (ra, dec) = a.to_radec();
    let (rb, db) = b.to_radec();
    separation(
        ra.to_degrees(),
        dec.to_degrees(),
        rb.to_degrees(),
        db.to_degrees(),
    ) * 3600.0
}

async fn second(rig: &Rig) {
    for _ in 0..20 {
        tokio::time::sleep(STEP).await;
    }
    assert_eq!(rig.tracker.state().state, "tracking");
}

// US3-S6: warm up 60 s on M42, push up 1′ each second for 10 s, handing
// over M42 errors only below 5′ as the session does, then wait 5 s and follow
// the true J2000 place. Every subsequent read stays >450″ from M42, and every
// read from 30 s after following is <=60″ from that place, for 120 s.
#[tokio::test(start_paused = true)]
async fn a_followed_push_keeps_its_place_and_the_rate_it_learned() {
    let rig = Rig::new(
        START,
        targets::find("M42").unwrap().clone(),
        Session::default(),
    )
    .await;
    for _ in 0..60 {
        let [east, north] = rig.truth_error();
        rig.tracker.pointing(east, north);
        second(&rig).await;
    }
    for n in 0..15 {
        if n < 10 {
            rig.mount.push_by(0.0, 1.0 / 60.0);
        }
        let [east, north] = rig.truth_error();
        if east.hypot(north) < 300.0 {
            rig.tracker.pointing(east, north);
        }
        second(&rig).await;
    }
    let followed = true_place(&rig);
    let (ra, dec) = followed.to_radec();
    let learned = rig.tracker.state().tracking_offset;
    assert!(learned.iter().any(|rate| rate.abs() > 0.1));
    assert!(!rig.tracker.state().samples.is_empty());
    rig.tracker
        .follow(ra.to_degrees(), dec.to_degrees())
        .unwrap();
    assert_eq!(rig.tracker.state().tracking_offset, learned);
    assert!(rig.tracker.state().samples.is_empty());
    assert_eq!(rig.tracker.state().noise_arcsec, None);
    // A first post-follow pointing has no previous interval to integrate.
    rig.tracker.pointing(0.0, 0.0);
    assert_eq!(rig.tracker.state().tracking_offset, learned);
    let at = rig.now();
    for n in 0..=120 {
        let place = true_place(&rig);
        let from_m42 = distance(place, rig.target.vector());
        assert!(
            from_m42 > 450.0,
            "pulled back to {from_m42}″ at {}",
            rig.now() - at
        );
        if n >= 30 {
            let from_follow = distance(place, followed);
            assert!(
                from_follow <= 60.0,
                "left followed place by {from_follow}″ at {}",
                rig.now() - at
            );
        }
        if n < 120 {
            let [east, north] = error(place, followed);
            rig.tracker.pointing(east, north);
            second(&rig).await;
        }
    }
    rig.tracker.stop("stopped").await;
}

// US3-S7: literal owner-approved README words are the docs oracle.
#[test]
fn readme_describes_the_gentle_rate_and_the_followed_push() {
    let readme = include_str!("../../../README.md");
    for words in [
        "a tenth of the error each second",
        "at most 6 s",
        "a followed push keeps the rate it learned",
    ] {
        assert!(readme.contains(words), "README lacks {words:?}");
    }
}
