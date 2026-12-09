//! 073 US5-S1–S4. Oracles: FR-022–024's literal rows (zero tolerance),
//! the fake host's readings and the simulator's reported reset. All waits use
//! tokio's paused clock: 2 s before the first health read; reset polls every
//! 100 ms for at most 10 s, then at most 60 s for a newly exposed sync.

use std::{
    sync::{Arc, Mutex},
    time::Duration,
};

use axum::Router;
use finder::{
    link::Transport,
    samples::Samples,
    session::{Aim, Session},
    AppState,
};
use scope_link::memory;
use scope_node::{
    clock::NodeClock,
    health::{Host, HostFuture, HostReading},
    mount::{Axis, AxisInfo, AxisState, Mount, MountFuture},
    service::{NodeControls, NodeService},
};
use serde_json::{json, Value};
use simulator::{
    mount::{MountConfig, SimMount},
    SimCamera, SimNode, Simulator, VirtualClock,
};

use crate::{
    status_parts::row,
    support::{
        goto::{self, Rig},
        live,
    },
};

async fn status(app: &Router) -> Value {
    let (code, body) = live::request(app, "GET", "/api/status", Value::Null).await;
    assert_eq!(code, 200, "{body}");
    body["status"].clone()
}

#[tokio::test(start_paused = true)]
async fn us5_s1_first_read_shows_a_missing_mount_alone_in_its_group() {
    let rig = Rig::new(live::START, 50.0, 120.0, false).await;
    let view = status(&rig.app).await;
    let mount = view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .find(|group| group["name"] == "Mount")
        .unwrap_or_else(|| panic!("missing Mount group: {view}"));
    assert_eq!(mount["state"], "down");
    assert_eq!(
        mount["rows"],
        json!([{
            "key": "mount",
            "name": "Mount",
            "state": "down",
            "words": "No mount answers: 12 V before USB, or choose push-to only",
            "short": "not answering"
        }])
    );
    assert!(view["down"].as_u64().unwrap() >= 1, "{view}");
}

#[tokio::test(start_paused = true)]
async fn us5_s2_push_to_only_omits_the_mount_group_and_row() {
    let rig = Rig::new(live::START, 50.0, 120.0, false).await;
    let (code, answer) = live::request(
        &rig.app,
        "POST",
        "/api/setup/steps/equipment",
        json!({"action": "push_to_only"}),
    )
    .await;
    assert_eq!(code, 200, "{answer}");
    let view = status(&rig.app).await;
    assert!(view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .all(|group| group["name"] != "Mount"));
    assert!(row(&view, "mount").is_none(), "{view}");
}

struct FakeHost;

impl Host for FakeHost {
    fn read(&self) -> HostFuture<'_> {
        Box::pin(async {
            HostReading {
                throttled: Some(0),
                boot_s: Some(20.0),
                ..Default::default()
            }
        })
    }
}

fn health_rig() -> Router {
    let sim = live::sim();
    let node = SimNode::new(sim.clone(), "test-token", Default::default())
        .unwrap()
        .with_frame_interval(Duration::from_millis(500));
    let service = node.service().with_host(FakeHost);
    let transport = Transport::connector(move || {
        let service = service.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, service.routes())
                    .await
                    .unwrap();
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

#[tokio::test(start_paused = true)]
async fn us5_s3_health_is_ready_on_the_first_read_without_an_earlier_status_read() {
    let app = health_rig();
    tokio::time::sleep(Duration::from_secs(2)).await;
    let view = status(&app).await;
    assert!(row(&view, "power").is_some(), "{view}");
    assert!(row(&view, "scope_node").unwrap()["words"]
        .as_str()
        .unwrap()
        .starts_with("Up "));
}

// Spec 073 mount rig (goto::Rig with a mount, synced), with resets() forwarded so a reported power cycle reaches the console; support/goto.rs is left unchanged because goto/sim.rs power-cycles through Recorded.
struct ReportsResets(goto::Recorded);

impl Mount for ReportsResets {
    fn resets(&self) -> u64 {
        self.0.mount.resets()
    }
    fn axes(&self) -> [AxisInfo; 2] {
        self.0.axes()
    }
    fn state(&self, axis: Axis) -> MountFuture<'_, AxisState> {
        self.0.state(axis)
    }
    fn goto(&self, axis: Axis, position: i32) -> MountFuture<'_, ()> {
        self.0.goto(axis, position)
    }
    fn rate(&self, axis: Axis, rate: f64) -> MountFuture<'_, ()> {
        self.0.rate(axis, rate)
    }
    fn stop_all(&self) -> MountFuture<'_, ()> {
        self.0.stop_all()
    }
}

struct NodeTime(VirtualClock);

impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

async fn mount_rig() -> Rig {
    let clock = VirtualClock::new(live::START);
    let sim = Simulator::new(live::DB.clone(), simulator::Site::default(), clock.clone());
    let mount = SimMount::with_config(
        clock.clone(),
        MountConfig {
            base_tilt_deg: 1.0,
            base_tilt_toward_deg: 130.0,
            zero_points_deg: [120.0, 50.0],
            backlash_deg: 0.3,
        },
    );
    sim.connect_mount(mount.clone());
    let stops = Arc::new(Mutex::new(Vec::new()));
    let node = NodeService::with_controls_and_mount(
        SimCamera::new(sim.clone()),
        Arc::new(NodeTime(clock.clone())),
        "test-token",
        Default::default(),
        NodeControls::default(),
        Some(Arc::new(ReportsResets(goto::Recorded {
            mount: mount.clone(),
            clock: clock.clone(),
            stops: stops.clone(),
        }))),
    )
    .unwrap();
    let controls = node.controls();
    controls.set_frame_interval(Duration::from_millis(500));
    let transport = Transport::connector(move || {
        let node = node.clone();
        async move {
            let (client, server) = tokio::io::duplex(64 * 1024);
            tokio::spawn(async move {
                memory::serve_routes_on(server, node.routes())
                    .await
                    .unwrap();
            });
            Ok::<_, std::io::Error>(client)
        }
    });
    let session = Session::default();
    session
        .edit(
            serde_json::from_value(json!({
                "node": {"address": "scope.local:1", "token": "test-token"},
                "site": {"lat_deg": 40, "lon_deg": -75},
                "target": "M42",
                "camera_settings": {"exposure_ms": 200, "gain": 1}
            }))
            .unwrap(),
            live::START,
        )
        .unwrap();
    session
        .set_aim(Some(Aim { x: 700.0, y: 420.0 }), live::START)
        .unwrap();
    let state = AppState::shared(live::DB.clone(), Samples::default())
        .with_session(session)
        .with_clock(Arc::new(live::ConsoleClock(clock)))
        .with_link(transport)
        .with_live_solver(Arc::new(goto::Stars));
    let rig = Rig {
        sim,
        mount,
        app: finder::router(state.clone()),
        state,
        stops,
        controls,
    };
    for _ in 0..100 {
        if rig.state.link().unwrap().status().borrow().connected {
            break;
        }
        rig.tick().await;
    }
    assert!(rig.state.link().unwrap().status().borrow().connected);
    rig
}

#[tokio::test(start_paused = true)]
async fn us5_s4_reset_only_asks_for_sync_until_a_new_sync_is_in() {
    let rig = mount_rig().await;
    rig.sync().await;
    rig.mount.power_cycle_reported();
    let mut first = status(&rig.app).await;
    for _ in 0..100 {
        if row(&first, "mount").is_some_and(|mount| mount["state"] == "look") {
            break;
        }
        rig.tick().await;
        first = status(&rig.app).await;
    }
    assert_eq!(
        row(&first, "mount").unwrap(),
        &json!({
            "key": "mount",
            "name": "Mount",
            "state": "look",
            "words": "Connected · reset once since the scope node started: sync again",
            "short": "reset"
        })
    );
    for _ in 0..600 {
        if !rig.state.session().sync_needed() {
            break;
        }
        rig.tick().await;
        status(&rig.app).await;
    }
    assert!(!rig.state.session().sync_needed());
    let last = status(&rig.app).await;
    assert_eq!(
        row(&last, "mount").unwrap(),
        &json!({
            "key": "mount",
            "name": "Mount",
            "state": "up",
            "words": "Connected · reset once since the scope node started"
        })
    );
    assert!(row(&last, "mount").unwrap().get("short").is_none());
}
