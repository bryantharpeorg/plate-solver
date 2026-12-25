//! Every finished picture of the night, on any device. Oracles: folders written
//! by hand here, the files a stopped stack leaves behind, and pictures of one
//! colour, which stay that colour however they are shrunk.

use std::{fs, path::Path};

use axum::{
    body::{to_bytes, Body},
    http::{header, HeaderMap, Request, StatusCode},
    Router,
};
use finder::{samples::Samples, AppState};
use serde_json::{json, Value};
use tower::ServiceExt;

use crate::{
    stack_loop::{stand_in_rig, wait_stack, Rig, ScriptedSolver},
    support::live::{request, DB},
};

const RUNS: &str = "/api/imaging/runs";
const STACK: &str = "/api/imaging/stack";
const MISSING: &str = "the console holds no such picture";

async fn rig(name: &str) -> Rig {
    let rig = stand_in_rig(name, ScriptedSolver::new(), None).await;
    fs::create_dir_all(rig.root.join("runs")).unwrap();
    rig
}

async fn listed(app: &Router) -> Vec<Value> {
    let (status, body) = request(app, "GET", RUNS, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{body}");
    assert_eq!(body.as_object().unwrap().len(), 1);
    body["runs"].as_array().unwrap().clone()
}

async fn folders(app: &Router) -> Vec<String> {
    let name = |run: &Value| run["folder"].as_str().unwrap().to_owned();
    listed(app).await.iter().map(name).collect()
}

async fn get(app: &Router, path: &str) -> (StatusCode, HeaderMap, Vec<u8>) {
    let request = Request::builder().uri(path).body(Body::empty()).unwrap();
    let response = app.clone().oneshot(request).await.unwrap();
    let (status, headers) = (response.status(), response.headers().clone());
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    (status, headers, bytes.to_vec())
}

async fn refused(app: &Router, path: &str, status: StatusCode, words: &str) {
    let (answered, _, body) = get(app, path).await;
    assert_eq!(answered, status, "{path}");
    let body: Value = serde_json::from_slice(&body).expect("a JSON error");
    assert_eq!(body, json!({ "error": words }), "{path}");
}

/// A finished stack's record, with the subs that make a real one large.
fn stack_json(id: &str, started_at: f64) -> Value {
    json!({
        "format":"finder-stack/1","finder":"0.0.0","id":id,"started_at":started_at,
        "started_utc":"2026-01-16T02:00:00Z","target":"NGC-281",
        "options":{"reject":true,"focus_gate":true,"gains":[1.0,1.0,1.0],"stretch":10.0},
        "camera":{"model":"m","serial":"s"},
        "ended_at":started_at + 600.0,"ended_reason":"stopped","taken":21,"stacked":20,
        "dropped":{"not_solved":1},"exposure_s":400.0,"reference":null,
        "subs":[{"frame_id":1,"file":"subs/000001.fits","outcome":"stacked"}]
    })
}

fn run_json(id: &str, started_at: f64) -> Value {
    json!({
        "format":"imaging-run/1","finder":"0.0.0","id":id,"by":"plan",
        "target":{"id":"NGC281","name":"NGC 281","ra_deg":13.1,"dec_deg":56.6},
        "started_at":started_at,"started_utc":"2026-01-16T01:58:00Z",
        "settings":{"subs":null,"duration_s":600.0,"keep_subs":false},
        "state":"ended","events":[],"subs":{"stacked":20,"dropped":{}},
        "ended":{"reason":"duration_limit","at":started_at + 730.0,"message":"Finished.",
                 "saved":true,"track_on":true}
    })
}

fn write(folder: &Path, name: &str, body: &Value) {
    fs::create_dir_all(folder).unwrap();
    fs::write(folder.join(name), body.to_string()).unwrap();
}

fn png(folder: &Path, width: u32, height: u32, colour: [u8; 3]) {
    fs::create_dir_all(folder).unwrap();
    image::RgbImage::from_pixel(width, height, image::Rgb(colour))
        .save(folder.join("stack.png"))
        .unwrap();
}

/// A finished stack without a run, as an older console left it: no `stack.jpg`.
fn older(rig: &Rig, id: &str, started_at: f64) -> std::path::PathBuf {
    let folder = rig.root.join("runs").join(id);
    write(&folder, "stack.json", &stack_json(id, started_at));
    png(&folder, 64, 48, [200, 60, 20]);
    folder
}

fn is_about(picture: &image::RgbImage, colour: [u8; 3]) {
    for pixel in picture.pixels() {
        for (got, wanted) in pixel.0.into_iter().zip(colour) {
            assert!(got.abs_diff(wanted) <= 3, "{pixel:?} for {colour:?}");
        }
    }
}

/// A picture outlives its stack: the next one takes the latest one's place, and
/// the earlier one still opens, as it was last seen, and its FITS too.
#[tokio::test(start_paused = true)]
async fn an_earlier_stack_still_opens_after_the_next_has_begun() {
    let rig = rig("runs-earlier").await;
    assert_eq!(listed(&rig.app).await, Vec::<Value>::new());
    let (status, started) = request(&rig.app, "POST", STACK, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{started}");
    wait_stack(&rig, |s| s["stacked"].as_u64().unwrap() >= 3).await;
    assert_eq!(listed(&rig.app).await, Vec::<Value>::new(), "not finished");
    let (_, ended) = request(&rig.app, "DELETE", STACK, Value::Null).await;
    let first = ended["stack"].clone();
    let id = first["id"].as_str().unwrap();

    let (status, next) = request(&rig.app, "POST", STACK, json!({})).await;
    assert_eq!(status, StatusCode::OK, "{next}");
    assert_ne!(next["stack"]["id"], id);

    let runs = listed(&rig.app).await;
    assert_eq!(runs.len(), 1);
    let expected = json!({
        "folder": id,
        "started_at": first["started_at"], "ended_at": first["ended_at"], "reason": "stopped",
        "stacked": first["stacked"], "exposure_s": first["exposure_s"], "keep_subs": true,
        "picture": format!("/api/imaging/runs/{id}/picture.jpg"),
        "fits": format!("/api/imaging/runs/{id}/stack.fits"),
    });
    assert_eq!(runs[0], expected);

    let folder = rig.root.join("runs").join(id);
    let (status, headers, picture) = get(&rig.app, runs[0]["picture"].as_str().unwrap()).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(headers[header::CONTENT_TYPE], "image/jpeg");
    assert_eq!(
        headers[header::CACHE_CONTROL],
        "private, max-age=31536000, immutable"
    );
    assert_eq!(picture, fs::read(folder.join("stack.jpg")).unwrap());
    // The same picture as the full-size one, whose own oracle is in stack_picture.rs.
    let full = image::open(folder.join("stack.png")).unwrap().to_rgb8();
    let picture = image::load_from_memory(&picture).unwrap().to_rgb8();
    assert_eq!(picture.dimensions(), full.dimensions());
    let mean = |image: &image::RgbImage| {
        image.as_raw().iter().map(|&b| f64::from(b)).sum::<f64>() / image.as_raw().len() as f64
    };
    assert!((mean(&picture) - mean(&full)).abs() < 2.0);

    let (status, headers, fits) = get(&rig.app, runs[0]["fits"].as_str().unwrap()).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(headers[header::CONTENT_TYPE], "application/fits");
    assert_eq!(
        headers[header::CONTENT_DISPOSITION],
        format!("attachment; filename=\"{id}.fits\"")
    );
    assert_eq!(fits, fs::read(folder.join("stack.fits")).unwrap());
    request(&rig.app, "DELETE", STACK, Value::Null).await;
}

/// A picture that could not be written small is no reason to lose the stack.
#[tokio::test(start_paused = true)]
async fn a_stack_is_saved_though_its_small_picture_is_not() {
    let rig = rig("runs-no-jpeg").await;
    let (_, started) = request(&rig.app, "POST", STACK, json!({})).await;
    wait_stack(&rig, |s| s["stacked"].as_u64().unwrap() >= 1).await;
    let id = started["stack"]["id"].as_str().unwrap();
    let folder = rig.root.join("runs").join(id);
    fs::create_dir(folder.join("stack.jpg.part")).unwrap();
    let (status, ended) = request(&rig.app, "DELETE", STACK, Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{ended}");
    assert!(ended["stack"].get("save_error").is_none(), "{ended}");
    assert!(!folder.join("stack.jpg").exists());
    let (status, _, _) = get(&rig.app, &format!("{RUNS}/{id}/picture.jpg")).await;
    assert_eq!(status, StatusCode::OK);
}

/// What a run's own record says comes before what its stack's says.
#[tokio::test(start_paused = true)]
async fn a_run_is_listed_by_its_own_record() {
    let rig = rig("runs-record").await;
    let id = "2026-01-16T02-00-00Z-NGC-281-2";
    let folder = older(&rig, id, 1000.0);
    let mut stack = stack_json(id, 1000.0);
    stack["options"]["stretch"] = json!(25.0);
    write(&folder, "stack.json", &stack);
    let run = "2026-01-16T01-58-00Z-NGC-281";
    let mut record = run_json(run, 880.0);
    record["mosaic"] = json!("NGC 281");
    write(&folder, "run.json", &record);
    assert_eq!(
        listed(&rig.app).await,
        [json!({
            "folder": id, "run": run, "target": "NGC 281", "target_id": "NGC281",
            "mosaic": "NGC 281",
            "started_at": 880.0, "ended_at": 1610.0, "reason": "duration_limit",
            "stacked": 20, "exposure_s": 400.0, "keep_subs": false, "stretch": 25.0,
            "picture": format!("{RUNS}/{id}/picture.jpg"),
        })],
        "no FITS file lies there, so none is offered"
    );
    refused(
        &rig.app,
        &format!("{RUNS}/{id}/stack.fits"),
        StatusCode::NOT_FOUND,
        MISSING,
    )
    .await;
}

/// Newest first, and one bad folder takes no other with it.
#[tokio::test(start_paused = true)]
async fn only_finished_pictures_are_listed_newest_first() {
    let rig = rig("runs-only").await;
    let runs = rig.root.join("runs");
    older(&rig, "2026-01-16T02-00-00Z-A", 2000.0);
    older(&rig, "2026-01-17T02-00-00Z", 3000.0);
    older(&rig, "2026-01-15T02-00-00Z-C", 1000.0);

    let unfinished = older(&rig, "2026-01-18T00-00-00Z-unfinished", 4000.0);
    let mut start = stack_json("2026-01-18T00-00-00Z-unfinished", 4000.0);
    start.as_object_mut().unwrap().remove("ended_at");
    write(&unfinished, "stack.json", &start);
    fs::write(
        older(&rig, "2026-01-18T00-00-01Z-broken", 4001.0).join("stack.json"),
        "{\"id\":",
    )
    .unwrap();
    let empty = "2026-01-18T00-00-02Z-nothing-stacked";
    write(&runs.join(empty), "stack.json", &stack_json(empty, 4002.0));
    fs::create_dir(runs.join("2026-01-18T00-00-03Z-bare")).unwrap();
    fs::write(runs.join("a-file"), "x").unwrap();
    older(&rig, "someone's copy", 4004.0);
    #[cfg(unix)]
    std::os::unix::fs::symlink(
        runs.join("2026-01-16T02-00-00Z-A"),
        runs.join("2026-01-18T00-00-05Z-link"),
    )
    .unwrap();

    assert_eq!(
        folders(&rig.app).await,
        [
            "2026-01-17T02-00-00Z",
            "2026-01-16T02-00-00Z-A",
            "2026-01-15T02-00-00Z-C"
        ]
    );
}

/// A finished folder is read once. One whose run has yet to write its end is
/// read again, and one that somebody has taken away is not listed any more.
#[tokio::test(start_paused = true)]
async fn a_finished_folder_is_read_once_and_an_unfinished_run_again() {
    let rig = rig("runs-once").await;
    let done = older(&rig, "2026-01-16T02-00-00Z-A", 1000.0);
    let going = older(&rig, "2026-01-16T03-00-00Z-B", 2000.0);
    let mut run = run_json("run-b", 1990.0);
    let ended = run.as_object_mut().unwrap().remove("ended").unwrap();
    write(&going, "run.json", &run);

    let reason = |runs: &[Value]| runs[0]["reason"].clone();
    let before = listed(&rig.app).await;
    assert_eq!(before.len(), 2);
    assert_eq!(
        reason(&before),
        "stopped",
        "the stack's own word until then"
    );

    fs::write(done.join("stack.json"), "gone bad").unwrap();
    run["ended"] = ended;
    write(&going, "run.json", &run);
    let after = listed(&rig.app).await;
    assert_eq!(after[1], before[1]);
    assert_eq!(reason(&after), "duration_limit");

    fs::remove_dir_all(done).unwrap();
    assert_eq!(folders(&rig.app).await, ["2026-01-16T03-00-00Z-B"]);
}

/// Two hundred are enough to look through, and only those are served.
#[tokio::test(start_paused = true)]
async fn at_most_the_newest_two_hundred_are_listed() {
    let rig = rig("runs-many").await;
    let name = |n: usize| format!("2026-01-16T02-{:02}-{:02}Z", n / 60, n % 60);
    for n in 0..203 {
        older(&rig, &name(n), 1000.0 + n as f64);
    }
    let folders = folders(&rig.app).await;
    assert_eq!(folders.len(), 200);
    assert_eq!(folders[0], name(202));
    assert_eq!(folders[199], name(3));
    refused(
        &rig.app,
        &format!("{RUNS}/{}/picture.jpg", name(2)),
        StatusCode::NOT_FOUND,
        MISSING,
    )
    .await;
}

/// The picture of an older folder is made from its full-size one: whole blocks,
/// at most 1920 wide, and narrower still where a list asks for a small one.
#[tokio::test(start_paused = true)]
async fn a_picture_is_made_from_the_full_size_one_and_shrunk_on_request() {
    let rig = rig("runs-width").await;
    let id = "2026-01-16T02-00-00Z-A";
    let folder = older(&rig, id, 1000.0);
    let colour = [200, 60, 20];
    png(&folder, 4000, 300, colour);
    let picture = format!("{RUNS}/{id}/picture.jpg");
    for (query, width, height) in [
        ("", 1333, 100),
        ("?width=1920", 1333, 100),
        ("?width=400", 400, 30),
        ("?width=64", 63, 4),
    ] {
        let (status, headers, bytes) = get(&rig.app, &format!("{picture}{query}")).await;
        assert_eq!(status, StatusCode::OK, "{query}");
        assert_eq!(headers[header::CONTENT_TYPE], "image/jpeg");
        let made = image::load_from_memory(&bytes).unwrap().to_rgb8();
        assert_eq!(made.dimensions(), (width, height), "{query}");
        is_about(&made, colour);
    }
    // Once the small one lies beside it, that is what is served.
    image::RgbImage::from_pixel(192, 96, image::Rgb([10, 20, 200]))
        .save(folder.join("stack.jpg"))
        .unwrap();
    let (_, _, bytes) = get(&rig.app, &picture).await;
    assert_eq!(bytes, fs::read(folder.join("stack.jpg")).unwrap());
    let (_, _, bytes) = get(&rig.app, &format!("{picture}?width=96")).await;
    let small = image::load_from_memory(&bytes).unwrap().to_rgb8();
    assert_eq!(small.dimensions(), (96, 48));
    is_about(&small, [10, 20, 200]);
    // A power cut may leave it empty, blank or cut short. It is no picture then.
    let whole = fs::read(folder.join("stack.jpg")).unwrap();
    for broken in [&[][..], &vec![0; whole.len()], &whole[..whole.len() - 9]] {
        fs::write(folder.join("stack.jpg"), broken).unwrap();
        for query in ["", "?width=400"] {
            let (status, _, bytes) = get(&rig.app, &format!("{picture}{query}")).await;
            assert_eq!(status, StatusCode::OK, "{query}");
            is_about(&image::load_from_memory(&bytes).unwrap().to_rgb8(), colour);
        }
    }

    for query in [
        "width=63",
        "width=1921",
        "width=-1",
        "width=a",
        "width=",
        "width=99.5",
    ] {
        refused(
            &rig.app,
            &format!("{picture}?{query}"),
            StatusCode::BAD_REQUEST,
            "width must be a whole number from 64 to 1920",
        )
        .await;
    }
}

/// Nothing but a listed folder's plain name opens anything.
#[tokio::test(start_paused = true)]
async fn a_name_that_is_not_listed_opens_nothing() {
    let rig = rig("runs-names").await;
    let id = "2026-01-16T02-00-00Z-A";
    older(&rig, id, 1000.0);
    fs::write(rig.root.join("runs").join(id).join("stack.fits"), "fits").unwrap();
    // A whole picture beside `runs`, for whoever climbs out of it.
    let outside = rig.root.join("outside");
    write(&outside, "stack.json", &stack_json("outside", 1.0));
    png(&outside, 64, 48, [1, 2, 3]);
    fs::write(outside.join("stack.fits"), "secret").unwrap();
    for name in [
        "nothing",
        "..",
        ".",
        "%2e%2e",
        "..%2foutside",
        "%2E%2E%2Foutside",
        "..%5Coutside",
        "2026-01-16T02-00-00Z-A%2f..%2f..%2foutside",
        "2026-01-16T02-00-00Z-A%2f",
        "2026-01-16T02-00-00Z-A%00",
        "%20",
    ] {
        for file in ["picture.jpg", "stack.fits"] {
            let path = format!("{RUNS}/{name}/{file}");
            refused(&rig.app, &path, StatusCode::NOT_FOUND, MISSING).await;
        }
    }
}

/// A console without an imaging folder has nothing to list and says so plainly.
#[tokio::test]
async fn a_console_without_imaging_has_no_pictures() {
    let app = finder::router(AppState::shared(DB.clone(), Samples::default()));
    assert_eq!(listed(&app).await, Vec::<Value>::new());
    refused(
        &app,
        &format!("{RUNS}/x/picture.jpg"),
        StatusCode::NOT_FOUND,
        MISSING,
    )
    .await;
}
