//! 074 US1: measured aim points, gradual correction and centring.
//! Oracles: simulator truth (directions and eyepiece pixel), M42's catalogue
//! place, state saved before each operation, and the spec's literal bounds.
//! Distances use the haversine below, independently of the control loop.
//! All times are injected and paused; angular bounds are arcseconds.
use super::centre::{m42, Cause, Rig, CENTRE, FINDER_ARCSEC_PER_PX};
use finder::session::Aim;
use serde_json::{json, Value};

/// Leave the finder frames running, with a tapped aim displaced along 30°.
async fn aim_off(rig: &Rig, arcsec: f64) {
    let (x, y) = rig.sim.optics().eyepiece_px;
    let angle = 30.0_f64.to_radians();
    rig.state
        .session()
        .set_aim(
            Some(Aim {
                x: x + arcsec * angle.cos() / FINDER_ARCSEC_PER_PX,
                y: y + arcsec * angle.sin() / FINDER_ARCSEC_PER_PX,
            }),
            rig.now(),
        )
        .unwrap();
    rig.track_on().await;
    rig.sleep(30.0).await;
}

fn distance(a: (f64, f64), b: (f64, f64)) -> f64 {
    let (ra1, dec1) = (a.0.to_radians(), a.1.to_radians());
    let (ra2, dec2) = (b.0.to_radians(), b.1.to_radians());
    let h = ((dec2 - dec1) / 2.0).sin().powi(2)
        + dec1.cos() * dec2.cos() * ((ra2 - ra1) / 2.0).sin().powi(2);
    2.0 * h.sqrt().min(1.0).asin().to_degrees() * 3600.0
}

fn place(value: &Value) -> (f64, f64) {
    (
        value["ra_deg"].as_f64().unwrap(),
        value["dec_deg"].as_f64().unwrap(),
    )
}

fn same_aim(actual: &Value, expected: &Value) {
    for axis in ["x", "y"] {
        assert!(
            (actual[axis].as_f64().unwrap() - expected[axis].as_f64().unwrap()).abs() <= 1e-9,
            "aim {actual} differs from {expected} on {axis}"
        );
    }
}

/// Every read includes both the deadline and the initial instant.
async fn measured_within(rig: &Rig, seconds: f64) -> Value {
    for i in 0..=(seconds * 10.0) as usize {
        let session = rig.get("/api/session").await;
        if session["aim"]["source"] == "measured" {
            return session;
        }
        if i < (seconds * 10.0) as usize {
            rig.sleep(0.1).await;
        }
    }
    panic!("aim not measured within {seconds} s");
}

fn push(rig: &Rig, arcsec: f64) {
    // Horizon-axis hand movement, independent of Track and the pointing model.
    rig.sim.push_by(0.0, -arcsec / 3600.0);
}

fn true_eyepiece(rig: &Rig) -> (f64, f64) {
    let p = rig.sim.directions_at(rig.now()).eyepiece;
    (p.ra, p.dec)
}

fn imaging_near_m42(rig: &Rig) {
    let truth = rig.sim.imaging_truth();
    let off = distance((truth.ra_deg, truth.dec_deg), m42());
    assert!(off <= 25.0, "imaging centre {off} arcsec off M42");
}

fn aim_near_true_pixel(rig: &Rig, session: &Value) {
    let (x, y) = rig.sim.optics().eyepiece_px;
    let dx = session["aim"]["x"].as_f64().unwrap() - x;
    let dy = session["aim"]["y"].as_f64().unwrap() - y;
    assert!(dx.hypot(dy) <= 1.0, "aim {} vs ({x}, {y})", session["aim"]);
}

// S1: within 2 s, the 240″ measurement is in force with no held key.
#[tokio::test(start_paused = true)]
async fn nearby_measurement_is_in_force_with_track_on() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 240.0).await;
    rig.solve().await;
    let session = measured_within(&rig, 2.0).await;
    let imaging = rig.get("/api/imaging").await;
    same_aim(&session["aim"], &imaging["relation"]["aim"]);
    assert!(imaging["relation"].get("held").is_none(), "{imaging}");
}

// S2: true sky motion is at most 60″ over 5 s, with no push or model slip.
#[tokio::test(start_paused = true)]
async fn nearby_measurement_moves_gradually_without_a_push_or_slip() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 240.0).await;
    rig.solve().await;
    let first = true_eyepiece(&rig);
    for i in 0..=50 {
        let moved = distance(true_eyepiece(&rig), first);
        assert!(moved <= 60.0, "moved {moved} arcsec at {}", rig.now());
        let session = rig.get("/api/session").await;
        assert!(session["track"].get("push").is_none(), "{session}");
        assert!(!rig.state.session().model(rig.now()).slip_pending);
        if i < 50 {
            rig.sleep(0.1).await;
        }
    }
}

// S3: the imaging sensor reaches M42 within 25″ at 120 s, without a sync.
#[tokio::test(start_paused = true)]
async fn nearby_measurement_centres_the_imaging_camera_without_changing_the_model() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 240.0).await;
    let before = rig.get("/api/session").await;
    rig.solve().await;
    rig.sleep(120.0).await;
    imaging_near_m42(&rig);
    let after = rig.get("/api/session").await;
    assert_eq!(after["model"]["syncs"], before["model"]["syncs"]);
    assert_eq!(after["model"]["epoch"], before["model"]["epoch"]);
}

// S4: a 600″ measurement waits; a 6′ push is followed within 60 s, held
// within 60″ after 30 s, and Track off applies the measurement within 5 s.
#[tokio::test(start_paused = true)]
async fn far_measurement_waits_without_preventing_a_followed_push() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 600.0).await;
    let before = rig.get("/api/session").await;
    rig.solve().await;
    let solved_at = rig.now();
    let imaging = rig.get("/api/imaging").await;
    assert_eq!(imaging["relation"]["held"], true, "{imaging}");
    same_aim(&rig.get("/api/session").await["aim"], &before["aim"]);
    assert!(rig.now() - solved_at <= 2.0);
    push(&rig, 360.0);
    let pushed_at = rig.now();
    let mut followed = None;
    for _ in 0..=600 {
        let session = rig.get("/api/session").await;
        if session["track"]["push"]["state"] == "following" {
            followed = Some(place(&session["track"]["push"]));
            break;
        }
        rig.sleep(0.1).await;
    }
    let followed = followed.expect("push not followed within 60 s");
    assert!(rig.now() - pushed_at <= 60.0);
    assert!(distance(followed, m42()) >= 300.0, "followed {followed:?}");
    for _ in 0..300 {
        rig.sleep(0.1).await;
        rig.get("/api/session").await;
    }
    let after = rig.get("/api/session").await;
    let off = distance(place(&after["pointing"]), followed);
    assert!(off <= 60.0, "{off} arcsec from the followed place: {after}");
    rig.call("POST", "/api/track", json!({"on": false})).await;
    let mut applied = None;
    for i in 0..=50 {
        let session = rig.get("/api/session").await;
        if session["aim"]["source"] == "measured" {
            same_aim(&session["aim"], &imaging["relation"]["aim"]);
            applied = Some(session);
        }
        if i < 50 {
            rig.sleep(0.1).await;
        }
    }
    assert!(applied.is_some(), "Track off did not apply the held aim");
}

// S5: an aim change during a 10′ hand push never cancels its followed state
// and never pulls the session pointing within 400″ of M42 from t + 30 s.
#[tokio::test(start_paused = true)]
async fn measurement_during_a_push_keeps_following_where_the_tube_was_left() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 120.0).await;
    push(&rig, 600.0);
    let pushed_at = rig.now();
    rig.solve().await;
    let mut followed = false;
    for _ in 0..=900 {
        let session = rig.get("/api/session").await;
        if session["track"]["push"]["state"] == "following" {
            followed = true;
        }
        if followed {
            assert_eq!(session["track"]["push"]["state"], "following", "{session}");
        }
        if rig.now() - pushed_at >= 30.0 {
            let off = distance(place(&session["pointing"]), m42());
            assert!(off > 400.0, "pointing {off} arcsec from M42: {session}");
        }
        rig.sleep(0.1).await;
    }
    assert!(followed, "the hand push was never followed");
}

// S6: centring with a relation-measured aim leaves that exact pixel in force
// and corrects a 2′ hand displacement to within 25″ of M42.
#[tokio::test(start_paused = true)]
async fn centring_keeps_the_relation_measured_aim() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 240.0).await;
    rig.solve().await;
    rig.sleep(120.0).await;
    let before = rig.get("/api/session").await;
    assert_eq!(before["aim"]["source"], "measured");
    rig.sim.stop_frames();
    push(&rig, 120.0);
    rig.solve().await;
    rig.call("POST", CENTRE, json!({})).await;
    rig.sim.start_frames();
    rig.sleep(30.0).await;
    same_aim(&rig.get("/api/session").await["aim"], &before["aim"]);
    imaging_near_m42(&rig);
}

async fn centre_tapped_aim(rig: &Rig) {
    rig.displace(Cause::Aim, 390.0, 30.0).await;
    rig.solve().await;
    rig.call("POST", CENTRE, json!({})).await;
    rig.sim.start_frames();
    rig.sleep(30.0).await;
    let session = rig.get("/api/session").await;
    assert_eq!(session["aim"]["source"], "measured");
    aim_near_true_pixel(rig, &session);
    imaging_near_m42(rig);
}

// S7: before any relation measurement, the first live pointing after a
// centring still re-takes a tapped aim, within 1 px of simulator truth.
#[tokio::test(start_paused = true)]
async fn centring_re_takes_a_tapped_aim() {
    centre_tapped_aim(&Rig::new(17.0).await).await;
}

// S8: that re-take is not a relation measurement; turning the ring screws
// by 120″ still allows another centring to re-take the new true pixel.
#[tokio::test(start_paused = true)]
async fn centring_re_takes_again_after_the_ring_screws_turn() {
    let rig = Rig::new(17.0).await;
    centre_tapped_aim(&rig).await;
    rig.sim.stop_frames();
    let (x, y) = rig.sim.optics().eyepiece_px;
    let angle = 30.0_f64.to_radians();
    rig.sim.turn_ring_screws((
        x + 120.0 * angle.cos() / FINDER_ARCSEC_PER_PX,
        y + 120.0 * angle.sin() / FINDER_ARCSEC_PER_PX,
    ));
    rig.solve().await;
    rig.call("POST", CENTRE, json!({})).await;
    rig.sim.start_frames();
    rig.sleep(30.0).await;
    aim_near_true_pixel(&rig, &rig.get("/api/session").await);
    imaging_near_m42(&rig);
}

// S9: the frame that moved the aim cannot also centre; a second solve can.
#[tokio::test(start_paused = true)]
async fn centring_refuses_an_aim_change_after_the_imaging_frame_began() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 240.0).await;
    let solve = rig.solve().await;
    measured_within(&rig, 2.0).await;
    let (status, answer) = super::nudge::write(&rig.app, "POST", CENTRE, json!({})).await;
    assert_eq!(status, 409, "{answer}");
    let frame_id = solve["frame_id"].as_u64().unwrap();
    assert_eq!(
        answer["error"],
        format!("the aim point moved after imaging frame {frame_id}: take another and solve it")
    );
    rig.solve().await;
    let (status, answer) = super::nudge::write(&rig.app, "POST", CENTRE, json!({})).await;
    assert_eq!(status, 200, "{answer}");
}

// S10: documentation uses the owner's exact bounds and refusal words.
#[test]
fn docs_describe_the_measured_aim_and_centring() {
    let readme = include_str!("../../README.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for words in [
        "within 5′ of the one in force is in force from the next live solve",
        "at no more than 10″/s on the sky",
        "waits while Track is on",
        "the aim point moved after imaging frame",
    ] {
        assert!(readme.contains(words), "README lacks {words}");
    }
    assert!(!readme.contains("held back instead of applied"));
    assert!(include_str!("../../../../GLOSSARY.md")
        .contains("Once the relation has measured the aim point, a centring leaves it as it is"));
}

// FR-001: a no-op Track on keeps a far reading held; starting Track for
// another target applies it before the new run, without waiting for a frame.
#[tokio::test(start_paused = true)]
async fn starting_track_for_another_target_applies_a_held_measurement() {
    let rig = Rig::new(17.0).await;
    aim_off(&rig, 600.0).await;
    rig.solve().await;
    let measured = rig.get("/api/imaging").await["relation"]["aim"].clone();
    assert!(rig.state.session().held_aim().is_some());
    rig.call("POST", "/api/track", json!({"on": true})).await;
    assert!(rig.state.session().held_aim().is_some());
    rig.sim.stop_frames();
    rig.call("PUT", "/api/session", json!({"target": "M43"}))
        .await;
    rig.call("POST", "/api/track", json!({"on": true})).await;
    assert!(rig.state.session().held_aim().is_none());
    let session = rig.get("/api/session").await;
    assert_eq!(session["aim"]["source"], "measured");
    same_aim(&session["aim"], &measured);
}

// FR-002: only a relation measurement persists the new mark; taps and reset
// remove it. Restart retains the mark, but never its run-only change time.
#[test]
fn relation_mark_survives_reload_and_is_cleared_by_a_tap_or_reset() {
    use finder::session::Session;
    let scratch = crate::support::Scratch::new("aim-relation-mark");
    let path = scratch.0.join("session.json");
    let stored = || -> Value { serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap() };
    let session = Session::with_state_file(&path).unwrap();
    let aim = Aim { x: 700.0, y: 420.0 };
    session.set_measured_aim(aim, 100.0).unwrap();
    assert_eq!(stored()["aim_from_relation"], true);
    assert_eq!(session.aim_changed_at(), Some(100.0));
    let session = Session::with_state_file(&path).unwrap();
    assert_eq!(
        session.snapshot(101.0).aim.unwrap().source,
        Some("measured")
    );
    assert_eq!(session.aim_changed_at(), None);
    session.edit(Default::default(), 101.0).unwrap();
    assert_eq!(stored()["aim_from_relation"], true);
    session.set_aim(Some(aim), 102.0).unwrap();
    assert!(stored().get("aim_from_relation").is_none());
    session.set_measured_aim(aim, 103.0).unwrap();
    session.set_aim(None, 104.0).unwrap();
    assert!(stored().get("aim_from_relation").is_none());
    assert!(stored().get("aim_changed_at").is_none());

    // A mark without an aim point cannot survive a read/write cycle.
    let mut no_aim = stored();
    no_aim["aim_from_relation"] = json!(true);
    std::fs::write(&path, serde_json::to_vec(&no_aim).unwrap()).unwrap();
    let session = Session::with_state_file(&path).unwrap();
    session.edit(Default::default(), 105.0).unwrap();
    assert!(stored().get("aim_from_relation").is_none());
}

// Operator-approved restart recovery: its gear-loading and fresh-solve steps
// are still starting, with no false push. The unchanged 073 oracle is the
// simulator's true place within 60″ of M42 from 30 s after resuming.
#[tokio::test(start_paused = true)]
async fn restart_recovery_stays_starting_until_steady_and_does_not_read_a_push() {
    for heartbeat_loss in [true, false] {
        let rig = crate::support::faults::Rig::tracking_m42().await;
        let began = rig.now();
        if heartbeat_loss {
            rig.controls.set_unresponsive(true);
        } else {
            rig.mount.set_answering(false);
        }
        loop {
            let view = rig.view().await;
            if view["track"]["state"] == "restarting" {
                break;
            }
            assert!(rig.now() - began <= 6.0, "{view}");
            rig.tick().await;
        }
        while rig.now() - began < if heartbeat_loss { 2.0 } else { 6.0 } {
            rig.tick().await;
        }
        rig.controls.set_unresponsive(false);
        rig.mount.set_answering(true);
        loop {
            let view = rig.view().await;
            if view["track"]["state"] == "tracking" {
                break;
            }
            assert!(rig.now() - began <= 15.0, "{view}");
            rig.tick().await;
        }
        let tracker = rig.state.session().tracker().unwrap();
        for i in 0..=350 {
            let view = rig.view().await;
            assert_eq!(view["track"]["state"], "tracking", "{view}");
            assert!(view["track"].get("push").is_none(), "{view}");
            if !tracker.steady() {
                assert_eq!(tracker.pause(), Some("starting"), "{view}");
            }
            if i >= 300 {
                let off = distance(rig.true_place(), m42());
                assert!(off <= 60.0, "{off} arcsec from M42 after recovery");
            }
            rig.tick().await;
        }
        assert!(tracker.steady(), "restart recovery never became steady");
    }
}

/// A centred, stopped mount with its real, unpreloaded simulator gears.
async fn ready_to_track() -> crate::support::goto::Rig {
    let rig = crate::support::goto::Rig::new(crate::support::goto::START, 50.0, 120.0, true).await;
    let (ra, dec) = m42();
    rig.sim.point_eyepiece_at(ra, dec);
    rig.sync().await;
    for _ in 0..10 {
        if distance(place(&rig.view().await["pointing"]), m42()) < 60.0 {
            return rig;
        }
        rig.tick().await;
    }
    panic!("no centred live solve: {}", rig.view().await);
}

// Operator decision: Track on (including Here, shared with MCP) waits for
// its guarded startup recovery and a fresh solve, then permits a subs claim.
#[tokio::test(start_paused = true)]
async fn track_on_answers_after_startup_recovery() {
    for here in [false, true] {
        let rig = ready_to_track().await;
        let began = rig.now();
        let (status, answer) = super::nudge::write(
            &rig.app,
            "POST",
            "/api/track",
            json!({"on": true, "here": here}),
        )
        .await;
        assert_eq!(status, 200, "{answer}");
        assert_eq!(answer["track"]["state"], "tracking", "{answer}");
        assert!(answer.get("goto").is_none(), "{answer}");
        let tracker = rig.state.session().tracker().unwrap();
        assert!(tracker.steady(), "answered before recovery: {answer}");
        assert!(rig.now() - began <= 30.1, "startup exceeded its 30 s bound");
        tracker.gap().await;
        assert!(tracker.steered_by_subs(), "startup prevented a subs claim");
    }
}

// Operator decision: no fresh solve must not hang Track on. The injected
// clock bounds its wait at 30 s, within one 100 ms polling interval.
#[tokio::test(start_paused = true)]
async fn track_on_without_fresh_frames_answers_at_the_recovery_bound() {
    let rig = ready_to_track().await;
    rig.controls.stop_frames();
    // Drain the frame already exposed before stopping the camera.
    for _ in 0..10 {
        rig.tick().await;
    }
    let began = rig.now();
    let (status, answer) = tokio::time::timeout(
        std::time::Duration::from_secs_f64(30.1),
        super::nudge::write(&rig.app, "POST", "/api/track", json!({"on": true})),
    )
    .await
    .expect("Track on hung without a fresh solve");
    assert_eq!(status, 200, "{answer}");
    assert_eq!(answer["track"]["state"], "tracking", "{answer}");
    let elapsed = rig.now() - began;
    assert!((30.0..=30.1).contains(&elapsed), "waited {elapsed} s");
    assert_ne!(
        rig.state.session().tracker().unwrap().pause(),
        Some("starting")
    );
}

// The GoTo's guarded approach already loads the gears: startup must not make
// another loading excursion. Oracle: simulator truth within the existing 60″
// hold bound, every 100 ms for 5 s from the first tracking read.
#[tokio::test(start_paused = true)]
async fn goto_landing_starts_tracking_without_another_loading_excursion() {
    let rig = Rig::new(17.0).await;
    let (x, y) = rig.sim.optics().eyepiece_px;
    rig.state
        .session()
        .set_aim(Some(Aim { x, y }), rig.now())
        .unwrap();
    let answer = rig.call("POST", "/api/track", json!({"on": true})).await;
    assert_eq!(answer["track"]["state"], "armed", "{answer}");
    rig.wait("/api/session", |view| view["track"]["state"] == "tracking")
        .await;
    for i in 0..=50 {
        let off = distance(true_eyepiece(&rig), m42());
        assert!(off <= 60.0, "{off} arcsec from M42 after startup");
        if i < 50 {
            rig.sleep(0.1).await;
        }
    }
}
