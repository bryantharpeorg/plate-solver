//! Focusing follows the sky (103). While a focus star aid runs, the console
//! asks for Track at the place the finder camera's latest live solve gives, at
//! once and then once a second, until Track is wanted. It asks through the
//! guards and the motion lock of `POST /api/track` with `here` true, and an
//! observer's Stop silences it. It ends with the aid and leaves Track as it is.

use std::{sync::Arc, time::Duration};

use axum::http::StatusCode;

use crate::{
    api::{start_motion, start_tracking_here_decided, ApiError, AppState},
    imaging::{focus::run::Follow, Imaging},
    session::track_words,
};

/// The time between two turns.
const TURN: Duration = Duration::from_secs(1);
/// For this long after a Track that was running has ended by itself, nothing is
/// asked, so that a failing mount is not started every second.
const AFTER_AN_END_S: f64 = 10.0;
/// What is said while a move, or a Track's GoTo, is waited for.
const MOVING: &str = "the mount is already moving";

/// Keep the telescope following the sky while the focus star aid that began at
/// `since` runs. `by` is who started the aid, `page` or `mcp`. Returns at once,
/// and the aid's view has `follow` from then on.
pub(crate) fn follow_while_focusing(state: &AppState, since: f64, by: &'static str) {
    let Some(imaging) = state.imaging() else {
        return;
    };
    let mut asker = Asker {
        state: state.clone(),
        imaging,
        since,
        by,
        stops: state.observer_stops(),
        running: false,
        ended: None,
        said: Vec::new(),
    };
    let first = asker.stands().unwrap_or(Follow::Waiting { reason: None });
    asker.imaging.set_focus_follow(since, first);
    tokio::spawn(async move {
        while asker.imaging.focus_runs_since(asker.since) {
            let follow = asker.turn().await;
            if !asker.imaging.set_focus_follow(asker.since, follow.clone()) {
                return;
            }
            asker.say(&follow);
            tokio::time::sleep(TURN).await;
        }
    });
}

/// What is kept of one focus star aid while it is followed.
struct Asker {
    state: AppState,
    imaging: Arc<Imaging>,
    since: f64,
    by: &'static str,
    /// The count of Stops when the aid began, or when Track was last wanted.
    stops: u64,
    /// Track was seen running, and has not been seen to end.
    running: bool,
    /// When a Track that was running ended by itself, and that ending's words.
    ended: Option<(f64, String)>,
    /// The journal's lines written for this aid.
    said: Vec<String>,
}

impl Asker {
    /// Look, and ask for Track when it is time to.
    async fn turn(&mut self) -> Follow {
        // The Track generation first and the Stops second (in `stands`): a Stop
        // counts before it changes the generation, so one that comes between
        // the two reads is seen by one of them.
        let decided = self.state.session().track_generation();
        if let Some(follow) = self.stands() {
            return follow;
        }
        let (state, imaging, since) = (&self.state, &self.imaging, self.since);
        let answer = start_motion(state, self.by, "track", || async move {
            // The aid may have ended while this waited for the motion lock:
            // the asking ends with it (FR-006).
            if !imaging.focus_runs_since(since) {
                return Err(ApiError::new(StatusCode::CONFLICT, "the focus aid ended"));
            }
            start_tracking_here_decided(state, Some(decided)).await
        })
        .await;
        // A Stop or another start may have come while it was asked: that goes
        // before the answer.
        self.stands().unwrap_or_else(|| Follow::Waiting {
            reason: answer.err().map(|refusal| refusal.message),
        })
    }

    /// How following stands without asking, or `None` when it is time to ask.
    fn stands(&mut self) -> Option<Follow> {
        let stops = self.state.observer_stops();
        let now = self.state.clock.now();
        let view = self.state.session().snapshot(now);
        if let Some(track) = view.track.as_ref().filter(|track| track.wanted) {
            let armed = track.state == "armed";
            self.stops = stops;
            self.running = !armed;
            self.ended = None;
            return Some(if armed {
                waiting(MOVING)
            } else {
                Follow::Following
            });
        }
        // Read again: a view that shows Track stopped has had its Stop counted.
        if self.state.observer_stops() != self.stops {
            self.running = false;
            self.ended = None;
            return Some(Follow::Off);
        }
        if std::mem::take(&mut self.running) {
            let words = view.track.as_ref().map_or_else(String::new, |track| {
                let reason = track.ended_reason.as_deref().unwrap_or_default();
                track_words(reason, track.ended_detail.as_deref()).0
            });
            self.ended = Some((now, words));
        }
        if let Some((at, words)) = &self.ended {
            if now - at < AFTER_AN_END_S {
                return Some(waiting(words));
            }
        }
        let going = self
            .state
            .goto()
            .and_then(|goto| goto.progress())
            .is_some_and(|go| matches!(go.state, "slewing" | "solving" | "correcting"));
        (going || view.mount.is_some_and(|mount| mount.moving)).then(|| waiting(MOVING))
    }

    /// Write to the journal that the sky is followed, or why not: each line
    /// once for this aid.
    fn say(&mut self, follow: &Follow) {
        let line = match follow {
            Follow::Following => "focus: following the sky".to_owned(),
            Follow::Waiting {
                reason: Some(reason),
            } => format!("focus: not following the sky: {reason}"),
            Follow::Waiting { reason: None } | Follow::Off => return,
        };
        if !self.said.contains(&line) {
            self.state.session().journal().line(&line);
            self.said.push(line);
        }
    }
}

fn waiting(reason: &str) -> Follow {
    Follow::Waiting {
        reason: Some(reason.to_owned()),
    }
}
