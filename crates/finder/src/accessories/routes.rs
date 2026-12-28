//! The accessories' routes (099).
use super::AccessoryView;
use crate::AppState;
use axum::{extract::State, routing::get, Json, Router};
use serde::Serialize;

#[derive(Serialize)]
struct List {
    accessories: Vec<AccessoryView>,
}

pub(crate) fn routes() -> Router<AppState> {
    Router::new().route("/api/accessories", get(read))
}

/// Empty for a console that reads none.
async fn read(State(state): State<AppState>) -> Json<List> {
    let accessories = state.accessories().map(|them| them.view());
    Json(List {
        accessories: accessories.unwrap_or_default(),
    })
}
