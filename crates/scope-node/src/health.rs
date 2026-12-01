//! Node health read beside the computer, behind a hardware-neutral host port.
use crate::{
    config::{Adapter, Config, ImagingAdapter},
    imaging::indi::protocol,
};
use scope_link::proto::{self, scope_node_health_server::ScopeNodeHealth};
use std::{
    collections::HashSet,
    future::Future,
    net::SocketAddr,
    path::{Path, PathBuf},
    pin::Pin,
    process::Stdio,
    sync::{Arc, OnceLock},
    time::Duration,
};
use tokio::{
    io::AsyncWriteExt,
    net::TcpStream,
    process::Command,
    task::{spawn_blocking, JoinSet},
    time::{timeout, timeout_at, Instant},
};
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

/// Linux readings, with paths and servers explicit so tests need no hardware.
#[derive(Clone, Debug)]
pub struct LinuxHost {
    pub vcgencmd: PathBuf,
    pub thermal: PathBuf,
    pub timedatectl: PathBuf,
    pub pinctrl: PathBuf,
    pub i2cget: PathBuf,
    pub indi: Vec<IndiServer>,
    pub data: PathBuf,
}

impl LinuxHost {
    /// Group devices by address, keeping servers and devices in first-seen order.
    pub fn new(indi: impl IntoIterator<Item = (SocketAddr, Option<String>)>) -> Self {
        let mut servers: Vec<IndiServer> = Vec::new();
        for (address, device) in indi {
            let index = servers
                .iter()
                .position(|server| server.address == address)
                .unwrap_or_else(|| {
                    servers.push(IndiServer {
                        address,
                        devices: Vec::new(),
                    });
                    servers.len() - 1
                });
            if let Some(device) = device {
                if !servers[index].devices.contains(&device) {
                    servers[index].devices.push(device);
                }
            }
        }
        Self {
            vcgencmd: "vcgencmd".into(),
            thermal: "/sys/class/thermal/thermal_zone0/temp".into(),
            timedatectl: "timedatectl".into(),
            pinctrl: "pinctrl".into(),
            i2cget: "i2cget".into(),
            indi: servers,
            data: "/".into(),
        }
    }

    /// Read the finder camera's server first, then the imaging camera's, and
    /// the filesystem of the node's saved imaging frames when configured.
    pub fn for_config(config: &Config) -> Self {
        let mut servers = Vec::new();
        if config.adapter == Adapter::Indi {
            let finder = config.indi.clone().unwrap_or_default();
            servers.push((finder.address(), finder.device));
        }
        if let Some(imaging) = &config.imaging {
            if imaging.adapter == ImagingAdapter::Indi {
                servers.push((imaging.address(), imaging.device.clone()));
            }
        }
        let mut host = Self::new(servers);
        if let Some(data) = config
            .imaging
            .as_ref()
            .and_then(|imaging| imaging.save_dir.as_ref())
        {
            host.data = data.clone();
        }
        host
    }

    async fn indi(&self) -> Option<IndiReading> {
        if self.indi.is_empty() {
            return None;
        }
        let mut reading = IndiReading {
            reachable: true,
            devices: 0,
            named: self
                .indi
                .iter()
                .map(|server| server.devices.len() as u32)
                .sum(),
        };
        let mut tasks = JoinSet::new();
        for server in &self.indi {
            let server = server.clone();
            tasks.spawn(async move { devices(&server).await });
        }
        while let Some(result) = tasks.join_next().await {
            match result {
                Ok(Some(count)) => reading.devices += count,
                _ => reading.reachable = false,
            }
        }
        Some(reading)
    }
}

impl Host for LinuxHost {
    fn read(&self) -> HostFuture<'_> {
        Box::pin(async move {
            let (throttled, boot_s, temp_c, clock_synced, indi, free_bytes, on_mains, cell_pct) = tokio::join!(
                program(&self.vcgencmd, &["get_throttled"]),
                async {
                    let time = rustix::time::clock_gettime(rustix::time::ClockId::Boottime);
                    Some(time.tv_sec as f64 + time.tv_nsec as f64 / 1e9)
                },
                async {
                    timeout(READ_LIMIT, tokio::fs::read_to_string(&self.thermal))
                        .await
                        .ok()?
                        .ok()
                },
                program(
                    &self.timedatectl,
                    &["show", "--property=NTPSynchronized", "--value"]
                ),
                self.indi(),
                free_bytes(&self.data),
                program(&self.pinctrl, &["get", "6"]),
                program(&self.i2cget, &["-y", "1", "0x36", "0x04", "w"]),
            );
            HostReading {
                throttled: throttled.as_deref().and_then(parse_throttled),
                boot_s,
                temp_c: temp_c.as_deref().and_then(parse_millidegrees),
                clock_synced: clock_synced.as_deref().and_then(parse_synced),
                indi,
                free_bytes,
                on_mains: on_mains.as_deref().and_then(parse_level),
                cell_pct: cell_pct.as_deref().and_then(parse_charge),
            }
        })
    }
}

async fn program(path: &Path, args: &[&str]) -> Option<String> {
    // Command resolves bare names on PATH; no shell interprets paths or args.
    let output = timeout(
        READ_LIMIT,
        Command::new(path)
            .args(args)
            .stdin(Stdio::null())
            .kill_on_drop(true)
            .output(),
    )
    .await
    .ok()?
    .ok()?;
    if !output.status.success() {
        return None;
    }
    String::from_utf8(output.stdout).ok()
}

async fn free_bytes(data: &Path) -> Option<u64> {
    let data = data.to_path_buf();
    timeout(
        READ_LIMIT,
        spawn_blocking(move || {
            let stats = rustix::fs::statvfs(data).ok()?;
            stats.f_bavail.checked_mul(stats.f_frsize)
        }),
    )
    .await
    .ok()?
    .ok()?
}

/// Firmware's hexadecimal throttled word; firmware error output is absent.
pub fn parse_throttled(text: &str) -> Option<u32> {
    u32::from_str_radix(text.trim().strip_prefix("throttled=0x")?, 16).ok()
}

/// The thermal zone's integer millidegrees as degrees Celsius.
pub fn parse_millidegrees(text: &str) -> Option<f64> {
    Some(text.trim().parse::<i64>().ok()? as f64 / 1000.0)
}

/// systemd's NTPSynchronized value.
pub fn parse_synced(text: &str) -> Option<bool> {
    match text.trim() {
        "yes" => Some(true),
        "no" => Some(false),
        _ => None,
    }
}

/// GPIO 6 is high while the UPS board's charger has mains power.
pub fn parse_level(text: &str) -> Option<bool> {
    match text.split_once('|')?.1.split_whitespace().next()? {
        "hi" => Some(true),
        "lo" => Some(false),
        _ => None,
    }
}

/// i2cget prints the gauge register's bytes swapped: low byte percent,
/// high byte 256ths of one percent.
pub fn parse_charge(text: &str) -> Option<f64> {
    let word = u16::from_str_radix(text.trim().strip_prefix("0x")?, 16).ok()?;
    Some(f64::from(word & 0xff) + f64::from(word >> 8) / 256.0)
}

/// Ask only the named devices' CONNECTION definitions. A successful connection
/// and request establish reachability; missing definitions reduce the count.
pub async fn devices(server: &IndiServer) -> Option<u32> {
    let deadline = Instant::now() + READ_LIMIT;
    let mut stream = timeout_at(deadline, TcpStream::connect(server.address))
        .await
        .ok()?
        .ok()?;
    for device in &server.devices {
        let request = format!(
            "<getProperties version=\"1.7\" device=\"{}\" name=\"CONNECTION\"/>\n",
            quick_xml::escape::escape(device),
        );
        timeout_at(deadline, stream.write_all(request.as_bytes()))
            .await
            .ok()?
            .ok()?;
    }
    let mut remaining: HashSet<&str> = server.devices.iter().map(String::as_str).collect();
    let mut count = 0;
    let mut reader = protocol::Reader::new(stream);
    while !remaining.is_empty() {
        match timeout_at(deadline, reader.next()).await {
            Ok(Ok(Some(element))) => {
                if element.tag == "defSwitchVector" && element.attr("name") == Some("CONNECTION") {
                    if let Some(device) = element.attr("device") {
                        if remaining.remove(device) {
                            count += 1;
                        }
                    }
                }
            }
            _ => break,
        }
    }
    Some(count)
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
