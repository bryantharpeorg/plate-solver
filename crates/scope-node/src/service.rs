//! One capture task shared by all authenticated scope-link clients.
use crate::{
    accessories::Accessories,
    camera::check_range,
    capture::CaptureLoop,
    clock::NodeClock,
    detect::DetectSettings,
    exposure::{self, Controller, Reading},
    health::{HealthService, Host},
    imaging::{service::ImagingHost, ImagingCamera},
    mount::{
        queue::{MountQueue, QueueError},
        watchdog::Watchdog,
        Axis, Mount,
    },
    preview::{self, PreviewSchedule},
    Camera, CameraInfo, RangeError, Settings,
};
use scope_link::{
    proto::{
        self,
        scope_node_accessories_server::ScopeNodeAccessoriesServer,
        scope_node_dew_server::ScopeNodeDewServer,
        scope_node_health_server::ScopeNodeHealthServer,
        scope_node_imaging_server::ScopeNodeImagingServer,
        scope_node_mount_server::{ScopeNodeMount, ScopeNodeMountServer},
        scope_node_raw_server::{ScopeNodeRaw, ScopeNodeRawServer},
        scope_node_server::{ScopeNode, ScopeNodeServer},
        scope_node_stop_server::{ScopeNodeStop, ScopeNodeStopServer},
    },
    TokenInterceptor,
};
use std::{
    pin::Pin,
    sync::{Arc, Mutex, OnceLock},
    time::Duration,
};
use tokio::{
    sync::{broadcast, oneshot, watch},
    task::JoinHandle,
};
use tokio_stream::{wrappers::BroadcastStream, Stream, StreamExt};
use tonic::{Request, Response, Status};

#[derive(Clone, Copy)]
struct ControlState {
    running: bool,
    unresponsive: bool,
    interval: Duration,
}

/// Simulation controls affect the real capture task and service, including existing streams.
#[derive(Clone)]
pub struct NodeControls {
    state: watch::Sender<ControlState>,
}
impl Default for NodeControls {
    fn default() -> Self {
        Self {
            state: watch::channel(ControlState {
                running: true,
                unresponsive: false,
                interval: Duration::from_millis(200),
            })
            .0,
        }
    }
}
impl NodeControls {
    pub fn stop_frames(&self) {
        self.state.send_modify(|s| s.running = false);
    }
    pub fn start_frames(&self) {
        self.state.send_modify(|s| s.running = true);
    }
    pub fn set_unresponsive(&self, value: bool) {
        self.state.send_modify(|s| s.unresponsive = value);
    }
    pub fn set_frame_interval(&self, interval: Duration) {
        assert!(!interval.is_zero(), "frame interval must be positive");
        self.state.send_modify(|s| s.interval = interval);
    }
    pub(crate) async fn ready(&self, frames: bool) {
        let mut changes = self.state.subscribe();
        let _ = changes
            .wait_for(|s| !s.unresponsive && (!frames || s.running))
            .await;
    }
}

struct Commands {
    pending: Option<Settings>,
    preview: bool,
    raw: Vec<oneshot::Sender<proto::RawFrameReply>>,
}
struct Shared {
    info: CameraInfo,
    /// The node's own detection settings, before any from the console.
    detection: DetectSettings,
    clock: Arc<dyn NodeClock>,
    commands: Mutex<Commands>,
    frames: broadcast::Sender<proto::StarFrame>,
    controls: NodeControls,
    mount: Option<Arc<MountQueue>>,
}
struct Runtime {
    shared: Arc<Shared>,
    capture: JoinHandle<()>,
    token: TokenInterceptor,
    watchdog: Option<Watchdog>,
    imaging: OnceLock<Arc<ImagingHost>>,
    accessories: OnceLock<Accessories>,
    health: HealthService,
}
impl Drop for Runtime {
    fn drop(&mut self) {
        self.capture.abort();
    }
}

#[derive(Clone)]
pub struct NodeService {
    runtime: Arc<Runtime>,
}
impl NodeService {
    pub fn new<C: Camera + 'static>(
        camera: C,
        clock: Arc<dyn NodeClock>,
        token: impl AsRef<[u8]>,
        initial: Settings,
    ) -> Result<Self, RangeError> {
        Self::with_controls(camera, clock, token, initial, NodeControls::default())
    }
    pub fn with_controls<C: Camera + 'static>(
        camera: C,
        clock: Arc<dyn NodeClock>,
        token: impl AsRef<[u8]>,
        initial: Settings,
        controls: NodeControls,
    ) -> Result<Self, RangeError> {
        Self::with_controls_and_mount(camera, clock, token, initial, controls, None)
    }
    /// Attach a hardware-neutral mount with Stop and the heartbeat watchdog.
    pub fn with_mount<C: Camera + 'static>(
        camera: C,
        clock: Arc<dyn NodeClock>,
        token: impl AsRef<[u8]>,
        initial: Settings,
        mount: Arc<dyn Mount>,
    ) -> Result<Self, RangeError> {
        Self::with_controls_and_mount(
            camera,
            clock,
            token,
            initial,
            NodeControls::default(),
            Some(mount),
        )
    }
    /// Preserve simulation controls while attaching the optional mount port.
    pub fn with_controls_and_mount<C: Camera + 'static>(
        camera: C,
        clock: Arc<dyn NodeClock>,
        token: impl AsRef<[u8]>,
        initial: Settings,
        controls: NodeControls,
        mount: Option<Arc<dyn Mount>>,
    ) -> Result<Self, RangeError> {
        let info = camera.info();
        let mut capture = CaptureLoop::new(camera, initial.clone())?;
        if let Some(mount) = &mount {
            capture = capture.with_mount(mount.clone());
        }
        let mount = mount.map(|mount| Arc::new(MountQueue::new(mount)));
        let watchdog = mount
            .as_ref()
            .map(|queue| Watchdog::new(clock.clone(), queue.clone()));
        let shared = Arc::new(Shared {
            info,
            detection: initial.detection.clone(),
            clock,
            commands: Mutex::new(Commands {
                pending: None,
                preview: false,
                raw: Vec::new(),
            }),
            frames: broadcast::channel(16).0,
            controls,
            mount,
        });
        let task = tokio::spawn(run(capture, initial, shared.clone()));
        Ok(Self {
            runtime: Arc::new(Runtime {
                shared,
                capture: task,
                token: TokenInterceptor::new(token),
                watchdog,
                imaging: OnceLock::new(),
                accessories: OnceLock::new(),
                health: HealthService::default(),
            }),
        })
    }
    pub fn controls(&self) -> NodeControls {
        self.runtime.shared.controls.clone()
    }
    /// Attach the computer's host port and start its first reading in tokio.
    /// Panics with `a host is already attached` when called twice.
    pub fn with_host(self, host: impl Host + 'static) -> Self {
        self.runtime.health.attach(Arc::new(host));
        self
    }
    /// Attach the node's imaging camera. Panics with `an imaging camera is
    /// already attached` when called twice. No constructor's signature changes.
    pub fn with_imaging(self, camera: impl ImagingCamera + 'static) -> Self {
        self.runtime
            .imaging
            .set(Arc::new(ImagingHost::new(Arc::new(camera))))
            .unwrap_or_else(|_| panic!("an imaging camera is already attached"));
        self
    }
    pub(crate) fn imaging_host(&self) -> Option<&Arc<ImagingHost>> {
        self.runtime.imaging.get()
    }
    /// Attach what is plugged in besides the cameras and the mount (099). Panics
    /// with `the accessories are already attached` when called twice.
    pub fn with_accessories(self, accessories: Accessories) -> Self {
        self.runtime
            .accessories
            .set(accessories)
            .unwrap_or_else(|_| panic!("the accessories are already attached"));
        self
    }
    pub(crate) fn accessories(&self) -> Option<&Accessories> {
        self.runtime.accessories.get()
    }
    /// Where the node keeps its own copy of each frame asked for with `save`
    /// (030 US7). Without an imaging camera it does nothing; the first call
    /// sets the folder and a later one changes nothing.
    pub fn with_imaging_save_dir(self, dir: std::path::PathBuf) -> Self {
        if let Some(host) = self.imaging_host() {
            host.set_save_dir(dir);
        }
        self
    }
    /// The command queue, when the node has a connected mount.
    pub fn mount_queue(&self) -> Option<&Arc<MountQueue>> {
        self.runtime.shared.mount.as_ref()
    }
    /// All scope-link services, with Stop alone exempt from authentication.
    pub fn routes(&self) -> tonic::service::Routes {
        tonic::service::Routes::new(self.clone().into_server())
            .add_service(ScopeNodeMountServer::with_interceptor(
                self.clone(),
                self.runtime.token.clone(),
            ))
            .add_service(ScopeNodeStopServer::new(self.clone()))
            .add_service(ScopeNodeRawServer::with_interceptor(
                self.clone(),
                self.runtime.token.clone(),
            ))
            .add_service(ScopeNodeImagingServer::with_interceptor(
                self.clone(),
                self.runtime.token.clone(),
            ))
            .add_service(ScopeNodeHealthServer::with_interceptor(
                self.runtime.health.clone(),
                self.runtime.token.clone(),
            ))
            .add_service(ScopeNodeAccessoriesServer::with_interceptor(
                self.clone(),
                self.runtime.token.clone(),
            ))
            .add_service(ScopeNodeDewServer::with_interceptor(
                self.clone(),
                self.runtime.token.clone(),
            ))
    }
    fn connected_mount(&self) -> Result<&Arc<MountQueue>, Status> {
        let mount = self
            .mount_queue()
            .ok_or_else(|| Status::failed_precondition("no mount connected"))?;
        if !mount.mount().connected() {
            return Err(Status::failed_precondition("mount not connected"));
        }
        Ok(mount)
    }
    fn moving_mount(&self) -> Result<&Arc<MountQueue>, Status> {
        let mount = self.connected_mount()?;
        if self.runtime.watchdog.as_ref().is_some_and(Watchdog::lost) {
            return Err(Status::failed_precondition(
                "heartbeat required after link loss",
            ));
        }
        Ok(mount)
    }
    /// Every method, including Describe and Heartbeat, uses the pairing interceptor.
    pub fn into_server(
        self,
    ) -> tonic::service::interceptor::InterceptedService<ScopeNodeServer<Self>, TokenInterceptor>
    {
        let token = self.runtime.token.clone();
        ScopeNodeServer::with_interceptor(self, token)
    }
}

async fn run<C: Camera>(mut capture: CaptureLoop<C>, mut settings: Settings, shared: Arc<Shared>) {
    let mut previews = PreviewSchedule::default();
    let mut actual: Option<(f64, f64)> = None;
    loop {
        shared.controls.ready(true).await;
        let start = tokio::time::Instant::now();
        let interval = shared.controls.state.borrow().interval;
        if let Some(next) = shared.commands.lock().unwrap().pending.take() {
            settings = next;
        }
        let mut camera_settings = settings.clone();
        if let Some((exposure, gain)) = actual {
            camera_settings.exposure_ms = Some(settings.exposure_ms.unwrap_or(exposure));
            camera_settings.gain = Some(settings.gain.unwrap_or(gain));
        }
        if let Err(error) = capture.apply(camera_settings) {
            eprintln!("cannot apply camera settings: {error}");
            tokio::time::sleep(Duration::from_secs(1)).await;
            continue;
        }
        let captured = match capture.next().await {
            Ok(frame) => frame,
            Err(_) => continue,
        };
        let frame = captured.frame;
        let requested = {
            let mut commands = shared.commands.lock().unwrap();
            std::mem::take(&mut commands.preview)
        };
        let preview_jpeg = if previews.due(frame.end_s, requested) {
            match preview::encode(&frame) {
                Ok(jpeg) => Some(jpeg),
                Err(error) => {
                    eprintln!("cannot encode preview: {error}");
                    None
                }
            }
        } else {
            None
        };
        let mode_limit = shared
            .info
            .active_mode
            .filter(|m| m.fps > 0.0)
            .map_or(f64::INFINITY, |m| 1000.0 / m.fps);
        let controller = Controller::new(
            &shared.info,
            (interval.as_secs_f64() * 1000.0).max(mode_limit),
        );
        let reading = Reading {
            exposure_ms: frame.exposure_ms,
            gain: frame.gain,
            stars: captured.centroids.len(),
            background: exposure::background(&frame.pixels),
        };
        let answer = controller.next_guarded(&reading, &settings);
        if let Some(line) = exposure::washed_line(&reading, answer) {
            eprintln!("{line}");
        }
        actual = Some(answer);
        if !shared.controls.state.borrow().unresponsive {
            let _ = shared.frames.send(proto::StarFrame {
                id: captured.id,
                start_s: frame.start_s,
                end_s: frame.end_s,
                width: frame.width,
                height: frame.height,
                exposure_ms: frame.exposure_ms,
                gain: frame.gain,
                settings: Some(to_wire(&settings)),
                centroids: captured.centroids,
                preview_jpeg,
                axis_start: captured.axis_start,
                axis_end: captured.axis_end,
            });
            let waiters = std::mem::take(&mut shared.commands.lock().unwrap().raw);
            answer_raw(
                waiters,
                captured.id,
                frame.width,
                frame.height,
                frame.pixels,
            );
        }
        tokio::time::sleep_until(start + interval).await;
    }
}
// Clone only for extra waiters; the last waiter owns the detector's buffer.
fn answer_raw(
    mut waiters: Vec<oneshot::Sender<proto::RawFrameReply>>,
    id: u64,
    width: u32,
    height: u32,
    pixels: Vec<u8>,
) {
    if let Some(last) = waiters.pop() {
        for waiter in waiters {
            let _ = waiter.send(proto::RawFrameReply {
                id,
                width,
                height,
                pixels: pixels.clone(),
            });
        }
        let _ = last.send(proto::RawFrameReply {
            id,
            width,
            height,
            pixels,
        });
    }
}

#[tonic::async_trait]
impl ScopeNodeRaw for NodeService {
    async fn raw_frame(
        &self,
        _: Request<proto::RawFrameRequest>,
    ) -> Result<Response<proto::RawFrameReply>, Status> {
        self.runtime.shared.controls.ready(false).await;
        let (sender, receiver) = oneshot::channel();
        self.runtime
            .shared
            .commands
            .lock()
            .unwrap()
            .raw
            .push(sender);
        receiver
            .await
            .map(Response::new)
            .map_err(|_| Status::unavailable("the scope node stopped capturing"))
    }
}

fn to_wire(settings: &Settings) -> proto::Settings {
    proto::Settings {
        exposure_ms: settings.exposure_ms,
        gain: settings.gain,
        detection: Some(proto::Detection {
            sigma: settings.detection.sigma,
            binning: settings.detection.binning as u32,
            normalize_rows: settings.detection.normalize_rows,
            detect_hot_pixels: settings.detection.detect_hot_pixels,
        }),
    }
}
/// Detection fields the link does not carry, such as the noise floor, stay as
/// the node's config set them.
fn from_wire(settings: proto::Settings, base: &DetectSettings) -> Result<Settings, Status> {
    let d = settings.detection.unwrap_or(proto::Detection {
        sigma: 8.0,
        binning: 2,
        normalize_rows: true,
        detect_hot_pixels: true,
    });
    if !d.sigma.is_finite() || !(1.0..=50.0).contains(&d.sigma) {
        return Err(Status::invalid_argument(
            "detection.sigma must be between 1 and 50",
        ));
    }
    if ![1, 2, 4, 8].contains(&d.binning) {
        return Err(Status::invalid_argument(
            "detection.binning must be 1, 2, 4 or 8",
        ));
    }
    Ok(Settings {
        exposure_ms: settings.exposure_ms,
        gain: settings.gain,
        detection: DetectSettings {
            sigma: d.sigma,
            binning: d.binning as usize,
            normalize_rows: d.normalize_rows,
            detect_hot_pixels: d.detect_hot_pixels,
            ..base.clone()
        },
    })
}

#[tonic::async_trait]
impl ScopeNode for NodeService {
    async fn describe(
        &self,
        _: Request<proto::DescribeRequest>,
    ) -> Result<Response<CameraInfo>, Status> {
        self.runtime.shared.controls.ready(false).await;
        Ok(Response::new(self.runtime.shared.info.clone()))
    }
    type FramesStream = Pin<Box<dyn Stream<Item = Result<proto::StarFrame, Status>> + Send>>;
    async fn frames(
        &self,
        _: Request<proto::FramesRequest>,
    ) -> Result<Response<Self::FramesStream>, Status> {
        self.runtime.shared.controls.ready(false).await;
        // A lagging subscriber skips lost exposures; their ids remain observable as gaps.
        let stream = BroadcastStream::new(self.runtime.shared.frames.subscribe())
            .filter_map(|r| r.ok().map(Ok));
        Ok(Response::new(Box::pin(stream)))
    }
    async fn heartbeat(
        &self,
        request: Request<proto::HeartbeatRequest>,
    ) -> Result<Response<proto::HeartbeatReply>, Status> {
        let t1 = self.runtime.shared.clock.now();
        self.runtime.shared.controls.ready(false).await;
        if let Some(watchdog) = &self.runtime.watchdog {
            watchdog.heartbeat(self.runtime.shared.clock.now());
        }
        Ok(Response::new(proto::HeartbeatReply {
            t0: request.into_inner().t0,
            t1,
            t2: self.runtime.shared.clock.now(),
        }))
    }
    async fn configure(
        &self,
        request: Request<proto::Settings>,
    ) -> Result<Response<proto::Settings>, Status> {
        self.runtime.shared.controls.ready(false).await;
        let settings = from_wire(request.into_inner(), &self.runtime.shared.detection)?;
        check_range(&self.runtime.shared.info, &settings)
            .map_err(|e| Status::invalid_argument(e.to_string()))?;
        let response = to_wire(&settings);
        self.runtime.shared.commands.lock().unwrap().pending = Some(settings);
        Ok(Response::new(response))
    }
    async fn request_preview(
        &self,
        _: Request<proto::PreviewRequest>,
    ) -> Result<Response<proto::PreviewAck>, Status> {
        self.runtime.shared.controls.ready(false).await;
        self.runtime.shared.commands.lock().unwrap().preview = true;
        Ok(Response::new(proto::PreviewAck {}))
    }
}

fn axis(value: i32) -> Result<Axis, Status> {
    match proto::Axis::try_from(value) {
        Ok(proto::Axis::Azimuth) => Ok(Axis::Azimuth),
        Ok(proto::Axis::Altitude) => Ok(Axis::Altitude),
        _ => Err(Status::invalid_argument("axis must be azimuth or altitude")),
    }
}
fn queue_error(error: QueueError) -> Status {
    match error {
        QueueError::Cancelled => Status::aborted("mount command discarded by Stop"),
        QueueError::Full => Status::resource_exhausted("mount command queue is full"),
    }
}

#[tonic::async_trait]
impl ScopeNodeMount for NodeService {
    async fn describe_mount(
        &self,
        _: Request<proto::DescribeMountRequest>,
    ) -> Result<Response<proto::DescribeMountReply>, Status> {
        let mount = self.mount_queue().filter(|q| q.mount().connected());
        let (firmware, board) = mount
            .and_then(|q| q.mount().identity())
            .map(|identity| (identity.firmware, identity.board))
            .unwrap_or_default();
        let axes = mount
            .map(|q| {
                q.mount()
                    .axes()
                    .into_iter()
                    .map(|a| proto::AxisInfo {
                        counts_per_revolution: a.counts_per_revolution,
                        top_rate_deg_per_s: a.top_rate_deg_per_s,
                        can_goto: a.can_goto,
                    })
                    .collect()
            })
            .unwrap_or_default();
        Ok(Response::new(proto::DescribeMountReply {
            axes,
            firmware,
            board,
        }))
    }
    async fn axis_state(
        &self,
        request: Request<proto::AxisStateRequest>,
    ) -> Result<Response<proto::AxisState>, Status> {
        let axis = axis(request.into_inner().axis)?;
        let mount = self.connected_mount()?.mount();
        let state = mount.state(axis).await;
        Ok(Response::new(proto::AxisState {
            position: state.position,
            rate_deg_per_s: state.rate_deg_per_s,
            moving: state.moving,
            // Sample after the axes so watchdog-induced rest carries its count.
            watchdog_stops: self.runtime.watchdog.as_ref().map_or(0, Watchdog::stops),
            mount_resets: mount.resets(),
        }))
    }
    async fn goto_axis(
        &self,
        request: Request<proto::GotoAxisRequest>,
    ) -> Result<Response<proto::GotoAxisReply>, Status> {
        let request = request.into_inner();
        let axis = axis(request.axis)?;
        let mount = self.moving_mount()?;
        if !mount.mount().axes()[axis.index()].can_goto {
            return Err(Status::failed_precondition("axis cannot go to a position"));
        }
        mount
            .goto(axis, request.position)
            .await
            .map_err(queue_error)?;
        Ok(Response::new(proto::GotoAxisReply {}))
    }
    async fn rate_axis(
        &self,
        request: Request<proto::RateAxisRequest>,
    ) -> Result<Response<proto::RateAxisReply>, Status> {
        let request = request.into_inner();
        let axis = axis(request.axis)?;
        if !request.deg_per_s.is_finite() {
            return Err(Status::invalid_argument("rate must be finite"));
        }
        self.moving_mount()?
            .rate(axis, request.deg_per_s)
            .await
            .map_err(queue_error)?;
        Ok(Response::new(proto::RateAxisReply {}))
    }
}

#[tonic::async_trait]
impl ScopeNodeStop for NodeService {
    async fn stop_all(
        &self,
        _: Request<proto::StopAllRequest>,
    ) -> Result<Response<proto::StopAllReply>, Status> {
        if let Some(mount) = self.mount_queue() {
            // A caller that gives up must not cancel a stop halfway through the
            // axes or leave the queue's `stopping` flag set.
            let mount = mount.clone();
            let confirmed = tokio::spawn(async move { mount.stop_all().await })
                .await
                .unwrap_or(false);
            if !confirmed {
                return Err(Status::unavailable("the mount did not confirm the stop"));
            }
        }
        Ok(Response::new(proto::StopAllReply {}))
    }
}
