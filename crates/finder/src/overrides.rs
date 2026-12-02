//! The finder camera's choices and recommended values (062 FR-004, FR-005).
//! Observer choices live in the observing session; automatic readings and the
//! focus aid's hold are run-only and never become observer overrides.

use crate::{
    api::{self, ApiError, AppState, SessionWrite},
    session::{CameraSettings, CameraSettingsEdit, CameraValue, Held, Session, SessionEdit},
};
use axum::{
    extract::{Path, State},
    http::StatusCode,
    routing::{delete, get},
    Json, Router,
};
use serde::Serialize;
use serde_json::{json, Value};

pub const BY_FOCUS_AID: &str = "the finder camera's focus aid";
pub const SETTINGS: [&str; 3] = [
    "finder_camera.exposure_ms",
    "finder_camera.gain",
    "finder_camera.sigma",
];

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Entry {
    pub setting: &'static str,
    /// A number, or "auto".
    pub value: Value,
    pub recommended: Value,
    #[serde(rename = "override")]
    pub is_override: bool,
    /// The latest automatic value, present only for exposure or gain after a star frame.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_now: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct HeldView {
    pub by: &'static str,
    #[serde(flatten)]
    pub held: Held,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct OverridesView {
    pub overrides: Vec<Entry>,
    pub held: Option<HeldView>,
}

/// Read the observing session's choices, the latest automatic values and any hold.
pub fn view(session: &Session, time: f64) -> OverridesView {
    let settings = session.snapshot(time).camera_settings.unwrap_or_default();
    let recommended = CameraSettings::default();
    let auto = session.auto_now();
    let camera_entry = |setting, value: CameraValue, recommended, auto_now| Entry {
        setting,
        value: json!(value),
        recommended: json!(recommended),
        is_override: value.number().is_some(),
        auto_now,
    };
    OverridesView {
        overrides: vec![
            camera_entry(
                SETTINGS[0],
                settings.exposure_ms,
                recommended.exposure_ms,
                auto.exposure_ms,
            ),
            camera_entry(SETTINGS[1], settings.gain, recommended.gain, auto.gain),
            Entry {
                setting: SETTINGS[2],
                value: json!(settings.sigma),
                recommended: json!(recommended.sigma),
                is_override: settings.sigma != recommended.sigma,
                auto_now: None,
            },
        ],
        held: session.held_camera().map(|held| HeldView {
            by: BY_FOCUS_AID,
            held,
        }),
    }
}

pub(crate) fn routes() -> Router<AppState> {
    Router::new()
        .route("/api/overrides", get(read))
        .route("/api/overrides/{setting}", delete(remove))
}

async fn read(State(state): State<AppState>) -> Json<OverridesView> {
    Json(view(&state.session(), state.clock.now()))
}

async fn remove(
    State(state): State<AppState>,
    _write: SessionWrite,
    Path(setting): Path<String>,
) -> Result<Json<OverridesView>, ApiError> {
    clear(&state, &setting).map(Json)
}

/// Return one choice to its recommended value through the session's write core.
pub(crate) fn clear(state: &AppState, setting: &str) -> Result<OverridesView, ApiError> {
    let recommended = CameraSettings::default();
    let mut edit = CameraSettingsEdit::default();
    match setting {
        "finder_camera.exposure_ms" => edit.exposure_ms = Some(recommended.exposure_ms),
        "finder_camera.gain" => edit.gain = Some(recommended.gain),
        "finder_camera.sigma" => edit.sigma = Some(recommended.sigma),
        _ => {
            return Err(ApiError::new(
                StatusCode::BAD_REQUEST,
                format!("unknown setting {setting:?}"),
            ));
        }
    }
    api::edit_session(
        state,
        SessionEdit {
            camera_settings: Some(edit),
            ..Default::default()
        },
    )?;
    Ok(view(&state.session(), state.clock.now()))
}
