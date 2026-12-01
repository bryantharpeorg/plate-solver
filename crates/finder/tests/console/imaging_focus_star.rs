//! 066 US1: linear drawn frames, with H(σ) = 2 sqrt(2 ln 2) σ as the
//! independent size oracle. Fixtures follow spec.md's row-major noise and
//! 5 × 5 sample integration; tolerances are stated at each scenario.

use finder::imaging::focus::star::{self, Measure, Plane, Star};

struct Gaussian {
    flux: f64,
    sigma: f64,
    x: f64,
    y: f64,
}

struct Glow {
    level: f64,
    radius: f64,
    x: f64,
    y: f64,
}

fn drawn(width: u32, height: u32, seed: u64, stars: &[Gaussian], glows: &[Glow]) -> Plane {
    let mut state = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1);
    let mut samples = Vec::with_capacity((width * height) as usize);
    for _ in 0..width * height {
        let mut noise = 0.0;
        for _ in 0..4 {
            state = state
                .wrapping_mul(6_364_136_223_846_793_005)
                .wrapping_add(1_442_695_040_888_963_407);
            noise += (state >> 33) as f64 / 2_147_483_648.0 - 0.5;
        }
        samples.push(400.0 + 20.8 * noise);
    }
    for star in stars {
        let reach = (6.0 * star.sigma).ceil() as i64 + 2;
        let (cx, cy) = (star.x.floor() as i64, star.y.floor() as i64);
        for row in (cy - reach).max(0)..=(cy + reach).min(i64::from(height) - 1) {
            for col in (cx - reach).max(0)..=(cx + reach).min(i64::from(width) - 1) {
                let mut light = 0.0;
                for b in 0..5 {
                    for a in 0..5 {
                        let dx = col as f64 + (f64::from(a) + 0.5) / 5.0 - star.x;
                        let dy = row as f64 + (f64::from(b) + 0.5) / 5.0 - star.y;
                        light += star.flux
                            * (-(dx * dx + dy * dy) / (2.0 * star.sigma.powi(2))).exp()
                            / (2.0 * std::f64::consts::PI * star.sigma.powi(2));
                    }
                }
                samples[row as usize * width as usize + col as usize] += light / 25.0;
            }
        }
    }
    for glow in glows {
        for row in 0..height {
            for col in 0..width {
                if (f64::from(col) + 0.5 - glow.x).hypot(f64::from(row) + 0.5 - glow.y)
                    < glow.radius
                {
                    samples[(row * width + col) as usize] += glow.level;
                }
            }
        }
    }
    let bytes: Vec<_> = samples
        .into_iter()
        .flat_map(|value| (value.round().clamp(0.0, 65_528.0) as u16).to_le_bytes())
        .collect();
    Plane::new(&bytes, width, height, 16, Some("RGGB"), 1)
}

fn one(seed: u64, flux: f64, sigma: f64, x: f64, y: f64) -> Plane {
    drawn(256, 256, seed, &[Gaussian { flux, sigma, x, y }], &[])
}

fn h(sigma: f64) -> f64 {
    2.0 * (2.0 * 2.0_f64.ln()).sqrt() * sigma
}

fn measured(star: Star) -> Measure {
    match star {
        Star::Measured(reading) => reading,
        Star::Lost { snr } => panic!("expected a measured star, lost with snr {snr}"),
    }
}

fn relative(actual: f64, expected: f64, tolerance: f64) {
    assert!(
        (actual - expected).abs() <= expected * tolerance,
        "{actual} versus {expected}, tolerance {} %",
        tolerance * 100.0
    );
}

fn centre(reading: &Measure, x: f64, y: f64, tolerance: f64) {
    assert!(
        (reading.x - x).hypot(reading.y - y) <= tolerance,
        "({}, {}) versus ({x}, {y}), tolerance {tolerance} px",
        reading.x,
        reading.y
    );
}

/// US1-S1: Gaussian H(σ), within 15, 10, 6, 6 and 6 %, and centres within 0.5 px.
#[test]
fn focused_and_soft_stars_are_measured_on_the_linear_samples() {
    for (sigma, x, y, tolerance) in [
        (1.5, 128.3, 127.6, 0.15),
        (2.0, 126.7, 129.1, 0.10),
        (2.5, 131.0, 124.5, 0.06),
        (4.0, 120.5, 133.2, 0.06),
        (8.0, 128.0, 128.0, 0.06),
    ] {
        let plane = one(7, 400_000.0, sigma, x, y);
        let reading = measured(star::measure_window(&plane, h(sigma)));
        relative(reading.px, h(sigma), tolerance);
        centre(&reading, x, y, 0.5);
        assert!(!reading.saturated);
    }
}

/// US1-S2: the largest Gaussian the window holds, H(36) ≈ 84.77, within 5 %.
#[test]
fn a_star_just_under_the_largest_size_is_measured() {
    let plane = one(11, 4_000_000.0, 36.0, 130.5, 125.5);
    assert!(h(36.0) < 256.0 / 3.0);
    let reading = measured(star::measure_window(&plane, h(36.0)));
    relative(reading.px, h(36.0), 0.05);
}

/// US1-S3: a displaced star keeps its size within 2 %, its centre within 0.5 px.
#[test]
fn the_window_follows_a_star_away_from_its_centre() {
    let first = one(3, 300_000.0, 2.5, 128.0, 128.0);
    let second = one(3, 300_000.0, 2.5, 188.0, 83.0);
    let first = measured(star::measure_window(&first, h(2.5)));
    let second = measured(star::measure_window(&second, h(2.5)));
    relative(second.px, first.px, 0.02);
    centre(&second, 188.0, 83.0, 0.5);
}

/// US1-S4: clipping is flagged; identical seeded noise without a star is lost.
#[test]
fn saturation_is_reported_and_a_blank_frame_is_lost() {
    let plane = one(5, 40_000_000.0, 2.0, 128.0, 128.0);
    assert!(measured(star::measure_window(&plane, h(2.0))).saturated);
    let blank = drawn(256, 256, 5, &[], &[]);
    assert!(matches!(
        star::measure_window(&blank, 10.0),
        Star::Lost { .. }
    ));
}

/// US1-S5: exact sensor windows, including the even-pixel far edge.
#[test]
fn windows_round_to_whole_units_and_reach_the_sensor_edge() {
    assert_eq!(star::WINDOW_PX, 256);
    assert_eq!(star::LARGEST_PX, 256.0 / 3.0);
    for (x, y, width, height, expected) in [
        (2472.5, 1442.3, 4944, 3284, (2368, 1344, 256, 256)),
        (20.0, 3280.0, 4944, 3284, (0, 3028, 256, 256)),
        (500.0, 300.0, 1236, 822, (384, 192, 256, 256)),
        (1230.0, 815.0, 1236, 822, (980, 566, 256, 256)),
    ] {
        assert_eq!(star::window(x, y, width, height), expected);
    }
}

/// US1-S6: H(3) within 6 %; differing prior sizes converge within 2 %.
#[test]
fn the_circle_converges_from_different_expected_sizes() {
    let plane = one(21, 600_000.0, 3.0, 140.2, 118.7);
    let reading = measured(star::measure_window(&plane, 15.0));
    relative(reading.px, h(3.0), 0.06);
    for expect in [8.0, 30.0] {
        let other = measured(star::measure_window(&plane, expect));
        relative(other.px, reading.px, 0.02);
    }
}

/// FR-002: a whole-frame place uses the local annulus and sensor coordinates.
/// The same Gaussian oracle and 6 % / 0.5 px bounds apply at binning one and two.
#[test]
fn a_whole_frame_place_uses_sensor_pixels_at_either_binning() {
    let plane = one(21, 600_000.0, 3.0, 140.2, 118.7);
    let reading = measured(star::measure_at(&plane, 140.2, 118.7, 20.0));
    relative(reading.px, h(3.0), 0.06);
    centre(&reading, 140.2, 118.7, 0.5);
    let mut binned = one(21, 600_000.0, 3.0, 140.2, 118.7);
    binned.cell_px = 4.0;
    let other = measured(star::measure_at(&binned, 280.4, 237.4, 40.0));
    relative(other.px, 2.0 * reading.px, 1e-12);
    centre(&other, 2.0 * reading.x, 2.0 * reading.y, 1e-12);
}
