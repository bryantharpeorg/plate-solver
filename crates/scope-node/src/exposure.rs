//! Automatic exposure and gain control.
use crate::{CameraInfo, Settings};

/// 192 of 255: a frame whose background is this or more is washed out.
pub const WASHED_OUT: u8 = 192;
/// 128 of 255: at this background or more, automatic control raises nothing.
pub const BRIGHT: u8 = 128;
/// 32 of 255: over this background, a raise is at most `SLOW_STEP` a frame.
pub const DIM: u8 = 32;
/// The most one frame may raise a control by while the background is over `DIM`.
pub const SLOW_STEP: f64 = 1.1;

/// The median of the samples: the least value at or under which at least half lie.
/// An empty slice has background zero.
pub fn background(pixels: &[u8]) -> u8 {
    let mut histogram = [0_usize; 256];
    for &pixel in pixels {
        histogram[usize::from(pixel)] += 1;
    }
    let halfway = pixels.len().div_ceil(2);
    let mut count = 0;
    for (value, samples) in histogram.into_iter().enumerate() {
        count += samples;
        if count >= halfway {
            return value as u8;
        }
    }
    0
}

/// One frame as automatic control reads it.
pub struct Reading {
    /// The exposure the frame was taken at, in milliseconds.
    pub exposure_ms: f64,
    /// The gain the frame was taken at.
    pub gain: f64,
    /// The number of stars detected in the frame.
    pub stars: usize,
    /// The median of the frame's 8-bit samples.
    pub background: u8,
}

pub struct Controller {
    exposure_min: f64,
    exposure_max: f64,
    gain_min: f64,
    gain_max: f64,
}
impl Controller {
    /// The exposure cap also respects the requested frame interval.
    pub fn new(info: &CameraInfo, frame_interval_ms: f64) -> Self {
        Self {
            exposure_min: info.exposure_min_ms,
            exposure_max: info
                .exposure_max_ms
                .min(frame_interval_ms)
                .max(info.exposure_min_ms),
            gain_min: info.gain_min,
            gain_max: info.gain_max,
        }
    }
    pub fn next(&self, exposure: f64, gain: f64, stars: usize, settings: &Settings) -> (f64, f64) {
        let mut e = settings.exposure_ms.unwrap_or(exposure);
        let mut g = settings.gain.unwrap_or(gain);
        if (25..=40).contains(&stars) {
            return (e, g);
        }
        let step = (30.0 / stars.max(1) as f64).powf(0.7).clamp(0.25, 4.0);
        if stars < 25 {
            if settings.exposure_ms.is_none() && e < self.exposure_max {
                e = (e * step).clamp(self.exposure_min, self.exposure_max);
            } else if settings.gain.is_none() {
                g = (g * step).clamp(self.gain_min, self.gain_max);
            }
        } else if settings.gain.is_none() && g > self.gain_min {
            g = (g * step).clamp(self.gain_min, self.gain_max);
        } else if settings.exposure_ms.is_none() {
            e = (e * step).clamp(self.exposure_min, self.exposure_max);
        }
        (e, g)
    }

    /// Today's step, guarded by the frame's background (FR-002 to FR-004).
    pub fn next_guarded(&self, reading: &Reading, settings: &Settings) -> (f64, f64) {
        let e0 = settings.exposure_ms.unwrap_or(reading.exposure_ms);
        let g0 = settings.gain.unwrap_or(reading.gain);
        if reading.background >= WASHED_OUT {
            if settings.gain.is_none() && g0 > self.gain_min {
                return (e0, (g0 / 2.0).max(self.gain_min));
            }
            if settings.exposure_ms.is_none() && e0 > self.exposure_min {
                return ((e0 / 2.0).max(self.exposure_min), g0);
            }
            return (e0, g0);
        }

        let (e1, g1) = self.next(reading.exposure_ms, reading.gain, reading.stars, settings);
        let guard = |start: f64, next: f64| {
            if next <= start {
                next
            } else if reading.background >= BRIGHT {
                start
            } else if reading.background > DIM {
                next.min(start * SLOW_STEP)
            } else {
                next
            }
        };
        (guard(e0, e1), guard(g0, g1))
    }
}

/// The journal line for a washed-out frame that moved a control (FR-005), else `None`.
pub fn washed_line(reading: &Reading, answer: (f64, f64)) -> Option<String> {
    if reading.background < WASHED_OUT {
        return None;
    }
    let tenth = |value: f64| (value * 10.0).round() / 10.0;
    if answer.1 < reading.gain {
        Some(format!(
            "finder camera washed out: gain {} -> {}",
            tenth(reading.gain),
            tenth(answer.1)
        ))
    } else if answer.0 < reading.exposure_ms {
        Some(format!(
            "finder camera washed out: exposure {} ms -> {} ms",
            tenth(reading.exposure_ms),
            tenth(answer.0)
        ))
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{CameraInfo, Settings};

    fn info() -> CameraInfo {
        CameraInfo {
            exposure_min_ms: 1.0,
            exposure_max_ms: 2000.0,
            gain_min: 1.0,
            gain_max: 16.0,
            ..CameraInfo::default()
        }
    }

    #[test]
    fn proportional_step_is_clamped_to_four_in_each_direction() {
        let c = Controller::new(&info(), 500.0);
        assert_eq!(c.next(20.0, 1.0, 0, &Settings::default()), (80.0, 1.0));
        assert_eq!(
            c.next(400.0, 1.0, 10000, &Settings::default()),
            (100.0, 1.0)
        );
        let expected = 100.0 * (30.0_f64 / 20.0).powf(0.7);
        assert!((c.next(100.0, 1.0, 20, &Settings::default()).0 - expected).abs() < 1e-10);
    }

    #[test]
    fn target_band_holds_and_gain_waits_for_exposure_cap() {
        let c = Controller::new(&info(), 500.0);
        for n in 25..=40 {
            assert_eq!(c.next(200.0, 3.0, n, &Settings::default()), (200.0, 3.0));
        }
        assert_eq!(c.next(100.0, 1.0, 1, &Settings::default()), (400.0, 1.0));
        let (e, g) = c.next(500.0, 1.0, 5, &Settings::default());
        assert_eq!(e, 500.0);
        assert!(g > 1.0 && g <= 4.0);
        let (e, g) = c.next(500.0, 4.0, 10000, &Settings::default());
        assert_eq!((e, g), (500.0, 1.0)); // Gain falls before exposure.
        assert_eq!(c.next(200.0, 16.0, 0, &Settings::default()).1, 16.0);
        assert_eq!(c.next(1.0, 1.0, 10000, &Settings::default()), (1.0, 1.0));
    }

    #[test]
    fn fixed_settings_are_never_moved() {
        let c = Controller::new(&info(), 500.0);
        for n in [0, 5, 30, 200] {
            let fixed = Settings {
                exposure_ms: Some(200.0),
                gain: Some(4.0),
                ..Settings::default()
            };
            assert_eq!(c.next(200.0, 4.0, n, &fixed), (200.0, 4.0));
            let exposure_fixed = Settings {
                gain: None,
                ..fixed.clone()
            };
            assert_eq!(c.next(200.0, 4.0, n, &exposure_fixed).0, 200.0);
            let gain_fixed = Settings {
                exposure_ms: None,
                ..fixed
            };
            assert_eq!(c.next(200.0, 4.0, n, &gain_fixed).1, 4.0);
        }
        let fixed = Settings {
            exposure_ms: Some(200.0),
            ..Settings::default()
        };
        assert!(c.next(200.0, 1.0, 5, &fixed).1 > 1.0);
    }
}
