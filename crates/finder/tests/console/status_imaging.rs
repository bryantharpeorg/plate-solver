//! US7-S1–S3. Oracles: scratch files, the fake host's byte count, the camera's
//! reported settings and FR-016–017's exact words and worked frame counts.
//! Values and rows have zero tolerance; route polling uses US6's paused clock.

use std::sync::Arc;

use finder::{
    imaging::{
        astap::{AstapConfig, AstapSolver},
        simulated::SimulatedSolver,
        solver::ImagingSolver,
    },
    status::{judge, Facts, ImagingFacts, NodeFacts},
};
use scope_link::proto;
use scope_node::health::{Host, HostFuture, HostReading};
use serde_json::{json, Value};

use crate::{
    status_parts::{rig, row, until},
    support::{live, Scratch},
};

fn expected_row(key: &str, name: &str, state: &str, words: &str, short: Option<&str>) -> Value {
    let mut value = json!({"key": key, "name": name, "state": state, "words": words});
    if let Some(short) = short {
        value["short"] = json!(short);
    }
    value
}

async fn solver_row(
    solver: Option<Arc<dyn ImagingSolver>>,
    state: &str,
    words: &str,
    short: Option<&str>,
) {
    let (rig, _node) = rig(solver);
    until(&rig.app, "imaging_camera", "up").await;
    let view = until(&rig.app, "imaging_solver", state).await;
    assert_eq!(
        row(&view, "imaging_solver").unwrap(),
        &expected_row("imaging_solver", "Imaging solver", state, words, short)
    );
    let imaging = view["groups"]
        .as_array()
        .unwrap()
        .iter()
        .find(|group| group["name"] == "Imaging camera")
        .unwrap();
    assert_eq!(imaging["rows"][1]["key"], "imaging_solver");
}

#[tokio::test(start_paused = true)]
async fn us7_s1_imaging_solver_reports_its_program_and_database() {
    solver_row(
        None,
        "look",
        "Not set up · start the console with --astap",
        Some("not set up"),
    )
    .await;
    for (program_found, files, state, words, short) in [
        (
            false,
            vec!["d50_0101.1476"],
            "down",
            "ASTAP not found · check --astap",
            Some("not found"),
        ),
        (
            true,
            vec!["h18_0101.1476", "d500_0101.1476"],
            "down",
            "ASTAP found · no D50 database · check --astap-db",
            Some("no database"),
        ),
        (true, vec!["d50_0101.1476"], "up", "ASTAP found · D50", None),
        (true, vec!["D50_0101.1476"], "up", "ASTAP found · D50", None),
    ] {
        let scratch = Scratch::new("status-imaging-solver");
        let program = scratch.0.join("astap");
        if program_found {
            std::fs::write(&program, "").unwrap();
        }
        let database = scratch.0.join("database");
        std::fs::create_dir(&database).unwrap();
        for file in files {
            std::fs::write(database.join(file), "").unwrap();
        }
        let solver = AstapSolver::new(AstapConfig {
            program,
            database_name: "d50".into(),
            database_dir: Some(database),
            work_dir: scratch.0.join("work"),
        });
        solver_row(Some(Arc::new(solver)), state, words, short).await;
    }
    solver_row(
        Some(Arc::new(SimulatedSolver::new(live::sim()))),
        "up",
        "Simulated",
        None,
    )
    .await;

    // A bare name found on PATH and no configured folder need no database probe.
    let scratch = Scratch::new("status-imaging-path");
    solver_row(
        Some(Arc::new(AstapSolver::new(AstapConfig {
            program: "bash".into(),
            database_name: "d50".into(),
            database_dir: None,
            work_dir: scratch.0.join("work"),
        }))),
        "up",
        "ASTAP found · D50",
        None,
    )
    .await;

    // A directory with the database prefix is not a database file.
    let program = scratch.0.join("astap");
    std::fs::write(&program, "").unwrap();
    std::fs::create_dir(scratch.0.join("d50_directory")).unwrap();
    solver_row(
        Some(Arc::new(AstapSolver::new(AstapConfig {
            program,
            database_name: "d50".into(),
            database_dir: Some(scratch.0.clone()),
            work_dir: scratch.0.join("work"),
        }))),
        "down",
        "ASTAP found · no D50 database · check --astap-db",
        Some("no database"),
    )
    .await;
}

struct StorageHost;

impl Host for StorageHost {
    fn read(&self) -> HostFuture<'_> {
        Box::pin(async {
            HostReading {
                free_bytes: Some(797_000_000_000),
                ..Default::default()
            }
        })
    }
}

fn frames(view: &Value) -> u64 {
    let settings = &view["settings"];
    let binning = settings["binning"].as_u64().unwrap();
    let width = settings["roi"]["width"].as_u64().unwrap();
    let height = settings["roi"]["height"].as_u64().unwrap();
    assert!(
        width > 0 && height > 0,
        "the simulated camera reports its full ROI"
    );
    797_000_000_000 / (2 * (width / binning) * (height / binning))
}

#[tokio::test(start_paused = true)]
async fn us7_s2_storage_counts_the_imaging_settings_in_force() {
    let (rig, node) = rig(None);
    node.service().with_host(StorageHost);
    until(&rig.app, "imaging_camera", "up").await;
    let view = until(&rig.app, "storage", "up").await;
    let (code, imaging) = live::request(&rig.app, "GET", "/api/imaging", Value::Null).await;
    assert_eq!(code, 200);
    let before = frames(&imaging);
    assert_eq!(
        row(&view, "storage").unwrap(),
        &expected_row(
            "storage",
            "Storage",
            "up",
            &format!("797 GB free · {before} frames"),
            None
        )
    );

    let (code, changed) = live::request(
        &rig.app,
        "PUT",
        "/api/imaging/settings",
        json!({"binning": 2}),
    )
    .await;
    assert_eq!(code, 200);
    assert_eq!(changed["settings"]["binning"], 2);
    let after = frames(&changed);
    assert!(after > before);
    let view = until(&rig.app, "storage", "up").await;
    assert_eq!(
        row(&view, "storage").unwrap(),
        &expected_row(
            "storage",
            "Storage",
            "up",
            &format!("797 GB free · {after} frames"),
            None
        )
    );
}

#[test]
fn us7_s3_storage_uses_decimal_gigabytes_and_the_exposure_hour_limit() {
    let mut facts = Facts {
        node: NodeFacts {
            connected: true,
            ..Default::default()
        },
        ..Default::default()
    };
    assert!(judge(&facts).row("storage").is_none());
    assert!(judge(&facts).row("imaging_solver").is_none());
    facts.node.health = Some(proto::HealthReply::default());
    assert!(judge(&facts).row("storage").is_none());
    for (bytes, words) in [
        (797_400_000_000, "797 GB free"),
        (800_000_000, "0.8 GB free"),
    ] {
        facts.node.health.as_mut().unwrap().free_bytes = Some(bytes);
        assert_eq!(
            serde_json::to_value(judge(&facts).row("storage").unwrap()).unwrap(),
            expected_row("storage", "Storage", "up", words, None)
        );
    }
    for (bytes, exposure_s, state, words, short) in [
        (
            797_000_000_000,
            5.0,
            "up",
            "797 GB free · 24544 frames",
            None,
        ),
        (23_400_000_000, 5.0, "up", "23.4 GB free · 720 frames", None),
        (
            23_300_000_000,
            5.0,
            "look",
            "23.3 GB free · 717 frames, under an hour at 5 s",
            Some("little room"),
        ),
        (
            23_300_000_000,
            0.5,
            "look",
            "23.3 GB free · 717 frames, under an hour at 0.5 s",
            Some("little room"),
        ),
        (
            117_000_000_000,
            0.5,
            "look",
            "117 GB free · 3603 frames, under an hour at 0.5 s",
            Some("little room"),
        ),
        (
            30_000_000,
            5.0,
            "down",
            "0.0 GB free · no room for a frame",
            Some("full"),
        ),
    ] {
        facts.node.health.as_mut().unwrap().free_bytes = Some(bytes);
        facts.imaging = Some(ImagingFacts {
            state: "ready",
            frame_bytes: Some(4944 * 3284 * 2),
            exposure_s: Some(exposure_s),
            ..Default::default()
        });
        let view = judge(&facts);
        assert_eq!(
            serde_json::to_value(view.row("storage").unwrap()).unwrap(),
            expected_row("storage", "Storage", state, words, short)
        );
    }
    facts.node.connected = false;
    assert!(judge(&facts).row("storage").is_none());
}
