//! US3-S1/S2: exact settings, the simulator's mount truth and the files on
//! disk are the oracles. Stopping an exposure takes at most 5 s of paused time.

use std::time::Duration;

use axum::http::StatusCode;
use serde_json::json;

use super::imaging_align::{call, last_after, ready, rig, start, wait_until, Setup};

#[tokio::test(start_paused = true)]
async fn stop_restores_settings_keeps_only_the_last_frame_and_releases_the_camera() {
    let scratch = crate::support::Scratch::new("imaging-align-stop");
    let folder = scratch.0.join("imaging");
    let rig = rig(
        (700.0, 420.0),
        Setup {
            folder: Some(folder.clone()),
            ..Setup::default()
        },
    );
    ready(&rig.app).await;
    let (status, view) = call(&rig.app, "DELETE", "/api/imaging/align", json!(null)).await;
    assert_eq!(status, StatusCode::OK);
    assert!(view.get("align").is_none(), "{view}");
    let (status, settings) = call(
        &rig.app,
        "PUT",
        "/api/imaging/settings",
        json!({"exposure_ms": 2000,
            "roi": {"x": 0, "y": 0, "width": 618, "height": 410},
            "save_at_node": true}),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{settings}");
    let mount = rig.sim.mount().unwrap();
    let direction = mount.true_direction();
    start(&rig.app, json!({})).await;
    let mut after = 0;
    for _ in 0..3 {
        after = last_after(&rig.app, after).await["frame_id"]
            .as_u64()
            .unwrap();
    }
    let (status, view) = call(&rig.app, "DELETE", "/api/imaging/align", json!(null)).await;
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["align"]["state"], "ended");
    assert_eq!(view["align"]["ended"], "stopped");
    assert!(view["align"].get("error").is_none(), "{view}");
    assert_eq!(view["settings"], settings["settings"]);
    assert_eq!(mount.true_direction(), direction);
    let files: Vec<_> = std::fs::read_dir(folder.join("frames"))
        .unwrap()
        .flat_map(|date| std::fs::read_dir(date.unwrap().path()).unwrap())
        .map(|entry| entry.unwrap().path())
        .collect();
    assert_eq!(files.len(), 2, "{files:?}");
    let fits = files
        .iter()
        .find(|file| file.extension().is_some_and(|ext| ext == "fits"))
        .expect("the last FITS frame");
    assert!(
        files.contains(&fits.with_extension("solve.json")),
        "{files:?}"
    );
    assert_eq!(
        call(&rig.app, "POST", "/api/imaging/frame", json!(null))
            .await
            .0,
        StatusCode::OK
    );
}

#[tokio::test(start_paused = true)]
async fn stop_aborts_a_long_exposure_before_it_finishes() {
    let rig = rig((700.0, 420.0), Setup::default());
    rig.sim.push_to(40.0, 0.0);
    ready(&rig.app).await;
    start(&rig.app, json!({"exposure_ms": 60000})).await;
    wait_until(&rig.app, |v| {
        v["frame"]["purpose"] == "align" && v["frame"]["state"] == "exposing"
    })
    .await;
    let (status, view) = tokio::time::timeout(
        Duration::from_secs(5),
        call(&rig.app, "DELETE", "/api/imaging/align", json!(null)),
    )
    .await
    .expect("stop must abort rather than wait for the 60 s exposure");
    assert_eq!(status, StatusCode::OK, "{view}");
    assert_eq!(view["align"]["ended"], "stopped");
    assert_eq!(view["align"]["frames"], 0);
    assert_eq!(view["frame"]["state"], "aborted");
}

/// The exposure and the node copy are the console's own settings: they come back
/// although the link is gone when the alignment ends.
#[tokio::test(start_paused = true)]
async fn its_own_settings_come_back_although_the_link_is_gone_at_the_end() {
    let rig = rig((700.0, 420.0), Setup::default());
    ready(&rig.app).await;
    let edit = json!({"exposure_ms": 2000, "save_at_node": true});
    let (status, _) = call(&rig.app, "PUT", "/api/imaging/settings", edit).await;
    assert_eq!(status, StatusCode::OK);
    start(&rig.app, json!({"exposure_ms": 8000})).await;
    wait_until(&rig.app, |v| v["frame"]["state"] == "exposing").await;
    rig.sim.set_unresponsive(true);
    wait_until(&rig.app, |v| v["state"] != "ready").await;
    // It would go on by itself with the link: the observer ends it now.
    let (_, view) = call(&rig.app, "DELETE", "/api/imaging/align", json!(null)).await;
    assert_eq!(view["align"]["state"], "ended", "{view}");
    assert_ne!(view["state"], "ready", "{view}");
    rig.sim.set_unresponsive(false);
    let view = wait_until(&rig.app, |v| v["state"] == "ready").await;
    assert_eq!(view["settings"]["exposure_ms"], 2000.0, "{view}");
    assert_eq!(view["settings"]["save_at_node"], true, "{view}");
}
