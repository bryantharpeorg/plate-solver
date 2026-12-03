//! The last eight successful MCP changes, kept only for this console run (062 FR-033).

use std::collections::VecDeque;

use axum::{extract::State, routing::get, Json, Router};
use serde::Serialize;

use crate::AppState;

#[derive(Debug, Clone, Serialize)]
pub struct Entry {
    pub seq: u64,
    pub tool: String,
    pub words: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target: Option<String>,
    pub at: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub watch: Option<&'static str>,
}

#[derive(Debug, Default)]
pub(crate) struct Log {
    seq: u64,
    entries: VecDeque<Entry>,
}

impl Log {
    pub(crate) fn record(
        &mut self,
        tool: &str,
        words: String,
        target: Option<String>,
        at: f64,
        watch: Option<&'static str>,
    ) {
        self.seq += 1;
        if self.entries.len() == 8 {
            self.entries.pop_front();
        }
        self.entries.push_back(Entry {
            seq: self.seq,
            tool: tool.to_owned(),
            words,
            target,
            at,
            watch,
        });
    }
}

pub(crate) fn routes() -> Router<AppState> {
    Router::new().route("/api/activity", get(read))
}

#[derive(Serialize)]
struct View {
    activity: Vec<Entry>,
}

async fn read(State(state): State<AppState>) -> Json<View> {
    Json(View {
        activity: state
            .activity
            .lock()
            .unwrap()
            .entries
            .iter()
            .cloned()
            .collect(),
    })
}
