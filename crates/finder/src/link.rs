//! One paired client for TCP nodes and injected transports, with bounded reconnects.

use std::{future::Future, io, pin::Pin, sync::Arc, time::Duration};

use hyper_util::rt::TokioIo;
use scope_link::{
    proto::{
        self, scope_node_accessories_client::ScopeNodeAccessoriesClient,
        scope_node_client::ScopeNodeClient, scope_node_dew_client::ScopeNodeDewClient,
        scope_node_health_client::ScopeNodeHealthClient,
        scope_node_imaging_client::ScopeNodeImagingClient,
        scope_node_mount_client::ScopeNodeMountClient, scope_node_raw_client::ScopeNodeRawClient,
        scope_node_stop_client::ScopeNodeStopClient,
    },
    BearerToken, ClockMap, Exchange,
};
use serde::Serialize;
use tokio::{
    io::{AsyncRead, AsyncWrite},
    sync::watch,
    task::JoinHandle,
    time::{self, Instant},
};
use tonic::{
    service::interceptor::InterceptedService,
    transport::{Channel, Endpoint},
    Status,
};
use tower::service_fn;

use crate::session::{CameraSettings, Clock, LinkConfig, Session};

const HEARTBEAT: Duration = Duration::from_millis(250);
const SILENCE: Duration = Duration::from_secs(1);
/// One attempt's limit, the pause between attempts and the whole round.
pub(crate) const STOP_ATTEMPT: Duration = Duration::from_millis(200);
pub(crate) const STOP_PAUSE: Duration = Duration::from_millis(50);
pub(crate) const STOP_WINDOW: Duration = Duration::from_secs(2);

/// The end of a stop round that starts now.
pub(crate) fn stop_deadline() -> Instant {
    Instant::now() + STOP_WINDOW
}

type Connect = Pin<Box<dyn Future<Output = Result<Channel, tonic::transport::Error>> + Send>>;
type Client = ScopeNodeClient<InterceptedService<Channel, BearerToken>>;
type Configure =
    Pin<Box<dyn Future<Output = Result<tonic::Response<proto::Settings>, Status>> + Send>>;

/// The largest raw-frame reply the console accepts; a 2592 × 1944 frame is about 5 MB.
pub const RAW_MESSAGE_LIMIT: usize = 16 * 1024 * 1024;

/// Node health calls on the console's paired channel (071).
#[derive(Clone)]
pub struct HealthClient {
    client: ScopeNodeHealthClient<InterceptedService<Channel, BearerToken>>,
}
impl HealthClient {
    /// Reuse a scope link channel and the session's bearer token.
    pub fn new(channel: Channel, token: &str) -> Result<Self, Status> {
        let bearer = BearerToken::new(token)
            .map_err(|_| Status::invalid_argument("invalid scope node token"))?;
        Ok(Self {
            client: ScopeNodeHealthClient::with_interceptor(channel, bearer),
        })
    }
    /// Read the node's computer. A node built before 071 answers `Unimplemented`.
    pub async fn health(&mut self) -> Result<proto::HealthReply, Status> {
        Ok(self
            .client
            .health(proto::HealthRequest {})
            .await?
            .into_inner())
    }
}

/// Calls about the node's accessories on the console's paired channel (099): the list
/// and the order, which every kind shares, and the dew heaters' own.
#[derive(Clone)]
pub struct AccessoriesClient {
    accessories: ScopeNodeAccessoriesClient<InterceptedService<Channel, BearerToken>>,
    dew: ScopeNodeDewClient<InterceptedService<Channel, BearerToken>>,
}
impl AccessoriesClient {
    /// Reuse a scope link channel and the session's bearer token.
    pub fn new(channel: Channel, token: &str) -> Result<Self, Status> {
        let bearer = BearerToken::new(token)
            .map_err(|_| Status::invalid_argument("invalid scope node token"))?;
        Ok(Self {
            accessories: ScopeNodeAccessoriesClient::with_interceptor(
                channel.clone(),
                bearer.clone(),
            ),
            dew: ScopeNodeDewClient::with_interceptor(channel, bearer),
        })
    }
    /// What is plugged in. A node built before 099 answers `Unimplemented`.
    pub async fn list(&mut self) -> Result<Vec<proto::Accessory>, Status> {
        Ok(self
            .accessories
            .list_accessories(proto::ListAccessoriesRequest {})
            .await?
            .into_inner()
            .accessories)
    }
    /// Start one that is not in use, or that does not answer; how it is then.
    pub async fn use_accessory(&mut self, id: &str) -> Result<proto::Accessory, Status> {
        Ok(self
            .accessories
            .use_accessory(proto::UseAccessoryRequest { id: id.into() })
            .await?
            .into_inner())
    }
    /// What dew heaters that are ready read now.
    pub async fn dew(&mut self, id: &str) -> Result<proto::DewReply, Status> {
        Ok(self
            .dew
            .get_dew(proto::GetDewRequest { id: id.into() })
            .await?
            .into_inner())
    }
    /// Change the heat; the reading once the box itself shows it.
    pub async fn set_dew(
        &mut self,
        request: proto::SetDewRequest,
    ) -> Result<proto::DewReply, Status> {
        Ok(self.dew.set_dew(request).await?.into_inner())
    }
}

/// Raw-frame calls on the console's paired channel (025).
#[derive(Clone)]
pub struct RawClient {
    client: ScopeNodeRawClient<InterceptedService<Channel, BearerToken>>,
}
impl RawClient {
    /// Reuse a scope link channel and the session's bearer token; replies up to
    /// `RAW_MESSAGE_LIMIT`.
    pub fn new(channel: Channel, token: &str) -> Result<Self, Status> {
        let bearer = BearerToken::new(token)
            .map_err(|_| Status::invalid_argument("invalid scope node token"))?;
        Ok(Self {
            client: ScopeNodeRawClient::with_interceptor(channel, bearer)
                .max_decoding_message_size(RAW_MESSAGE_LIMIT),
        })
    }
    /// The next star frame's pixels. A node without the service answers `Unimplemented`.
    pub async fn raw_frame(&mut self) -> Result<proto::RawFrameReply, Status> {
        Ok(self
            .client
            .raw_frame(proto::RawFrameRequest {})
            .await?
            .into_inner())
    }
}

/// Mount calls on the console's paired channel. Stop uses the token-free service.
#[derive(Clone)]
pub struct MountClient {
    client: ScopeNodeMountClient<InterceptedService<Channel, BearerToken>>,
    stop: ScopeNodeStopClient<Channel>,
}
impl MountClient {
    /// Reuse a scope link channel and the session's bearer token.
    pub fn new(channel: Channel, token: &str) -> Result<Self, Status> {
        let bearer = BearerToken::new(token)
            .map_err(|_| Status::invalid_argument("invalid scope node token"))?;
        Ok(Self {
            client: ScopeNodeMountClient::with_interceptor(channel.clone(), bearer),
            stop: ScopeNodeStopClient::new(channel),
        })
    }
    /// Describe the two axes, in azimuth then altitude order.
    pub async fn describe_mount(&mut self) -> Result<proto::DescribeMountReply, Status> {
        Ok(self
            .client
            .describe_mount(proto::DescribeMountRequest {})
            .await?
            .into_inner())
    }
    /// Read an axis's counts, signed rate and moving flag.
    pub async fn axis_state(&mut self, axis: proto::Axis) -> Result<proto::AxisState, Status> {
        Ok(self
            .client
            .axis_state(proto::AxisStateRequest { axis: axis as i32 })
            .await?
            .into_inner())
    }
    /// Request an absolute axis position, in counts.
    pub async fn goto_axis(&mut self, axis: proto::Axis, position: i32) -> Result<(), Status> {
        self.client
            .goto_axis(proto::GotoAxisRequest {
                axis: axis as i32,
                position,
            })
            .await?;
        Ok(())
    }
    /// Request a signed angular rate, in degrees per second.
    pub async fn rate_axis(&mut self, axis: proto::Axis, deg_per_s: f64) -> Result<(), Status> {
        self.client
            .rate_axis(proto::RateAxisRequest {
                axis: axis as i32,
                deg_per_s,
            })
            .await?;
        Ok(())
    }
    /// Stop both axes, regardless of the pairing token's validity.
    pub async fn stop_all(&mut self) -> Result<(), Status> {
        self.stop.stop_all(proto::StopAllRequest {}).await?;
        Ok(())
    }
}

/// Imaging calls on a connection of their own (031). Chunks are at most 256 KiB,
/// so tonic's default message limit stands.
#[derive(Clone, Debug)]
pub struct ImagingClient {
    client: ScopeNodeImagingClient<InterceptedService<Channel, BearerToken>>,
}
impl ImagingClient {
    /// Reuse a scope link channel and the session's bearer token.
    pub fn new(channel: Channel, token: &str) -> Result<Self, Status> {
        let bearer = BearerToken::new(token)
            .map_err(|_| Status::invalid_argument("invalid scope node token"))?;
        Ok(Self {
            client: ScopeNodeImagingClient::with_interceptor(channel, bearer),
        })
    }
    /// The camera's description. A node built before 030 answers `Unimplemented`.
    pub async fn describe(&mut self) -> Result<proto::ImagingInfo, Status> {
        Ok(self
            .client
            .describe_imaging(proto::DescribeImagingRequest {})
            .await?
            .into_inner())
    }
    /// The camera's sensor status.
    pub async fn status(&mut self) -> Result<proto::ImagingStatusReply, Status> {
        Ok(self
            .client
            .imaging_status(proto::ImagingStatusRequest {})
            .await?
            .into_inner())
    }
    /// Change the settings present; answer the settings in force.
    pub async fn configure(
        &mut self,
        edit: proto::ImagingSettings,
    ) -> Result<proto::ImagingSettings, Status> {
        Ok(self.client.configure_imaging(edit).await?.into_inner())
    }
    /// One exposure, as a stream of one header and then chunks.
    pub async fn expose(
        &mut self,
        request: proto::ExposeRequest,
    ) -> Result<tonic::Streaming<proto::ExposeEvent>, Status> {
        Ok(self.client.expose(request).await?.into_inner())
    }
    /// Abort the exposure in progress.
    pub async fn abort(&mut self) -> Result<(), Status> {
        self.client
            .abort_exposure(proto::AbortExposureRequest {})
            .await?;
        Ok(())
    }
}

/// A real address, or a reusable connector (one new stream for every connection).
#[derive(Clone, Default)]
pub enum Transport {
    /// Connect to the observing session's host and port over TCP.
    #[default]
    Tcp,
    /// An injected connection, using the same tonic client and protocol as TCP.
    Connector(Arc<dyn Fn() -> Connect + Send + Sync>),
}
impl Transport {
    /// Adapt an asynchronous stream connector. Tests normally return a fresh duplex
    /// and serve its other half through `scope_link::memory::serve_on`.
    pub fn connector<F, Fut, T>(connector: F) -> Self
    where
        F: Fn() -> Fut + Send + Sync + 'static,
        Fut: Future<Output = io::Result<T>> + Send + 'static,
        T: AsyncRead + AsyncWrite + Unpin + Send + 'static,
    {
        let connector = Arc::new(connector);
        Self::Connector(Arc::new(move || {
            let connector = connector.clone();
            Box::pin(async move {
                Endpoint::from_static("http://scope-node.memory")
                    .connect_with_connector(service_fn(move |_| {
                        let future = connector();
                        async move { future.await.map(TokioIo::new) }
                    }))
                    .await
            })
        }))
    }
    pub(crate) async fn connect(&self, address: &str) -> Result<Channel, Status> {
        let result = match self {
            Self::Tcp => {
                Endpoint::from_shared(format!("http://{address}"))
                    .map_err(|_| Status::invalid_argument("invalid scope node address"))?
                    .connect()
                    .await
            }
            Self::Connector(connect) => connect().await,
        };
        // Transport errors can contain a URI; keep credentials and node replies out of logs.
        result.map_err(|_| Status::unavailable("scope node transport unavailable"))
    }
}

/// A stored control the connected camera cannot accept. Its stored value is retained.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct OutOfRange {
    /// Either `exposure_ms` or `gain`.
    pub setting: &'static str,
    /// The observer's stored value.
    pub stored: f64,
    /// The connected camera's minimum.
    pub min: f64,
    /// The connected camera's maximum.
    pub max: f64,
}

/// The latest star frame's values made under automatic control (062 FR-004).
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct AutoNow {
    /// The exposure, in ms, of the latest star frame whose `settings` carry no exposure.
    pub exposure_ms: Option<f64>,
    /// The gain of the latest star frame whose `settings` carry no gain.
    pub gain: Option<f64>,
}

/// Health and telemetry of the current scope link; clocks are supplied by the caller.
#[derive(Debug, Clone, Default)]
pub struct LinkStatus {
    /// True only after an answered heartbeat, until one second of silence or stream end.
    pub connected: bool,
    /// Latest frame's arrival on the console clock (Unix seconds).
    pub last_frame_at: Option<f64>,
    /// Node time less console time, from the least-delay exchange in eight seconds.
    pub offset_s: Option<f64>,
    /// The last described camera, retained during a drop.
    pub camera: Option<proto::CameraInfo>,
    /// Latest received centroid count.
    pub stars: Option<usize>,
    /// Latest values used by automatic control, retained while a control is fixed.
    pub auto_now: AutoNow,
    /// Stored controls sent as automatic for this camera.
    pub out_of_range: Vec<OutOfRange>,
    /// Total heartbeat replies recorded by this manager.
    pub heartbeats: u64,
    /// Latest accepted reply on tokio's monotonic clock, for health monitoring.
    pub last_heartbeat_at: Option<Instant>,
}

/// Replaces each node frame before anything in the console reads it (026).
pub trait FrameFilter: Send + Sync {
    /// `offset_s` is the link's node-to-console clock offset, when known: console time
    /// is node time minus it.
    fn filter(&self, frame: proto::StarFrame, offset_s: Option<f64>) -> proto::StarFrame;
}

/// Owns the scope link task. Dropping the manager cancels all in-flight calls.
pub struct LinkManager {
    task: JoinHandle<()>,
    status: watch::Receiver<LinkStatus>,
    frames: watch::Receiver<Option<proto::StarFrame>>,
    mount: watch::Receiver<Option<MountClient>>,
    raw: watch::Receiver<Option<RawClient>>,
    health: watch::Receiver<Option<HealthClient>>,
    accessories: watch::Receiver<Option<AccessoriesClient>>,
    /// The session this manager was started with, whose pairing the imaging
    /// connection is opened from (031): under `--simulate` that is the private
    /// pairing session, not the console's own.
    session: Arc<Session>,
    /// The transport new connections are opened over, imaging included (031).
    transport: Transport,
}
impl Drop for LinkManager {
    fn drop(&mut self) {
        self.task.abort();
    }
}
impl LinkManager {
    /// Watch the session's pairing and settings; every connection uses this client.
    pub fn start(session: Arc<Session>, clock: Arc<dyn Clock>, transport: Transport) -> Self {
        Self::start_with_filter(session, clock, transport, None)
    }

    /// `start` with every frame passed through `filter` first.
    pub fn start_with_filter(
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
        transport: Transport,
        filter: Option<Arc<dyn FrameFilter>>,
    ) -> Self {
        let (status_tx, status) = watch::channel(LinkStatus::default());
        let (frame_tx, frames) = watch::channel(None);
        let (mount_tx, mount) = watch::channel(None);
        let (raw_tx, raw) = watch::channel(None);
        let (health_tx, health) = watch::channel(None);
        let (accessories_tx, accessories) = watch::channel(None);
        let task = tokio::spawn(run(
            session.clone(),
            clock,
            transport.clone(),
            status_tx,
            frame_tx,
            mount_tx,
            raw_tx,
            health_tx,
            accessories_tx,
            filter,
        ));
        Self {
            task,
            status,
            frames,
            mount,
            raw,
            health,
            accessories,
            session,
            transport,
        }
    }
    /// Subscribe to link health changes.
    pub fn status(&self) -> watch::Receiver<LinkStatus> {
        self.status.clone()
    }
    /// Subscribe to the newest frame. Intermediate frames are overwritten, never queued.
    pub fn frames(&self) -> watch::Receiver<Option<proto::StarFrame>> {
        self.frames.clone()
    }
    /// Mount calls on the current connection; absent while unpaired or disconnected.
    pub fn mount(&self) -> Option<MountClient> {
        self.mount.borrow().clone()
    }

    /// Raw-frame calls on the current connection; absent while unpaired or disconnected.
    pub fn raw(&self) -> Option<RawClient> {
        self.raw.borrow().clone()
    }

    /// Node health calls on the current connection; absent while unpaired or disconnected.
    pub fn health(&self) -> Option<HealthClient> {
        self.health.borrow().clone()
    }

    /// Calls about the node's accessories on the current connection; absent while
    /// unpaired or disconnected.
    pub fn accessories(&self) -> Option<AccessoriesClient> {
        self.accessories.borrow().clone()
    }

    /// A new connection to the paired node, for the imaging service only. It
    /// carries no heartbeat, star frame, mount call or raw frame (031).
    /// `FailedPrecondition` (`no scope node is paired`) when unpaired.
    pub async fn connect_imaging(&self) -> Result<ImagingClient, Status> {
        let config = self.session.link_changes().borrow().clone();
        let node = config
            .node
            .filter(|node| node.address.is_some() && node.token.is_some())
            .ok_or_else(|| Status::failed_precondition("no scope node is paired"))?;
        let channel = self
            .transport
            .connect(node.address.as_deref().expect("a paired address"))
            .await?;
        ImagingClient::new(channel, node.token.as_deref().expect("a paired token"))
    }

    /// Send StopAll until the node answers OK or `deadline` passes. The first
    /// attempt starts at once. It runs in a task of its own, so a caller that
    /// goes away can't end it. A caller holding a client passes it: it's used
    /// when the manager no longer offers one.
    pub(crate) async fn stop_until_acknowledged(
        self: Arc<Self>,
        client: Option<MountClient>,
        deadline: Instant,
    ) -> bool {
        tokio::spawn(async move {
            let mut client = client;
            loop {
                if let Some(current) = self.mount() {
                    client = Some(current);
                }
                if let Some(stop) = &mut client {
                    if matches!(
                        time::timeout(STOP_ATTEMPT, stop.stop_all()).await,
                        Ok(Ok(()))
                    ) {
                        return true;
                    }
                }
                if Instant::now() + STOP_PAUSE >= deadline {
                    return false;
                }
                time::sleep(STOP_PAUSE).await;
            }
        })
        .await
        .unwrap_or(false)
    }
}

fn publish(session: &Session, tx: &watch::Sender<LinkStatus>, status: &LinkStatus) {
    session.set_link_status(status.clone());
    tx.send_replace(status.clone());
}

/// Build wire settings, retaining cedar's detection defaults except the chosen sigma.
pub(crate) fn camera_settings(
    settings: &CameraSettings,
    camera: &proto::CameraInfo,
) -> (proto::Settings, Vec<OutOfRange>) {
    let mut outside = Vec::new();
    let mut control = |setting, stored: Option<f64>, min, max| {
        stored.filter(|value| {
            if (min..=max).contains(value) {
                true
            } else {
                outside.push(OutOfRange {
                    setting,
                    stored: *value,
                    min,
                    max,
                });
                false
            }
        })
    };
    let exposure_ms = control(
        "exposure_ms",
        settings.exposure_ms.number(),
        camera.exposure_min_ms,
        camera.exposure_max_ms,
    );
    let gain = control(
        "gain",
        settings.gain.number(),
        camera.gain_min,
        camera.gain_max,
    );
    (
        proto::Settings {
            exposure_ms,
            gain,
            detection: Some(proto::Detection {
                sigma: settings.sigma,
                binning: 2,
                normalize_rows: true,
                detect_hot_pixels: true,
            }),
        },
        outside,
    )
}

struct Paired {
    client: Client,
    frames: tonic::Streaming<proto::StarFrame>,
    camera: proto::CameraInfo,
    mount: MountClient,
    raw: RawClient,
    health: HealthClient,
    accessories: AccessoriesClient,
}

async fn pair(transport: &Transport, config: &LinkConfig) -> Result<Paired, Status> {
    let node = config.node.as_ref().expect("paired node");
    let channel = transport
        .connect(node.address.as_deref().expect("node address"))
        .await?;
    let bearer = BearerToken::new(node.token.as_deref().expect("node token"))
        .map_err(|_| Status::invalid_argument("invalid scope node token"))?;
    let mount = MountClient::new(channel.clone(), node.token.as_deref().expect("node token"))?;
    let raw = RawClient::new(channel.clone(), node.token.as_deref().expect("node token"))?;
    let health = HealthClient::new(channel.clone(), node.token.as_deref().expect("node token"))?;
    let accessories =
        AccessoriesClient::new(channel.clone(), node.token.as_deref().expect("node token"))?;
    let mut client = ScopeNodeClient::with_interceptor(channel, bearer);
    let camera = client
        .describe(proto::DescribeRequest {})
        .await?
        .into_inner();
    let (settings, _) = camera_settings(&config.settings, &camera);
    client.configure(settings).await?;
    let frames = client.frames(proto::FramesRequest {}).await?.into_inner();
    Ok(Paired {
        client,
        frames,
        camera,
        mount,
        raw,
        health,
        accessories,
    })
}

#[allow(clippy::too_many_arguments)]
async fn run(
    session: Arc<Session>,
    clock: Arc<dyn Clock>,
    transport: Transport,
    status_tx: watch::Sender<LinkStatus>,
    frame_tx: watch::Sender<Option<proto::StarFrame>>,
    mount_tx: watch::Sender<Option<MountClient>>,
    raw_tx: watch::Sender<Option<RawClient>>,
    health_tx: watch::Sender<Option<HealthClient>>,
    accessories_tx: watch::Sender<Option<AccessoriesClient>>,
    filter: Option<Arc<dyn FrameFilter>>,
) {
    let mut changes = session.link_changes();
    let mut status = LinkStatus::default();
    let mut retries = 0;
    let mut previous_node = None;
    loop {
        let config = changes.borrow_and_update().clone();
        if config.node != previous_node {
            previous_node = config.node.clone();
            status = LinkStatus::default();
            frame_tx.send_replace(None);
            retries = 0;
            publish(&session, &status_tx, &status);
        }
        if !config.paired() {
            if changes.changed().await.is_err() {
                return;
            }
            continue;
        }
        let paired = tokio::select! {
            biased;
            result = changes.changed() => { if result.is_err() { return; } continue; }
            result = time::timeout(SILENCE, pair(&transport, &config)) => result,
        };
        if let Ok(Ok(Paired {
            client,
            frames,
            camera,
            mount,
            raw,
            health,
            accessories,
        })) = paired
        {
            mount_tx.send_replace(Some(mount));
            raw_tx.send_replace(Some(raw));
            health_tx.send_replace(Some(health));
            accessories_tx.send_replace(Some(accessories));
            status.out_of_range = camera_settings(&config.settings, &camera).1;
            status.camera = Some(camera);
            publish(&session, &status_tx, &status);
            let heartbeats_before = status.heartbeats;
            let reconfigured = active(
                &session,
                &clock,
                &mut changes,
                &config,
                client,
                frames,
                &mut status,
                &status_tx,
                &frame_tx,
                &filter,
            )
            .await;
            mount_tx.send_replace(None);
            raw_tx.send_replace(None);
            health_tx.send_replace(None);
            accessories_tx.send_replace(None);
            status.connected = false;
            publish(&session, &status_tx, &status);
            if reconfigured {
                retries = 0;
                continue;
            }
            // An established link starts a new backoff sequence after each drop.
            if status.heartbeats > heartbeats_before {
                retries = 0;
            }
        }
        let delay = [0.5, 1.0, 2.0, 4.0, 5.0][retries.min(4)];
        retries += 1;
        tokio::select! {
            _ = time::sleep(Duration::from_secs_f64(delay)) => {},
            result = changes.changed() => { if result.is_err() { return; } retries = 0; },
        }
    }
}

async fn heartbeat(
    mut client: Client,
    clock: Arc<dyn Clock>,
    at: Instant,
) -> Result<Exchange, Status> {
    time::sleep_until(at).await;
    let t0 = clock.now();
    let reply = client
        .heartbeat(proto::HeartbeatRequest { t0 })
        .await?
        .into_inner();
    Ok(Exchange {
        t0,
        t1: reply.t1,
        t2: reply.t2,
        t3: clock.now(),
    })
}

// Return true on a pairing change, which reconnects immediately instead of backing off.
#[allow(clippy::too_many_arguments)]
async fn active(
    session: &Session,
    clock: &Arc<dyn Clock>,
    changes: &mut watch::Receiver<LinkConfig>,
    config: &LinkConfig,
    client: Client,
    mut stream: tonic::Streaming<proto::StarFrame>,
    status: &mut LinkStatus,
    status_tx: &watch::Sender<LinkStatus>,
    frame_tx: &watch::Sender<Option<proto::StarFrame>>,
    filter: &Option<Arc<dyn FrameFilter>>,
) -> bool {
    let mut map = ClockMap::new();
    let mut deadline = Instant::now() + SILENCE;
    let mut next_beat = Instant::now();
    let mut beat = Box::pin(heartbeat(client.clone(), clock.clone(), next_beat));
    let mut configure: Option<Configure> = None;
    loop {
        tokio::select! {
            biased;
            // Discard a late answer: a timed-out connection can only return via pairing.
            _ = time::sleep_until(deadline) => return false,
            result = changes.changed() => {
                if result.is_err() { return true; }
                let next = changes.borrow_and_update().clone();
                if next.node != config.node { return true; }
                let (settings, outside) = camera_settings(&next.settings, status.camera.as_ref().expect("described camera"));
                status.out_of_range = outside;
                let mut settings_client = client.clone();
                configure = Some(Box::pin(async move { settings_client.configure(settings).await }));
                publish(session, status_tx, status);
            }
            result = &mut beat => {
                let Ok(exchange) = result else { return false; };
                map.push(exchange);
                status.offset_s = map.offset();
                status.connected = true;
                status.heartbeats += 1;
                status.last_heartbeat_at = Some(Instant::now());
                deadline = Instant::now() + SILENCE;
                publish(session, status_tx, status);
                next_beat += HEARTBEAT;
                beat = Box::pin(heartbeat(client.clone(), clock.clone(), next_beat));
            }
            result = async { configure.as_mut().expect("pending settings").await }, if configure.is_some() => {
                if result.is_err() { return false; }
                configure = None;
            }
            frame = stream.message() => {
                let Ok(Some(frame)) = frame else { return false; };
                let frame = match &filter {
                    Some(filter) => filter.filter(frame, status.offset_s),
                    None => frame,
                };
                status.last_frame_at = Some(clock.now());
                status.stars = Some(frame.centroids.len());
                if frame.settings.as_ref().and_then(|settings| settings.exposure_ms).is_none() {
                    status.auto_now.exposure_ms = Some(frame.exposure_ms);
                }
                if frame.settings.as_ref().and_then(|settings| settings.gain).is_none() {
                    status.auto_now.gain = Some(frame.gain);
                }
                frame_tx.send_replace(Some(frame));
                publish(session, status_tx, status);
            }
        }
    }
}
