//! US1-S1–S12. Oracles: the specification's literal control steps and thresholds,
//! the fake finder camera's samples, and the README's promised words.
//! Exposures, discrete steps, medians and text are exact; fractional gains use 1e-9.

use scope_link::{memory, proto, BearerToken};
use scope_node::{
    camera::{check_range, FrameFuture},
    clock::NodeClock,
    exposure::{background, washed_line, Controller, Reading},
    service::{NodeControls, NodeService},
    Camera, CameraInfo, GrayFrame, RangeError, Settings,
};
use std::{sync::Arc, time::Duration};
use tokio::{task::JoinHandle, time};

fn info() -> CameraInfo {
    CameraInfo {
        width: 64,
        height: 48,
        exposure_min_ms: 1.0,
        exposure_max_ms: 1000.0,
        gain_min: 1.0,
        gain_max: 100.0,
        ..CameraInfo::default()
    }
}

fn controller() -> Controller {
    Controller::new(&info(), 1000.0)
}

fn reading(gain: f64, stars: usize, background: u8) -> Reading {
    Reading {
        exposure_ms: 1000.0,
        gain,
        stars,
        background,
    }
}

fn close_gain(answer: (f64, f64), exposure: f64, gain: f64) {
    assert_eq!(answer.0, exposure);
    assert!((answer.1 - gain).abs() < 1e-9, "{answer:?}, gain {gain}");
}

#[test]
fn s1_white_frame_halves_automatic_gain() {
    assert_eq!(
        controller().next_guarded(&reading(100.0, 0, 255), &Settings::default()),
        (1000.0, 50.0)
    );
}

#[test]
fn s2_field_night_background_slows_the_climb_and_keeps_the_old_step() {
    let c = controller();
    let frame = reading(50.0, 0, 41);
    close_gain(c.next_guarded(&frame, &Settings::default()), 1000.0, 55.0);
    assert_eq!(
        c.next(
            frame.exposure_ms,
            frame.gain,
            frame.stars,
            &Settings::default()
        ),
        (1000.0, 100.0)
    );
}

#[test]
fn s3_background_boundaries_apply_to_each_frame_without_memory() {
    let c = controller();
    for (level, expected) in [
        (32, 100.0),
        (33, 27.5),
        (127, 27.5),
        (128, 25.0),
        (191, 25.0),
        (192, 12.5),
    ] {
        close_gain(
            c.next_guarded(&reading(25.0, 0, level), &Settings::default()),
            1000.0,
            expected,
        );
    }
    // FR-003 guards an exposure raise in exactly the same way as a gain raise.
    // Revisit dark frames after bright ones: the rule has no remembered state.
    for (level, expected) in [(191, 100.0), (128, 100.0), (33, 110.0), (32, 400.0)] {
        let frame = Reading {
            exposure_ms: 100.0,
            ..reading(25.0, 0, level)
        };
        let answer = c.next_guarded(&frame, &Settings::default());
        assert!((answer.0 - expected).abs() < 1e-9);
        assert_eq!(answer.1, 25.0);
    }
}

#[test]
fn s4_fixed_gain_makes_washout_halve_the_automatic_exposure() {
    let settings = Settings {
        gain: Some(100.0),
        ..Settings::default()
    };
    assert_eq!(
        controller().next_guarded(&reading(100.0, 0, 255), &settings),
        (500.0, 100.0)
    );
}

#[test]
fn s5_fixed_controls_win_even_when_the_frame_used_different_values() {
    let c = controller();
    let settings = Settings {
        exposure_ms: Some(1000.0),
        gain: Some(100.0),
        ..Settings::default()
    };
    for level in [41, 150, 255] {
        assert_eq!(
            c.next_guarded(&reading(50.0, 0, level), &settings),
            (1000.0, 100.0)
        );
        let frame = Reading {
            exposure_ms: 500.0,
            ..reading(50.0, 0, level)
        };
        assert_eq!(c.next_guarded(&frame, &settings), (1000.0, 100.0));
    }
    let exposure_fixed = Settings {
        gain: None,
        ..settings
    };
    assert_eq!(
        c.next_guarded(&reading(100.0, 0, 255), &exposure_fixed),
        (1000.0, 50.0)
    );
}

#[test]
fn s6_gain_at_the_camera_minimum_makes_exposure_back_off() {
    let c = controller();
    assert_eq!(
        c.next_guarded(&reading(1.0, 0, 255), &Settings::default()),
        (500.0, 1.0)
    );
    // Halving must stop at the camera's least, for either control.
    assert_eq!(
        c.next_guarded(&reading(1.5, 0, 255), &Settings::default()),
        (1000.0, 1.0)
    );
    for exposure in [1.0, 1.5] {
        let frame = Reading {
            exposure_ms: exposure,
            ..reading(1.0, 0, 255)
        };
        assert_eq!(c.next_guarded(&frame, &Settings::default()), (1.0, 1.0));
    }
}

#[test]
fn s7_washout_backs_off_even_inside_the_target_star_band() {
    assert_eq!(
        controller().next_guarded(&reading(40.0, 30, 200), &Settings::default()),
        (1000.0, 20.0)
    );
}

#[test]
fn s8_bright_background_never_holds_a_decrease() {
    let c = controller();
    let expected = 50.0 * 0.5_f64.powf(0.7);
    for level in [100, 150] {
        close_gain(
            c.next_guarded(&reading(50.0, 60, level), &Settings::default()),
            1000.0,
            expected,
        );
        // With gain at its least, the same star-count step lowers exposure.
        let answer = c.next_guarded(&reading(1.0, 60, level), &Settings::default());
        assert!((answer.0 - 1000.0 * 0.5_f64.powf(0.7)).abs() < 1e-9);
        assert_eq!(answer.1, 1.0);
    }
}

#[test]
fn s9_background_is_the_lower_median_including_saturated_samples() {
    for (low_samples, expected) in [(1844, 10), (1536, 10), (1535, 255)] {
        let mut pixels = vec![255; 64 * 48];
        pixels[..low_samples].fill(10);
        assert_eq!(background(&pixels), expected);
    }
    assert_eq!(background(&[255, 10, 32]), 32);
    assert_eq!(background(&[0; 64 * 48]), 0);
}

struct Clock(time::Instant);
impl NodeClock for Clock {
    fn now(&self) -> f64 {
        self.0.elapsed().as_secs_f64()
    }
}

struct FakeFinderCamera {
    clock: Arc<dyn NodeClock>,
    samples: Vec<u8>,
    taken: usize,
    exposure_ms: f64,
    gain: f64,
}
impl Camera for FakeFinderCamera {
    fn info(&self) -> CameraInfo {
        info()
    }

    fn apply(&mut self, settings: &Settings) -> Result<(), RangeError> {
        check_range(&self.info(), settings)?;
        self.exposure_ms = settings.exposure_ms.unwrap_or(1000.0);
        self.gain = settings.gain.unwrap_or(100.0);
        Ok(())
    }

    fn next_frame(&mut self) -> FrameFuture<'_> {
        Box::pin(async move {
            let start_s = self.clock.now();
            time::sleep(Duration::from_secs(1)).await;
            let sample = self.samples[self.taken.min(self.samples.len() - 1)];
            self.taken += 1;
            Ok(GrayFrame {
                pixels: vec![sample; 64 * 48],
                width: 64,
                height: 48,
                start_s,
                end_s: self.clock.now(),
                exposure_ms: self.exposure_ms,
                gain: self.gain,
            })
        })
    }
}

struct Rig {
    frames: tonic::Streaming<proto::StarFrame>,
    server: JoinHandle<()>,
}
impl Drop for Rig {
    fn drop(&mut self) {
        self.server.abort();
    }
}
impl Rig {
    async fn new(samples: Vec<u8>) -> Self {
        let clock: Arc<dyn NodeClock> = Arc::new(Clock(time::Instant::now()));
        let camera = FakeFinderCamera {
            clock: clock.clone(),
            samples,
            taken: 0,
            exposure_ms: 1000.0,
            gain: 100.0,
        };
        let controls = NodeControls::default();
        controls.set_frame_interval(Duration::from_secs(1));
        controls.stop_frames();
        let service = NodeService::with_controls(
            camera,
            clock,
            "test-token",
            Settings::default(),
            controls.clone(),
        )
        .unwrap();
        let routes = service.routes();
        let (connect, io) = memory::channel_pair();
        let server = tokio::spawn(async move {
            memory::serve_routes_on(io, routes).await.unwrap();
        });
        let frames = proto::scope_node_client::ScopeNodeClient::with_interceptor(
            connect.await.unwrap(),
            BearerToken::new("test-token").unwrap(),
        )
        .frames(proto::FramesRequest {})
        .await
        .unwrap()
        .into_inner();
        controls.start_frames();
        Self { frames, server }
    }

    async fn frame(&mut self) -> proto::StarFrame {
        time::timeout(Duration::from_secs(10), self.frames.message())
            .await
            .expect("star frame within 10 s of paused time")
            .unwrap()
            .unwrap()
    }
}

#[tokio::test(start_paused = true)]
async fn s10_node_uses_each_frames_background_to_set_the_next_controls() {
    let mut rig = Rig::new(vec![255, 255, 41]).await;
    let mut previous_end = None;
    for (index, gain) in [100.0, 50.0, 25.0, 27.5].into_iter().enumerate() {
        let frame = rig.frame().await;
        assert_eq!(frame.id, index as u64 + 1);
        close_gain((frame.exposure_ms, frame.gain), 1000.0, gain);
        assert!(frame.centroids.is_empty());
        if let Some(end) = previous_end {
            assert_eq!(frame.end_s - end, 1.0);
        }
        previous_end = Some(frame.end_s);
    }
}

#[test]
fn s11_journal_only_reports_washed_out_frames_that_lower_a_control() {
    let frame = reading(100.0, 0, 255);
    assert_eq!(
        washed_line(&frame, (1000.0, 50.0)).as_deref(),
        Some("finder camera washed out: gain 100 -> 50")
    );
    assert_eq!(washed_line(&frame, (1000.0, 100.0)), None);
    assert_eq!(
        washed_line(&reading(1.0, 0, 255), (500.0, 1.0)).as_deref(),
        Some("finder camera washed out: exposure 1000 ms -> 500 ms")
    );
    assert_eq!(washed_line(&reading(100.0, 0, 191), (1000.0, 100.0)), None);
    assert_eq!(washed_line(&reading(100.0, 0, 191), (500.0, 50.0)), None);
    assert_eq!(
        washed_line(&reading(25.12, 0, 192), (1000.0, 12.56)).as_deref(),
        Some("finder camera washed out: gain 25.1 -> 12.6")
    );
    let frame = Reading {
        exposure_ms: 25.12,
        ..reading(1.0, 0, 255)
    };
    assert_eq!(
        washed_line(&frame, (12.56, 1.0)).as_deref(),
        Some("finder camera washed out: exposure 25.1 ms -> 12.6 ms")
    );
}

#[test]
fn s12_readme_explains_washout_and_distinguishes_saturated_pixel_counting() {
    let readme = include_str!("../README.md");
    for text in [
        "A frame whose median sample is 192 or more is washed out",
        "raises neither control while the median is 128 or more",
        "by at most 1.1 times a frame while the median is over 32",
        "finder camera washed out: gain 100 -> 50",
        "which counts saturated pixels",
    ] {
        assert!(readme.contains(text), "README is missing {text:?}");
    }
}
