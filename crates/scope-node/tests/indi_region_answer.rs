//! Spec 065 US1: the camera's last word on each settings vector. Oracles:
//! the deployed ASI/libindi message orders in the scripts, and the spec's
//! exact quiet and per-vector deadlines, measured with paused tokio time.
mod support;

use scope_node::{
    clock::NodeClock,
    imaging::{indi::IndiCamera, ImagingCamera, ImagingError, ImagingSettings, Roi},
};
use std::{sync::Arc, time::Duration};
use support::{colour, set_number, Scripts, COLOUR_DEVICE};
use tokio::time::Instant;

struct Clock(Instant);
impl NodeClock for Clock {
    fn now(&self) -> f64 {
        1000.0 + self.0.elapsed().as_secs_f64()
    }
}

fn camera(scripts: &Scripts) -> IndiCamera {
    IndiCamera::new(
        scripts.connect(),
        "127.0.0.1:7624".to_string(),
        Some(COLOUR_DEVICE.to_string()),
        Vec::new(),
        Arc::new(Clock(Instant::now())),
    )
}

const WHOLE: Roi = Roi {
    x: 0,
    y: 0,
    width: 4944,
    height: 3284,
};
const TILE: Roi = Roi {
    x: 0,
    y: 1094,
    width: 1648,
    height: 1094,
};
const TILE_AT_2: Roi = Roi {
    x: 0,
    y: 1094,
    width: 1648,
    height: 1092,
};
const TILE_AT_3: Roi = Roi {
    x: 0,
    y: 1092,
    width: 1632,
    height: 1092,
};
const WHOLE_AT_3: Roi = Roi {
    x: 0,
    y: 0,
    width: 4944,
    height: 3282,
};
const TILE_AT_4: Roi = Roi {
    x: 0,
    y: 1092,
    width: 1632,
    height: 1088,
};
const WHOLE_AT_4: Roi = Roi {
    x: 0,
    y: 0,
    width: 4928,
    height: 3280,
};

fn frame(state: &str, message: Option<&str>, roi: Roi) -> String {
    set_number(
        COLOUR_DEVICE,
        "CCD_FRAME",
        state,
        message,
        &[
            ("X", roi.x as f64),
            ("Y", roi.y as f64),
            ("WIDTH", roi.width as f64),
            ("HEIGHT", roi.height as f64),
        ],
    )
}

fn binning(b: u32) -> String {
    set_number(
        COLOUR_DEVICE,
        "CCD_BINNING",
        "Ok",
        None,
        &[("HOR_BIN", b as f64), ("VER_BIN", b as f64)],
    )
}

/// The ASI order: binning echo, the old region applied at the new binning,
/// then libindi's binning verdict, even if the binning did not change.
fn asi_binning(b: u32, re_sent: &str) -> String {
    format!(
        "@ expect newNumberVector CCD_BINNING HOR_BIN={b} VER_BIN={b}\n\
         @ send\n{}\n{re_sent}\n{}\n",
        binning(b),
        binning(b)
    )
}

fn region(asked: Roi, answers: &str) -> String {
    format!(
        "@ expect newNumberVector CCD_FRAME X={} Y={} WIDTH={} HEIGHT={}\n\
         @ send\n{answers}\n",
        asked.x, asked.y, asked.width, asked.height
    )
}

/// Literal settings of the scripts' camera: only the three named values
/// vary; offset, cooler and remembered temperature come from colour().
fn reported(gain: f64, b: u32, roi: Roi) -> ImagingSettings {
    ImagingSettings {
        gain: Some(gain),
        offset: Some(20.0),
        binning: Some(b),
        roi: Some(roi),
        cooler_on: Some(false),
        set_temp_c: None,
    }
}

fn edit(binning: Option<u32>, roi: Roi) -> ImagingSettings {
    ImagingSettings {
        binning,
        roi: Some(roi),
        ..Default::default()
    }
}

/// US1-S1: the focus region and its put-back, each at binning 1. The
/// re-sent region belongs to the binning, not to the region write after it.
#[tokio::test(start_paused = true)]
async fn the_focus_region_and_the_put_back_answer_the_regions_asked_for() {
    let tile = frame("Ok", None, TILE);
    let whole = frame("Ok", None, WHOLE);
    let script = colour()
        + &asi_binning(1, &whole)
        + &region(TILE, &format!("{tile}\n{tile}"))
        + &asi_binning(1, &tile)
        + &region(WHOLE, &format!("{whole}\n{whole}"));
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(
        camera.apply(&edit(Some(1), WHOLE)).await,
        Ok(reported(90.0, 1, WHOLE))
    );
    scripts.finish().await;
}

/// US1-S2: binning 2, focus at 1, put-back at 2, focus at 1 with gain.
/// Every answer is the script's last report, including the final controls.
#[tokio::test(start_paused = true)]
async fn a_change_of_binning_answers_the_region_asked_for() {
    let tile = frame("Ok", None, TILE);
    let whole = frame("Ok", None, WHOLE);
    let script = colour()
        + &asi_binning(2, &whole)
        + &region(WHOLE, &format!("{whole}\n{whole}"))
        + &asi_binning(1, &whole)
        + &region(TILE, &format!("{tile}\n{tile}"))
        + &asi_binning(2, &frame("Ok", None, TILE_AT_2))
        + &region(WHOLE, &format!("{whole}\n{whole}"))
        + &asi_binning(1, &whole)
        + &region(TILE, &format!("{tile}\n{tile}"))
        + "@ expect newNumberVector CCD_CONTROLS Gain=120 Offset=20 WB_R=52 WB_B=95\n\
           @ send\n"
        + &set_number(
            COLOUR_DEVICE,
            "CCD_CONTROLS",
            "Ok",
            None,
            &[
                ("Gain", 120.0),
                ("Offset", 20.0),
                ("WB_R", 52.0),
                ("WB_B", 95.0),
            ],
        )
        + "\n";
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    assert_eq!(
        camera.apply(&edit(Some(2), WHOLE)).await,
        Ok(reported(90.0, 2, WHOLE))
    );
    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(
        camera.apply(&edit(Some(2), WHOLE)).await,
        Ok(reported(90.0, 2, WHOLE))
    );
    assert_eq!(
        camera
            .apply(&ImagingSettings {
                gain: Some(120.0),
                ..edit(Some(1), TILE)
            })
            .await,
        Ok(reported(120.0, 1, TILE))
    );
    scripts.finish().await;
}

/// US1-S3: the simulator sends no region during binning; the region's
/// echo is rounded like ASI's, and libindi's verdict reports it as asked.
#[tokio::test(start_paused = true)]
async fn a_camera_that_re_sends_no_region_answers_its_last_report() {
    let asked = Roi {
        x: 1000,
        y: 800,
        width: 1930,
        height: 1200,
    };
    let rounded = Roi {
        x: 1000,
        y: 800,
        width: 1920,
        height: 1200,
    };
    let answers = format!(
        "{}\n{}",
        frame("Ok", None, rounded),
        frame("Ok", None, asked)
    );
    let script = colour()
        + "@ expect newNumberVector CCD_BINNING HOR_BIN=2 VER_BIN=2\n@ send\n"
        + &binning(2)
        + "\n"
        + &binning(2)
        + "\n"
        + &region(asked, &answers)
        + &region(asked, &answers);
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    assert_eq!(
        camera.apply(&edit(Some(2), asked)).await,
        Ok(reported(90.0, 2, asked))
    );
    assert_eq!(
        camera.apply(&edit(None, asked)).await,
        Ok(reported(90.0, 2, asked))
    );
    scripts.finish().await;
}

/// US1-S4: synthetic delays distinguish the last message from an early
/// Alert, pin the 500 ms quiet, and cap a chatty property at exactly 5 s.
#[tokio::test(start_paused = true)]
async fn an_answer_is_the_last_message_once_quiet_for_500_ms_within_5_s() {
    let whole = frame("Ok", None, WHOLE);
    let mut script = colour()
        + &asi_binning(1, &whole)
        + &region(TILE, &frame("Alert", None, TILE))
        + "@ send after 499\n"
        + &frame("Ok", None, TILE)
        + "\n"
        + &region(WHOLE, &whole);
    for _ in 0..12 {
        script += &format!("@ send after 400\n{whole}\n");
    }
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    let before = Instant::now();
    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(before.elapsed(), Duration::from_millis(1499));
    let before = Instant::now();
    assert_eq!(
        camera.apply(&edit(None, WHOLE)).await,
        Ok(reported(90.0, 1, WHOLE))
    );
    assert_eq!(before.elapsed(), Duration::from_secs(5));
    scripts.finish().await;
}

/// US1-S5: the deployed refusal holds the region still in force. The next
/// change's Alert echo is superseded by its Ok verdict. US2 pins the words.
#[tokio::test(start_paused = true)]
async fn a_refused_region_fails_and_the_next_change_answers_the_tile() {
    let script = colour()
        + &asi_binning(1, &frame("Ok", None, WHOLE))
        + &region(
            TILE,
            &format!(
                "<message device=\"ZWO CCD ASI071MC Pro\" timestamp=\"2026-11-30T20:00:00\" \
                 message=\"[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).\"/>\n{}",
                frame("Alert", None, WHOLE)
            ),
        )
        + &asi_binning(1, &frame("Alert", None, WHOLE))
        + &region(
            TILE,
            &format!(
                "{}\n{}",
                frame("Alert", None, TILE),
                frame("Ok", None, TILE)
            ),
        );
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    let refused = camera.apply(&edit(Some(1), TILE)).await;
    assert!(
        matches!(&refused, Err(ImagingError::Failed(words))
            if words.starts_with("the camera refused CCD_FRAME:")),
        "{refused:?}"
    );
    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    scripts.finish().await;
}

/// US1-S6: exact sentences of FR-003, with only whitespace normalized.
#[test]
fn the_readme_says_how_a_settings_change_is_answered() {
    let readme = include_str!("../README.md");
    let mut lines = readme
        .lines()
        .skip_while(|line| *line != "## The imaging camera");
    assert_eq!(lines.next(), Some("## The imaging camera"));
    let section = lines
        .take_while(|line| !line.starts_with("## "))
        .collect::<Vec<_>>()
        .join(" ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    for sentence in [
        "A settings change sends the vectors for the settings it names (binning, region of interest, gain and offset, cooler, and, while the cooler is on, set temperature, in that order), each once the camera has answered the one before, and answers the settings the camera then reports.",
        "The camera's answer to a vector is that property's last message once it has sent none for 0.5 s, or when 5 s have passed since the vector: a device program may first echo the vector with the state from before it, or re-send a property it changed on the way (a ZWO camera re-sends the region of interest when the binning changes), and it sends its verdict last.",
        "A camera that sends none within those 5 s fails the change with `the camera did not answer <property> within 5 s`, and one whose answer is `Alert` with `the camera refused <property>: <message>`.",
    ] {
        assert!(section.contains(sentence), "missing sentence: {sentence}");
    }
}

/// US1-S7: the ASI rounding at binning 3 and 4 affects the echo, but the
/// whole sensor is the last report in each put-back's verdict.
#[tokio::test(start_paused = true)]
async fn the_put_backs_at_binnings_3_and_4_answer_the_whole_sensor() {
    let tile = frame("Ok", None, TILE);
    let whole = frame("Ok", None, WHOLE);
    let script = colour()
        + &asi_binning(1, &whole)
        + &region(TILE, &format!("{tile}\n{tile}"))
        + &asi_binning(3, &frame("Ok", None, TILE_AT_3))
        + &region(
            WHOLE,
            &format!("{}\n{whole}", frame("Ok", None, WHOLE_AT_3)),
        )
        + &asi_binning(1, &frame("Ok", None, WHOLE_AT_3))
        + &region(TILE, &format!("{tile}\n{tile}"))
        + &asi_binning(4, &frame("Ok", None, TILE_AT_4))
        + &region(
            WHOLE,
            &format!("{}\n{whole}", frame("Ok", None, WHOLE_AT_4)),
        );
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(
        camera.apply(&edit(Some(3), WHOLE)).await,
        Ok(reported(90.0, 3, WHOLE))
    );
    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(
        camera.apply(&edit(Some(4), WHOLE)).await,
        Ok(reported(90.0, 4, WHOLE))
    );
    scripts.finish().await;
}

/// US1-S8: 500 ms for binning, then a full 5 s for the region, so the
/// deadline cannot be counted from the start of the whole settings change.
#[tokio::test(start_paused = true)]
async fn the_5_s_runs_from_each_vector_s_write() {
    let tile = frame("Ok", None, TILE);
    let mut script = colour() + &asi_binning(1, &frame("Ok", None, WHOLE)) + &region(TILE, &tile);
    for _ in 0..12 {
        script += &format!("@ send after 400\n{tile}\n");
    }
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    let before = Instant::now();
    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(before.elapsed(), Duration::from_millis(5500));
    scripts.finish().await;
}

/// US1-S9: a cooling camera's temperature reports do not hold the region's
/// quiet. Wait for the remaining reports to play before finishing the rig.
#[tokio::test(start_paused = true)]
async fn another_property_does_not_hold_the_quiet() {
    let mut script = colour() + &region(TILE, &frame("Ok", None, TILE));
    for _ in 0..12 {
        script += "@ send after 400\n";
        script += &set_number(
            COLOUR_DEVICE,
            "CCD_TEMPERATURE",
            "Ok",
            None,
            &[("CCD_TEMPERATURE_VALUE", 12.5)],
        );
        script += "\n";
    }
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    let before = Instant::now();
    assert_eq!(
        camera.apply(&edit(None, TILE)).await,
        Ok(reported(90.0, 1, TILE))
    );
    assert_eq!(before.elapsed(), Duration::from_millis(500));
    tokio::time::sleep(Duration::from_secs(5)).await;
    scripts.finish().await;
}

/// US2-S1: INDI carries the camera's words in a message attribute. A later
/// message with no words clears them, and a blank Alert attribute is none.
#[tokio::test(start_paused = true)]
async fn a_refusal_fails_with_the_camera_s_own_words() {
    let script = colour()
        + &asi_binning(1, &frame("Ok", None, WHOLE))
        + &region(
            TILE,
            &format!(
                "<message device=\"ZWO CCD ASI071MC Pro\" timestamp=\"2026-11-30T20:00:00\" \
                 message=\"[ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE).\"/>\n{}",
                frame("Alert", None, WHOLE)
            ),
        )
        + &region(
            TILE,
            &format!(
                "<message device=\"ZWO CCD ASI071MC Pro\" timestamp=\"2026-11-30T20:00:01\" \
                 message=\"\"/>\n{}",
                frame("Alert", Some(""), WHOLE)
            ),
        );
    let scripts = Scripts::new(vec![script]);
    let camera = camera(&scripts);
    camera.describe().await.unwrap();

    assert_eq!(
        camera.apply(&edit(Some(1), TILE)).await,
        Err(ImagingError::Failed(
            "the camera refused CCD_FRAME: [ERROR] Failed to set ROI (ASI_ERROR_INVALID_SIZE)."
                .to_string()
        ))
    );
    assert_eq!(
        camera.apply(&edit(None, TILE)).await,
        Err(ImagingError::Failed(
            "the camera refused CCD_FRAME: no reason given".to_string()
        ))
    );
    scripts.finish().await;
}
