//! Node health read beside the computer, behind a hardware-neutral host port.
use scope_link::proto::{self, scope_node_health_server::ScopeNodeHealth};
use std::{
    future::Future,
    net::SocketAddr,
    pin::Pin,
    sync::{Arc, OnceLock},
    time::Duration,
};
use tokio::time::Instant;
use tonic::{Request, Response, Status};

/// Each part of a host reading has this much time to answer.
pub const READ_LIMIT: Duration = Duration::from_secs(2);
/// Only a reading this close to the computer's boot can establish boot bits.
pub const BOOT_WINDOW: Duration = Duration::from_secs(60);

#[derive(Clone, Debug, Default, PartialEq)]
pub struct HostReading {
    pub throttled: Option<u32>,
    pub boot_s: Option<f64>,
    pub temp_c: Option<f64>,
    pub clock_synced: Option<bool>,
    pub indi: Option<IndiReading>,
    pub free_bytes: Option<u64>,
    pub on_mains: Option<bool>,
    pub cell_pct: Option<f64>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct IndiReading {
    pub reachable: bool,
    pub devices: u32,
    pub named: u32,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct IndiServer {
    pub address: SocketAddr,
    pub devices: Vec<String>,
}

pub type HostFuture<'a> = Pin<Box<dyn Future<Output = HostReading> + Send + 'a>>;

pub trait Host: Send + Sync {
    fn read(&self) -> HostFuture<'_>;
}

/// Shared by all clients, including the host's initial boot reading.
#[derive(Clone)]
pub struct HealthService {
    started: Instant,
    host: Arc<OnceLock<Arc<dyn Host>>>,
    // Unset means no reading has had bits; Some(None) means the first bits
    // arrived without a boot time inside the window, a final decision too.
    throttled_at_boot: Arc<OnceLock<Option<u32>>>,
}

impl Default for HealthService {
    fn default() -> Self {
        Self {
            started: Instant::now(),
            host: Arc::default(),
            throttled_at_boot: Arc::default(),
        }
    }
}

impl HealthService {
    /// Attach one host and start its first reading. Requires a tokio runtime.
    ///
    /// # Panics
    /// Panics with `a host is already attached` on a second attachment.
    pub fn attach(&self, host: Arc<dyn Host>) {
        self.host
            .set(host.clone())
            .unwrap_or_else(|_| panic!("a host is already attached"));
        let service = self.clone();
        tokio::spawn(async move {
            service.note_boot(&host.read().await);
        });
    }

    fn note_boot(&self, reading: &HostReading) {
        if let Some(bits) = reading.throttled {
            self.throttled_at_boot.get_or_init(|| {
                reading
                    .boot_s
                    .filter(|seconds| *seconds <= BOOT_WINDOW.as_secs_f64())
                    .map(|_| bits)
            });
        }
    }
}

#[tonic::async_trait]
impl ScopeNodeHealth for HealthService {
    async fn health(
        &self,
        _: Request<proto::HealthRequest>,
    ) -> Result<Response<proto::HealthReply>, Status> {
        let reading = match self.host.get() {
            Some(host) => host.read().await,
            None => HostReading::default(),
        };
        self.note_boot(&reading);
        Ok(Response::new(proto::HealthReply {
            uptime_s: self.started.elapsed().as_secs_f64(),
            throttled: reading.throttled,
            throttled_at_boot: self.throttled_at_boot.get().copied().flatten(),
            temp_c: reading.temp_c,
            clock_synced: reading.clock_synced,
            indi: reading.indi.map(|indi| proto::IndiHealth {
                reachable: indi.reachable,
                devices: indi.devices,
                named: indi.named,
            }),
            free_bytes: reading.free_bytes,
            on_mains: reading.on_mains,
            cell_pct: reading.cell_pct,
        }))
    }
}
