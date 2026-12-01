//! US2: FR-004's worked bytes are exact oracles, independent of the display code.
//! The scene camera's fixed samples locate the only peaks; JPEG block means allow
//! ten counts for compression, while PNG and direct tone bytes are exact.

use std::{fs, sync::Arc};

use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
};
use finder::imaging::{
    preview::Rgb,
    stack::{
        display::{self, Plane, Reduced},
        Colour,
    },
};
use scope_node::{
    clock::NodeClock,
    imaging::{
        synthetic::SyntheticImagingCamera, Exposure, ImagingCamera, ImagingFrame, ImagingFuture,
        ImagingInfo, ImagingSettings, ImagingStatus,
    },
};
use serde_json::{json, Value};
use simulator::VirtualClock;
use tower::ServiceExt;

use crate::{
    stack_loop::{stand_in_rig, wait_stack, Rig, ScriptedSolver},
    support::live as support,
};

const FLAT: [Plane; 3] = [Plane {
    a: 0.0,
    b: 0.0,
    c: 0.0,
}; 3];

fn reduced(value: impl Fn(u32, u32) -> [f32; 3]) -> Reduced {
    let mut colour = Colour::new(64, 48);
    for y in 0..48 {
        for x in 0..64 {
            for (channel, sample) in value(x, y).into_iter().enumerate() {
                colour.set(channel, x, y, sample);
            }
        }
    }
    Reduced {
        colour,
        covered: vec![true; 64 * 48],
    }
}

fn grey(points: &[(u32, u32, f32)]) -> Reduced {
    reduced(|x, y| {
        [points
            .iter()
            .find(|&&(px, py, _)| (px, py) == (x, y))
            .map(|&(_, _, sample)| sample)
            .unwrap_or(if y * 64 + x < 100 { 500.0 } else { 0.0 }); 3]
    })
}

fn at(picture: &Rgb, x: u32, y: u32) -> [u8; 3] {
    let i = ((y * picture.width + x) * 3) as usize;
    picture.pixels[i..i + 3].try_into().unwrap()
}

/// US2-S1: span 500, top 20000; the slope-matched rise gives 220.69,
/// 196.67, 233.32, 241.95, 245.31 and 255 before rounding.
#[test]
fn shoulder_keeps_faint_bytes_and_rolls_the_bright_values() {
    let picture = grey(&[
        (10, 40, 250.0),
        (20, 40, 1500.0),
        (30, 40, 4000.0),
        (40, 40, 6000.0),
        (50, 40, 20000.0),
    ]);
    let toned = display::tone_rolled(&picture, &FLAT, [1.0; 3], 10.0);
    for (x, y, expected) in [
        (0, 0, 221),
        (10, 40, 197),
        (20, 40, 233),
        (30, 40, 242),
        (40, 40, 245),
        (50, 40, 255),
        (60, 40, 0),
    ] {
        assert_eq!(at(&toned, x, y), [expected; 3], "at ({x}, {y})");
    }
}

/// US2-S2: nothing exceeds span 500, so even 400 above the shoulder
/// keeps today's round(255 asinh(8)/asinh(10)) = 236, rather than 238.
#[test]
fn no_value_above_white_keeps_the_original_tone() {
    let picture = grey(&[(10, 40, 250.0), (20, 40, 400.0)]);
    let toned = display::tone_rolled(&picture, &FLAT, [1.0; 3], 10.0);
    for (x, y, expected) in [(0, 0, 255), (10, 40, 197), (20, 40, 236), (60, 40, 0)] {
        assert_eq!(at(&toned, x, y), [expected; 3], "at ({x}, {y})");
    }
    assert_eq!(toned, display::tone(&picture, &FLAT, [1.0; 3], 10.0));
}

/// US2-S3: four peaks and eight saddles, from the specified core scene.
/// FR-004 gives 255, 221.98 and 163.20; today's curve clips the saddles.
#[test]
fn four_stars_stay_apart_in_the_nebula() {
    let stars = [(30, 20), (33, 20), (30, 23), (33, 23)];
    let saddles = [
        (31, 20),
        (32, 20),
        (31, 23),
        (32, 23),
        (30, 21),
        (30, 22),
        (33, 21),
        (33, 22),
    ];
    let picture = reduced(|x, y| {
        [if stars.contains(&(x, y)) {
            30000.0
        } else if saddles.contains(&(x, y)) {
            1200.0
        } else if (22..42).contains(&x) && (12..32).contains(&y) {
            400.0
        } else {
            0.0
        }; 3]
    });
    let rolled = display::tone_rolled(&picture, &FLAT, [1.0; 3], 10.0);
    let today = display::tone(&picture, &FLAT, [1.0; 3], 10.0);
    for (points, expected) in [(&stars[..], 255), (&saddles[..], 222)] {
        for &(x, y) in points {
            assert_eq!(at(&rolled, x, y), [expected; 3], "at ({x}, {y})");
            assert_eq!(at(&today, x, y), [255; 3], "at ({x}, {y})");
        }
    }
    assert_eq!(at(&rolled, 31, 21), [163; 3]);
}

/// US2-S5: the README's display promise and saved picture use the owner's words.
#[test]
fn readme_explains_the_shoulder_and_saved_picture() {
    let readme = include_str!("../../README.md")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ");
    assert!(readme.contains("A pixel whose brightest channel passes half of that span reaches the top of the range only at the stack's brightest value, keeping its colour, so star cores and a bright nebula's core are not clipped to white; every other pixel is as the `asinh` curve alone makes it."));
    assert!(readme.contains("its brightest values kept as the page's are."));
}

fn colour_picture(bright: [f32; 3]) -> Reduced {
    reduced(|x, y| {
        if (x, y) == (20, 40) {
            bright
        } else if y * 64 + x < 100 {
            [600.0; 3]
        } else {
            [0.0; 3]
        }
    })
}

/// US2-S7: shared span 1200 and top 8000 after gains; gamma about 92.
/// FR-004 gives 175.04, 226.95 and 218.89 before rounding.
#[test]
fn brightest_channel_sets_the_rise_and_keeps_colour() {
    let picture = colour_picture([8000.0, 4000.0, 2000.0]);
    let toned = display::tone_rolled(&picture, &FLAT, [1.0, 1.0, 2.0], 10.0);
    assert_eq!(at(&toned, 0, 0), [175, 175, 227]);
    assert_eq!(at(&toned, 20, 40), [255, 219, 219]);
    assert_eq!(at(&toned, 60, 40), [0; 3]);
}

/// US2-S8: blue's gain makes the top 8000, not the raw top 4000.
/// The same worked rise gives red 182.80 and green 218.89 at the peak.
#[test]
fn top_is_taken_after_the_gains() {
    let picture = colour_picture([2000.0, 4000.0, 4000.0]);
    let toned = display::tone_rolled(&picture, &FLAT, [1.0, 1.0, 2.0], 10.0);
    assert_eq!(at(&toned, 0, 0), [175, 175, 227]);
    assert_eq!(at(&toned, 20, 40), [183, 219, 255]);
    assert_eq!(at(&toned, 60, 40), [0; 3]);
}

struct NodeTime(VirtualClock);

impl NodeClock for NodeTime {
    fn now(&self) -> f64 {
        self.0.node_now()
    }
}

struct SceneCamera(SyntheticImagingCamera);

impl SceneCamera {
    fn new() -> Self {
        Self(SyntheticImagingCamera::new(Arc::new(NodeTime(
            VirtualClock::new(support::START),
        ))))
    }
}

impl ImagingCamera for SceneCamera {
    fn describe(&self) -> ImagingFuture<'_, ImagingInfo> {
        self.0.describe()
    }
    fn status(&self) -> ImagingFuture<'_, ImagingStatus> {
        self.0.status()
    }
    fn apply<'a>(&'a self, settings: &'a ImagingSettings) -> ImagingFuture<'a, ImagingSettings> {
        self.0.apply(settings)
    }
    fn expose<'a>(&'a self, exposure: &'a Exposure) -> ImagingFuture<'a, ImagingFrame> {
        Box::pin(async move {
            let mut frame = self.0.expose(exposure).await?;
            for (i, sample) in frame.samples.as_chunks_mut::<2>().0.iter_mut().enumerate() {
                let x = i as u32 % frame.width;
                let y = i as u32 / frame.width;
                let value: u16 = if (32..34).contains(&x) && (24..26).contains(&y) {
                    40000
                } else if (26..40).contains(&x) && (18..32).contains(&y) {
                    3000
                } else {
                    1000
                };
                sample.copy_from_slice(&value.to_le_bytes());
            }
            Ok(frame)
        })
    }
    fn abort(&self) -> ImagingFuture<'_, ()> {
        self.0.abort()
    }
}

async fn stopped_scene(name: &str) -> (Rig, image::RgbImage) {
    let rig = stand_in_rig(
        name,
        ScriptedSolver::new(),
        Some(Box::new(SceneCamera::new())),
    )
    .await;
    let (status, started) =
        support::request(&rig.app, "POST", "/api/imaging/stack", json!({})).await;
    assert_eq!(status, StatusCode::OK, "{started}");
    wait_stack(&rig, |v| v["stacked"].as_u64().unwrap() >= 2).await;
    let (status, ended) =
        support::request(&rig.app, "DELETE", "/api/imaging/stack", Value::Null).await;
    assert_eq!(status, StatusCode::OK, "{ended}");
    let id = ended["stack"]["id"].as_str().unwrap();
    let png = fs::read(rig.root.join("runs").join(id).join("stack.png")).unwrap();
    let picture = image::load_from_memory(&png).unwrap().to_rgb8();
    (rig, picture)
}

/// US2-S4: the fixed scene has one small star, rather than a clipped halo.
#[tokio::test(start_paused = true)]
async fn saved_picture_only_reaches_white_at_the_star() {
    let (_rig, picture) = stopped_scene("stack-picture-png").await;
    assert_eq!(picture.dimensions(), (64, 48));
    for channel in 0..3 {
        let white = picture
            .pixels()
            .filter(|pixel| pixel[channel] == 255)
            .count();
        assert!(
            (1..=4).contains(&white),
            "channel {channel}: {white} white pixels"
        );
    }
}

/// US2-S6: the live JPEG shares the saved PNG's rise at the star itself.
#[tokio::test(start_paused = true)]
async fn live_picture_uses_the_saved_pictures_curve() {
    let (rig, png) = stopped_scene("stack-picture-jpeg").await;
    let response = rig
        .app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/imaging/stack/preview.jpg")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
    let jpeg = image::load_from_memory(&bytes).unwrap().to_rgb8();
    assert_eq!(jpeg.dimensions(), png.dimensions());
    for channel in 0..3 {
        let mean = |picture: &image::RgbImage| {
            [(32, 24), (33, 24), (32, 25), (33, 25)]
                .into_iter()
                .map(|(x, y)| f64::from(picture.get_pixel(x, y)[channel]))
                .sum::<f64>()
                / 4.0
        };
        let (live, saved) = (mean(&jpeg), mean(&png));
        assert!(
            (live - saved).abs() <= 10.0,
            "channel {channel}: JPEG {live}, PNG {saved}"
        );
    }
}
