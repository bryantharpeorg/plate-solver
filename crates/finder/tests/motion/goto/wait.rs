//! 096 US5: how long a GoTo or second sync waits, after settling, for a solve.
//! Oracles: the spec's 45 s gap and 60 to 65 s limit on the console's clock, and
//! the simulator's true pointing against catalog M42, under 60 arcseconds, read
//! when the telescope comes to rest: nothing tracks, so it drifts after that.
use super::tilt::rig_with;
use crate::support::goto::{self as api, Rig};
use finder::{
    live::{SolveFuture, Solver},
    solve::SolveOptions,
};
use scope_link::proto::StarFrame;
use serde_json::Value;
use simulator::mount::MountConfig;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};

/// While on, a frame reaches the solver with no stars, so it does not solve.
#[derive(Default)]
struct Blind(AtomicBool);
impl Solver for Blind {
    fn solve(&self, mut frame: StarFrame, options: SolveOptions) -> SolveFuture<'_> {
        Box::pin(async move {
            if self.0.load(Ordering::SeqCst) {
                frame.centroids.clear();
            }
            api::Stars.solve(frame, options).await
        })
    }
}

async fn blind_rig() -> (Rig, Arc<Blind>) {
    let blind = Arc::new(Blind::default());
    let rig = rig_with(
        MountConfig {
            base_tilt_deg: 1.0,
            base_tilt_toward_deg: 130.0,
            zero_points_deg: [120.0, 50.0],
            backlash_deg: 0.3,
        },
        blind.clone(),
    )
    .await;
    (rig, blind)
}

struct End {
    progress: Value,
    /// Seconds from the first `solving` to the end.
    waited: f64,
    /// How far from M42 the telescope truly was when it last came to rest.
    rest_error_arcsec: f64,
}

/// Follows the started motion to its end, with no frame solving for `gap_s` from
/// the first `solving`.
async fn finish_after_gap(rig: &Rig, blind: &Blind, gap_s: f64) -> End {
    let mut solving_at = None;
    let mut rest_error_arcsec = f64::INFINITY;
    let mut slewing = true;
    let progress = rig
        .finish_with(Some(15.0), true, |p| {
            if p["state"] == "solving" {
                solving_at.get_or_insert(rig.now());
                if slewing {
                    rest_error_arcsec = rig.error_arcsec("M42");
                }
            }
            slewing = p["state"] == "slewing";
            if let Some(from) = solving_at {
                blind.0.store(rig.now() - from < gap_s, Ordering::SeqCst);
            }
        })
        .await;
    End {
        progress: progress.last().unwrap().clone(),
        waited: rig.now() - solving_at.expect("progress never read solving"),
        rest_error_arcsec,
    }
}

#[tokio::test(start_paused = true)]
async fn a_goto_outlasts_45_s_without_a_solve() {
    let (rig, blind) = blind_rig().await;
    rig.second().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let end = finish_after_gap(&rig, &blind, 45.0).await;
    assert_eq!(end.progress["state"], "done", "{}", end.progress);
    assert!(end.progress["error_arcsec"].as_f64().unwrap() < 60.0);
    assert!(
        end.rest_error_arcsec < 60.0,
        "{} arcsec",
        end.rest_error_arcsec
    );
    assert!(end.waited >= 45.0, "{}", end.waited);
}

#[tokio::test(start_paused = true)]
async fn a_goto_with_no_solve_at_all_fails_after_60_s() {
    let (rig, blind) = blind_rig().await;
    rig.second().await;
    assert_eq!(rig.call("/api/goto", false).await.0, 200);
    let end = finish_after_gap(&rig, &blind, f64::INFINITY).await;
    assert_eq!(end.progress["state"], "failed", "{}", end.progress);
    assert_eq!(end.progress["reason"], "no frame solved after settling");
    assert!((60.0..=65.0).contains(&end.waited), "{}", end.waited);
}

#[tokio::test(start_paused = true)]
async fn a_second_sync_outlasts_45_s_without_a_solve() {
    let (rig, blind) = blind_rig().await;
    rig.move_to([4500, 4500]).await;
    for _ in 0..15 {
        rig.tick().await;
    }
    rig.state.session().reset_model(false, rig.now()).unwrap();
    rig.sync().await;
    assert_eq!(rig.state.session().model(rig.now()).syncs.len(), 1);
    assert_eq!(rig.call("/api/model/second-sync", false).await.0, 200);
    let end = finish_after_gap(&rig, &blind, 45.0).await;
    assert_eq!(end.progress["state"], "done", "{}", end.progress);
    assert!(end.waited >= 45.0, "{}", end.waited);
}
