//! US5-S1–S5. Oracles: the fake host's literal readings and FR-009–012's
//! words and bit meanings. Text/state comparisons are exact; polling uses
//! paused tokio time in 100 ms steps, with a 15 s bound, independent of the
//! implementation's polling and freshness constants.

use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

use axum::Router;
use finder::{
    samples::Samples,
    session::Session,
    status::{judge, Facts, NodeFacts, State, StatusView},
    AppState,
};
use scope_link::{memory, proto};
use scope_node::health::{Host, HostFuture, HostReading, IndiReading};
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode};

use crate::support::live;

#[derive(Clone)]
struct FakeHost(Arc<Mutex<Option<HostReading>>>);

impl FakeHost {
    fn new() -> Self {
        Self(Arc::new(Mutex::new(Some(HostReading {
            throttled: Some(0x50000),
            boot_s: Some(20.0),
            temp_c: Some(52.7),
            clock_synced: Some(true),
            indi: Some(IndiReading {
                reachable: true,
                devices: 2,
                named: 2,
            }),
            free_bytes: Some(797_400_000_000),
            on_mains: Some(true),
            cell_pct: Some(87.5),
        }))))
    }

    fn bits(&self, bits: u32) {
        self.0.lock().unwrap().as_mut().unwrap().throttled = Some(bits);
    }

    fn hang(&self) {
        *self.0.lock().unwrap() = None;
    }
}

impl Host for FakeHost {
    fn read(&self) -> HostFuture<'_> {
        Box::pin(async move {
            let reading = self.0.lock().unwrap().clone();
            match reading {
                Some(reading) => reading,
                None => std::future::pending().await,
            }
        })
    }
}

fn rig(host: Option<FakeHost>, legacy: bool) -> Router {
    let sim = live::sim();
    sim.connect_mount(SimMount::new(sim.clock().clone()));
    let node = SimNode::new(sim.clone(), "test-token", Default::default())
        .unwrap()
        .with_frame_interval(Duration::from_millis(500));
    let service = match host {
        Some(host) => node.service().with_host(host),
        None => node.service(),
    };
    let transport = finder::link::Transport::connector(move || {
        let service = service.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                if legacy {
                    // The pre-071 node serves the camera protocol but no health service.
                    memory::serve_on(server, service.into_server())
                        .await
                        .unwrap();
                } else {
                    memory::serve_routes_on(server, service.routes())
                        .await
                        .unwrap();
                }
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "scope.local:1", "token": "test-token"},
                "camera_settings": {"exposure_ms": 200},
                "site": {"lat_deg": 40, "lon_deg": -75}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    finder::router(
        AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
            .with_link(transport),
    )
}

async fn status(app: &Router) -> Value {
    let (code, body) = live::request(app, "GET", "/api/status", Value::Null).await;
    assert_eq!(code, 200);
    body["status"].clone()
}

fn row<'a>(view: &'a Value, key: &str) -> Option<&'a Value> {
    view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|group| group["rows"].as_array().unwrap())
        .find(|row| row["key"] == key)
}

async fn until(app: &Router, ready: impl Fn(&Value) -> bool) -> Value {
    for _ in 0..150 {
        let view = status(app).await;
        if ready(&view) {
            return view;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    panic!("status never became ready: {}", status(app).await);
}

fn json_row(view: &Value, key: &str, state: &str, words: &str) {
    let row = row(view, key).unwrap_or_else(|| panic!("missing {key}: {view}"));
    assert_eq!(row["state"], state);
    assert_eq!(row["words"], words);
}

fn no_host_rows(view: &Value) {
    for key in ["power", "power_source", "temperature", "clock", "indi"] {
        assert!(row(view, key).is_none(), "unexpected {key}: {view}");
    }
}

#[tokio::test(start_paused = true)]
async fn us5_s1_node_readings_reach_the_status_and_change_on_later_polls() {
    let host = FakeHost::new();
    let app = rig(Some(host.clone()), false);
    let view = until(&app, |view| {
        row(view, "power").is_some()
            && row(view, "finder_camera").unwrap()["state"] == "up"
            && row(view, "mount").is_some_and(|mount| mount["state"] == "up")
    })
    .await;
    for (key, words) in [
        ("power", "Low voltage and throttled at boot · OK since"),
        ("power_source", "On mains · cell 87 %"),
        ("temperature", "52 °C"),
        ("clock", "Synced"),
        ("indi", "Up · 2 devices"),
    ] {
        json_row(&view, key, "up", words);
        assert!(row(&view, key).unwrap().get("short").is_none());
    }
    let node = row(&view, "scope_node").unwrap();
    assert_eq!(node["state"], "up");
    let words = node["words"].as_str().unwrap();
    assert!(words.starts_with("Up ") && words.ends_with(" s"));
    assert_eq!(view["state"], "up");
    // Check this story's ordering while allowing later stories to add node rows.
    let keys = [
        "scope_node",
        "power",
        "power_source",
        "temperature",
        "clock",
        "indi",
    ];
    assert_eq!(
        view["groups"][0]["rows"]
            .as_array()
            .unwrap()
            .iter()
            .map(|row| row["key"].as_str().unwrap())
            .filter(|key| keys.contains(key))
            .collect::<Vec<_>>(),
        keys
    );

    host.bits(0x50005);
    let view = until(&app, |view| row(view, "power").unwrap()["state"] == "look").await;
    json_row(&view, "power", "look", "Low voltage and throttled now");
    assert_eq!(view["state"], "look");
    host.bits(0x70000);
    let view = until(&app, |view| {
        row(view, "power").unwrap()["words"] == "Speed capped since the computer started"
    })
    .await;
    json_row(
        &view,
        "power",
        "look",
        "Speed capped since the computer started",
    );
}

#[tokio::test(start_paused = true)]
async fn us5_s2_hung_read_expires_and_bare_or_older_nodes_stay_connected() {
    let host = FakeHost::new();
    let app = rig(Some(host.clone()), false);
    until(&app, |view| row(view, "power").is_some()).await;
    host.hang();
    tokio::time::sleep(Duration::from_secs(45)).await;
    let view = status(&app).await;
    no_host_rows(&view);
    json_row(&view, "scope_node", "up", "Connected");

    let bare = rig(None, false);
    let old = rig(None, true);
    until(&bare, |view| {
        row(view, "scope_node").unwrap()["words"]
            .as_str()
            .unwrap()
            .starts_with("Up ")
    })
    .await;
    until(&old, |view| {
        row(view, "scope_node").unwrap()["state"] == "up"
            && row(view, "scope_node").unwrap()["words"] == "Connected"
    })
    .await;
    tokio::time::sleep(Duration::from_secs(25)).await;
    let bare = status(&bare).await;
    let old = status(&old).await;
    no_host_rows(&bare);
    no_host_rows(&old);
    let node = row(&bare, "scope_node").unwrap();
    assert_eq!(node["state"], "up");
    assert!(node["words"].as_str().unwrap().starts_with("Up "));
    json_row(&old, "scope_node", "up", "Connected");
}

fn facts(health: proto::HealthReply) -> Facts {
    Facts {
        node: NodeFacts {
            connected: true,
            health: Some(health),
            ..Default::default()
        },
        ..Default::default()
    }
}

fn judged_row(view: &StatusView, key: &str, state: State, words: &str, short: Option<&str>) {
    let row = view.row(key).unwrap();
    assert_eq!(
        (row.state, row.words.as_str(), row.short.as_deref()),
        (state, words, short)
    );
}

#[test]
fn us5_s3_scope_node_uptime_uses_whole_seconds_minutes_and_hours() {
    for (uptime_s, words) in [
        (40.9, "Up 40 s"),
        (720.0, "Up 12 min"),
        (11_520.0, "Up 3 h 12 min"),
    ] {
        judged_row(
            &judge(&facts(proto::HealthReply {
                uptime_s,
                ..Default::default()
            })),
            "scope_node",
            State::Up,
            words,
            None,
        );
    }
}

#[test]
fn us5_s4_power_bits_distinguish_now_boot_and_since_boot() {
    assert!(judge(&facts(Default::default())).row("power").is_none());
    for (throttled, throttled_at_boot, state, words, short) in [
        (0, Some(0), State::Up, "OK", None),
        (0x50000, Some(0x50000), State::Up, "Low voltage and throttled at boot · OK since", None),
        (0x50005, Some(0x50000), State::Look, "Low voltage and throttled now", Some("low voltage and throttled")),
        (0x70000, Some(0x50000), State::Look, "Speed capped since the computer started", Some("speed capped")),
        (0x8, Some(0), State::Look, "Soft temperature limit now", Some("soft temperature limit")),
        (0x50000, None, State::Look, "Low voltage and throttled since the computer started", Some("low voltage and throttled")),
        (0xF0000, None, State::Look, "Low voltage, speed capped, throttled and soft temperature limit since the computer started", Some("low voltage, speed capped, throttled and soft temperature limit")),
        (0x2, Some(0), State::Look, "Speed capped now", Some("speed capped")),
        (0x10000, Some(0), State::Look, "Low voltage since the computer started", Some("low voltage")),
    ] {
        let view = judge(&facts(proto::HealthReply { throttled: Some(throttled), throttled_at_boot, ..Default::default() }));
        judged_row(&view, "power", state, words, short);
        assert_eq!((view.groups[0].state, view.groups[0].short.as_deref()), (state, short));
    }
    let mut disconnected = facts(proto::HealthReply {
        throttled: Some(1),
        temp_c: Some(80.0),
        on_mains: Some(false),
        clock_synced: Some(false),
        indi: Some(proto::IndiHealth::default()),
        ..Default::default()
    });
    disconnected.node.connected = false;
    let view = judge(&disconnected);
    for key in ["power", "power_source", "temperature", "clock", "indi"] {
        assert!(view.row(key).is_none());
    }
}

#[test]
fn us5_s5_power_source_temperature_clock_and_indi_follow_the_node_reading() {
    for (on_mains, cell_pct, state, words, short) in [
        (true, Some(87.5), State::Up, "On mains · cell 87 %", None),
        (true, None, State::Up, "On mains", None),
        (
            false,
            Some(41.9),
            State::Look,
            "On battery · 41 %",
            Some("on battery"),
        ),
        (false, None, State::Look, "On battery", Some("on battery")),
        (true, Some(110.0), State::Up, "On mains · cell 100 %", None),
        (
            false,
            Some(-0.5),
            State::Look,
            "On battery · 0 %",
            Some("on battery"),
        ),
    ] {
        let view = judge(&facts(proto::HealthReply {
            on_mains: Some(on_mains),
            cell_pct,
            ..Default::default()
        }));
        judged_row(&view, "power_source", state, words, short);
    }
    for (temp_c, words) in [(45.0, "45 °C"), (81.3, "81 °C"), (-0.2, "-1 °C")] {
        let view = judge(&facts(proto::HealthReply {
            temp_c: Some(temp_c),
            ..Default::default()
        }));
        judged_row(&view, "temperature", State::Up, words, None);
    }
    let view = judge(&facts(proto::HealthReply {
        cell_pct: Some(87.5),
        ..Default::default()
    }));
    for key in ["power_source", "temperature", "clock", "indi"] {
        assert!(view.row(key).is_none());
    }
    for (clock_synced, state, words, short) in [
        (true, State::Up, "Synced", None),
        (false, State::Look, "Not synced", Some("not synced")),
    ] {
        let view = judge(&facts(proto::HealthReply {
            clock_synced: Some(clock_synced),
            ..Default::default()
        }));
        judged_row(&view, "clock", state, words, short);
    }
    for (reachable, devices, named, state, words, short) in [
        (true, 2, 2, State::Up, "Up · 2 devices", None),
        (true, 1, 1, State::Up, "Up · 1 device", None),
        (true, 0, 0, State::Up, "Up", None),
        (
            true,
            1,
            2,
            State::Look,
            "Up · 1 of 2 devices · check the cameras' cables",
            Some("camera missing"),
        ),
        (
            false,
            0,
            2,
            State::Down,
            "Not answering · check that indiserver is running",
            Some("INDI not answering"),
        ),
    ] {
        let view = judge(&facts(proto::HealthReply {
            indi: Some(proto::IndiHealth {
                reachable,
                devices,
                named,
            }),
            ..Default::default()
        }));
        judged_row(&view, "indi", state, words, short);
    }
}
