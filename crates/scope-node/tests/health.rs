//! US1's oracles are the fake host's literal readings and FR-002's 60 s boot
//! window. Uptime uses paused tokio time, with the scenarios' 1 s tolerance.
use scope_link::{memory, proto, BearerToken};
use scope_node::{
    clock::SystemClock,
    health::{Host, HostFuture, HostReading, IndiReading},
    service::NodeService,
    synthetic::SyntheticCamera,
    Settings,
};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{task::JoinHandle, time};
use tonic::{service::interceptor::InterceptedService, transport::Channel, Code};

type HealthClient =
    proto::scope_node_health_client::ScopeNodeHealthClient<InterceptedService<Channel, BearerToken>>;

#[derive(Clone)]
struct FakeHost {
    readings: Arc<Mutex<(Vec<HostReading>, usize)>>,
}
impl FakeHost {
    fn new(readings: Vec<HostReading>) -> Self {
        assert!(!readings.is_empty());
        Self {
            readings: Arc::new(Mutex::new((readings, 0))),
        }
    }
    fn reads(&self) -> usize {
        self.readings.lock().unwrap().1
    }
}
impl Host for FakeHost {
    fn read(&self) -> HostFuture<'_> {
        Box::pin(async move {
            let mut state = self.readings.lock().unwrap();
            let reading = state.0[state.1.min(state.0.len() - 1)].clone();
            state.1 += 1;
            reading
        })
    }
}

struct Rig {
    channel: Channel,
    server: JoinHandle<()>,
}
impl Drop for Rig {
    fn drop(&mut self) {
        self.server.abort();
    }
}
impl Rig {
    fn node() -> NodeService {
        let clock = Arc::new(SystemClock);
        NodeService::new(
            SyntheticCamera::new(clock.clone()),
            clock,
            "test-token",
            Settings::default(),
        )
        .unwrap()
    }
    async fn serve(service: NodeService) -> Self {
        let (connect, io) = memory::channel_pair();
        let routes = service.routes();
        let server = tokio::spawn(async move {
            memory::serve_routes_on(io, routes).await.unwrap();
        });
        Self {
            channel: connect.await.unwrap(),
            server,
        }
    }
    fn client(&self, token: &str) -> HealthClient {
        proto::scope_node_health_client::ScopeNodeHealthClient::with_interceptor(
            self.channel.clone(),
            BearerToken::new(token).unwrap(),
        )
    }
    async fn health(&self) -> proto::HealthReply {
        self.client("test-token")
            .health(proto::HealthRequest {})
            .await
            .unwrap()
            .into_inner()
    }
}

fn bits(throttled: u32, boot_s: Option<f64>) -> HostReading {
    HostReading {
        throttled: Some(throttled),
        boot_s,
        ..Default::default()
    }
}

#[tokio::test(start_paused = true)]
async fn health_reads_fresh_host_facts_and_keeps_the_boot_bits_behind_the_token() {
    let reading = |throttled, boot_s| HostReading {
        throttled: Some(throttled),
        boot_s: Some(boot_s),
        temp_c: Some(52.5),
        clock_synced: Some(true),
        indi: Some(IndiReading {
            reachable: true,
            devices: 2,
            named: 2,
        }),
        free_bytes: Some(797_000_000_000),
        on_mains: Some(true),
        cell_pct: Some(87.5),
    };
    let host = FakeHost::new(vec![
        reading(0x50000, 20.0),
        reading(0x50000, 110.0),
        reading(0x50005, 110.0),
    ]);
    let rig = Rig::serve(Rig::node().with_host(host.clone())).await;
    assert_eq!(host.reads(), 1, "attach reads once before any Health call");
    time::sleep(Duration::from_secs(90)).await;
    let first = rig.health().await;
    assert!((first.uptime_s - 90.0).abs() <= 1.0);
    assert_eq!(
        first,
        proto::HealthReply {
            uptime_s: first.uptime_s,
            throttled: Some(0x50000),
            throttled_at_boot: Some(0x50000),
            temp_c: Some(52.5),
            clock_synced: Some(true),
            indi: Some(proto::IndiHealth {
                reachable: true,
                devices: 2,
                named: 2,
            }),
            free_bytes: Some(797_000_000_000),
            on_mains: Some(true),
            cell_pct: Some(87.5),
        }
    );
    let second = rig.health().await;
    assert_eq!(second.throttled, Some(0x50005));
    assert_eq!(second.throttled_at_boot, Some(0x50000));
    assert_eq!(
        rig.client("wrong-token")
            .health(proto::HealthRequest {})
            .await
            .unwrap_err()
            .code(),
        Code::Unauthenticated
    );
    assert_eq!(host.reads(), 3, "a refused call does not read the host");
}

#[tokio::test(start_paused = true)]
async fn health_without_a_host_is_uptime_alone_and_a_late_read_has_no_boot_bits() {
    let bare = Rig::serve(Rig::node()).await;
    let late = Rig::serve(
        Rig::node().with_host(FakeHost::new(vec![bits(0x50000, Some(3600.0))])),
    )
    .await;
    time::sleep(Duration::from_secs(30)).await;
    let reply = bare.health().await;
    assert!((reply.uptime_s - 30.0).abs() <= 1.0);
    assert_eq!(
        reply,
        proto::HealthReply {
            uptime_s: reply.uptime_s,
            ..Default::default()
        }
    );
    for _ in 0..2 {
        let reply = late.health().await;
        assert_eq!(reply.throttled, Some(0x50000));
        assert_eq!(reply.throttled_at_boot, None);
    }
}

#[tokio::test(start_paused = true)]
async fn first_reading_with_bits_decides_the_baseline_at_the_inclusive_boot_window() {
    for (boot_s, expected) in [(60.0, Some(0x50000)), (60.1, None)] {
        let host = FakeHost::new(vec![
            HostReading::default(),
            bits(0x50000, Some(boot_s)),
            bits(0x50005, Some(61.0)),
        ]);
        let rig = Rig::serve(Rig::node().with_host(host)).await;
        let first = rig.health().await;
        assert_eq!(first.throttled, Some(0x50000));
        assert_eq!(first.throttled_at_boot, expected);
        let second = rig.health().await;
        assert_eq!(second.throttled, Some(0x50005));
        assert_eq!(second.throttled_at_boot, expected);
    }
}

#[tokio::test(start_paused = true)]
async fn unknown_boot_time_is_final_and_zero_bits_are_a_known_baseline() {
    for (first, expected) in [(bits(0x50000, None), None), (bits(0, Some(20.0)), Some(0))] {
        let rig = Rig::serve(Rig::node().with_host(FakeHost::new(vec![
            first,
            bits(0x50000, Some(30.0)),
            HostReading::default(),
        ])))
        .await;
        let reply = rig.health().await;
        assert_eq!(reply.throttled, Some(0x50000));
        assert_eq!(reply.throttled_at_boot, expected);
        let missing = rig.health().await;
        assert_eq!(missing.throttled, None);
        assert_eq!(missing.throttled_at_boot, expected);
    }
}

#[tokio::test(start_paused = true)]
#[should_panic(expected = "a host is already attached")]
async fn a_host_can_only_be_attached_once_even_through_a_node_clone() {
    let node = Rig::node();
    let _attached = node
        .clone()
        .with_host(FakeHost::new(vec![HostReading::default()]));
    node.with_host(FakeHost::new(vec![HostReading::default()]));
}
