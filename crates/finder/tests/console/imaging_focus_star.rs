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

fn candidate_centre(candidate: &star::Candidate, x: f64, y: f64, tolerance: f64) {
    assert!(
        (candidate.x - x).hypot(candidate.y - y) <= tolerance,
        "{candidate:?} versus ({x}, {y}), tolerance {tolerance} px"
    );
}

fn size(px: f64) -> Star {
    Star::Measured(Measure {
        px,
        x: 128.0,
        y: 128.0,
        flux: 400_000.0,
        snr: 100.0,
        saturated: false,
    })
}

/// US2-S1: prefer the brightest middle star, then other followable stars.
/// Gaussian H(2.5) within 8 %, centres within 1 px; clipping and edge flags exact.
#[test]
fn the_whole_frame_pick_prefers_the_middle_and_rejects_saturation_and_edges() {
    let stars: Vec<_> = [
        (200_000.0, 2.5, 600.0, 300.0),
        (400_000.0, 2.5, 700.0, 450.0),
        (2_000_000.0, 2.5, 150.0, 150.0),
        (900_000.0, 2.5, 4.0, 600.0),
        (1_500_000.0, 2.5, 1180.0, 400.0),
        (60_000_000.0, 2.0, 560.0, 420.0),
    ]
    .into_iter()
    .map(|(flux, sigma, x, y)| Gaussian { flux, sigma, x, y })
    .collect();
    let plane = drawn(1200, 800, 9, &stars, &[]);
    let candidates = star::candidates(&plane);
    assert!(candidates.len() >= 3, "{candidates:?}");
    candidate_centre(&candidates[0], 700.0, 450.0, 1.0);
    candidate_centre(&candidates[1], 600.0, 300.0, 1.0);
    candidate_centre(&candidates[2], 150.0, 150.0, 1.0);
    assert!(candidates[0].middle && candidates[1].middle);
    assert!(!candidates[2].middle);
    assert!(candidates[3..].iter().all(|c| c.saturated || c.edge));
    let picked = star::pick(&plane).expect("a compact unsaturated middle star");
    candidate_centre(&picked, 700.0, 450.0, 1.0);
    relative(picked.px, h(2.5), 0.08);
    assert!(!picked.saturated && !picked.edge);
}

/// US2-S2: H(40) is over 85.33 px and cannot be followed; H(28) is under it.
/// Gaussian H(28) within 8 %, centres within 2 px; a blank frame has no pick.
#[test]
fn a_star_too_large_for_the_window_is_measured_but_never_picked() {
    let frame = |sigma| {
        drawn(
            1200,
            800,
            13,
            &[Gaussian {
                flux: 4_000_000.0,
                sigma,
                x: 600.0,
                y: 400.0,
            }],
            &[],
        )
    };
    let large = frame(40.0);
    let candidates = star::candidates(&large);
    let candidate = candidates
        .iter()
        .find(|c| (c.x - 600.0).hypot(c.y - 400.0) <= 2.0)
        .expect("the oversized star is still a candidate");
    assert!(candidate.px > 256.0 / 3.0, "{candidate:?}");
    assert!(star::pick(&large).is_none());
    let smaller = frame(28.0);
    let candidates = star::candidates(&smaller);
    assert!(!candidates.is_empty());
    let picked = star::pick(&smaller).expect("H(28) fits three times in the window");
    candidate_centre(&picked, 600.0, 400.0, 2.0);
    relative(picked.px, h(28.0), 0.08);
    let blank = drawn(800, 600, 17, &[], &[]);
    assert!(star::candidates(&blank).is_empty());
    assert!(star::pick(&blank).is_none());
}

/// US2-S3: the hand-worked medians of the last five measured sizes are exact.
/// A loss adds a history gap, retaining the median and the five sizes held.
#[test]
fn the_shown_size_is_the_middle_of_five_and_survives_a_lost_frame() {
    let mut running = star::Running::new();
    assert_eq!(running.median(), None);
    assert_eq!(running.best(), None);
    assert_eq!(running.held(), 0);
    assert_eq!(running.frames(), 0);
    assert!(running.history().is_empty());
    assert!(!running.passed() && !running.found());
    for (px, shown) in [
        (20.0, 20.0),
        (18.0, 19.0),
        (30.0, 20.0),
        (16.0, 19.0),
        (15.0, 18.0),
        (14.0, 16.0),
    ] {
        assert_eq!(running.push(&size(px)), Some(shown));
        assert_eq!(running.median(), Some(shown));
    }
    assert_eq!(running.push(&Star::Lost { snr: 0.0 }), Some(16.0));
    assert_eq!(running.median(), Some(16.0));
    assert_eq!(
        running.history(),
        [
            Some(20.0),
            Some(19.0),
            Some(20.0),
            Some(19.0),
            Some(18.0),
            Some(16.0),
            None
        ]
    );
    assert_eq!(running.best(), Some(16.0));
    assert_eq!(running.held(), 5);
    assert!(!running.passed());
    assert_eq!(running.frames(), 7);

    // FR-007: the old minimum expires after 600 shown sizes; history holds
    // the last 120 frames, including losses, independently of that minimum.
    for _ in 0..610 {
        running.push(&size(24.0));
    }
    assert_eq!(running.best(), Some(24.0));
    assert_eq!(running.history(), vec![Some(24.0); 120]);
    for _ in 0..125 {
        assert_eq!(running.push(&Star::Lost { snr: 0.0 }), Some(24.0));
    }
    assert_eq!(running.history(), vec![None; 120]);
    assert_eq!(running.best(), Some(24.0));
    assert_eq!(running.held(), 5);
    assert_eq!(running.frames(), 742);
}

/// US2-S4: 033 FR-018 needs far, near, far and latest near, against best 16.
/// All sizes and frame counts below are the scenario's exact scripted oracle.
#[test]
fn finding_focus_requires_a_rise_on_both_sides() {
    let mut running = star::Running::new();
    for _ in 0..5 {
        running.push(&size(16.0));
    }
    running.push(&Star::Lost { snr: 0.0 });
    for _ in 0..3 {
        running.push(&size(20.0));
    }
    assert_eq!(running.median(), Some(20.0));
    assert!(running.passed());
    assert!(!running.found());
    for _ in 0..3 {
        running.push(&size(16.0));
    }
    assert_eq!(running.median(), Some(16.0));
    assert!(
        !running.found(),
        "one rise alone is not a pass through focus"
    );
    for _ in 0..3 {
        running.push(&size(20.0));
    }
    assert!(running.passed());
    assert!(
        !running.found(),
        "the latest shown size must be near the best"
    );
    for _ in 0..3 {
        running.push(&size(16.0));
    }
    assert!(running.found());
    assert!(!running.passed());
    assert_eq!(running.best(), Some(16.0));
    assert_eq!(running.frames(), 18);
}

/// US2-S5: a uniform disk's half-flux diameter is sqrt(2) × radius = 70.7 px.
/// It fits under 85.33 px and is brighter, but the compact star is picked (1 px).
#[test]
fn a_bright_glow_does_not_take_the_focus_stars_place() {
    let plane = drawn(
        1200,
        800,
        9,
        &[Gaussian {
            flux: 400_000.0,
            sigma: 2.5,
            x: 600.0,
            y: 580.0,
        }],
        &[Glow {
            level: 80.0,
            radius: 50.0,
            x: 600.0,
            y: 400.0,
        }],
    );
    let picked = star::pick(&plane).expect("the compact star, rather than the glow");
    candidate_centre(&picked, 600.0, 580.0, 1.0);
}

/// US4-S1: US2-S1's drawn stars and ordering are the oracle (1 px).
/// Skip every previous place by over 256 px, falling back when all are near.
#[test]
fn another_pick_skips_previous_stars_until_all_candidates_have_been_tried() {
    let stars: Vec<_> = [
        (200_000.0, 2.5, 600.0, 300.0),
        (400_000.0, 2.5, 700.0, 450.0),
        (2_000_000.0, 2.5, 150.0, 150.0),
        (900_000.0, 2.5, 4.0, 600.0),
        (1_500_000.0, 2.5, 1180.0, 400.0),
        (60_000_000.0, 2.0, 560.0, 420.0),
    ]
    .into_iter()
    .map(|(flux, sigma, x, y)| Gaussian { flux, sigma, x, y })
    .collect();
    let plane = drawn(1200, 800, 9, &stars, &[]);
    let other = star::pick_other(&plane, &[(700.0, 450.0)]).expect("another followable star");
    candidate_centre(&other, 150.0, 150.0, 1.0);
    let again = star::pick_other(&plane, &[(700.0, 450.0), (600.0, 300.0), (150.0, 150.0)])
        .expect("the first followable star when all are near");
    candidate_centre(&again, 700.0, 450.0, 1.0);
    assert!(star::pick_other(&drawn(800, 600, 17, &[], &[]), &[]).is_none());
}
