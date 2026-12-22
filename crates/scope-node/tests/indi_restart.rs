//! 097 US1-S1–S10. Oracles: the stand-in's scripts, one a connection, and
//! times added up from the waits: 200 ms to settle, 500 ms of quiet for an
//! answer, 1 s before a retry.
mod finder_script;
mod support;

use base64::prelude::{Engine as _, BASE64_STANDARD};
use finder_script::{clock, flat, light_request};
use scope_node::imaging::{
    indi::{IndiCamera, NeutralControls},
    Exposure, ImagingCamera, ImagingError, ImagingSettings, Roi,
};
use std::time::Duration;
use support::{
    colour, mono, set_blob, set_number, set_switch, Scripts, COLOUR_DEVICE, MONO_DEVICE,
    MOUNT_DEVICE,
};
use tokio::time::Instant;

/// The vector that gives a fresh device program gain 120.
const GAIN_120: &str = "newNumberVector CCD_CONTROLS Gain=120 Offset=20 WB_R=52 WB_B=95";

/// Close the connection once the last answer has had its 500 ms of quiet.
const CLOSE: &str = "@ send after 600\n@ close\n";

/// The adapter's vector and the camera's answer to it.
fn vector(expect: &str, answer: &str) -> String {
    format!("@ expect {expect}\n@ send\n{answer}\n")
}

/// `CCD_CONTROLS` as the camera reports it: gain, offset, WB_R, WB_B.
fn controls(state: &str, message: Option<&str>, values: [f64; 4]) -> String {
    let [gain, offset, red, blue] = values;
    let elements = [
        ("Gain", gain),
        ("Offset", offset),
        ("WB_R", red),
        ("WB_B", blue),
    ];
    set_number(COLOUR_DEVICE, "CCD_CONTROLS", state, message, &elements)
}

/// The camera is sent gain 120, `after` naming when, and takes it.
fn takes_gain_120(after: &str) -> String {
    let answer = controls("Ok", None, [120.0, 20.0, 52.0, 95.0]);
    vector(&format!("{after}{GAIN_120}"), &answer)
}

fn binned(by: f64) -> String {
    let elements = [("HOR_BIN", by), ("VER_BIN", by)];
    set_number(COLOUR_DEVICE, "CCD_BINNING", "Ok", None, &elements)
}

fn region(x: f64, y: f64, width: f64, height: f64) -> String {
    let elements = [("X", x), ("Y", y), ("WIDTH", width), ("HEIGHT", height)];
    set_number(COLOUR_DEVICE, "CCD_FRAME", "Ok", None, &elements)
}

/// The camera takes the cooler switched on, 500 ms after its last answer.
fn takes_cooler_on() -> String {
    let elements = [("COOLER_ON", "On"), ("COOLER_OFF", "Off")];
    vector(
        "after 500 newSwitchVector CCD_COOLER COOLER_ON=On",
        &set_switch(COLOUR_DEVICE, "CCD_COOLER", "Ok", None, &elements),
    )
}

/// The camera takes −10 °C: it answers `Busy`, still at its own temperature.
fn takes_minus_10(after: &str) -> String {
    let elements = [("CCD_TEMPERATURE_VALUE", 12.5)];
    vector(
        &format!("{after}newNumberVector CCD_TEMPERATURE CCD_TEMPERATURE_VALUE=-10"),
        &set_number(COLOUR_DEVICE, "CCD_TEMPERATURE", "Busy", None, &elements),
    )
}

/// Gain 120, cooler on and −10 °C, each 500 ms after the answer before it.
fn takes_120_cooled() -> String {
    takes_gain_120("") + &takes_cooler_on() + &takes_minus_10("after 500 ")
}

/// `Busy` 200 ms after the exposure is asked for, the frame 500 ms later.
fn frame() -> String {
    let status = |state: &str, left: f64| {
        let elements = [("CCD_EXPOSURE_VALUE", left)];
        set_number(COLOUR_DEVICE, "CCD_EXPOSURE", state, None, &elements)
    };
    let image = BASE64_STANDARD.encode(flat(7));
    format!(
        "@ send after 200\n{}\n@ send after 500\n{}\n@ send\n{}\n",
        status("Busy", 0.5),
        set_blob(
            COLOUR_DEVICE,
            "CCD1",
            "Ok",
            None,
            &[("CCD1", ".fits", &image)]
        ),
        status("Ok", 0.0),
    )
}

/// The exposure's two requests, the first `after` ms after the camera's last
/// words, then its frame.
fn exposes(after: u64) -> String {
    format!(
        "@ expect after {after} newSwitchVector CCD_FRAME_TYPE FRAME_LIGHT=On\n\
         @ expect after 0 newNumberVector CCD_EXPOSURE CCD_EXPOSURE_VALUE=0.5\n"
    ) + &frame()
}

/// A script with one of the device program's own values changed.
fn changed(script: String, from: &str, to: &str) -> String {
    assert!(script.contains(from), "the script holds no {from}");
    script.replace(from, to)
}

const GAIN_ELEMENT: &str =
    "<defNumber name=\"Gain\" format=\"%g\" min=\"0\" max=\"240\" step=\"1\">90</defNumber>";

fn camera(scripts: &Scripts) -> IndiCamera {
    camera_with(scripts, Some(COLOUR_DEVICE), Vec::new())
}

fn camera_with(scripts: &Scripts, device: Option<&str>, neutral: NeutralControls) -> IndiCamera {
    IndiCamera::new(
        scripts.connect(),
        "127.0.0.1:7624".to_string(),
        device.map(str::to_string),
        neutral,
        clock(),
    )
}

fn gain(gain: f64) -> ImagingSettings {
    ImagingSettings {
        gain: Some(gain),
        ..Default::default()
    }
}

fn gain_cooled() -> ImagingSettings {
    ImagingSettings {
        cooler_on: Some(true),
        set_temp_c: Some(-10.0),
        ..gain(120.0)
    }
}

/// An `apply` that changes nothing: the settings in force.
async fn in_force(camera: &IndiCamera) -> ImagingSettings {
    camera.apply(&ImagingSettings::default()).await.unwrap()
}

fn light() -> Exposure {
    Exposure {
        exposure_ms: 500.0,
        purpose: "light".to_string(),
    }
}

fn failed(text: &str) -> ImagingError {
    ImagingError::Failed(text.to_string())
}

/// Let the script's `@ close` reach the adapter.
async fn closed() {
    tokio::time::sleep(Duration::from_millis(700)).await;
}

/// US1-S1: every kept setting goes out again, after the neutral controls, in
/// `apply`'s order, each after the answer before it; `status` is answered
/// meanwhile and `describe` waits.
#[tokio::test(start_paused = true)]
async fn every_setting_is_sent_again_after_the_neutral_controls() {
    let neutral_vector = vector(
        "newNumberVector CCD_CONTROLS Gain=90 Offset=20 WB_R=50 WB_B=50",
        &controls("Ok", None, [90.0, 20.0, 50.0, 50.0]),
    );
    let settings = |first: &str, width: u32, height: u32| {
        vector(
            &format!("{first}newNumberVector CCD_BINNING HOR_BIN=2 VER_BIN=2"),
            &binned(2.0),
        ) + &vector(
            &format!("after 500 newNumberVector CCD_FRAME X=8 Y=8 WIDTH={width} HEIGHT={height}"),
            &region(8.0, 8.0, 1000.0, 998.0),
        ) + &vector(
            "after 500 newNumberVector CCD_CONTROLS Gain=120 Offset=30 WB_R=50 WB_B=50",
            &controls("Ok", None, [120.0, 30.0, 50.0, 50.0]),
        ) + &takes_cooler_on()
            + &takes_minus_10("after 500 ")
    };
    let first = colour() + &neutral_vector + &settings("", 1001, 999) + CLOSE;
    let second = colour() + &neutral_vector + &settings("after 0 ", 1000, 998);
    let scripts = Scripts::new(vec![first, second]);
    let white_balance =
        ["WB_R", "WB_B"].map(|element| ("CCD_CONTROLS".to_string(), element.to_string(), 50.0));
    let camera = camera_with(&scripts, Some(COLOUR_DEVICE), white_balance.to_vec());

    let temperature = ImagingSettings {
        set_temp_c: Some(-10.0),
        ..Default::default()
    };
    let remembered = camera.apply(&temperature).await.unwrap();
    assert_eq!(remembered.set_temp_c, Some(-10.0));
    assert_eq!(remembered.cooler_on, Some(false));
    let roi = |width, height| {
        Some(Roi {
            x: 8,
            y: 8,
            width,
            height,
        })
    };
    let edit = ImagingSettings {
        offset: Some(30.0),
        binning: Some(2),
        roi: roi(1001, 999),
        cooler_on: Some(true),
        ..gain(120.0)
    };
    let applied = camera.apply(&edit).await.unwrap();
    let expected = ImagingSettings {
        roi: roi(1000, 998),
        set_temp_c: Some(-10.0),
        ..edit
    };
    assert_eq!(applied, expected);
    closed().await;

    let start = Instant::now();
    let ((status, status_at), described_at) = tokio::join!(
        async {
            let status = camera.status().await.unwrap();
            (status, start.elapsed())
        },
        async {
            camera.describe().await.unwrap();
            start.elapsed()
        },
    );
    assert_eq!(status.set_temp_c, Some(-10.0));
    assert_eq!(status_at, Duration::from_millis(200));
    assert_eq!(described_at, Duration::from_millis(2700));
    assert_eq!(in_force(&camera).await, applied);
    scripts.finish().await;
}

/// US1-S2: the retried exposure of a server that restarted waits for the gain
/// to be taken, and its frame is at that gain.
#[tokio::test(start_paused = true)]
async fn a_retried_exposure_is_taken_at_the_kept_gain() {
    let first =
        colour() + &takes_gain_120("") + &light_request(0.5) + "@ send after 100\n@ close\n";
    let second = colour() + &takes_gain_120("after 0 ") + &exposes(500);
    let scripts = Scripts::new(vec![first, second]);
    let camera = camera(&scripts);
    camera.apply(&gain(120.0)).await.unwrap();

    let start = Instant::now();
    let frame = camera.expose(&light()).await.unwrap();
    assert_eq!(frame.gain, Some(120.0));
    assert_eq!(start.elapsed(), Duration::from_millis(2500));
    assert_eq!(scripts.connections(), 2);
    scripts.finish().await;
}

/// US1-S3: the whole camera dropped over a connection left open, as when only
/// the device program restarts, is a lost connection.
#[tokio::test(start_paused = true)]
async fn a_dropped_camera_is_a_lost_connection() {
    let others = format!(
        "<delProperty device=\"{MOUNT_DEVICE}\"/>\n\
         <delProperty device=\"{COLOUR_DEVICE}\" name=\"CCD_COOLER_POWER\"/>\n"
    );
    // The other device and the single property are also sent before the
    // exposure: a drop on either would lose it from this script.
    let first = colour()
        + &takes_gain_120("")
        + "@ send\n"
        + &others
        + &light_request(0.5)
        + "@ send after 100\n"
        + &others
        + &format!("<delProperty device=\"{COLOUR_DEVICE}\"/>\n");
    let second = colour() + &takes_gain_120("after 0 ") + &exposes(500);
    let scripts = Scripts::new(vec![first, second]);
    let camera = camera(&scripts);
    camera.apply(&gain(120.0)).await.unwrap();

    let start = Instant::now();
    let frame = camera.expose(&light()).await.unwrap();
    assert_eq!(frame.gain, Some(120.0));
    assert_eq!(start.elapsed(), Duration::from_millis(2500));
    assert_eq!(scripts.connections(), 2);
    scripts.finish().await;
}

/// US1-S4: a camera that refuses the gain sent again, or does not answer it,
/// fails the connection and is sent no exposure; the next call tries again.
#[tokio::test(start_paused = true)]
async fn a_setting_refused_or_unanswered_fails_the_connection() {
    let first =
        colour() + &takes_gain_120("") + &light_request(0.5) + "@ send after 100\n@ close\n";
    let refused = controls("Alert", Some("control failed"), [90.0, 20.0, 52.0, 95.0]);
    let second = colour() + &vector(GAIN_120, &refused);
    let third = colour() + &format!("@ expect {GAIN_120}\n");
    let fourth = colour() + &takes_gain_120("");
    let scripts = Scripts::new(vec![first, second, third, fourth]);
    let camera = camera(&scripts);
    camera.apply(&gain(120.0)).await.unwrap();

    assert_eq!(
        camera.expose(&light()).await.unwrap_err(),
        failed("the exposure failed twice: the camera refused CCD_CONTROLS: control failed")
    );
    assert_eq!(
        camera.expose(&light()).await.unwrap_err(),
        failed("the camera did not answer CCD_CONTROLS within 5 s")
    );
    assert_eq!(in_force(&camera).await.gain, Some(120.0));
    assert_eq!(scripts.connections(), 4);
    scripts.finish().await;
}

/// US1-S5: settings are kept by device name, so another model is sent none
/// and the first gets its own back.
#[tokio::test(start_paused = true)]
async fn another_camera_is_sent_none_of_the_settings() {
    let first = colour() + &takes_120_cooled() + CLOSE;
    let other = changed(mono(), "@ device CCD Simulator", "\n@ device CCD Simulator") + CLOSE;
    let third = colour() + &takes_120_cooled();
    let scripts = Scripts::new(vec![first, other, third]);
    let camera = camera_with(&scripts, None, Vec::new());
    camera.apply(&gain_cooled()).await.unwrap();
    closed().await;

    assert_eq!(camera.describe().await.unwrap().model, MONO_DEVICE);
    let answer = in_force(&camera).await;
    assert_eq!((answer.gain, answer.set_temp_c), (Some(90.0), None));
    closed().await;

    let answer = in_force(&camera).await;
    assert_eq!((answer.gain, answer.set_temp_c), (Some(120.0), Some(-10.0)));
    assert_eq!(scripts.connections(), 3);
    scripts.finish().await;
}

/// US1-S6: a refused change keeps nothing, so it is never sent again.
#[tokio::test(start_paused = true)]
async fn a_refused_change_is_not_kept() {
    let refused = controls("Alert", Some("control failed"), [120.0, 20.0, 52.0, 95.0]);
    let too_much = "newNumberVector CCD_CONTROLS Gain=200 Offset=20 WB_R=52 WB_B=95";
    let first = colour() + &takes_gain_120("") + &vector(too_much, &refused) + CLOSE;
    let second = colour() + &takes_gain_120("after 0 ");
    let scripts = Scripts::new(vec![first, second]);
    let camera = camera(&scripts);
    camera.apply(&gain(120.0)).await.unwrap();
    assert_eq!(
        camera.apply(&gain(200.0)).await.unwrap_err(),
        failed("the camera refused CCD_CONTROLS: control failed")
    );
    closed().await;

    assert_eq!(in_force(&camera).await.gain, Some(120.0));
    scripts.finish().await;
}

/// US1-S7: the kept region is the one the camera last answered, moved by a
/// binning change, and it goes out with the binning.
#[tokio::test(start_paused = true)]
async fn the_region_is_kept_as_the_binning_moved_it() {
    let set_region = |first: &str, width: u32, height: u32| {
        let expect = format!("{first}newNumberVector CCD_FRAME X=8 Y=8");
        format!("{expect} WIDTH={width} HEIGHT={height}")
    };
    let set_binning = "newNumberVector CCD_BINNING HOR_BIN=2 VER_BIN=2";
    let first = colour()
        + &vector(&set_region("", 1001, 999), &region(8.0, 8.0, 1001.0, 999.0))
        + &vector(
            set_binning,
            &(region(8.0, 8.0, 1000.0, 998.0) + "\n" + &binned(2.0)),
        )
        + CLOSE;
    let second = colour()
        + &vector(set_binning, &binned(2.0))
        + &vector(
            &set_region("after 500 ", 1000, 998),
            &region(8.0, 8.0, 1000.0, 998.0),
        );
    let scripts = Scripts::new(vec![first, second]);
    let camera = camera(&scripts);
    let roi = Roi {
        x: 8,
        y: 8,
        width: 1001,
        height: 999,
    };
    let of_region = ImagingSettings {
        roi: Some(roi),
        ..Default::default()
    };
    camera.apply(&of_region).await.unwrap();
    let of_binning = ImagingSettings {
        binning: Some(2),
        ..Default::default()
    };
    let binned_answer = camera.apply(&of_binning).await.unwrap();
    let moved = Roi {
        width: 1000,
        height: 998,
        ..roi
    };
    assert_eq!(binned_answer.roi, Some(moved));
    closed().await;

    assert_eq!(in_force(&camera).await, binned_answer);
    scripts.finish().await;
}

/// US1-S8: the README's sentences, with only whitespace normalized.
#[test]
fn the_readme_says_what_is_sent_again() {
    let words = |text: &str| text.split_whitespace().collect::<Vec<_>>().join(" ");
    let readme = include_str!("../README.md");
    let (_, after) = readme.split_once("\n## The imaging camera\n").unwrap();
    let section = words(after.split("\n## ").next().unwrap());
    for sentence in [
        "On each connection the adapter sets the `neutral` controls and then, before any exposure, sends again the settings the camera took since the node started and no longer reports.",
        "A camera that refuses one of them, or does not answer, fails the connection, so no exposure is taken at other settings.",
        "A node that restarted has none to send, and the camera stays at the settings its device program has.",
    ] {
        assert!(section.contains(sentence), "missing sentence: {sentence}");
    }
    assert!(!words(readme).contains("sends it only its `neutral` controls"));
}

/// US1-S9: a camera that kept its settings is sent none of them, and only its
/// set temperature, which it does not report, while it cools.
#[tokio::test(start_paused = true)]
async fn a_camera_that_kept_its_settings_is_sent_only_its_temperature() {
    let at_120 = |script| changed(script, GAIN_ELEMENT, &GAIN_ELEMENT.replace(">90<", ">120<"));
    let scripts = Scripts::new(vec![
        colour() + &takes_gain_120("") + CLOSE,
        at_120(colour()),
    ]);
    let kept = camera(&scripts);
    kept.apply(&gain(120.0)).await.unwrap();
    closed().await;
    let start = Instant::now();
    kept.describe().await.unwrap();
    assert_eq!(start.elapsed(), Duration::from_millis(200));
    scripts.finish().await;

    let cooling = changed(
        at_120(colour()),
        "\"COOLER_ON\">Off</defSwitch><defSwitch name=\"COOLER_OFF\">On<",
        "\"COOLER_ON\">On</defSwitch><defSwitch name=\"COOLER_OFF\">Off<",
    ) + &takes_minus_10("after 0 ");
    let scripts = Scripts::new(vec![colour() + &takes_120_cooled() + CLOSE, cooling]);
    let cooled = camera(&scripts);
    cooled.apply(&gain_cooled()).await.unwrap();
    closed().await;
    cooled.describe().await.unwrap();
    scripts.finish().await;
}

/// US1-S10: a camera without the kept setting's control fails the connection;
/// one that takes another value changes nothing that is kept.
#[tokio::test(start_paused = true)]
async fn a_setting_the_camera_cannot_take_as_kept() {
    let no_gain = changed(colour(), GAIN_ELEMENT, "");
    let scripts = Scripts::new(vec![colour() + &takes_gain_120("") + CLOSE, no_gain]);
    let without = camera(&scripts);
    without.apply(&gain(120.0)).await.unwrap();
    closed().await;
    assert_eq!(
        without.expose(&light()).await.unwrap_err(),
        failed("this camera has no gain control")
    );
    assert_eq!(scripts.connections(), 2);
    scripts.finish().await;

    let first = colour() + &takes_gain_120("") + CLOSE;
    let lower = controls("Ok", None, [100.0, 20.0, 52.0, 95.0]);
    let second = colour() + &vector(GAIN_120, &lower) + CLOSE;
    let third = colour() + &takes_gain_120("");
    let scripts = Scripts::new(vec![first, second, third]);
    let clamped = camera(&scripts);
    clamped.apply(&gain(120.0)).await.unwrap();
    closed().await;
    assert_eq!(in_force(&clamped).await.gain, Some(100.0));
    closed().await;
    clamped.describe().await.unwrap();
    assert_eq!(scripts.connections(), 3);
    scripts.finish().await;
}
