//! Focusing from the chat follows too (103 US2), on a rig with a simulated
//! mount, after the one of `stack`: the simulator's mount, finder camera and
//! imaging camera, ready and synced, at 50° up, with Track off. Focusing is
//! asked of `set_focus_aid`. Oracles: the words and times of spec.md, written
//! here. Times are console seconds on the virtual clock.

use std::{sync::Arc, time::Duration};

use axum::Router;
use finder::{
    imaging::simulated::SimulatedSolver, link::Transport, samples::Samples, session::Session,
    AppState,
};
use scope_link::memory;
use serde_json::{json, Value};
use simulator::{mount::SimMount, SimNode, Simulator};

use crate::support::{goto::Stars, live, mcp, Scratch};

const TICK: Duration = Duration::from_millis(100);

struct Rig {
    app: Router,
    sim: Simulator,
    _scratch: Scratch,
}

impl Rig {
    async fn new(name: &str) -> Self {
        let scratch = Scratch::new(name);
        let sim = live::sim();
        sim.connect_mount(SimMount::new(sim.clock().clone()));
        sim.push_to(50.0, 120.0);
        let node = Arc::new(
            SimNode::new(sim.clone(), "test-token", Default::default())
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
        let session = Session::default();
        session
            .edit(
                serde_json::from_value(json!({
                    "node": {"address": "scope.local:1", "token": "test-token"},
                    "site": {"lat_deg": 40, "lon_deg": -75}
                }))
                .unwrap(),
                live::START,
            )
            .unwrap();
        // The finder's solves stay on the paused runtime, so that a blocking
        // worker cannot let the virtual clock run past the times asserted.
        let state = AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(live::ConsoleClock(sim.clock().clone())))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_imaging(scratch.0.join("imaging"))
            .with_imaging_solver(Arc::new(SimulatedSolver::new(sim.clone())));
        let rig = Self {
            app: mcp::app(state, "127.0.0.1"),
            sim,
            _scratch: scratch,
        };
        for _ in 0..600 {
            let camera = rig.tool("get_imaging_camera", json!({})).await;
            let session = rig.session().await;
            if camera["state"] == "ready"
                && session["mount"]["connected"] == true
                && session["model"]["syncs"].as_u64().is_some_and(|n| n > 0)
            {
                assert!(session.get("track").is_none(), "{session}");
                return rig;
            }
            tokio::time::sleep(TICK).await;
        }
        panic!("the rig did not become ready: {}", rig.session().await);
    }

    fn now(&self) -> f64 {
        self.sim.clock().now()
    }

    async fn session(&self) -> Value {
        mcp::session(&self.app).await
    }

    /// A tool call that must succeed, and its structured answer.
    async fn tool(&self, name: &str, arguments: Value) -> Value {
        let response = mcp::send(&self.app, mcp::call(name, arguments)).await;
        assert_eq!(response.status(), 200, "{name}");
        let rpc = mcp::body(response).await;
        assert!(rpc.get("error").is_none(), "{name}: {rpc}");
        assert_ne!(rpc["result"]["isError"], true, "{name}: {rpc}");
        rpc["result"]["structuredContent"].clone()
    }
}

/// US2-S1: with Track off, `set_focus_aid` with `star` answers at once, and
/// within 5 s Track is tracking the place here, asked for as `mcp`.
#[tokio::test(start_paused = true)]
async fn a_focus_star_asked_for_in_the_chat_is_followed() {
    let rig = Rig::new("mcp-focus-follow-star").await;

    let asked = rig.now();
    let focus = rig
        .tool("set_focus_aid", json!({"on": true, "star": true}))
        .await;
    assert!(rig.now() - asked < 1.0, "{focus}");
    // The answer did not wait for Track.
    assert_eq!(
        focus["aid"]["follow"],
        json!({"state": "waiting"}),
        "{focus}"
    );

    let view = loop {
        let view = rig.session().await;
        if view["track"]["state"] == "tracking" {
            break view;
        }
        assert!(rig.now() - asked < 5.0, "no Track within 5 s: {view}");
        tokio::time::sleep(TICK).await;
    };
    assert!(rig.now() - asked <= 5.0, "{view}");
    assert_eq!(view["track"]["target"]["id"], "here", "{view}");
    assert_eq!(view["motion"]["by"], "mcp", "{view}");
}

/// US2-S2: a focus check and the aid without `star` start no Track: the session
/// has no `track` for 15 s from the ask.
#[tokio::test(start_paused = true)]
async fn a_check_and_an_aid_without_a_star_start_no_track() {
    for (name, arguments, state_after) in [
        ("check", json!({"on": true, "check": true}), "ended"),
        ("plain", json!({"on": true}), "running"),
    ] {
        let rig = Rig::new(&format!("mcp-focus-follow-{name}")).await;

        let asked = rig.now();
        // A check answers only once it has ended, so the session is read
        // beside the call.
        let watch = async {
            while rig.now() - asked < 15.0 {
                let view = rig.session().await;
                assert!(view.get("track").is_none(), "{arguments}: {view}");
                tokio::time::sleep(TICK).await;
            }
        };
        let (answer, ()) = tokio::join!(rig.tool("set_focus_aid", arguments.clone()), watch);

        assert!(answer["aid"].get("follow").is_none(), "{answer}");
        // The check ran to its end, and the aid ran all the 15 s.
        let focus = rig.tool("get_focus_reading", json!({})).await;
        assert_eq!(focus["aid"]["state"], state_after, "{arguments}: {focus}");
        assert!(focus["aid"].get("follow").is_none(), "{focus}");
    }
}
