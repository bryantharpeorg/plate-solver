//! Console-owned direct moves. Client lifetime never owns the stop timer.
use crate::{
    api::{self, ApiError},
    goto::{AxisMove, GoTo, TICK},
    link::{stop_deadline, MountClient},
    AppState,
};
use axum::http::StatusCode;
use scope_link::proto::Axis;
use serde::Serialize;
use std::{sync::Arc, time::Duration};

/// Latest direct move; run-only, retained after completion until the next move.
#[derive(Clone, Debug, Serialize)]
pub(crate) struct Progress {
    pub tool: &'static str,
    pub state: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
}

pub(crate) async fn start(
    state: &AppState,
    tool: &'static str,
    request: AxisMove,
) -> Result<(), ApiError> {
    start_by(state, "mcp", tool, request).await
}

/// A direct move for `by` (`page` or `mcp`), reserved and attributed as `start_motion` does.
pub(crate) async fn start_by(
    state: &AppState,
    by: &'static str,
    tool: &'static str,
    request: AxisMove,
) -> Result<(), ApiError> {
    api::start_motion(state, by, tool, || begin(state, tool, request)).await
}

async fn begin(state: &AppState, tool: &'static str, request: AxisMove) -> Result<(), ApiError> {
    let conflict = |reason| ApiError::new(StatusCode::CONFLICT, reason);
    let goto = state
        .goto()
        .ok_or_else(|| conflict("no mount is connected".to_owned()))?;
    let link = state
        .link()
        .ok_or_else(|| conflict("no mount is connected".to_owned()))?;
    let mut stops = goto.stops();
    let (mut client, request, began) = goto.check_axis_move(request).await.map_err(conflict)?;
    if stops.has_changed().unwrap_or(true) {
        return Err(conflict("the observer stopped it".into()));
    }
    let started = state.clock.now();
    let command = async {
        match request {
            AxisMove::Position { axis, position } => client.goto_axis(axis, position).await,
            AxisMove::Rate {
                axis, deg_per_s, ..
            } => client.rate_axis(axis, deg_per_s).await,
            AxisMove::Through { first, .. } => {
                match client.goto_axis(Axis::Azimuth, first[0]).await {
                    Ok(()) => client.goto_axis(Axis::Altitude, first[1]).await,
                    Err(error) => Err(error),
                }
            }
            AxisMove::Offset { .. } => unreachable!("a checked offset is a through move"),
        }
    };
    let result = tokio::select! {
        biased;
        _ = stops.changed() => Err("the observer stopped it".to_owned()),
        result = tokio::time::timeout(Duration::from_secs(1), command) =>
            result.map_err(|_| "mount did not answer".to_owned())
                .and_then(|reply| reply.map_err(|error| error.message().to_owned())),
    };
    if let Err(reason) = result {
        link.stop_until_acknowledged(Some(client), stop_deadline())
            .await;
        return Err(conflict(reason));
    }
    *state.axis_move.lock().unwrap() = Some(Progress {
        tool,
        state: "moving",
        reason: None,
    });
    let state = state.clone();
    tokio::spawn(async move {
        let result = tokio::select! {
            biased;
            _ = stops.changed() => Err("the observer stopped it".to_owned()),
            reason = halt(goto.clone()) => Err(reason),
            _ = duration(&state, request, started) => Ok(()),
            result = path(&state, &goto, request, began, started) => result,
        };
        let acknowledged = link
            .stop_until_acknowledged(Some(client), stop_deadline())
            .await;
        let (name, reason) = match (result, acknowledged) {
            (Err(reason), _) => ("halted", Some(reason)),
            (Ok(()), true) => ("done", None),
            (Ok(()), false) => (
                "halted",
                Some("the mount did not confirm the stop".to_owned()),
            ),
        };
        *state.axis_move.lock().unwrap() = Some(Progress {
            tool,
            state: name,
            reason,
        });
        // A rate brakes after its last tick: count the turns until it rests.
        goto.count_until_rest().await;
    });
    Ok(())
}

async fn halt(goto: Arc<GoTo>) -> String {
    loop {
        if let Some(reason) = goto.halt_reason() {
            return reason;
        }
        tokio::time::sleep(TICK).await;
    }
}
async fn duration(state: &AppState, request: AxisMove, started: f64) {
    let AxisMove::Rate { duration_s, .. } = request else {
        return std::future::pending().await;
    };
    loop {
        let remaining = duration_s - (state.clock.now() - started);
        if remaining <= 1e-6 {
            return;
        }
        tokio::time::sleep(Duration::from_secs_f64(remaining).min(TICK)).await;
    }
}
async fn path(
    state: &AppState,
    goto: &GoTo,
    mut request: AxisMove,
    began: [i32; 2],
    started: f64,
) -> Result<(), String> {
    let mut client = state
        .link()
        .and_then(|link| link.mount())
        .ok_or("no mount is connected")?;
    loop {
        let remaining = match request {
            AxisMove::Rate {
                axis,
                deg_per_s,
                duration_s,
            } => {
                let remaining = duration_s - (state.clock.now() - started);
                if remaining <= 1e-6 {
                    return Ok(());
                }
                AxisMove::Rate {
                    axis,
                    deg_per_s,
                    duration_s: remaining + TICK.as_secs_f64(),
                }
            }
            AxisMove::Position { axis, .. } => {
                let reading = client
                    .axis_state(axis)
                    .await
                    .map_err(|_| "mount did not answer")?;
                if !reading.moving {
                    return Ok(());
                }
                request
            }
            AxisMove::Through { first, last } => {
                if axes_moving(&mut client).await? {
                    request
                } else if first == last {
                    return Ok(());
                } else {
                    // At rest on the approach: the end is the last waypoint.
                    client
                        .goto_axis(Axis::Azimuth, last[0])
                        .await
                        .map_err(|_| "mount did not answer")?;
                    client
                        .goto_axis(Axis::Altitude, last[1])
                        .await
                        .map_err(|_| "mount did not answer")?;
                    // The end is now the only waypoint left; later ticks see it.
                    request = AxisMove::Through { first: last, last };
                    request
                }
            }
            AxisMove::Offset { .. } => unreachable!("a checked offset is a through move"),
        };
        goto.recheck_axis_move(remaining, began).await?;
        tokio::time::sleep(TICK).await;
    }
}

async fn axes_moving(client: &mut MountClient) -> Result<bool, String> {
    let mut moving = false;
    for axis in [Axis::Azimuth, Axis::Altitude] {
        moving |= client
            .axis_state(axis)
            .await
            .map_err(|_| "mount did not answer")?
            .moving;
    }
    Ok(moving)
}
