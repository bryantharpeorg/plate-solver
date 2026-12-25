//! The finished pictures on disk: every run's folder that has one, not only the
//! latest stack, so that whoever slept through the night can open them all.
//! Read-only: nothing here writes into a run's folder.

use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

use axum::{
    extract::{rejection::QueryRejection, Path as UrlPath, Query, State},
    http::{header, StatusCode},
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use tokio::task::spawn_blocking;

use super::{
    preview,
    stack::display::{self, DEFAULT_STRETCH, DISPLAY_WIDTH},
};
use crate::api::{ApiError, AppState};

/// How many finished pictures are listed, and served.
pub const LISTED: usize = 200;
/// The narrowest picture anybody may ask for.
pub const MIN_WIDTH: u32 = 64;
/// A finished picture never changes, and its folder's name is never given twice.
const FOR_GOOD: &str = "private, max-age=31536000, immutable";

/// One finished picture, as `GET /api/imaging/runs` lists it.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct FinishedRun {
    /// The folder's own name, under `runs/`.
    pub folder: String,
    /// The imaging run's id, which is not always its folder's name; absent for
    /// a stack without a run.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub run: Option<String>,
    /// What it is of. A stack without a run has only the label in its record.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_id: Option<String>,
    /// What the mosaic is of, for a picture that is one of its panels.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mosaic: Option<String>,
    pub started_at: f64,
    pub ended_at: f64,
    pub reason: String,
    pub stacked: u64,
    pub exposure_s: f64,
    /// Whether the subs were to be kept beside the picture.
    pub keep_subs: bool,
    /// The stretch it was drawn with, unless that is the usual one.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stretch: Option<f64>,
    pub picture: String,
    /// Absent where no FITS file lies beside the picture.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fits: Option<String>,
}

/// What the list needs of `stack.json`. Its subs, which make it large, are passed over.
#[derive(Deserialize)]
struct StackRecord {
    started_at: f64,
    target: Option<String>,
    options: StackOptions,
    // Written at the end, so a stack without them is not finished.
    ended_at: Option<f64>,
    ended_reason: Option<String>,
    stacked: Option<u64>,
    exposure_s: Option<f64>,
}

#[derive(Deserialize)]
struct StackOptions {
    stretch: f64,
}

/// What the list needs of `run.json`.
#[derive(Deserialize)]
struct RunRecord {
    id: String,
    target: RunTarget,
    mosaic: Option<String>,
    started_at: f64,
    settings: RunSettings,
    ended: Option<RunEnd>,
}

#[derive(Deserialize)]
struct RunTarget {
    id: String,
    name: String,
}

#[derive(Deserialize)]
struct RunSettings {
    keep_subs: bool,
}

#[derive(Deserialize)]
struct RunEnd {
    reason: String,
    at: f64,
}

/// The finished folders read so far. One that is finished does not change, so
/// it is read once; `None` marks one that is finished and has no picture.
#[derive(Default)]
pub struct Runs {
    known: Mutex<HashMap<String, Option<FinishedRun>>>,
    /// One picture is decoded at a time: a full-size one takes a lot of memory.
    drawing: Arc<tokio::sync::Mutex<()>>,
}

impl Runs {
    /// The newest finished pictures, newest first. Blocking.
    fn list(&self, root: &Path) -> Vec<FinishedRun> {
        let runs = root.join("runs");
        // Held throughout, so that two who ask at once do not both read it all.
        let mut known = self.known.lock().expect("the finished runs");
        let mut before = std::mem::take(&mut *known);
        let mut listed = Vec::new();
        for entry in fs::read_dir(&runs).into_iter().flatten().flatten() {
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            // The console's own names need no escaping in an address.
            let plain = |c: char| c.is_ascii_alphanumeric() || c == '-';
            if !name.chars().all(plain) || !entry.file_type().is_ok_and(|kind| kind.is_dir()) {
                continue;
            }
            let run = match before.remove(&name) {
                Some(run) => run,
                None => {
                    let Some((run, settled)) = read(&entry.path(), &name) else {
                        continue;
                    };
                    if !settled {
                        listed.extend(run);
                        continue;
                    }
                    run
                }
            };
            listed.extend(run.clone());
            known.insert(name, run);
        }
        listed.sort_by(|a, b| {
            b.started_at
                .total_cmp(&a.started_at)
                .then_with(|| b.folder.cmp(&a.folder))
        });
        listed.truncate(LISTED);
        listed
    }
}

/// A finished folder's picture, if it has one, and whether that is the last
/// word on it. `None` while its stack is not finished or cannot be read.
fn read(folder: &Path, name: &str) -> Option<(Option<FinishedRun>, bool)> {
    let stack: StackRecord = json(&folder.join("stack.json"))?;
    let (ended_at, reason) = (stack.ended_at?, stack.ended_reason?);
    let record = folder.join("run.json");
    let run: Option<RunRecord> = json(&record);
    // A run writes its own end after its stack's.
    let settled = run
        .as_ref()
        .map_or(!record.exists(), |run| run.ended.is_some());
    let has = |file: &str| folder.join(file).is_file();
    if !has("stack.png") && !has("stack.jpg") {
        return Some((None, settled));
    }
    let address = |file: &str| format!("/api/imaging/runs/{name}/{file}");
    let mut listed = FinishedRun {
        folder: name.into(),
        run: None,
        target: stack.target,
        target_id: None,
        mosaic: None,
        started_at: stack.started_at,
        ended_at,
        reason,
        stacked: stack.stacked.unwrap_or(0),
        exposure_s: stack.exposure_s.unwrap_or(0.0),
        keep_subs: true,
        stretch: Some(stack.options.stretch).filter(|&stretch| stretch != DEFAULT_STRETCH),
        picture: address("picture.jpg"),
        fits: has("stack.fits").then(|| address("stack.fits")),
    };
    if let Some(run) = run {
        listed.run = Some(run.id);
        listed.target = Some(run.target.name);
        listed.target_id = Some(run.target.id);
        listed.mosaic = run.mosaic;
        listed.started_at = run.started_at;
        listed.keep_subs = run.settings.keep_subs;
        if let Some(ended) = run.ended {
            listed.reason = ended.reason;
            listed.ended_at = ended.at;
        }
    }
    Some((Some(listed), settled))
}

fn json<T: serde::de::DeserializeOwned>(path: &Path) -> Option<T> {
    serde_json::from_slice(&fs::read(path).ok()?).ok()
}

/// The picture as the live stack's last one, or at most `width` wide. Blocking.
fn draw(folder: &Path, width: Option<u32>) -> Option<Vec<u8>> {
    // A power cut soon after the save can leave it empty or cut short, and then
    // the end that every JPEG has is missing. The full-size one is still there.
    let saved = fs::read(folder.join("stack.jpg"))
        .ok()
        .filter(|jpeg| jpeg.ends_with(&[0xff, 0xd9]));
    let (bytes, width) = match (saved, width) {
        (Some(saved), None) => return Some(saved),
        (Some(saved), Some(width)) => (saved, width),
        // An older console wrote only the full-size one.
        (None, width) => (
            fs::read(folder.join("stack.png")).ok()?,
            width.unwrap_or(DISPLAY_WIDTH),
        ),
    };
    let full = image::load_from_memory(&bytes).ok()?.into_rgb8();
    let full = preview::Rgb {
        width: full.width(),
        height: full.height(),
        pixels: full.into_raw(),
    };
    preview::jpeg(&display::shrink(&full, width))
}

/// The routes of the finished pictures, merged into the imaging routes.
pub(crate) fn routes() -> Router<AppState> {
    Router::new()
        .route("/api/imaging/runs", get(list_runs))
        .route("/api/imaging/runs/{folder}/picture.jpg", get(run_picture))
        .route("/api/imaging/runs/{folder}/stack.fits", get(run_fits))
}

#[derive(Serialize)]
struct RunsView {
    runs: Vec<FinishedRun>,
}

/// The finished pictures, read off the async threads: many folders on a slow card.
async fn finished(state: &AppState) -> Vec<FinishedRun> {
    let Some(imaging) = state.imaging() else {
        return Vec::new();
    };
    spawn_blocking(move || imaging.runs.list(imaging.root()))
        .await
        .expect("the finished runs are read to the end")
}

async fn list_runs(State(state): State<AppState>) -> Json<RunsView> {
    Json(RunsView {
        runs: finished(&state).await,
    })
}

fn missing() -> ApiError {
    ApiError::new(StatusCode::NOT_FOUND, "the console holds no such picture")
}

/// Where a listed run lies. The name comes from outside: it only picks one of
/// the listed folders, and no path is ever made of anything else.
async fn folder_of(state: &AppState, name: &str) -> Result<PathBuf, ApiError> {
    let run = finished(state)
        .await
        .into_iter()
        .find(|run| run.folder == name)
        .ok_or_else(missing)?;
    let imaging = state.imaging().ok_or_else(missing)?;
    Ok(imaging.root().join("runs").join(run.folder))
}

#[derive(Deserialize)]
struct PictureQuery {
    width: Option<u32>,
}

async fn run_picture(
    State(state): State<AppState>,
    UrlPath(name): UrlPath<String>,
    query: Result<Query<PictureQuery>, QueryRejection>,
) -> Result<impl IntoResponse, ApiError> {
    let width = query
        .ok()
        .map(|Query(query)| query.width)
        .filter(|width| width.is_none_or(|width| (MIN_WIDTH..=DISPLAY_WIDTH).contains(&width)))
        .ok_or_else(|| {
            ApiError::new(
                StatusCode::BAD_REQUEST,
                format!("width must be a whole number from {MIN_WIDTH} to {DISPLAY_WIDTH}"),
            )
        })?;
    let folder = folder_of(&state, &name).await?;
    let imaging = state.imaging().ok_or_else(missing)?;
    let drawing = imaging.runs.drawing.clone().lock_owned().await;
    let bytes = spawn_blocking(move || {
        // Held to the end, also when whoever asked has gone.
        let _drawing = drawing;
        draw(&folder, width)
    })
    .await
    .expect("a finished picture is drawn to the end")
    .ok_or_else(missing)?;
    Ok((
        [
            (header::CONTENT_TYPE, "image/jpeg"),
            (header::CACHE_CONTROL, FOR_GOOD),
        ],
        bytes,
    ))
}

async fn run_fits(
    State(state): State<AppState>,
    UrlPath(name): UrlPath<String>,
) -> Result<impl IntoResponse, ApiError> {
    let folder = folder_of(&state, &name).await?;
    let bytes = tokio::fs::read(folder.join("stack.fits"))
        .await
        .map_err(|_| missing())?;
    Ok(super::routes::fits_download(&name, bytes))
}
