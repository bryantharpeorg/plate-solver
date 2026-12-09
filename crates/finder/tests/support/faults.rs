#![allow(dead_code)]
//! Track fault rig: rendered catalog stars and independent simulator mechanics.
use super::{
    goto::Stars,
    live::{request, ConsoleClock, DB, START},
    stop::Log,
    tracker,
};
use axum::Router;
use finder::{
    api::AppState,
    link::Transport,
    samples::Samples,
    session::{Aim, Session},
    targets,
};
use scope_link::memory;
use scope_node::{
    mount::{Axis, Mount},
    service::{NodeControls, NodeService},
};
use serde_json::{json, Value};
use simulator::{
    mount::{MountConfig, SimMount},
    SimCamera, Simulator, VirtualClock,
};
use std::{sync::Arc, time::Duration};

struct NodeTime(VirtualClock);
impl scope_node::clock::NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

pub struct Rig {
    pub sim: Simulator,
    pub mount: SimMount,
    pub state: AppState,
    pub app: Router,
    pub controls: NodeControls,
    pub journal: Log,
}
impl Rig {
    /// Centred on M42 with 30 s of Track to take up the mount's play.
    pub async fn tracking_m42() -> Self {
        let clock = VirtualClock::new(START);
        let sim = Simulator::new(DB.clone(), simulator::Site::default(), clock.clone());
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
        let node = NodeService::with_controls_and_mount(
            SimCamera::new(sim.clone()),
            Arc::new(NodeTime(clock.clone())),
            "test-token",
            Default::default(),
            NodeControls::default(),
            Some(Arc::new(mount.clone())),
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
        session.edit(serde_json::from_value(json!({"node":{"address":"scope.local:1","token":"test-token"},"site":{"lat_deg":40,"lon_deg":-75},"target":"M42","camera_settings":{"exposure_ms":200,"gain":1}})).unwrap(), START).unwrap();
        session
            .set_aim(Some(Aim { x: 700.0, y: 420.0 }), START)
            .unwrap();
        let journal = Log::default();
        let state = AppState::shared(DB.clone(), Samples::default())
            .with_session(session)
            .with_journal(journal.clone())
            .with_clock(Arc::new(ConsoleClock(clock)))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars));
        let app = finder::router(state.clone());
        let rig = Self {
            sim,
            mount,
            state,
            app,
            controls,
            journal,
        };
        let target = targets::find("M42").unwrap();
        rig.sim.point_eyepiece_at(target.ra_deg, target.dec_deg);
        let start = rig.now();
        loop {
            let view = rig.view().await;
            if view["mount"]["connected"] == true
                && !rig.state.session().model(rig.now()).syncs.is_empty()
                && view["pointing"]["ra_deg"]
                    .as_f64()
                    .zip(view["pointing"]["dec_deg"].as_f64())
                    .is_some_and(|(ra, dec)| {
                        finder::model::separation(ra, dec, target.ra_deg, target.dec_deg)
                            < 1.0 / 60.0
                    })
            {
                break;
            }
            assert!(rig.now() - start < 10.0, "no centred sync: {view}");
            rig.tick().await;
        }
        let (status, view) = request(&rig.app, "POST", "/api/track", json!({"on":true})).await;
        assert_eq!(status, 200, "{view}");
        assert_eq!(view["track"]["state"], "tracking", "{view}");
        assert!(
            view.get("goto").is_none(),
            "centred Track ran a GoTo: {view}"
        );
        for _ in 0..300 {
            rig.tick().await;
        }
        assert_eq!(rig.view().await["track"]["state"], "tracking");
        assert!(
            !rig.stationary().await,
            "Track must be moving before a fault"
        );
        assert!(rig.journal_lines().is_empty());
        rig
    }
    pub fn now(&self) -> f64 {
        self.sim.clock().now()
    }
    pub async fn tick(&self) {
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    pub async fn view(&self) -> Value {
        let (status, view) = request(&self.app, "GET", "/api/session", Value::Null).await;
        assert_eq!(status, 200, "{view}");
        view
    }
    pub fn journal_lines(&self) -> Vec<String> {
        self.journal.text().lines().map(str::to_owned).collect()
    }
    pub fn true_place(&self) -> (f64, f64) {
        let direction = self.mount.true_direction();
        let (ra, dec) = tracker::equatorial(direction.alt, direction.az, self.now()).to_radec();
        (ra.to_degrees(), dec.to_degrees())
    }
    pub async fn stationary(&self) -> bool {
        !self.mount.state(Axis::Azimuth).await.moving
            && !self.mount.state(Axis::Altitude).await.moving
    }
}
