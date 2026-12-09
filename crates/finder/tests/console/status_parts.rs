//! US6-S1–S3. Oracles: the simulator's camera and mount, the written field
//! reports, and FR-013–015's exact words and boundaries (zero tolerance).
//! Route polling advances tokio's paused clock by 100 ms, for at most 15 s.

use std::{sync::Arc, time::Duration};

use axum::Router;
use finder::{
    databases::{DatabaseView, InUseView, Reason},
    imaging::solver::ImagingSolver,
    samples::Samples,
    session::{FieldView, Session},
    status::{judge, Facts, ImagingFacts, MountFacts, NodeFacts, State, StatusView},
    AppState,
};
use scope_link::{memory, proto};
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode};

use crate::support::{goto, live, Scratch};

pub(crate) struct Rig {
    pub(crate) app: Router,
    pub(crate) root: Scratch,
}

/// Keep the node beside the rig so later tests can attach a host before reading.
pub(crate) fn rig(solver: Option<Arc<dyn ImagingSolver>>) -> (Rig, Arc<SimNode>) {
    let root = Scratch::new("status-parts");
    let sim = live::sim();
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    sim.push_to(50.0, 120.0);
    let node = Arc::new(
        SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_frame_interval(Duration::from_millis(500)),
    );
    let transport = finder::link::Transport::connector({
        let node = node.clone();
        move || {
            let node = node.clone();
            async move {
                let (client, server) = tokio::io::duplex(64 * 1024);
                let service = node.service();
                tokio::spawn(async move {
                    memory::serve_routes_on(server, service.routes())
                        .await
                        .unwrap();
                });
                Ok::<_, std::io::Error>(client)
            }
        }
    });
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "scope.local:1", "token": "test-token"},
                "site": {"lat_deg": 40, "lon_deg": -75},
                "camera_settings": {"exposure_ms": 200}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    let mut state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
        .with_link(transport)
        .with_live()
        .with_imaging(&root.0);
    if let Some(solver) = solver {
        state = state.with_imaging_solver(solver);
    }
    (
        Rig {
            app: finder::router(state),
            root,
        },
        node,
    )
}

pub(crate) fn row<'a>(view: &'a Value, key: &str) -> Option<&'a Value> {
    view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|group| group["rows"].as_array().unwrap())
        .find(|row| row["key"] == key)
}

pub(crate) async fn until(app: &Router, key: &str, state: &str) -> Value {
    let mut last = Value::Null;
    for _ in 0..150 {
        let (code, body) = live::request(app, "GET", "/api/status", Value::Null).await;
        assert_eq!(code, 200);
        last = body["status"].clone();
        if row(&last, key).is_some_and(|row| row["state"] == state) {
            return last;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("{key} never became {state}: {last}");
}

#[tokio::test(start_paused = true)]
async fn us6_s1_console_reads_imaging_mount_and_field() {
    let (rig, _node) = rig(None);
    let view = until(&rig.app, "imaging_camera", "up").await;
    let camera = row(&view, "imaging_camera").unwrap();
    assert_eq!(camera["name"], "Imaging camera");
    assert_eq!(camera["model"], "simulated imaging camera");
    assert!(camera["words"].as_str().unwrap().starts_with("Ready"));
    assert!(rig.root.0.is_dir());

    let goto = goto::Rig::new(live::START, 50.0, 120.0, true).await;
    until(&goto.app, "mount", "up").await;
    let view = until(&goto.app, "star_database", "up").await;
    assert_eq!(
        row(&view, "mount").unwrap(),
        &json!({
            "key": "mount", "name": "Mount", "state": "up", "words": "Connected"
        })
    );
    assert_eq!(row(&view, "site").unwrap()["words"], "Set");
    assert!(row(&view, "imaging_camera").is_none());
    let groups: Vec<_> = view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .map(|group| group["name"].as_str().unwrap())
        .collect();
    assert_eq!(
        groups,
        ["Scope node", "Mount", "Finder camera", "MCP", "Console"]
    );
}

fn connected() -> Facts {
    Facts {
        node: NodeFacts {
            connected: true,
            ..Default::default()
        },
        ..Default::default()
    }
}

fn checked(
    view: &StatusView,
    key: &str,
    name: &str,
    state: State,
    words: &str,
    short: Option<&str>,
) {
    let row = view.row(key).unwrap();
    assert_eq!(row.name, name);
    assert_eq!(row.state, state, "{key}: {words}");
    assert_eq!(row.words, words);
    assert_eq!(row.short.as_deref(), short);
}

fn field(fov_deg: Option<f64>, unsolved_s: f64) -> FieldView {
    let database = DatabaseView {
        name: "wide".into(),
        min_fov_deg: 10.0,
        max_fov_deg: 30.0,
    };
    FieldView {
        fov_deg,
        unsolved_s,
        db_min_fov_deg: 10.0,
        db_max_fov_deg: 30.0,
        database: Some(InUseView {
            database: database.clone(),
            reason: Reason::Field,
        }),
        databases: vec![
            database,
            DatabaseView {
                name: "narrow".into(),
                min_fov_deg: 1.0,
                max_fov_deg: 2.5,
            },
        ],
    }
}

#[test]
fn us6_s2_star_database_uses_current_range_and_unsolved_boundary() {
    assert!(judge(&connected()).row("star_database").is_none());
    for (fov, unsolved, state, words, short) in [
        (
            None,
            0.0,
            State::Look,
            "Not solved yet · waiting for a live solve to measure the field",
            Some("not solved yet"),
        ),
        (Some(12.5), 0.0, State::Up, "Fits the 12.50° field", None),
        (Some(9.6), 0.0, State::Up, "Fits the 9.60° field", None),
        (Some(31.4), 0.0, State::Up, "Fits the 31.40° field", None),
        (Some(9.5), 0.0, State::Up, "Fits the 9.50° field", None),
        (Some(31.5), 0.0, State::Up, "Fits the 31.50° field", None),
        (
            Some(9.4),
            0.0,
            State::Look,
            "The 9.40° field is outside the range of the database in use",
            Some("field outside range"),
        ),
        (
            Some(31.6),
            0.0,
            State::Look,
            "The 31.60° field is outside the range of the database in use",
            Some("field outside range"),
        ),
        (
            Some(1.62),
            0.0,
            State::Look,
            "The 1.62° field is outside the range of the database in use",
            Some("field outside range"),
        ),
        (Some(12.5), 29.9, State::Up, "Fits the 12.50° field", None),
        (
            Some(12.5),
            30.0,
            State::Look,
            "No solve for 30 s · check that a database fits the field",
            Some("no solve"),
        ),
        (
            Some(12.5),
            45.0,
            State::Look,
            "No solve for 45 s · check that a database fits the field",
            Some("no solve"),
        ),
        (
            None,
            30.0,
            State::Look,
            "No solve for 30 s · check that a database fits the field",
            Some("no solve"),
        ),
    ] {
        let view = judge(&Facts {
            field: Some(field(fov, unsolved)),
            ..connected()
        });
        checked(&view, "star_database", "Star database", state, words, short);
        let group = view
            .groups
            .iter()
            .find(|g| g.name == "Finder camera")
            .unwrap();
        assert_eq!(
            group.rows.iter().map(|r| r.key).collect::<Vec<_>>(),
            ["finder_camera", "star_database"]
        );
    }
}

// ImagingFacts gains frame and exposure readings in US7.
#[allow(clippy::needless_update)]
#[test]
fn us6_s3_imaging_camera_states_temperature_and_cooler() {
    let camera = ImagingFacts {
        state: "ready",
        model: Some("ZWO CCD ASI071MC Pro".into()),
        temp_c: None,
        cooler_on: false,
        set_temp_c: None,
        cooler_power: None,
        ..Default::default()
    };
    assert!(judge(&connected()).row("imaging_camera").is_none());
    for state in ["off", "no_service", "no_camera"] {
        let view = judge(&Facts {
            imaging: Some(ImagingFacts {
                state,
                ..camera.clone()
            }),
            ..connected()
        });
        assert!(view.row("imaging_camera").is_none());
        assert!(view.groups.iter().all(|g| g.name != "Imaging camera"));
    }
    for (state, expected, words, short) in [
        (
            "no_link",
            State::Down,
            "No scope node",
            Some("no scope node"),
        ),
        (
            "error",
            State::Down,
            "Not answering · check its cable, and turn it on before INDI starts",
            Some("not answering"),
        ),
        ("ready", State::Up, "Ready", None),
    ] {
        let view = judge(&Facts {
            imaging: Some(ImagingFacts {
                state,
                ..camera.clone()
            }),
            ..connected()
        });
        checked(
            &view,
            "imaging_camera",
            "Imaging camera",
            expected,
            words,
            short,
        );
        assert_eq!(
            view.row("imaging_camera").unwrap().model.as_deref(),
            Some("ZWO CCD ASI071MC Pro")
        );
    }
    for (temp_c, cooler_on, set_temp_c, cooler_power, state, words, short) in [
        (
            18.24,
            false,
            None,
            None,
            State::Up,
            "Ready · 18.2 °C, cooler off",
            None,
        ),
        (
            -10.0,
            true,
            Some(-10.0),
            Some(45.0),
            State::Up,
            "Ready · -10.0 °C, cooler on",
            None,
        ),
        (
            -8.9,
            true,
            Some(-10.0),
            Some(100.0),
            State::Look,
            "Ready · -8.9 °C, cooler on · at full power above its set point",
            Some("cooler at full power"),
        ),
        (
            -9.0,
            true,
            Some(-10.0),
            Some(100.0),
            State::Up,
            "Ready · -9.0 °C, cooler on",
            None,
        ),
        (
            -8.9,
            true,
            Some(-10.0),
            Some(99.9),
            State::Up,
            "Ready · -8.9 °C, cooler on",
            None,
        ),
        (
            -8.9,
            true,
            Some(-10.0),
            Some(101.0),
            State::Look,
            "Ready · -8.9 °C, cooler on · at full power above its set point",
            Some("cooler at full power"),
        ),
        (
            -8.9,
            false,
            Some(-10.0),
            Some(100.0),
            State::Up,
            "Ready · -8.9 °C, cooler off",
            None,
        ),
        (
            -8.9,
            true,
            None,
            Some(100.0),
            State::Up,
            "Ready · -8.9 °C, cooler on",
            None,
        ),
    ] {
        let view = judge(&Facts {
            imaging: Some(ImagingFacts {
                temp_c: Some(temp_c),
                cooler_on,
                set_temp_c,
                cooler_power,
                ..camera.clone()
            }),
            ..connected()
        });
        checked(
            &view,
            "imaging_camera",
            "Imaging camera",
            state,
            words,
            short,
        );
        let group = view
            .groups
            .iter()
            .find(|g| g.name == "Imaging camera")
            .unwrap();
        assert_eq!((group.state, group.short.as_deref()), (state, short));
    }
    for reachable in [false, true] {
        let view = judge(&Facts {
            node: NodeFacts {
                connected: true,
                health: Some(proto::HealthReply {
                    indi: Some(proto::IndiHealth {
                        reachable,
                        devices: 0,
                        named: 1,
                    }),
                    ..Default::default()
                }),
                ..Default::default()
            },
            imaging: Some(ImagingFacts {
                state: "error",
                ..camera.clone()
            }),
            ..Default::default()
        });
        checked(
            &view,
            "imaging_camera",
            "Imaging camera",
            State::Down,
            if reachable {
                "Not answering · check its cable, and turn it on before INDI starts"
            } else {
                "Not answering · check that indiserver is running"
            },
            Some("not answering"),
        );
    }
    let view = judge(&Facts {
        imaging: Some(camera),
        ..Default::default()
    });
    checked(
        &view,
        "imaging_camera",
        "Imaging camera",
        State::Down,
        "No scope node",
        Some("no scope node"),
    );
}

#[test]
fn us6_s3_mount_connection_firmware_and_resets() {
    assert!(judge(&connected()).row("mount").is_none());
    for (mount_connected, firmware, resets, state, words, short) in [
        (true, None, 0, State::Up, "Connected", None),
        (
            true,
            Some("3.40"),
            0,
            State::Up,
            "Connected · firmware 3.40",
            None,
        ),
        (
            true,
            Some("3.40"),
            1,
            State::Look,
            "Connected · firmware 3.40 · reset once since the scope node started: sync again",
            Some("reset"),
        ),
        (
            true,
            None,
            3,
            State::Look,
            "Connected · reset 3 times since the scope node started: sync again",
            Some("reset"),
        ),
        (
            false,
            Some("3.40"),
            3,
            State::Down,
            "Not answering · check its power and its cable",
            Some("not answering"),
        ),
    ] {
        let facts = Facts {
            mount: Some(MountFacts {
                connected: mount_connected,
                firmware: firmware.map(str::to_owned),
                resets,
                sync_needed: resets > 0,
            }),
            ..connected()
        };
        let view = judge(&facts);
        checked(&view, "mount", "Mount", state, words, short);
        let group = view.groups.iter().find(|g| g.name == "Mount").unwrap();
        assert_eq!(group.rows.len(), 1);
        assert_eq!((group.state, group.short.as_deref()), (state, short));
        let mut disconnected = facts;
        disconnected.node.connected = false;
        checked(
            &judge(&disconnected),
            "mount",
            "Mount",
            State::Down,
            "No scope node",
            Some("no scope node"),
        );
    }
}
