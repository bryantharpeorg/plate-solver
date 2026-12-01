//! 067 US4: simulator eyepiece truth and M42's catalog place are the oracles.
//! Counted places agree within 120″ (altitude within 20″ without refraction);
//! slew readings within 0.5°, destinations within 0.1°, distances within 0.5°.
use crate::support::goto::Rig;
use axum::{body::Body, http::Request};
use finder::{model::separation, targets};
use serde_json::json;
use tower::ServiceExt;

const START: f64 = 1_768_528_800.0;

async fn track_on(rig: &Rig) {
    let response = rig
        .app
        .clone()
        .oneshot(
            Request::post("/api/track")
                .header("host", "localhost")
                .header("content-type", "application/json")
                .body(Body::from(json!({"on": true}).to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), 200);
}

fn turn(a: f64, b: f64) -> f64 {
    (a - b + 180.0).rem_euclid(360.0) - 180.0
}

#[tokio::test(start_paused = true)]
async fn counted_needs_a_sync_and_tracks_the_eyepiece_in_j2000_without_refraction() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    let mut without_sync = false;
    let mut synced = false;
    for _ in 0..100 {
        let view = rig.view().await;
        if !view["model"].is_null() {
            synced = true;
            break;
        }
        if view["mount"]["connected"] == true {
            assert!(view["mount"].get("counted").is_none(), "{view}");
            without_sync = true;
        }
        rig.tick().await;
    }
    assert!(without_sync, "no connected reading before the first sync");
    assert!(synced, "no model appeared");
    rig.second().await;
    track_on(&rig).await;
    let mut tracking = false;
    for _ in 0..5000 {
        let view = rig.view().await;
        if view["track"]["state"] == "tracking" {
            tracking = true;
            break;
        }
        assert!(
            !matches!(view["goto"]["state"].as_str(), Some("failed" | "halted")),
            "{view}"
        );
        rig.tick().await;
    }
    assert!(tracking, "Track never started");
    for _ in 0..10 {
        rig.tick().await;
    }
    let view = rig.view().await;
    assert_eq!(view["track"]["state"], "tracking", "{view}");
    let counted = &view["mount"]["counted"];
    assert_eq!(counted["source"], "counts", "{view}");
    let truth = rig.sim.telescope().eyepiece;
    let alt = counted["alt_deg"].as_f64().unwrap();
    let az = counted["az_deg"].as_f64().unwrap();
    assert!(
        (alt - truth.alt).abs() * 3600.0 < 120.0,
        "{view}: {truth:?}"
    );
    assert!(
        turn(az, truth.az).abs() * 3600.0 < 120.0,
        "{view}: {truth:?}"
    );
    assert!((alt - truth.alt).abs() * 3600.0 < 20.0, "{view}: {truth:?}");
    let target = targets::find("M42").unwrap();
    let ra = counted["ra_deg"].as_f64().unwrap();
    let dec = counted["dec_deg"].as_f64().unwrap();
    assert!(turn(ra, target.ra_deg).abs() * 3600.0 < 120.0, "{view}");
    assert!((dec - target.dec_deg).abs() * 3600.0 < 120.0, "{view}");
    assert!(
        separation(ra, dec, target.ra_deg, target.dec_deg) * 3600.0 < 120.0,
        "{view}"
    );
    let age = view["time"].as_f64().unwrap() - counted["time"].as_f64().unwrap();
    assert!((0.0..=0.5).contains(&age), "{view}");
}

#[tokio::test(start_paused = true)]
async fn slew_counted_places_and_destination_follow_the_true_eyepiece() {
    let rig = Rig::new(START, 50.0, 120.0, true).await;
    rig.second().await;
    rig.target("M81");
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let mut samples = Vec::new();
    let mut reads = Vec::new();
    let mut arrival = None;
    let progress = rig
        .finish_with(Some(15.0), true, |goto| {
            // snapshot and the GoTo read share this paused instant; no await
            // between them can advance the mount or change the model.
            let mount =
                serde_json::to_value(rig.state.session().snapshot(rig.now()).mount).unwrap();
            let truth = rig.sim.telescope().eyepiece;
            samples.push((rig.now(), truth.alt, truth.az));
            if arrival.is_none() && goto["state"] == "solving" {
                arrival = Some((truth.alt, truth.az));
            }
            if goto["state"] == "slewing" && mount["moving"] == true {
                reads.push((mount, goto.clone()));
            }
        })
        .await;
    assert_eq!(progress.last().unwrap()["state"], "done", "{progress:?}");
    assert!(progress.last().unwrap().get("destination").is_none());
    let (end_alt, end_az) = arrival.expect("no solving read");
    let mut distinct = Vec::new();
    for (mount, goto) in reads {
        let counted = &mount["counted"];
        let time = counted["time"].as_f64().expect("counted time during slew");
        if distinct.last().is_some_and(|&(last, _, _)| last == time) {
            continue;
        }
        let alt = counted["alt_deg"].as_f64().unwrap();
        let az = counted["az_deg"].as_f64().unwrap();
        let &(at, true_alt, true_az) = samples
            .iter()
            .min_by(|a, b| (a.0 - time).abs().total_cmp(&(b.0 - time).abs()))
            .unwrap();
        assert!((at - time).abs() < 0.051, "no truth at {time}: {at}");
        assert!((alt - true_alt).abs() < 0.5, "{mount}: truth {true_alt}");
        assert!(turn(az, true_az).abs() < 0.5, "{mount}: truth {true_az}");
        let destination = &goto["destination"];
        assert!(
            separation(
                destination["az_deg"].as_f64().expect("destination azimuth"),
                destination["alt_deg"]
                    .as_f64()
                    .expect("destination altitude"),
                end_az,
                end_alt,
            ) < 0.1,
            "{goto}: arrival {end_alt}, {end_az}"
        );
        let to_go = destination["to_go_deg"].as_f64().expect("distance to go");
        let true_to_go = separation(true_az, true_alt, end_az, end_alt);
        assert!(
            (to_go - true_to_go).abs() < 0.5,
            "{goto}: truth {true_to_go}"
        );
        if distinct.is_empty() {
            assert!(to_go > 5.0, "{goto}");
        }
        distinct.push((time, alt, az));
    }
    assert!(
        distinct.len() >= 5,
        "only {} counted readings",
        distinct.len()
    );
    let (_, first_alt, first_az) = distinct[0];
    let &(_, last_alt, last_az) = distinct.last().unwrap();
    assert!(separation(first_az, first_alt, last_az, last_alt) > 5.0);
}
