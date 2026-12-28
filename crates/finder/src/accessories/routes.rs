//! The accessories' routes (099). Every write answers the whole list.
use super::{heat::HeatEdit, Accessories, AccessoryView, Names, Said};
use crate::{
    api::{sim_json, ApiError, SessionWrite},
    AppState,
};
use axum::{
    extract::{rejection::JsonRejection, Path, State},
    http::StatusCode,
    routing::{get, post, put},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

/// The longest name of what a socket warms, in letters.
const NAME_LETTERS: usize = 24;

#[derive(Serialize)]
pub(crate) struct List {
    pub(crate) accessories: Vec<AccessoryView>,
}

pub(crate) fn routes() -> Router<AppState> {
    Router::new()
        .route("/api/accessories", get(read))
        .route("/api/accessories/{id}", put(say).delete(forget))
        .route("/api/accessories/{id}/use", post(use_again))
        .route("/api/accessories/{id}/dew", put(set_heat))
}

/// Empty for a console that reads none.
pub(crate) fn list(state: &AppState) -> List {
    let accessories = state.accessories().map(|them| them.view());
    List {
        accessories: accessories.unwrap_or_default(),
    }
}
async fn read(State(state): State<AppState>) -> Json<List> {
    Json(list(&state))
}

/// The accessories that `id` may be one of.
pub(crate) fn those<'a>(state: &'a AppState, id: &str) -> Result<&'a Arc<Accessories>, ApiError> {
    state.accessories().ok_or_else(|| super::unknown(id))
}

#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Edit {
    pub(crate) names: Option<Names>,
    pub(crate) seen: Option<bool>,
    pub(crate) tonight: Option<bool>,
}
impl Edit {
    /// What it says, unless it says nothing or what nobody can mean.
    pub(crate) fn said(self) -> Result<Said, String> {
        if self.names.is_none() && self.seen.is_none() && self.tonight.is_none() {
            return Err("give names, seen or tonight".into());
        }
        if self.seen == Some(false) {
            return Err("seen can only be true".into());
        }
        if self.names.as_ref().is_some_and(Names::is_empty) {
            return Err("names has no socket".into());
        }
        let names = self
            .names
            .map(|names| names.into_iter().map(named).collect());
        Ok(Said {
            names: names.transpose()?,
            seen: self.seen.is_some(),
            tonight: self.tonight,
        })
    }
}

/// A name without the spaces around it. An empty one says that nothing hangs there.
fn named((socket, name): (String, String)) -> Result<(String, String), String> {
    let trimmed = name.trim();
    if trimmed.is_empty() && !name.is_empty() {
        return Err(format!(
            "the name of socket {socket:?} is blank; an empty one says that nothing hangs there"
        ));
    }
    if trimmed.chars().count() > NAME_LETTERS {
        return Err(format!(
            "the name of socket {socket:?} has more than {NAME_LETTERS} letters"
        ));
    }
    Ok((socket, trimmed.into()))
}

async fn say(
    state: State<AppState>,
    _write: SessionWrite,
    Path(id): Path<String>,
    edit: Result<Json<Edit>, JsonRejection>,
) -> Result<Json<List>, ApiError> {
    let said = sim_json(edit)?.said();
    let said = said.map_err(|words| ApiError::new(StatusCode::BAD_REQUEST, words))?;
    those(&state, &id)?.say(&id, said)?;
    Ok(read(state).await)
}

async fn use_again(
    state: State<AppState>,
    _write: SessionWrite,
    Path(id): Path<String>,
) -> Result<Json<List>, ApiError> {
    those(&state, &id)?.use_again(&id)?;
    Ok(read(state).await)
}

async fn forget(
    state: State<AppState>,
    _write: SessionWrite,
    Path(id): Path<String>,
) -> Result<Json<List>, ApiError> {
    those(&state, &id)?.forget(&id)?;
    Ok(read(state).await)
}

async fn set_heat(
    state: State<AppState>,
    _write: SessionWrite,
    Path(id): Path<String>,
    edit: Result<Json<HeatEdit>, JsonRejection>,
) -> Result<Json<List>, ApiError> {
    let heat = sim_json(edit)?.heat();
    let heat = heat.map_err(|words| ApiError::new(StatusCode::BAD_REQUEST, words))?;
    those(&state, &id)?.set_heat(&id, heat).await?;
    Ok(read(state).await)
}
