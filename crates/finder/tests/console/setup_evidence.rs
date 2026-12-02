//! 062 US6: exact checklist words and states from FR-016/017/019, driven by
//! simulator focus, live solves, aim taps, alignment and covered dark frames.
//! Time is injected and paused; timestamps compare exactly or within the
//! surrounding route reads. No focus, relation or calibration golden is changed.

use crate::{
    finder_focus_hold::until,
    setup_kind::{seed, sim_console},
    support::{live, Scratch},
};
use axum::Router;
use finder::{
    imaging::{
        run::{console, script::Script},
        simulated::SimulatedSolver,
    },
    link::Transport,
    samples::Samples,
    session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{SimCamera, SimImagingCamera, SimNode, Simulator, Site, VirtualClock};
use std::{fs, sync::Arc, time::Duration};

const IMAGING: &str = "/api/imaging";
const FOCUS: &str = "/api/imaging/focus";

async fn ok(app: &Router, method: &str, path: &str, body: Value) -> Value {
    let (code, body) = live::request(app, method, path, body).await;
    assert_eq!(code, 200, "{path}: {body}");
    body
}

async fn get(app: &Router, path: &str) -> Value {
    ok(app, "GET", path, Value::Null).await
}

fn step<'a>(body: &'a Value, id: &str) -> &'a Value {
    body["setup"]["steps"]
        .as_array()
        .unwrap()
        .iter()
        .find(|step| step["id"] == id)
        .unwrap()
}

async fn kind(app: &Router, kind: &str) {
    ok(app, "PUT", "/api/setup/kind", json!({"kind": kind})).await;
}

async fn synced(app: &Router) {
    until(app, "/api/session", |v| {
        v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
    })
    .await;
    until(app, IMAGING, |v| v["state"] == "ready").await;
}

async fn tracking(app: &Router) {
    ok(app, "POST", "/api/track", json!({"on":true})).await;
    until(app, "/api/session", |v| v["track"]["state"] == "tracking").await;
}

fn saved(folder: &std::path::Path) -> Value {
    serde_json::from_slice(&fs::read(folder.join("session.json")).unwrap()).unwrap()
}

#[tokio::test(start_paused = true)]
async fn imaging_focus_follows_the_good_aid_and_then_the_clearly_out_check() {
    let scratch = Scratch::new("setup-imaging-focus");
    seed(&scratch.0, true);
    let app = sim_console(&scratch.0).await;
    kind(&app, "imaging").await;
    synced(&app).await;
    let before = get(&app, "/api/setup").await;
    assert_eq!(step(&before, "imaging_focus")["state"], "not_done");
    assert_eq!(
        step(&before, "imaging_focus")["unavailable"],
        "The imaging run's focus check will pause."
    );
    tracking(&app).await;
    ok(&app, "POST", FOCUS, json!({"find":true})).await;
    let good = until(&app, IMAGING, |v| v["focus"]["aid"]["verdict"] == "good").await;
    let done = get(&app, "/api/setup").await;
    assert_eq!(step(&done, "imaging_focus")["state"], "done");
    assert_eq!(step(&done, "imaging_focus")["reason"], Value::Null);
    assert_eq!(
        saved(&scratch.0)["setup"]["times"]["imaging_focus"],
        good["focus"]["aid"]["since"]
    );
    ok(&app, "DELETE", FOCUS, Value::Null).await;
    ok(&app, "POST", "/api/sim/focus", json!({"focus_error":3})).await;
    ok(&app, "POST", FOCUS, json!({"check":true})).await;
    let bad = until(&app, IMAGING, |v| v["focus"]["aid"]["state"] == "ended").await;
    assert_eq!(bad["focus"]["aid"]["verdict"], "clearly_out");
    let reopened = get(&app, "/api/setup").await;
    assert_eq!(step(&reopened, "imaging_focus")["state"], "not_done");
    assert_eq!(
        step(&reopened, "imaging_focus")["reason"],
        "Focus judged clearly_out tonight"
    );
    assert_eq!(
        saved(&scratch.0)["setup"]["redos"]["imaging_focus"],
        json!({
            "at":bad["focus"]["aid"]["since"], "reason":"Focus judged clearly_out tonight"
        })
    );
}

/// 054's put-back rig: a pole field and a camera refusing settings for ten
/// seconds after abort. The scripted run uses the real console focus adapter.
fn put_back_rig(scratch: &Scratch) -> (Router, Arc<Script>) {
    let sim = Simulator::new(
        live::DB.clone(),
        Site::default(),
        VirtualClock::new(live::START),
    );
    sim.push_to(40.0, 0.0);
    sim.set_focus_error(0.0);
    let camera = SimImagingCamera::new(sim.clone()).with_abort_settle(Duration::from_secs(10));
    let node = Arc::new(
        SimNode::from_cameras(
            sim.clone(),
            SimCamera::new(sim.clone()),
            camera,
            "test-token",
            Default::default(),
        )
        .unwrap()
        .with_frame_interval(Duration::from_millis(500)),
    );
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, node.service().routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::with_state_file(scratch.0.join("session.json")).unwrap();
    session
        .edit(
            serde_json::from_value(json!({
                "node":{"address":"scope.local:1","token":"test-token"},
                "site":{"lat_deg":40,"lon_deg":-75}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(scratch.0.join("imaging"))
        .with_focal_length_mm(1800.0)
        .with_imaging_solver(Arc::new(
            SimulatedSolver::new(sim).with_measure_noise(7, 0.02),
        ));
    let script = Script::new();
    let mut steps = script.steps();
    steps.camera = console::camera(&state);
    steps.focus = console::focus(&state);
    (finder::router(state.with_imaging_run_steps(steps)), script)
}

#[tokio::test(start_paused = true)]
async fn imaging_focus_names_the_region_the_aid_could_not_put_back() {
    let scratch = Scratch::new("setup-focus-left");
    let (app, _script) = put_back_rig(&scratch);
    kind(&app, "imaging").await;
    until(&app, IMAGING, |v| v["state"] == "ready").await;
    ok(
        &app,
        "POST",
        FOCUS,
        json!({"tile":{"col":1,"row":1},"exposure_ms":30000}),
    )
    .await;
    until(&app, IMAGING, |v| {
        v["focus"]["aid"]["state"] == "running" && v["frame"]["state"] == "exposing"
    })
    .await;
    let ended = ok(&app, "DELETE", FOCUS, Value::Null).await;
    const REFUSED: &str = "the scope node did not apply the settings: the camera refused the settings: it is still stopping an exposure";
    assert_eq!(ended["focus"]["aid"]["restore_error"], REFUSED);
    let setup = get(&app, "/api/setup").await;
    assert_eq!(step(&setup, "imaging_focus")["state"], "not_done");
    assert_eq!(
        step(&setup, "imaging_focus")["reason"],
        format!("the focus aid could not put the imaging camera's settings back: {REFUSED}")
    );
}

async fn solved(app: &Router) -> Value {
    let frame = ok(app, "POST", "/api/imaging/frame", Value::Null).await;
    let id = frame["frame"]["id"].clone();
    until(app, IMAGING, |v| {
        v["frame"]["id"] == id && v["frame"]["state"] == "saved"
    })
    .await;
    ok(app, "POST", "/api/imaging/solve", Value::Null).await;
    let solved = until(app, IMAGING, |v| {
        v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
    })
    .await;
    assert_eq!(solved["solve"]["state"], "solved", "{solved}");
    solved
}

#[tokio::test(start_paused = true)]
async fn imaging_line_up_needs_alignment_then_a_measured_or_centred_aim() {
    for centre in [false, true] {
        let scratch = Scratch::new("setup-line-up");
        seed(&scratch.0, true);
        let app = sim_console(&scratch.0).await;
        kind(&app, "imaging").await;
        synced(&app).await;
        ok(&app, "POST", "/api/imaging/align", json!({})).await;
        until(&app, IMAGING, |v| v["align"]["last"]["done"] == true).await;
        ok(&app, "DELETE", "/api/imaging/align", Value::Null).await;
        // Read the run-only alignment result before forgetting its aim readings.
        get(&app, "/api/setup").await;
        assert!(saved(&scratch.0)["setup"]["times"]["aligned"].is_number());
        ok(&app, "DELETE", "/api/aim", Value::Null).await;
        assert!(saved(&scratch.0)["setup"]["times"].get("aim").is_none());
        let before = get(&app, "/api/setup").await;
        assert_eq!(step(&before, "line_up")["state"], "not_done");
        let from = get(&app, "/api/session").await["time"].as_f64().unwrap();
        if centre {
            tracking(&app).await;
            tokio::time::sleep(Duration::from_secs(30)).await;
            let mut accepted = false;
            for _ in 0..5 {
                let frame = solved(&app).await;
                let id = &frame["frame"]["id"];
                assert!(get(&app, "/api/session").await.get("aim").is_none());
                assert!(saved(&scratch.0)["setup"]["times"].get("aim").is_none());
                let (code, answer) =
                    live::request(&app, "POST", "/api/imaging/centre", json!({})).await;
                if code == 200 {
                    accepted = true;
                    break;
                }
                assert_eq!(code, 409, "{answer}");
                assert_eq!(
                    answer["error"],
                    format!("the telescope moved after imaging frame {id}")
                );
            }
            assert!(accepted, "centring never accepted a steady frame");
            until(&app, "/api/session", |v| v["aim"]["source"] == "measured").await;
        } else {
            let view = solved(&app).await;
            assert_eq!(view["relation"]["last"]["outcome"], "measured", "{view}");
        }
        let after = get(&app, "/api/session").await;
        let at = saved(&scratch.0)["setup"]["times"]["aim"].as_f64().unwrap();
        assert!(at >= from && at <= after["time"].as_f64().unwrap());
        let setup = get(&app, "/api/setup").await;
        assert_eq!(step(&setup, "line_up")["state"], "done");
        ok(&app, "POST", "/api/track", json!({"on":false})).await;
        solved(&app).await;
        assert_eq!(
            saved(&scratch.0)["setup"]["times"]["aim"],
            at,
            "a refinement keeps the first measurement's time"
        );
        if centre {
            // A new measured aim held while Track is on gets its time only
            // when the first live solve with Track off applies it.
            ok(&app, "DELETE", "/api/aim", Value::Null).await;
            tracking(&app).await;
            tokio::time::sleep(Duration::from_secs(30)).await;
            solved(&app).await;
            assert!(get(&app, "/api/session").await.get("aim").is_none());
            assert!(saved(&scratch.0)["setup"]["times"].get("aim").is_none());
            let off = ok(&app, "POST", "/api/track", json!({"on":false})).await;
            until(&app, "/api/session", |v| v["aim"]["source"] == "measured").await;
            let applied_at = saved(&scratch.0)["setup"]["times"]["aim"].as_f64().unwrap();
            assert!(applied_at >= off["time"].as_f64().unwrap());
            solved(&app).await;
            assert_eq!(saved(&scratch.0)["setup"]["times"]["aim"], applied_at);
        }
    }
}

/// The saved fixture is an independent oracle for the focus record's own
/// twelve-hour night, including a part before the site's last solar noon.
#[tokio::test(start_paused = true)]
async fn focus_keeps_earlier_records_and_uses_the_focus_records_night() {
    for (passed, earlier) in [(true, false), (false, false), (false, true)] {
        let scratch = Scratch::new("setup-saved-focus");
        seed(&scratch.0, true);
        let mut session = saved(&scratch.0);
        session["setup"] = json!({"kind":"imaging","kind_set_at":live::START - 3.0 * 86400.0});
        fs::write(scratch.0.join("session.json"), session.to_string()).unwrap();
        let root = scratch.0.join("imaging");
        fs::create_dir_all(&root).unwrap();
        let at = live::START
            - if earlier {
                3.0 * 86400.0
            } else {
                11.0 * 3600.0
            };
        let record = if earlier {
            json!({"earlier":{"px":3.0,"at":at}})
        } else {
            json!({"tonight":{"px":3.0,"at":at,"since":at,"passed":passed}})
        };
        let file = json!({"format":"imaging-focus/1", "camera":{
            "model":"simulated imaging camera","serial":"SIM-0001",
            "width":1236,"height":822,"pixel_um":19.12
        },"record":record});
        fs::write(root.join("focus.json"), file.to_string()).unwrap();
        let app = sim_console(&scratch.0).await;
        until(&app, IMAGING, |v| v["state"] == "ready").await;
        let setup = get(&app, "/api/setup").await;
        let focus = step(&setup, "imaging_focus");
        assert_eq!(
            focus["state"],
            if passed || earlier {
                "done"
            } else {
                "not_done"
            }
        );
        if earlier {
            assert_eq!(focus["kept"], json!({"what":"focus_record","from":at}));
        } else {
            assert_eq!(
                focus["note"],
                "Read with Track off: judged without its altitude"
            );
        }
        assert_eq!(
            serde_json::from_slice::<Value>(&fs::read(root.join("focus.json")).unwrap()).unwrap(),
            file
        );
    }
}

#[tokio::test(start_paused = true)]
async fn darks_match_the_settings_in_force_even_before_a_new_frame() {
    let scratch = Scratch::new("setup-darks");
    let sim = crate::calibration_console::sim_rig();
    let rig = crate::calibration_console::console_rig(&sim, &scratch.0.join("imaging"));
    kind(&rig.app, "imaging").await;
    synced(&rig.app).await;
    ok(
        &rig.app,
        "PUT",
        "/api/imaging/settings",
        json!({"exposure_ms":1000}),
    )
    .await;
    let before = get(&rig.app, "/api/setup").await;
    assert_eq!(step(&before, "darks_flats")["state"], "not_done");
    assert_eq!(
        step(&before, "darks_flats")["unavailable"],
        "Subs stack uncalibrated."
    );
    sim.set_light_path(simulator::LightPath {
        cover: true,
        ..sim.light_path()
    });
    ok(
        &rig.app,
        "POST",
        "/api/imaging/calibration/darks",
        json!({"count":3}),
    )
    .await;
    let darks = until(&rig.app, "/api/imaging/calibration", |v| {
        v["set"]["state"] == "done"
    })
    .await;
    assert_eq!(darks["masters"][0]["kind"], "dark");
    let done = get(&rig.app, "/api/setup").await;
    assert_eq!(step(&done, "darks_flats")["state"], "done");
    assert_eq!(step(&done, "darks_flats")["flats"], "missing");
    assert_eq!(step(&done, "darks_flats")["optional"], true);
    ok(
        &rig.app,
        "PUT",
        "/api/imaging/settings",
        json!({"exposure_ms":2000}),
    )
    .await;
    let changed = get(&rig.app, "/api/setup").await;
    assert_eq!(step(&changed, "darks_flats")["state"], "not_done");
    assert!(step(&changed, "darks_flats").get("flats").is_none());
}

#[tokio::test(start_paused = true)]
async fn visual_line_up_ticks_at_a_tap_and_clears_with_the_aim_point() {
    let scratch = Scratch::new("setup-tapped-aim");
    let rig = crate::finder_focus_hold::rig(&scratch.0, true);
    let app = rig.app;
    kind(&app, "visual").await;
    until(&app, "/api/session", |v| v["pointing"]["source"] == "live").await;
    let before = get(&app, "/api/setup").await;
    assert_eq!(step(&before, "line_up")["state"], "not_done");
    assert_eq!(step(&before, "line_up")["reason"], "Moves bring the finder camera's centre, not the eyepiece's or the sensor's, onto the target.");
    let recording = ok(&app, "POST", "/api/record", json!({"on":true})).await;
    let folder = scratch
        .0
        .join(recording["recording"]["folder"].as_str().unwrap());
    until(&app, "/api/session", |_| {
        crate::finder_focus_hold::frames(&folder)
            .iter()
            .any(|frame| frame.get("preview").is_some())
    })
    .await;
    let pointing = crate::finder_focus_hold::frames(&folder)
        .into_iter()
        .rev()
        .find(|frame| frame.get("preview").is_some())
        .unwrap();
    let star = &pointing["centroids"][0];
    let tapped = ok(
        &app,
        "POST",
        "/api/aim",
        json!({
            "frame_id":pointing["id"],"x":star[0],"y":star[1]
        }),
    )
    .await;
    let done = get(&app, "/api/setup").await;
    assert_eq!(step(&done, "line_up")["state"], "done");
    assert_eq!(saved(&scratch.0)["setup"]["times"]["aim"], tapped["time"]);
    ok(&app, "DELETE", "/api/aim", Value::Null).await;
    assert_eq!(
        step(&get(&app, "/api/setup").await, "line_up")["state"],
        "not_done"
    );
}
