//! 062 US14: HTTP controls compared with simulator truth (1″ for a screw
//! turn, 2 px for alignment, 1′ after GoTo). Route bodies and calibration
//! verdicts are exact; every wait uses the simulator's paused clock.

use crate::{
    setup_goto::{sim_console, Console},
    support::{live, mcp, Scratch},
};
use axum::{body::Body, http::Request};
use math_core::{angular_distance, UnitVector};
use scope_node::mount::{Axis, Mount};
use serde_json::{json, Value};
use simulator::{DustShadow, LightPath, Simulator};
use std::time::Duration;
use tower::ServiceExt;

const FOCUS: &str = "/api/sim/finder-focus";
const SCREWS: &str = "/api/sim/ring-screws";
const LIGHT: &str = "/api/sim/light-path";
const CAL: &str = "/api/imaging/calibration";

#[tokio::test(start_paused = true)]
async fn hands_are_simulation_only_and_keep_origin_and_json_guards() {
    let offline = mcp::app(mcp::state(), "127.0.0.1");
    let scratch = Scratch::new("sim-hands-routes");
    let console = sim_console(&scratch.0).await;
    for (path, body) in [
        (FOCUS, json!({"focus_error": 0})),
        (SCREWS, json!({"eyepiece_px": {"x": 700, "y": 420}})),
        (LIGHT, json!({"cover": false, "flat_panel": null})),
    ] {
        for method in ["GET", "POST"] {
            let (status, answer) = live::request(&offline, method, path, body.clone()).await;
            assert_eq!(status, 404);
            assert_eq!(answer, json!({"error": format!("no API route {path}")}));
            console.ok(method, path, body.clone()).await;
            let response = console
                .app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(method)
                        .uri(path)
                        .header("host", "localhost")
                        .header("origin", "http://elsewhere.example")
                        .header("content-type", "application/json")
                        .body(Body::from(body.to_string()))
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(response.status(), 403, "{method} {path}");
        }
        for (content_type, body, expected) in [
            (None, "{}", 415),
            (Some("application/json"), "{", 400),
            (Some("application/json"), "{\"unknown\":true}", 400),
        ] {
            let mut request = Request::post(path);
            if let Some(content_type) = content_type {
                request = request.header("content-type", content_type);
            }
            let response = console
                .app
                .clone()
                .oneshot(request.body(Body::from(body)).unwrap())
                .await
                .unwrap();
            assert_eq!(response.status(), expected, "{path}");
        }
    }
    let sim = console.state.simulator().unwrap();
    assert_eq!(sim.finder_focus_error(), 0.0);
    assert_eq!(sim.optics().eyepiece_px, (700.0, 420.0));
    assert!(!sim.light_path().cover);
}

#[tokio::test(start_paused = true)]
async fn finder_focuser_reads_its_own_value_and_rejects_out_of_range_values() {
    let scratch = Scratch::new("sim-hands-focus");
    let console = sim_console(&scratch.0).await;
    let sim = console.state.simulator().unwrap();
    for focus in [-100.0, 100.0, 3.0] {
        let body = json!({"focus_error": focus});
        assert_eq!(console.ok("POST", FOCUS, body.clone()).await, body);
        assert_eq!(console.get(FOCUS).await, body);
        assert_eq!(sim.finder_focus_error(), focus);
        assert_eq!(sim.focus_error(), 0.0);
    }
    for focus in [101.0, -101.0] {
        let (status, body) =
            live::request(&console.app, "POST", FOCUS, json!({"focus_error": focus})).await;
        assert_eq!(status, 400);
        assert_eq!(
            body,
            json!({"error": "focus_error must be a number from -100 to 100"})
        );
        assert_eq!(sim.finder_focus_error(), 3.0);
    }
}

async fn counts(sim: &Simulator) -> [i32; 2] {
    let mount = sim.mount().unwrap();
    [
        mount.state(Axis::Azimuth).await.position,
        mount.state(Axis::Altitude).await.position,
    ]
}

fn separation_arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    angular_distance(
        UnitVector::from_radec(a.0.to_radians(), a.1.to_radians()),
        UnitVector::from_radec(b.0.to_radians(), b.1.to_radians()),
    )
    .to_degrees()
        * 3600.0
}

async fn turn(console: &Console, x: f64, y: f64) {
    let sim = console.state.simulator().unwrap();
    let before = sim.telescope();
    let axes = counts(&sim).await;
    let body = json!({"eyepiece_px": {"x": x, "y": y}});
    assert_eq!(console.ok("POST", SCREWS, body.clone()).await, body);
    assert_eq!(console.get(SCREWS).await, body);
    assert_eq!(sim.optics().eyepiece_px, (x, y));
    let after = sim.telescope();
    assert!(
        separation_arcsec(
            (before.eyepiece.ra, before.eyepiece.dec),
            (after.eyepiece.ra, after.eyepiece.dec)
        ) < 1.0
    );
    assert!(
        separation_arcsec(
            (before.camera.ra, before.camera.dec),
            (after.camera.ra, after.camera.dec)
        ) > 60.0
    );
    assert_eq!(counts(&sim).await, axes);
}

async fn alignment_at(console: &Console, x: f64, y: f64, middle: bool) -> Value {
    let view = console
        .until("/api/imaging", |v| {
            let centre = &v["align"]["last"]["centre"];
            centre["x"].as_f64().is_some_and(|n| (n - x).abs() < 2.0)
                && centre["y"].as_f64().is_some_and(|n| (n - y).abs() < 2.0)
        })
        .await;
    assert_eq!(view["align"]["last"]["outcome"], "measured");
    assert_eq!(view["align"]["last"]["centre"]["middle"], middle);
    view
}

#[tokio::test(start_paused = true)]
async fn ring_screws_move_the_finder_camera_while_the_eyepiece_and_counts_stay() {
    let scratch = Scratch::new("sim-hands-screws");
    let console = sim_console(&scratch.0).await;
    console
        .until("/api/imaging", |v| v["state"] == "ready")
        .await;
    console
        .until("/api/session", |v| {
            v["model"]["syncs"].as_u64().unwrap_or(0) > 0
        })
        .await;
    assert!(console
        .state
        .session()
        .snapshot(live::START)
        .track
        .is_none());
    turn(&console, 1300.0, 100.0).await;
    // Wait for live solves of the new view before starting the alignment.
    tokio::time::sleep(Duration::from_secs(10)).await;
    console.ok("POST", "/api/imaging/align", json!({})).await;
    let outside = alignment_at(&console, 1300.0, 100.0, false).await;
    assert_eq!(outside["align"]["last"]["done"], false);
    turn(&console, 700.0, 420.0).await;
    alignment_at(&console, 700.0, 420.0, true).await;
    console
        .until("/api/imaging", |v| v["align"]["last"]["done"] == true)
        .await;
    console
        .ok("DELETE", "/api/imaging/align", Value::Null)
        .await;
    console.ok("POST", "/api/goto", Value::Null).await;
    let done = console
        .until("/api/session", |v| {
            matches!(
                v["goto"]["state"].as_str(),
                Some("done" | "failed" | "halted")
            )
        })
        .await;
    assert_eq!(done["goto"]["state"], "done", "{done}");
    let sim = console.state.simulator().unwrap();
    let eyepiece = sim.telescope().eyepiece;
    let mount = sim.mount().unwrap().true_direction();
    assert!(separation_arcsec((eyepiece.az, eyepiece.alt), (mount.az, mount.alt)) < 60.0);
    // Off-frame pixels remain valid, with the same physical invariants.
    turn(&console, -300.0, 420.0).await;
}

async fn calibration_ends(console: &Console, expected: &str) -> Value {
    let view = console
        .until(CAL, |v| {
            matches!(
                v["set"]["state"].as_str(),
                Some("done" | "failed" | "needs_darks" | "stopped")
            )
        })
        .await;
    assert_eq!(view["set"]["state"], expected, "{view}");
    view
}

#[tokio::test(start_paused = true)]
async fn covers_pass_the_dark_test_and_panel_flats_wait_for_their_darks() {
    let scratch = Scratch::new("sim-hands-light");
    let console = sim_console(&scratch.0).await;
    let sim = console.state.simulator().unwrap();
    let dust = vec![DustShadow {
        x: 300.0,
        y: 200.0,
        radius_px: 10.0,
        depth: 0.3,
    }];
    sim.set_light_path(LightPath {
        corner_light: 0.6,
        dust: dust.clone(),
        ..sim.light_path()
    });
    console
        .until("/api/imaging", |v| v["state"] == "ready")
        .await;
    console.ok("POST", LIGHT, json!({"cover": true})).await;
    assert_eq!(
        console.get(LIGHT).await,
        json!({"cover": true, "flat_panel": null})
    );
    assert!(sim.light_path().cover);
    console
        .ok(
            "POST",
            "/api/imaging/calibration/darks",
            json!({"count": 3}),
        )
        .await;
    let darks = calibration_ends(&console, "done").await;
    assert_eq!(darks["set"]["taken"], 3);
    assert_eq!(darks["masters"][0]["checked"], true);
    assert!(darks["set"].get("not_dark").is_none(), "{darks}");
    let panel = json!({"cover": false, "flat_panel": {"electrons_per_s": 20000.0, "colour": [1.0,1.0,1.0]}});
    assert_eq!(console.ok("POST", LIGHT, panel.clone()).await, panel);
    assert_eq!(console.get(LIGHT).await, panel);
    assert!(!sim.light_path().cover);
    assert_eq!(
        sim.light_path().flat_panel.unwrap().electrons_per_s,
        20000.0
    );
    assert_eq!(sim.light_path().corner_light, 0.6);
    assert_eq!(sim.light_path().dust, dust);
    console
        .ok(
            "POST",
            "/api/imaging/calibration/flats",
            json!({"count": 3, "label": "desk"}),
        )
        .await;
    let flats = calibration_ends(&console, "needs_darks").await;
    assert_eq!(flats["set"]["taken"], 3);
    assert!(flats["set"].get("error").is_none(), "{flats}");
    tokio::time::sleep(Duration::from_secs(2)).await;
    assert_eq!(console.get(CAL).await["set"]["state"], "needs_darks");
    for invalid in [
        json!({"electrons_per_s": -1, "colour": [1,1,1]}),
        json!({"electrons_per_s": 20000, "colour": [1,-1,1]}),
    ] {
        let (status, body) = live::request(
            &console.app,
            "POST",
            LIGHT,
            json!({"cover": false, "flat_panel": invalid}),
        )
        .await;
        assert_eq!(status, 400);
        assert_eq!(
            body,
            json!({"error": "flat_panel needs electrons_per_s and colour, finite and not negative"})
        );
        assert_eq!(console.get(LIGHT).await, panel);
    }
    console
        .ok("POST", LIGHT, json!({"cover": true, "flat_panel": null}))
        .await;
    assert_eq!(
        console.get(LIGHT).await,
        json!({"cover": true, "flat_panel": null})
    );
}
