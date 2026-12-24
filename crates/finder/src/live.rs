//! The newest-frame live solver, bounded preview history and live reports.
use crate::{
    databases::Databases,
    link::LinkStatus,
    pushto::Guidance,
    session::{Clock, MountReading, Session},
    sky::Frame,
    solve::{self, SolveOptions, SolveReport},
};
use pattern_database::PatternDatabase;
use scope_link::proto::StarFrame;
use serde::Serialize;
use std::{
    collections::VecDeque,
    future::Future,
    pin::Pin,
    sync::{Arc, Mutex},
};
use tokio::{
    sync::{broadcast, watch, Semaphore},
    task::JoinHandle,
};

/// An async solve and its projection.
pub type SolveFuture<'a> = Pin<Box<dyn Future<Output = (SolveReport, Option<Frame>)> + Send + 'a>>;
/// Injectable async solver.
pub trait Solver: Send + Sync {
    /// Solve with these options.
    fn solve(&self, frame: StarFrame, options: SolveOptions) -> SolveFuture<'_>;
}
/// Production solver on the blocking pool.
pub struct DbSolver(pub Arc<PatternDatabase>);
impl Solver for DbSolver {
    fn solve(&self, frame: StarFrame, options: SolveOptions) -> SolveFuture<'_> {
        let db = self.0.clone();
        Box::pin(async move {
            let size = (frame.width as usize, frame.height as usize);
            let fallback_db = db.clone();
            tokio::task::spawn_blocking(move || {
                solve::solve_centroids(&db, &frame.centroids, size, &options)
            })
            .await
            .unwrap_or_else(|_| {
                let (mut report, _) = solve::solve_centroids(&fallback_db, &[], size, &options);
                report.status = solve::Status::Cancelled;
                report.hint = report.status.hint();
                (report, None)
            })
        })
    }
}
/// The report consumed by the console's live stream.
#[derive(Debug, Clone, Serialize)]
pub struct LiveReport {
    /// Node exposure id.
    pub frame_id: u64,
    /// Mid-exposure in console Unix seconds.
    pub time: f64,
    /// Sequence if solved.
    pub pointing_seq: Option<u64>,
    /// Latest preview id.
    pub preview_seq: Option<u64>,
    /// Number of detected stars in this frame.
    pub stars: usize,
    /// The solve's report, with no filename.
    pub report: SolveReport,
    /// Guidance at completion.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub guidance: Option<Guidance>,
    /// Zenith bearing in the solved frame when the session has a site.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub up_deg: Option<f64>,
}
/// A preview and its exposure's centroids.
#[derive(Clone)]
pub struct Preview {
    /// Frame id on the scope link.
    pub frame_id: u64,
    /// The node's encoded JPEG.
    pub jpeg: Vec<u8>,
    /// Tap centroids.
    pub centroids: Vec<scope_link::proto::Centroid>,
}
/// Owns and cancels the live task.
pub struct Live {
    task: JoinHandle<()>,
    reports: broadcast::Sender<LiveReport>,
    previews: Arc<Mutex<VecDeque<Preview>>>,
}
impl Drop for Live {
    fn drop(&mut self) {
        self.task.abort();
    }
}

pub(crate) enum Range {
    Fixed((f64, f64)),
    Databases(Arc<Databases>),
}

// One receiver records receipt before a solve can use the frame. It continues
// receiving while the gate, clock map or solver is pending.
struct Incoming {
    frames: watch::Receiver<Option<StarFrame>>,
    latest: Option<StarFrame>,
    session: Arc<Session>,
    clock: Arc<dyn Clock>,
    previews: Arc<Mutex<VecDeque<Preview>>>,
    range: Range,
}
impl Incoming {
    fn receive(&mut self) {
        let frame = self.frames.borrow_and_update().clone();
        if let Some(frame) = &frame {
            self.session
                .receive_live_frame(frame.centroids.len(), self.clock.now(), &self.range);
            if let Some(jpeg) = &frame.preview_jpeg {
                let mut history = self.previews.lock().expect("preview history");
                if history.len() == 8 {
                    history.pop_front();
                }
                history.push_back(Preview {
                    frame_id: frame.id,
                    jpeg: jpeg.clone(),
                    centroids: frame.centroids.clone(),
                });
            }
        }
        self.latest = frame;
    }

    fn take(&mut self) -> Option<StarFrame> {
        let changed = self.frames.borrow().has_changed();
        if changed {
            self.receive();
        }
        self.latest.take()
    }

    async fn changed(&mut self) -> Result<(), watch::error::RecvError> {
        self.frames.changed().await?;
        self.receive();
        Ok(())
    }

    async fn during<F: Future>(&mut self, future: F) -> Result<F::Output, watch::error::RecvError> {
        tokio::pin!(future);
        loop {
            tokio::select! {
                biased;
                result = self.changed() => result?,
                result = &mut future => return Ok(result),
            }
        }
    }
}

impl Live {
    /// Start alongside a link. The shared gate also serializes uploaded solves.
    pub fn start(
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
        frames: watch::Receiver<Option<StarFrame>>,
        status: watch::Receiver<LinkStatus>,
        solver: Arc<dyn Solver>,
        gate: Arc<Semaphore>,
        db_range: (f64, f64),
    ) -> Self {
        Self::begin(
            session,
            clock,
            frames,
            status,
            solver,
            gate,
            Range::Fixed(db_range),
        )
    }

    /// Start the same loop with the databases' names, ranges and selection in the session.
    pub fn start_with_databases(
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
        frames: watch::Receiver<Option<StarFrame>>,
        status: watch::Receiver<LinkStatus>,
        solver: Arc<dyn Solver>,
        gate: Arc<Semaphore>,
        databases: Arc<Databases>,
    ) -> Self {
        Self::begin(
            session,
            clock,
            frames,
            status,
            solver,
            gate,
            Range::Databases(databases),
        )
    }

    fn begin(
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
        frames: watch::Receiver<Option<StarFrame>>,
        mut status: watch::Receiver<LinkStatus>,
        solver: Arc<dyn Solver>,
        gate: Arc<Semaphore>,
        range: Range,
    ) -> Self {
        let (reports, _) = broadcast::channel(16);
        let previews = Arc::new(Mutex::new(VecDeque::with_capacity(8)));
        let mut incoming = Incoming {
            frames,
            latest: None,
            session: session.clone(),
            clock: clock.clone(),
            previews: previews.clone(),
            range,
        };
        let outgoing = reports.clone();
        let history = previews.clone();
        let task = tokio::spawn(async move {
            incoming.receive();
            let mut estimate = None;
            let mut failures = 0;
            loop {
                while incoming.latest.is_none() {
                    if incoming.changed().await.is_err() {
                        return;
                    }
                }
                while !status.borrow().connected || status.borrow().offset_s.is_none() {
                    if !matches!(incoming.during(status.changed()).await, Ok(Ok(()))) {
                        return;
                    }
                }
                let Ok(Ok(permit)) = incoming.during(gate.acquire()).await else {
                    return;
                };
                // A link may have dropped or been re-paired while an upload held the gate.
                let link = status.borrow().clone();
                let Some(offset) = link.offset_s.filter(|_| link.connected) else {
                    continue;
                };
                // Take the frame only once free, even if an upload held the gate.
                let Some(frame) = incoming.take() else {
                    continue;
                };
                let time = (frame.start_s + frame.end_s) / 2.0 - offset;
                let exposure = (frame.start_s - offset, frame.end_s - offset);
                let options = SolveOptions {
                    fov: estimate,
                    fov_max_error: estimate
                        .map_or(SolveOptions::default().fov_max_error, |fov| 0.05 * fov),
                    ..SolveOptions::default()
                };
                let Ok((mut report, solved)) =
                    incoming.during(solver.solve(frame.clone(), options)).await
                else {
                    return;
                };
                report.name = None;
                session.use_database(&incoming.range);
                let pointing_seq = solved.and_then(|solved| {
                    estimate = Some(solved.fov_deg());
                    let seq = session.record_exposed_pointing(solved, time, exposure, frame.id);
                    if seq.is_some() {
                        session.track_live_pointing();
                        let rms = report
                            .pointing
                            .as_ref()
                            .and_then(|p| p.rmse_arcsec)
                            .unwrap_or(1.0)
                            .max(0.01);
                        if let Err(error) = session.record_frame_sync(&frame, solved, time, rms) {
                            eprintln!("could not retain scope-node sync: {error}");
                        }
                    }
                    seq
                });
                if pointing_seq.is_some() {
                    failures = 0;
                } else {
                    failures += 1;
                    if failures >= 3 {
                        estimate = None;
                    }
                }
                report.pointing_seq = pointing_seq;
                let preview_seq = history
                    .lock()
                    .expect("preview history")
                    .back()
                    .map(|p| p.frame_id);
                let snapshot = session.snapshot(clock.now());
                let _ = outgoing.send(LiveReport {
                    frame_id: frame.id,
                    time,
                    pointing_seq,
                    preview_seq,
                    stars: frame.centroids.len(),
                    report,
                    guidance: snapshot.guidance,
                    up_deg: pointing_seq.and(snapshot.pointing.and_then(|p| p.up_deg)),
                });
                drop(permit);
            }
        });
        Self {
            task,
            reports,
            previews,
        }
    }
    /// Subscribe; receivers may lag beyond capacity 16.
    pub fn subscribe(&self) -> broadcast::Receiver<LiveReport> {
        self.reports.subscribe()
    }
    /// Read a retained preview.
    pub fn preview(&self, frame_id: u64) -> Option<Preview> {
        self.previews
            .lock()
            .expect("preview history")
            .iter()
            .find(|p| p.frame_id == frame_id)
            .cloned()
    }
}

// Mount discovery belongs to the console. Old nodes may lack the additive
// mount service; that is an absent mount, without affecting live solving.
pub(crate) struct MountMonitor(JoinHandle<()>);
impl Drop for MountMonitor {
    fn drop(&mut self) {
        self.0.abort();
    }
}
impl MountMonitor {
    pub(crate) fn start(
        link: Arc<crate::link::LinkManager>,
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        Self(tokio::spawn(async move {
            let mut status = link.status();
            loop {
                status.borrow_and_update();
                let read = async {
                    if !link.status().borrow().connected {
                        return None;
                    }
                    let mut mount = link.mount()?;
                    let info = mount.describe_mount().await.ok()?;
                    if info.axes.len() != 2
                        || info.axes.iter().any(|a| a.counts_per_revolution == 0)
                    {
                        return None;
                    }
                    let az = mount
                        .axis_state(scope_link::proto::Axis::Azimuth)
                        .await
                        .ok()?;
                    let alt = mount
                        .axis_state(scope_link::proto::Axis::Altitude)
                        .await
                        .ok()?;
                    Some(MountReading {
                        counts: Some([
                            info.axes[0].counts_per_revolution,
                            info.axes[1].counts_per_revolution,
                        ]),
                        positions: Some([az.position, alt.position]),
                        connected: true,
                        moving: az.moving || alt.moving,
                        firmware: (!info.firmware.is_empty()).then_some(info.firmware),
                        board: (!info.board.is_empty()).then_some(info.board),
                        resets: Some(az.mount_resets),
                    })
                };
                match tokio::time::timeout(std::time::Duration::from_millis(200), read).await {
                    Ok(Some(reading)) => session.set_mount(reading, clock.now()),
                    _ => session.set_mount(MountReading::default(), clock.now()),
                }
                tokio::select! {
                    _ = tokio::time::sleep(std::time::Duration::from_millis(250)) => {},
                    changed = status.changed() => { if changed.is_err() { return; } },
                }
            }
        }))
    }
}
