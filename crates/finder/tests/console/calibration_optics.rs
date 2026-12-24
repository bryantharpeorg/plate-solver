//! *I changed the optics* sets the master flats made until then aside (034
//! FR-015 and 075 FR-018 as amended on 2026-12-24). Oracles: the scripted
//! camera's uniform light, the files on disk read independently, and the
//! requirement's words. Exact comparisons; every wait runs in paused time.

use std::{
    fs,
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};

use axum::{http::StatusCode, Router};
use finder::imaging::calibration::{
    library::{FrameKey, Library, MasterEntry},
    Mosaic,
};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::{
    calibration_console::{request, wait_until, Rig},
    calibration_darks::{scripted_rig, Script},
    calibration_flats::{edit, finish, post, CAL, DARKS, FLATS},
    support::Scratch,
};

const RESET: &str = "/api/setup/reset";

/// A camera whose cover the test puts on and takes off: 80 counts a
/// millisecond of light over an offset of 160, or 160 in the dark.
async fn rig(root: &Path) -> (Rig, Arc<AtomicBool>) {
    let covered = Arc::new(AtomicBool::new(false));
    let flag = covered.clone();
    let light = move |_, e| match flag.load(Ordering::Acquire) {
        true => 160.0,
        false => 160.0 + 80.0 * e,
    };
    let (rig, _) = scripted_rig(root, Script::new(light));
    wait_until(&rig.app, "/api/imaging", |v| v["state"] == "ready").await;
    edit(&rig.app, json!({"exposure_ms":100})).await;
    choose_imaging(&rig.app).await;
    (rig, covered)
}

async fn choose_imaging(app: &Router) {
    let kind = json!({"kind":"imaging"});
    let (status, answer) = request(app, "PUT", "/api/setup/kind", kind, None).await;
    assert_eq!(status, StatusCode::OK, "{answer}");
}

async fn get(app: &Router, path: &str) -> Value {
    wait_until(app, path, |_| true).await
}

async fn darks(app: &Router, covered: &AtomicBool) -> String {
    covered.store(true, Ordering::Release);
    post(app, DARKS, json!({"count":3})).await;
    id(&finish(app, "done").await["set"])
}

async fn waiting_flats(app: &Router, covered: &AtomicBool) -> String {
    covered.store(false, Ordering::Release);
    post(app, FLATS, json!({"count":3,"label":"desk"})).await;
    id(&finish(app, "needs_darks").await["set"])
}

async fn flats(app: &Router, covered: &AtomicBool) -> String {
    waiting_flats(app, covered).await;
    covered.store(true, Ordering::Release);
    post(app, FLATS, json!({"darks":true})).await;
    id(&finish(app, "done").await["set"])
}

/// An ordinary frame, for which the calibration view then says what it gets.
async fn matched(app: &Router) -> Value {
    let frame = post(app, "/api/imaging/frame", Value::Null).await["frame"]["id"].clone();
    wait_until(app, CAL, |v| v["match"]["frame"] == frame).await["match"].clone()
}

fn id(value: &Value) -> String {
    value["id"].as_str().unwrap().into()
}

fn master<'a>(view: &'a Value, id: &str) -> &'a Value {
    let masters = view["masters"].as_array().unwrap();
    masters.iter().find(|m| m["id"] == id).unwrap()
}

async fn flats_step(app: &Router) -> Value {
    let setup = get(app, "/api/setup").await;
    let steps = setup["setup"]["steps"].as_array().unwrap();
    steps.iter().find(|s| s["id"] == "darks_flats").unwrap()["flats"].clone()
}

/// A later moment, so that what comes next is after what came before.
async fn later() {
    tokio::time::sleep(Duration::from_secs(5)).await;
}

/// The stack's own choice, the calibration view and the checklist all leave
/// the old flat out; the dark stays, nothing is deleted, no other reset or
/// restart brings the flat back, and one taken since counts at once.
#[tokio::test(start_paused = true)]
async fn flats_from_before_an_optics_change_are_used_no_more() {
    let scratch = Scratch::new("flats-optics");
    let root = scratch.0.join("imaging");
    let (rig, covered) = rig(&root).await;
    let app = &rig.app;
    let dark = darks(app, &covered).await;
    let old = flats(app, &covered).await;
    let before = matched(app).await;
    assert_eq!(
        (&before["dark"], &before["flat"]),
        (&json!(dark), &json!(old))
    );
    assert_eq!(flats_step(app).await, "present");
    assert!(master(&get(app, CAL).await, &old)
        .get("set_aside")
        .is_none());

    later().await;
    post(app, RESET, json!({"what":"optics"})).await;

    let view = get(app, CAL).await;
    assert_eq!(master(&view, &old)["set_aside"], true);
    assert!(master(&view, &dark).get("set_aside").is_none());
    assert_eq!(view["match"]["dark"], dark);
    assert_eq!(view["match"]["flat"], Value::Null);
    assert_eq!(view["match"]["missing"], json!(["flat"]));
    assert_eq!(flats_step(app).await, "missing");
    // The mark is the view's. The kept entry and its file are as they were.
    let file = root.join("calibration/index.json");
    let index: Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    assert!(master(&index, &old).get("set_aside").is_none());
    let flat_file = master(&index, &old)["file"].as_str().unwrap().to_owned();
    assert!(root.join("calibration").join(&flat_file).exists());

    // A sub of the stack goes through this one call.
    let library = Library::open(root.join("calibration"));
    let entries = library.masters();
    let key = FrameKey::from(entries.iter().find(|m| m.id == dark).unwrap());
    let mut sub = Mosaic {
        width: key.width,
        height: key.height,
        bayer: key.bayer.clone(),
        samples: vec![1000.0; (key.width * key.height) as usize],
    };
    let applied = library.calibrate(&key, &mut sub, None, None);
    assert_eq!(applied.selection.dark, Some(dark));
    assert_eq!(applied.selection.flat, None);

    post(app, RESET, json!({"what":"setup"})).await;
    assert_eq!(master(&get(app, CAL).await, &old)["set_aside"], true);

    later().await;
    let new = flats(app, &covered).await;
    let view = get(app, CAL).await;
    assert_eq!(view["match"]["flat"], new);
    assert!(master(&view, &new).get("set_aside").is_none());
    assert_eq!(master(&view, &old)["set_aside"], true);
    assert_eq!(flats_step(app).await, "present");
}

/// Flats whose light came through the old optics never become a master of
/// the new ones: the reset ends a set of them, waiting or being taken.
#[tokio::test(start_paused = true)]
async fn an_optics_change_ends_flats_that_are_not_finished() {
    let scratch = Scratch::new("flats-optics-unfinished");
    let (rig, covered) = rig(&scratch.0.join("imaging")).await;
    let app = &rig.app;
    waiting_flats(app, &covered).await;
    post(app, RESET, json!({"what":"optics"})).await;
    assert_eq!(get(app, CAL).await["set"]["state"], "stopped");
    let finishing = json!({"darks":true});
    let (status, answer) = request(app, "POST", FLATS, finishing, None).await;
    assert_eq!(status, StatusCode::CONFLICT);
    assert_eq!(answer["error"], "no flats are waiting for their darks");

    post(app, FLATS, json!({"count":3,"label":"desk"})).await;
    post(app, RESET, json!({"what":"optics"})).await;
    finish(app, "stopped").await;
    assert_eq!(rig.state.imaging().unwrap().holder(), None);

    // Darks do not depend on the optics, so theirs go on.
    covered.store(true, Ordering::Release);
    post(app, DARKS, json!({"count":3})).await;
    post(app, RESET, json!({"what":"optics"})).await;
    let done = finish(app, "done").await;
    assert_eq!(done["masters"].as_array().unwrap().len(), 1);
    assert!(done["masters"][0].get("set_aside").is_none());
}

/// A change that cannot be kept is refused, and nothing else is reset then.
#[tokio::test(start_paused = true)]
async fn an_optics_change_that_cannot_be_written_is_answered() {
    let scratch = Scratch::new("flats-optics-unwritten");
    let root = scratch.0.join("imaging");
    let (rig, covered) = rig(&root).await;
    let app = &rig.app;
    let old = flats(app, &covered).await;
    later().await;
    // A folder stands where the index is written first.
    let part = root.join("calibration/index.json.part");
    fs::create_dir(&part).unwrap();
    let before = get(app, "/api/setup").await;
    let optics = json!({"what":"optics"});
    let (status, answer) = request(app, "POST", RESET, optics.clone(), None).await;
    assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR, "{answer}");
    let error = answer["error"].as_str().unwrap();
    assert!(
        error.starts_with("the flats could not be set aside: "),
        "{error}"
    );
    assert_eq!(get(app, "/api/setup").await, before);
    assert!(master(&get(app, CAL).await, &old)
        .get("set_aside")
        .is_none());
    fs::remove_dir(&part).unwrap();
    post(app, RESET, optics).await;
    assert_eq!(master(&get(app, CAL).await, &old)["set_aside"], true);
}

/// The index as a console from before 2026-12-24 reads it.
#[derive(Deserialize)]
#[allow(dead_code)]
struct OldIndex {
    format: String,
    masters: Vec<MasterEntry>,
}

/// An index without the time reads as before, a console from before reads one
/// with it, and an index that cannot be read stays as it is, for recovery.
#[tokio::test(start_paused = true)]
async fn the_index_reads_both_ways_and_an_unreadable_one_is_left_alone() {
    let scratch = Scratch::new("flats-optics-index");
    let root = scratch.0.join("imaging");
    let (rig, covered) = rig(&root).await;
    let old = flats(&rig.app, &covered).await;
    let folder = root.join("calibration");
    let file = folder.join("index.json");
    let index = || serde_json::from_slice::<Value>(&fs::read(&file).unwrap()).unwrap();
    assert!(index().get("optics_changed_at").is_none());

    let library = Library::open(folder.clone());
    let entry = library.masters().remove(0);
    let key = FrameKey::from(&entry);
    let chosen = |library: &Library| library.select(&key, None, None).flat;
    assert_eq!(chosen(&library), Some(old.clone()));
    // One made at that very moment is not from before it.
    library.optics_changed(entry.made_at).unwrap();
    assert_eq!(chosen(&library), Some(old.clone()));
    library.optics_changed(entry.made_at + 1.0).unwrap();
    assert_eq!(chosen(&library), None);
    assert_eq!(chosen(&Library::open(folder.clone())), None);
    assert_eq!(index()["optics_changed_at"], entry.made_at + 1.0);
    let read: OldIndex = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    assert_eq!(read.masters, std::slice::from_ref(&entry));

    fs::write(&file, "not json").unwrap();
    let library = Library::open(folder.clone());
    library.optics_changed(entry.made_at + 2.0).unwrap();
    assert_eq!(fs::read_to_string(&file).unwrap(), "not json");
    assert!(library.error().is_some());

    // Before anything was ever taken there is no folder yet.
    let empty = Library::open(scratch.0.join("empty"));
    empty.optics_changed(entry.made_at).unwrap();
    assert!(Library::open(scratch.0.join("empty")).masters().is_empty());
}
