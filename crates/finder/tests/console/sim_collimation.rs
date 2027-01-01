//! The simulator's artificial star (collimate-on-one-star T3): the ring's
//! light lies where the formula puts it, a photo with the ring off is the one
//! the simulator always took, and the route refuses what R18 does not allow.
//! Oracle: the test's own copy of R19's formula.

use std::time::Duration;

use axum::{http::StatusCode, Router};
use finder::{samples::Samples, simulate::SimulationTransport, AppState};
use scope_node::imaging::{Exposure, ImagingCamera, ImagingFrame, ImagingSettings};
use serde_json::{json, Value};
use simulator::{CollimationRing, LightPath, SimImagingCamera, Simulator};

use crate::support::live as support;

const ROUTE: &str = "/api/sim/collimation";

async fn console() -> (Router, Simulator) {
    let state = AppState::shared(support::DB.clone(), Samples::default())
        .with_simulation(support::START, SimulationTransport::Memory)
        .await
        .unwrap()
        .with_live();
    let sim = state.simulator().expect("a simulated console");
    (finder::router(state), sim)
}

fn ring(values: [f64; 7]) -> Value {
    let [sx, sy, ax, ay, across, shade, shadow] = values;
    json!({"on": true, "star_x_mm": sx, "star_y_mm": sy, "axis_x_mm": ax, "axis_y_mm": ay,
           "across_mm": across, "shade": shade, "shadow_x": shadow})
}

async fn set(app: &Router, body: &Value) {
    let (status, answer) = support::request(app, "POST", ROUTE, body.clone()).await;
    assert_eq!(status, StatusCode::OK, "{answer}");
    assert_eq!(&answer, body);
}

async fn photo(camera: &SimImagingCamera) -> ImagingFrame {
    camera
        .apply(&ImagingSettings {
            gain: Some(0.0),
            ..ImagingSettings::default()
        })
        .await
        .unwrap();
    camera
        .expose(&Exposure {
            exposure_ms: 1000.0,
            purpose: "frame".into(),
        })
        .await
        .unwrap()
}

fn counts(frame: &ImagingFrame) -> Vec<f64> {
    frame
        .samples
        .as_chunks::<2>()
        .0
        .iter()
        .map(|pair| f64::from(u16::from_le_bytes(*pair)))
        .collect()
}

/// The light's middle and its spread about it, each in x and y.
struct Light {
    middle: (f64, f64),
    spread: (f64, f64),
}

fn moments(points: impl Iterator<Item = (f64, f64, f64)> + Clone) -> Light {
    let total: f64 = points.clone().map(|p| p.2).sum();
    let mean = |f: &dyn Fn(f64, f64) -> f64| {
        points.clone().map(|(x, y, w)| w * f(x, y)).sum::<f64>() / total
    };
    let middle = (mean(&|x, _| x), mean(&|_, y| y));
    let spread = (
        mean(&|x, _| (x - middle.0).powi(2)),
        mean(&|_, y| (y - middle.1).powi(2)),
    );
    Light { middle, spread }
}

/// The photo's light, in sensor pixels, above the background of its corner.
fn measured(frame: &ImagingFrame) -> Light {
    let counts = counts(frame);
    let (width, background) = (frame.width as usize, counts[0]);
    moments(counts.iter().enumerate().map(move |(index, count)| {
        (
            (index % width) as f64 + 0.5,
            (index / width) as f64 + 0.5,
            count - background,
        )
    }))
}

/// R19, written out here: where the ring's light lands, in sensor pixels.
fn expected(values: [f64; 7], frame: &ImagingFrame, pixel_mm: f64) -> Light {
    let [sx, sy, ax, ay, across, shade, shadow] = values;
    let f: f64 = 1800.0 / 406.0;
    let b = 1.0 / (16.0 * f * f);
    let (hx, hy) = (sx - ax, sy - ay);
    let (cx, cy) = (f64::from(frame.width) / 2.0, f64::from(frame.height) / 2.0);
    let n = 600;
    let mut points = Vec::new();
    for i in 0..n {
        for j in 0..n {
            let x = (f64::from(i) + 0.5) * 2.0 / f64::from(n) - 1.0;
            let y = (f64::from(j) + 0.5) * 2.0 / f64::from(n) - 1.0;
            if x * x + y * y > 1.0 || (x - shadow).hypot(y) <= 0.25 {
                continue;
            }
            let (c, d) = (x * x - y * y, 2.0 * x * y);
            let s = 2.0 * (x * x + y * y);
            let px = sx + across / 2.0 * x + b * (s * hx + c * hx + d * hy);
            let py = sy + across / 2.0 * y + b * (s * hy + d * hx - c * hy);
            points.push((cx + px / pixel_mm, cy + py / pixel_mm, 1.0 + shade * x));
        }
    }
    moments(points.iter().copied())
}

/// T3: with the ring on, its light's middle and width are where the formula
/// puts them, on both sides of focus, with coma, shade and a shifted shadow.
#[tokio::test(start_paused = true)]
async fn the_rings_light_lies_where_the_formula_puts_it() {
    let (app, sim) = console().await;
    let pixel_mm = sim.imaging_optics().pixel_um / 1000.0;
    let camera = SimImagingCamera::new(sim.clone()).with_noise(false);
    for values in [
        [0.0, 0.0, 0.0, 0.0, 1.2, 0.0, 0.0],
        [3.0, -2.0, -9.0, 6.0, 1.2, 0.0, 0.0],
        [3.0, -2.0, -9.0, 6.0, -1.2, 0.0, 0.0],
        [-4.0, 3.0, 2.0, -1.0, 2.0, 0.5, 0.1],
        [2.0, 1.0, 1.5, -1.0, -0.8, -0.3, -0.1],
    ] {
        set(&app, &ring(values)).await;
        let frame = photo(&camera).await;
        let (got, want) = (measured(&frame), expected(values, &frame, pixel_mm));
        let blur = (0.012 / pixel_mm).powi(2);
        for (got, want) in [(got.middle.0, want.middle.0), (got.middle.1, want.middle.1)] {
            assert!((got - want).abs() < 0.1, "{values:?}: middle {got}, {want}");
        }
        for (got, want) in [
            (got.spread.0, want.spread.0 + blur),
            (got.spread.1, want.spread.1 + blur),
        ] {
            assert!(
                (got.sqrt() - want.sqrt()).abs() < 0.1,
                "{values:?}: spread {got}, {want}"
            );
        }
    }

    // An even ring with no coma is as wide as asked, edge to edge.
    set(&app, &ring([0.0, 0.0, 0.0, 0.0, 1.2, 0.0, 0.0])).await;
    let frame = photo(&camera).await;
    let counts = counts(&frame);
    let width = frame.width as usize;
    let row = &counts[width * (frame.height as usize / 2)..][..width];
    let level = row.iter().copied().fold(0.0, f64::max);
    let lit: Vec<usize> = (0..width)
        .filter(|&column| row[column] > (level + counts[0]) / 2.0)
        .collect();
    let across = (lit[lit.len() - 1] - lit[0] + 1) as f64 * pixel_mm;
    assert!((across - 1.2).abs() < 2.0 * pixel_mm, "{across} mm across");
    // Its middle is dark: the secondary's shadow.
    assert_eq!(row[width / 2], counts[0]);
}

/// R19 and R20: an exposure keeps the ring it began with, the cover hides it,
/// and once it is off a photo equals, sample for sample, one from a simulator
/// that never had it on. Each photo is the first of a fresh simulator, so that
/// all see the same sky at the same instant of its clock.
#[tokio::test(start_paused = true)]
async fn a_ring_turned_off_leaves_the_photo_as_it_was() {
    let on = CollimationRing {
        star_x_mm: 1.0,
        star_y_mm: 1.0,
        axis_x_mm: 0.0,
        axis_y_mm: 0.0,
        across_mm: 1.2,
        shade: 0.1,
        shadow_x: 0.03,
    };
    let first = |sim: Simulator| async move { photo(&SimImagingCamera::new(sim)).await };

    let plain = first(support::sim()).await;
    let sim = support::sim();
    sim.set_collimation(Some(on));
    let shown = first(sim).await;
    assert_ne!(shown.samples, plain.samples);

    let sim = support::sim();
    sim.set_collimation(Some(on));
    sim.set_collimation(None);
    assert_eq!(first(sim).await.samples, plain.samples);

    let sim = support::sim();
    sim.set_collimation(Some(on));
    let camera = SimImagingCamera::new(sim.clone());
    let (during, ()) = tokio::join!(photo(&camera), async {
        tokio::time::sleep(Duration::from_millis(500)).await;
        sim.set_collimation(None);
    });
    assert_eq!(during.samples, shown.samples);

    let covered = LightPath {
        cover: true,
        ..LightPath::default()
    };
    let (sim, never) = (support::sim(), support::sim());
    sim.set_collimation(Some(on));
    sim.set_light_path(covered.clone());
    never.set_light_path(covered);
    assert_eq!(first(sim).await.samples, first(never).await.samples);
}

/// R18: what the route does not allow is 400 and changes nothing, and without
/// a simulation both routes answer 404.
#[tokio::test(start_paused = true)]
async fn the_collimation_route_refuses_what_it_does_not_allow() {
    let (app, sim) = console().await;
    let (status, answer) = support::request(&app, "GET", ROUTE, json!(null)).await;
    assert_eq!((status, answer), (StatusCode::OK, json!({"on": false})));

    let allowed = [12.0, -12.0, -12.0, 12.0, -3.0, 0.5, -0.1];
    set(&app, &ring(allowed)).await;
    let held = sim.collimation();
    let good = ring(allowed);
    let with = |key: &str, value: Value| {
        let mut body = good.clone();
        body[key] = value;
        body
    };
    let mut refused = vec![
        json!({}),
        json!({"on": true}),
        json!({"on": 1}),
        json!({"on": false, "shade": 0}),
        json!({"on": false, "shade": null}),
        with("extra", json!(1)),
    ];
    for (key, limit) in [
        ("star_x_mm", 12.0),
        ("star_y_mm", 12.0),
        ("axis_x_mm", 12.0),
        ("axis_y_mm", 12.0),
        ("across_mm", 3.0),
        ("shade", 0.5),
        ("shadow_x", 0.1),
    ] {
        refused.push(with(key, json!(limit + 0.001)));
        refused.push(with(key, json!(-limit - 0.001)));
        refused.push(with(key, json!(null)));
        refused.push(with(key, json!("0")));
        let mut missing = good.clone();
        missing.as_object_mut().unwrap().remove(key);
        refused.push(missing);
    }
    for body in refused {
        let (status, answer) = support::request(&app, "POST", ROUTE, body.clone()).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{body}: {answer}");
        assert!(answer.get("error").is_some(), "{body}: {answer}");
        assert_eq!(sim.collimation(), held, "{body}");
    }
    let (status, answer) = support::request(&app, "GET", ROUTE, json!(null)).await;
    assert_eq!((status, answer), (StatusCode::OK, good));

    let real = finder::router(AppState::shared(support::DB.clone(), Samples::default()));
    for method in ["GET", "POST"] {
        let (status, _) = support::request(&real, method, ROUTE, json!({"on": false})).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{method}");
    }
}
