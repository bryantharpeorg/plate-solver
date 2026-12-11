//! 068 US1: scripted solves and star measures are the oracle. Counts, order,
//! regions and missing keys are exact; 2.0 * 2.16 = 4.32 arcsec and
//! 2.7 * 2.16 = 5.832 arcsec use a 1e-9 tolerance. Time is paused and injected.

use std::{fs, time::Duration};

use axum::http::StatusCode;
use finder::imaging::solver::{Region, SolveError};
use serde_json::{json, Value};

use crate::{
    stack_loop::{stand_in_rig, wait_stack, Rig, Scripted, ScriptedSolver},
    support::live::request,
};

const STACK: &str = "/api/imaging/stack";
const KEPT: Region = Region {
    x: 20,
    y: 16,
    width: 20,
    height: 16,
};

async fn ok(rig: &Rig, method: &str, path: &str, body: Value) -> Value {
    let (status, answer) = request(&rig.app, method, path, body).await;
    assert_eq!(status, StatusCode::OK, "{answer}");
    answer
}

async fn keep_focus_region(rig: &Rig) -> usize {
    rig.solver.measure_script.lock().unwrap().push((5, Ok(1.0)));
    ok(rig, "POST", "/api/imaging/focus", json!({"find":true})).await;
    let mut measured = false;
    for _ in 0..3000 {
        let view = ok(rig, "GET", "/api/imaging", Value::Null).await;
        if view["focus"]["aid"]["readings"].as_u64().unwrap_or(0) >= 1 {
            measured = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert!(measured, "focus aid did not produce a reading within 300 s");
    ok(rig, "DELETE", "/api/imaging/focus", Value::Null).await;
    let view = ok(rig, "GET", "/api/imaging", Value::Null).await;
    for (key, expected) in [("x", 20), ("y", 16), ("width", 20), ("height", 16)] {
        assert_eq!(view["focus"]["region"][key], expected, "{key}");
    }
    rig.solver.measure_log.lock().unwrap().len()
}

fn too_few() -> Result<f64, SolveError> {
    Err(SolveError::TooFewStars {
        detail: Some("4 stars".into()),
    })
}

fn close(value: &Value, expected: f64) {
    let actual = value.as_f64().unwrap();
    assert!((actual - expected).abs() <= 1e-9, "{actual} != {expected}");
}

fn manifest(rig: &Rig, stack: &Value) -> Value {
    let path = rig
        .root
        .join("runs")
        .join(stack["id"].as_str().unwrap())
        .join("stack.json");
    serde_json::from_slice(&fs::read(path).unwrap()).unwrap()
}

/// US1-S1: sparse kept regions fall back to the whole sub; even a sparse whole
/// sub stacks, while the seventh sub's whole-sub reading is 35% soft.
#[tokio::test(start_paused = true)]
async fn sparse_kept_region_falls_back_and_unmeasured_sub_is_the_reference() {
    let rig = stand_in_rig("unmeasured-region", ScriptedSolver::new(), None).await;
    let aid_measures = keep_focus_region(&rig).await;
    {
        let mut script = rig.solver.measure_script.lock().unwrap();
        for n in [1, 2, 3, 5, 7, 11] {
            script.push((aid_measures + n, too_few()));
        }
        script.push((aid_measures + 12, Ok(2.7)));
    }

    ok(&rig, "POST", STACK, json!({})).await;
    wait_stack(&rig, |v| v["stacked"].as_u64().unwrap_or(0) >= 8).await;
    let answer = ok(&rig, "DELETE", STACK, Value::Null).await;
    let stack = &answer["stack"];
    assert_eq!(stack["dropped"]["too_few_stars"], 0);
    assert_eq!(stack["dropped"]["soft"], 1);
    for (reason, count) in stack["dropped"].as_object().unwrap() {
        if reason != "soft" && reason != "unprocessed" {
            assert_eq!(count, 0, "{reason}");
        }
    }
    assert_eq!(
        stack["taken"].as_u64().unwrap(),
        stack["stacked"].as_u64().unwrap()
            + stack["dropped"]["soft"].as_u64().unwrap()
            + stack["dropped"]["unprocessed"].as_u64().unwrap()
    );
    close(&stack["focus_median_arcsec"], 4.32);

    let doc = manifest(&rig, stack);
    let subs = doc["subs"].as_array().unwrap();
    assert_eq!(doc["reference"]["frame_id"], subs[0]["frame_id"]);
    let processed: Vec<_> = subs
        .iter()
        .take_while(|sub| sub["outcome"] != "unprocessed")
        .collect();
    assert!(processed.len() >= 9, "{subs:?}");
    for (i, sub) in processed.iter().enumerate() {
        assert_eq!(sub["outcome"], if i == 6 { "soft" } else { "stacked" });
        if i == 0 {
            assert!(sub.get("focus_arcsec").is_none(), "{sub}");
        } else {
            close(&sub["focus_arcsec"], if i == 6 { 5.832 } else { 4.32 });
        }
    }
    let log = rig.solver.measure_log.lock().unwrap();
    let measures = &log[aid_measures..];
    assert!(measures.len() >= 13, "{measures:?}");
    for (i, (width, region)) in measures.iter().enumerate() {
        assert_eq!(*width, 64);
        let expected = if [2, 4, 6, 8, 12].contains(&(i + 1)) {
            None
        } else {
            Some(KEPT)
        };
        assert_eq!(*region, expected, "measure {}", i + 1);
    }
}

/// US1-S2: four missing readings do not count toward the five-reading gate.
/// The ninth sub's 35% excess is accepted; the eleventh's is soft. Only the
/// twelfth sub's imaging solve, which has no measure, counts too_few_stars.
#[tokio::test(start_paused = true)]
async fn unmeasured_subs_do_not_count_toward_the_focus_median() {
    let solver = ScriptedSolver::new()
        .solve_at(12, Scripted::Fail(SolveError::TooFewStars { detail: None }));
    {
        let mut script = solver.measure_script.lock().unwrap();
        for n in 1..=4 {
            script.push((n, too_few()));
        }
        for (i, px) in [2.0, 2.0, 2.0, 2.0, 2.7, 2.0, 2.7].into_iter().enumerate() {
            script.push((i + 5, Ok(px)));
        }
    }
    let rig = stand_in_rig("unmeasured-median", solver, None).await;
    assert!(ok(&rig, "GET", "/api/imaging", Value::Null).await["focus"]["region"].is_null());
    ok(&rig, "POST", STACK, json!({})).await;
    wait_stack(&rig, |v| v["last"]["frame_id"].as_u64().unwrap_or(0) >= 12).await;
    let answer = ok(&rig, "DELETE", STACK, Value::Null).await;
    let stack = &answer["stack"];
    assert_eq!(stack["dropped"]["too_few_stars"], 1);
    assert_eq!(stack["dropped"]["soft"], 1);
    close(&stack["focus_median_arcsec"], 4.32);

    let doc = manifest(&rig, stack);
    let subs = doc["subs"].as_array().unwrap();
    assert!(subs.len() >= 12, "{subs:?}");
    for (i, sub) in subs[..12].iter().enumerate() {
        let n = i + 1;
        assert_eq!(sub["frame_id"], n);
        assert_eq!(
            sub["outcome"],
            match n {
                11 => "soft",
                12 => "too_few_stars",
                _ => "stacked",
            }
        );
        if n <= 4 || n == 12 {
            assert!(sub.get("focus_arcsec").is_none(), "{sub}");
        } else {
            close(
                &sub["focus_arcsec"],
                if n == 9 || n == 11 { 5.832 } else { 4.32 },
            );
        }
    }
    let log = rig.solver.measure_log.lock().unwrap();
    assert!(log.len() >= 11, "{log:?}");
    assert!(
        log[..11].iter().all(|entry| *entry == (64, None)),
        "{log:?}"
    );
}

/// US1-S3: the README's exact words are the documentation oracle.
#[test]
fn readme_distinguishes_an_imaging_solve_from_a_missing_focus_reading() {
    let readme = fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/README.md"))
        .unwrap()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    assert!(readme.contains("- `too_few_stars`: the imaging solve found too few stars."));
    assert!(readme.contains("it is taken in the console's kept focus region when that region lies inside the sub and holds enough stars to measure, otherwise over the whole sub. A sub with too few stars to measure even over the whole sub has no focus reading and is stacked as with the gate off; it is not one of the readings the median counts."));
    assert!(!readme.contains("the solve or focus reading found too few stars"));
}

/// US1-S4: a stop abandons the 30 s whole-sub fallback inside 1 s of paused
/// time, leaving the solved sub unprocessed rather than stacking it.
#[tokio::test(start_paused = true)]
async fn stopping_abandons_the_whole_sub_measure_in_flight() {
    let rig = stand_in_rig("unmeasured-stop", ScriptedSolver::new(), None).await;
    let aid_measures = keep_focus_region(&rig).await;
    rig.solver
        .measure_script
        .lock()
        .unwrap()
        .push((aid_measures + 1, too_few()));
    *rig.solver.measure_wait.lock().unwrap() = Duration::from_secs(30);
    ok(&rig, "POST", STACK, json!({})).await;
    let mut fallback_started = false;
    for _ in 0..3000 {
        if rig.solver.measure_log.lock().unwrap().len() >= aid_measures + 2 {
            fallback_started = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    assert!(
        fallback_started,
        "second measure did not start within 300 s"
    );
    let before = tokio::time::Instant::now();
    let answer = tokio::time::timeout(
        Duration::from_secs(1),
        ok(&rig, "DELETE", STACK, Value::Null),
    )
    .await
    .expect("stop must abandon the whole-sub measure within 1 s");
    assert!(before.elapsed() <= Duration::from_secs(1));
    assert_eq!(
        rig.solver.measure_log.lock().unwrap()[aid_measures + 1],
        (64, None)
    );
    assert_eq!(answer["stack"]["stacked"], 0);
    assert!(answer["stack"]["dropped"]["unprocessed"].as_u64().unwrap() >= 1);
}
