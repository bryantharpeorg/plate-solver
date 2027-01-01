//! One ring of light measured, and the mirror's axis from both sides of focus
//! (collimate-on-one-star, "How a ring shows it" and R1 to R5). The rules are
//! numbered as that spec numbers them. No state, no clock, no lock.
//!
//! Places and lengths at the public boundary are mm on the sensor from its
//! middle, x to the right and y down in the photo; inside the measure they are
//! cells of the [`Plane`] from its corner.

use std::f64::consts::{PI, TAU};

use serde::Serialize;

use super::super::focus::star::Plane;

/// R1: the narrowest and widest squares the photo is averaged over, in cells,
/// and how far above the background's scatter the ring has to stand.
const SQUARES: [usize; 11] = [8, 11, 16, 23, 32, 45, 64, 91, 128, 181, 256];
const FOUND: f64 = 20.0;
/// R2: the light's circle, the background's annulus and the radius from the
/// light's root mean square distance, all in rim radii but the last.
const LIGHT: f64 = 1.3;
const SKY: (f64, f64) = (1.6, 2.2);
const RADIUS_OF_RMS: f64 = 1.4;
/// R2: the radius never falls below this, so that the annulus holds cells.
const LEAST_RADIUS: f64 = 4.0;
/// R3: the directions, the degrees each is averaged over, how many of them a
/// circle needs, and the fit's rounds and limit.
const DIRECTIONS: usize = 72;
const WEDGE_DEG: [f64; 5] = [-2.0, -1.0, 0.0, 1.0, 2.0];
const NEEDED: usize = 60;
const ROUNDS: usize = 3;
const OUTLIER: f64 = 3.0;
/// The least "usual" distance from a circle, in cells: a drawn ring without
/// noise lies on its circle far better than any photo.
const LEAST_USUAL: f64 = 0.2;
/// R3: the ring's level in a direction is read between these rim radii.
const WITHIN: (f64, f64) = (0.45, 0.75);
/// R4.
const SMALLEST_RADIUS: f64 = 12.0;
const LARGEST_MM: f64 = 1.6;
const EDGE: f64 = 1.3;
const SATURATED: f64 = 0.02;

/// Why a photo gives no ring (R4), in the order in which the reasons are tried.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum NoRing {
    NoStar,
    TooSmall,
    TooLarge,
    Edge,
    TooBright,
    Unclear,
}

/// A place, or a vector, in mm on the sensor.
pub type Place = [f64; 2];

/// R5: one ring.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Ring {
    /// The middle of the circle fitted to the outer rim.
    pub p: Place,
    /// The ring's width: how far the outer rim is across.
    pub w: f64,
    /// The axis as the light shows it.
    pub a: Place,
    /// The axis as the shadow shows it.
    pub b: Place,
    /// The light in the ring, sky included, as a share of full scale.
    pub level: f64,
}

/// What the mirror's opening adds to the two axes for each mm of ring width.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Lean {
    pub a: Place,
    pub b: Place,
}

/// The mirror's axis, as the shadow shows it and as the light cross-checks it.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Axis {
    pub a: Place,
    pub b: Place,
}

/// The lean from a ring on one side of focus and one on the other.
pub fn lean(first: &Ring, other: &Ring) -> Lean {
    let widths = first.w + other.w;
    let lean = |one: Place, two: Place| [0, 1].map(|i| (one[i] - two[i]) / widths);
    Lean {
        a: lean(first.a, other.a),
        b: lean(first.b, other.b),
    }
}

impl Lean {
    /// The axis from a ring on the side that was `other` when the lean was
    /// worked out.
    pub fn axis(&self, ring: &Ring) -> Axis {
        let corrected = |place: Place, lean: Place| [0, 1].map(|i| place[i] + lean[i] * ring.w);
        Axis {
            a: corrected(ring.a, self.a),
            b: corrected(ring.b, self.b),
        }
    }
}

/// Read the ring of a whole-sensor photo. `cell_mm` is the width of one of the
/// plane's cells, `f` the focal length over the aperture, and `full` a cell's
/// full scale: the sum of its samples' largest values.
pub fn read(plane: &Plane, cell_mm: f64, f: f64, full: f64) -> Result<Ring, NoRing> {
    let found = find(plane).ok_or(NoRing::NoStar)?;
    let light = light(plane, found).ok_or(NoRing::Unclear)?;
    let level = level_in(plane, &light);
    let (rim, shadow) = edges(plane, &light);
    let rim = circle(&rim);
    let shadow = circle(&shadow);

    // R4, in its order. Without a rim, the light's own circle stands for it.
    let outer = rim.unwrap_or(light.circle);
    if outer.r < SMALLEST_RADIUS {
        return Err(NoRing::TooSmall);
    }
    if 2.0 * outer.r * cell_mm > LARGEST_MM {
        return Err(NoRing::TooLarge);
    }
    let (width, height) = (plane.width as f64, plane.height as f64);
    if outer
        .x
        .min(width - outer.x)
        .min(outer.y)
        .min(height - outer.y)
        <= EDGE * outer.r
    {
        return Err(NoRing::Edge);
    }
    if saturated_share(plane, outer, light.sky + level / 2.0) > SATURATED {
        return Err(NoRing::TooBright);
    }
    let (Some(rim), Some(shadow)) = (rim, shadow) else {
        return Err(NoRing::Unclear);
    };
    if level <= 0.0 || middle_light(plane, shadow) - light.sky >= level / 2.0 {
        return Err(NoRing::Unclear);
    }

    let place = |x: f64, y: f64| [(x - width / 2.0) * cell_mm, (y - height / 2.0) * cell_mm];
    let p = place(rim.x, rim.y);
    let e2 = (shadow.r / rim.r).powi(2);
    let from = |other: Place, factor: f64| [0, 1].map(|i| p[i] - (p[i] - other[i]) * factor);
    Ok(Ring {
        p,
        w: 2.0 * rim.r * cell_mm,
        a: from(
            place(light.circle.x, light.circle.y),
            16.0 * f * f / (2.0 - e2),
        ),
        b: from(place(shadow.x, shadow.y), 16.0 * f * f / (3.0 * (1.0 - e2))),
        level: (light.sky + level) / full,
    })
}

#[derive(Debug, Clone, Copy)]
struct Circle {
    x: f64,
    y: f64,
    r: f64,
}

/// R1: the middle and half width of the square that stands furthest above the
/// background, if that is far enough. A square's background is what lies
/// around it, out to twice its width, and by as much on one side of it as on
/// the other: a sky that rises across the photo then takes itself away, and
/// does not decide the size of square or its place.
fn find(plane: &Plane) -> Option<Circle> {
    let (w, h) = (plane.width, plane.height);
    let stride = w + 1;
    let mut sums = vec![0.0; stride * (h + 1)];
    for row in 0..h {
        let mut sum = 0.0;
        for col in 0..w {
            sum += plane.cells[row * w + col];
            sums[(row + 1) * stride + col + 1] = sums[row * stride + col + 1] + sum;
        }
    }
    let total = |x0: usize, y0: usize, x1: usize, y1: usize| {
        sums[y1 * stride + x1] - sums[y0 * stride + x1] - sums[y1 * stride + x0]
            + sums[y0 * stride + x0]
    };
    let mut best: Option<(f64, Circle)> = None;
    // A square over half the photo leaves too little to tell the background by.
    for side in SQUARES.into_iter().filter(|&side| 2 * side <= w.min(h)) {
        let step = (side / 8).max(1);
        let mut squares = Vec::new();
        for row in (0..=h - side).step_by(step) {
            for col in (0..=w - side).step_by(step) {
                let beside = (side / 2).min(col).min(w - side - col);
                let above = (side / 2).min(row).min(h - side - row);
                // In a corner of the photo nothing lies around the square.
                if beside == 0 && above == 0 {
                    continue;
                }
                let inner = total(col, row, col + side, row + side);
                let outer = total(
                    col - beside,
                    row - above,
                    col + side + beside,
                    row + side + above,
                );
                let cells = (side * side) as f64;
                let around = ((side + 2 * beside) * (side + 2 * above)) as f64 - cells;
                let sum = inner - (outer - inner) * cells / around;
                squares.push((sum, col, row));
            }
        }
        let mut values: Vec<f64> = squares.iter().map(|s| s.0).collect();
        let background = median(&mut values);
        for value in &mut values {
            *value = (*value - background).abs();
        }
        // At least one unit a cell, which adds up as noise does.
        let scatter = (1.4826 * median(&mut values)).max(side as f64);
        for (sum, col, row) in squares {
            let above = (sum - background) / scatter;
            if best.is_none_or(|(most, _)| above > most) {
                let half = side as f64 / 2.0;
                best = Some((
                    above,
                    Circle {
                        x: col as f64 + half,
                        y: row as f64 + half,
                        r: half,
                    },
                ));
            }
        }
    }
    best.filter(|&(above, _)| above >= FOUND)
        .map(|(_, circle)| circle)
}

/// Upper median; 0 of nothing.
fn median(values: &mut [f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let rank = values.len() / 2;
    *values.select_nth_unstable_by(rank, f64::total_cmp).1
}

/// The cells whose middles lie within `radius` of the circle's middle.
fn within(plane: &Plane, c: Circle, radius: f64) -> impl Iterator<Item = (usize, f64, f64)> + '_ {
    let clip = |v: f64, most: usize| v.clamp(0.0, most as f64) as usize;
    let (x0, x1) = (
        clip((c.x - radius).floor(), plane.width),
        clip((c.x + radius).ceil(), plane.width),
    );
    let (y0, y1) = (
        clip((c.y - radius).floor(), plane.height),
        clip((c.y + radius).ceil(), plane.height),
    );
    (y0..y1).flat_map(move |row| {
        (x0..x1).filter_map(move |col| {
            let (x, y) = (col as f64 + 0.5, row as f64 + 0.5);
            let distance = (x - c.x).hypot(y - c.y);
            (distance <= radius).then_some((row * plane.width + col, x, y))
        })
    })
}

/// R2: the light's middle and radius, and the sky around it.
struct Light {
    circle: Circle,
    sky: f64,
}

fn sky_around(plane: &Plane, c: Circle) -> f64 {
    let mut values: Vec<f64> = within(plane, c, SKY.1 * c.r)
        .filter(|&(_, x, y)| (x - c.x).hypot(y - c.y) >= SKY.0 * c.r)
        .map(|(index, _, _)| plane.cells[index])
        .collect();
    median(&mut values)
}

fn light(plane: &Plane, start: Circle) -> Option<Light> {
    let mut c = start;
    // A start a little wide keeps the whole ring out of the sky's annulus.
    c.r = (1.2 * c.r).max(LEAST_RADIUS);
    let most = plane.width.max(plane.height) as f64;
    for _ in 0..50 {
        let sky = sky_around(plane, c);
        let (mut sum, mut sx, mut sy, mut sxx) = (0.0, 0.0, 0.0, 0.0);
        for (index, x, y) in within(plane, c, LIGHT * c.r) {
            let own = plane.cells[index] - sky;
            let (dx, dy) = (x - c.x, y - c.y);
            sum += own;
            sx += own * dx;
            sy += own * dy;
            sxx += own * (dx * dx + dy * dy);
        }
        if sum <= 0.0 {
            return None;
        }
        let (dx, dy) = (sx / sum, sy / sum);
        // About the new middle.
        let square = (sxx / sum - dx * dx - dy * dy).max(0.0);
        let next = Circle {
            x: c.x + dx,
            y: c.y + dy,
            r: (RADIUS_OF_RMS * square.sqrt()).clamp(LEAST_RADIUS, most),
        };
        let still = (next.x - c.x).abs() < 0.001
            && (next.y - c.y).abs() < 0.001
            && (next.r - c.r).abs() < 0.001;
        c = next;
        if still {
            break;
        }
    }
    Some(Light {
        circle: c,
        sky: sky_around(plane, c),
    })
}

/// The ring's level above the sky.
fn level_in(plane: &Plane, light: &Light) -> f64 {
    let c = light.circle;
    let mut values: Vec<f64> = within(plane, c, WITHIN.1 * c.r)
        .filter(|&(_, x, y)| (x - c.x).hypot(y - c.y) >= WITHIN.0 * c.r)
        .map(|(index, _, _)| plane.cells[index])
        .collect();
    median(&mut values) - light.sky
}

/// The light at a place between cell middles.
fn at(plane: &Plane, x: f64, y: f64) -> f64 {
    let x = (x - 0.5).clamp(0.0, (plane.width - 1) as f64);
    let y = (y - 0.5).clamp(0.0, (plane.height - 1) as f64);
    let (col, row) = (x as usize, y as usize);
    let (right, below) = (
        (col + 1).min(plane.width - 1),
        (row + 1).min(plane.height - 1),
    );
    let (tx, ty) = (x - col as f64, y - row as f64);
    let line = |row: usize| {
        plane.cells[row * plane.width + col] * (1.0 - tx)
            + plane.cells[row * plane.width + right] * tx
    };
    line(row) * (1.0 - ty) + line(below) * ty
}

/// Places on an edge of the ring, in cells.
type Places = Vec<(f64, f64)>;

/// R3: the places on the rim and on the shadow's edge, one a direction at most.
fn edges(plane: &Plane, light: &Light) -> (Places, Places) {
    const STEP: f64 = 0.5;
    let c = light.circle;
    let steps = (SKY.0 * c.r / STEP).ceil() as usize;
    let inside = (WITHIN.0 * c.r / STEP).round() as usize;
    let outside = (WITHIN.1 * c.r / STEP).round() as usize;
    let (mut rim, mut shadow) = (Vec::new(), Vec::new());
    for direction in 0..DIRECTIONS {
        let angle = TAU * direction as f64 / DIRECTIONS as f64;
        let turned = WEDGE_DEG.map(|off| (angle + off * PI / 180.0).sin_cos());
        let profile: Vec<f64> = (0..=steps)
            .map(|i| {
                let r = i as f64 * STEP;
                let sum: f64 = turned
                    .iter()
                    .map(|&(sin, cos)| at(plane, c.x + r * cos, c.y + r * sin))
                    .sum();
                sum / turned.len() as f64 - light.sky
            })
            .collect();
        let mut ring = profile[inside..=outside.max(inside)].to_vec();
        let half = median(&mut ring) / 2.0;
        if half <= 0.0 {
            continue;
        }
        let middle = (inside + outside) / 2;
        if profile[middle] < half {
            continue;
        }
        let (sin, cos) = angle.sin_cos();
        let place = |from: usize, to: usize| {
            // Between the last step at or above half and the first below it.
            let share = (profile[from] - half) / (profile[from] - profile[to]);
            let r = (from as f64 + share * (to as f64 - from as f64)) * STEP;
            (c.x + r * cos, c.y + r * sin)
        };
        if let Some(out) = (middle + 1..=steps).find(|&i| profile[i] < half) {
            rim.push(place(out - 1, out));
        }
        if let Some(into) = (0..middle).rev().find(|&i| profile[i] < half) {
            shadow.push(place(into + 1, into));
        }
    }
    (rim, shadow)
}

/// R3: the circle through the places, fitted three times over without the ones
/// that lie far off; none with fewer than `NEEDED` places.
fn circle(places: &[(f64, f64)]) -> Option<Circle> {
    if places.len() < NEEDED {
        return None;
    }
    let mut fit = least_squares(places)?;
    for _ in 0..ROUNDS {
        let off = |&(x, y): &(f64, f64)| ((x - fit.x).hypot(y - fit.y) - fit.r).abs();
        let mut all: Vec<f64> = places.iter().map(off).collect();
        let limit = OUTLIER * median(&mut all).max(LEAST_USUAL);
        let near: Vec<_> = places.iter().copied().filter(|p| off(p) <= limit).collect();
        fit = least_squares(&near)?;
    }
    Some(fit)
}

/// Least squares on `x² + y² + Dx + Ey + F`, about the places' own middle.
fn least_squares(places: &[(f64, f64)]) -> Option<Circle> {
    let n = places.len() as f64;
    if n < 3.0 {
        return None;
    }
    let mx = places.iter().map(|p| p.0).sum::<f64>() / n;
    let my = places.iter().map(|p| p.1).sum::<f64>() / n;
    let (mut uu, mut uv, mut vv, mut uz, mut vz, mut z) = (0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
    for &(x, y) in places {
        let (u, v) = (x - mx, y - my);
        let square = u * u + v * v;
        uu += u * u;
        uv += u * v;
        vv += v * v;
        uz += u * square;
        vz += v * square;
        z += square;
    }
    let det = uu * vv - uv * uv;
    if det <= f64::EPSILON {
        return None;
    }
    let cu = (uz * vv - vz * uv) / (2.0 * det);
    let cv = (vz * uu - uz * uv) / (2.0 * det);
    Some(Circle {
        x: mx + cu,
        y: my + cv,
        r: (cu * cu + cv * cv + z / n).sqrt(),
    })
}

/// R4: how much of the ring is saturated; the ring's cells are those inside the
/// rim that are lit above `lit`.
fn saturated_share(plane: &Plane, rim: Circle, lit: f64) -> f64 {
    let (mut ring, mut clipped) = (0_u32, 0_u32);
    for (index, _, _) in within(plane, rim, rim.r) {
        if plane.saturated[index] || plane.cells[index] > lit {
            ring += 1;
            clipped += u32::from(plane.saturated[index]);
        }
    }
    f64::from(clipped) / f64::from(ring.max(1))
}

/// R3: the mean light in the inner half of the shadow.
fn middle_light(plane: &Plane, shadow: Circle) -> f64 {
    let (sum, count) = within(plane, shadow, shadow.r / 2.0)
        .fold((0.0, 0_u32), |(sum, count), (index, _, _)| {
            (sum + plane.cells[index], count + 1)
        });
    sum / f64::from(count.max(1))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The telescope this is for.
    const F: f64 = 1800.0 / 406.0;
    const SIZE_MM: (f64, f64) = (7.6, 5.7);
    const BITS: u32 = 16;
    const FULL: f64 = 4.0 * 65535.0;
    const SKY_ADU: f64 = 500.0;
    const RING_ADU: f64 = 20000.0;
    const NOISE_ADU: f64 = 30.0;

    #[derive(Clone, Copy)]
    struct Drawn {
        sample_um: f64,
        star: Place,
        axis: Place,
        /// Negative on the other side of focus.
        across: f64,
        shade: f64,
        shadow_x: f64,
        /// The share of the radius cut off straight on one side.
        cut: f64,
        /// The obstruction's radius as a share of the opening's.
        hole: f64,
        level: f64,
        /// The frame's width and height on the sensor.
        size_mm: (f64, f64),
        sky: f64,
        /// The sky's rise from the left edge to the right.
        slope: f64,
        /// The share by which sky and ring have fallen at the corners.
        falloff: f64,
    }

    impl Default for Drawn {
        fn default() -> Self {
            Self {
                sample_um: 9.56,
                star: [0.0, 0.0],
                axis: [0.0, 0.0],
                across: 1.2,
                shade: 0.0,
                shadow_x: 0.0,
                cut: 0.0,
                hole: 0.25,
                level: RING_ADU,
                size_mm: SIZE_MM,
                sky: SKY_ADU,
                slope: 0.0,
                falloff: 0.0,
            }
        }
    }

    /// R19's formula, on this test's own copy: points of the mirror dropped on
    /// the samples, blurred by 0.012 mm, on a noisy sky, in 2 × 2 cells.
    fn draw(d: Drawn) -> (Plane, f64) {
        let mm = d.sample_um / 1000.0;
        let (w, h) = (
            (d.size_mm.0 / mm) as usize & !1,
            (d.size_mm.1 / mm) as usize & !1,
        );
        let mut light = vec![0.0; w * h];
        let points = 800;
        let step = 2.0 / points as f64;
        let b = 1.0 / (16.0 * F * F);
        let h_star = [d.star[0] - d.axis[0], d.star[1] - d.axis[1]];
        // What one point brings, so that the ring's samples read `level`.
        let area = PI * (d.across / 2.0).powi(2) * (1.0 - d.hole * d.hole) / (mm * mm);
        let count = PI * (1.0 - d.hole * d.hole) / (step * step);
        let each = if d.across == 0.0 {
            0.0
        } else {
            d.level * area / count
        };
        for j in 0..points {
            for i in 0..points {
                let x = -1.0 + (i as f64 + 0.5) * step;
                let y = -1.0 + (j as f64 + 0.5) * step;
                let r2 = x * x + y * y;
                if r2 > 1.0 || (x - d.shadow_x).hypot(y) < d.hole || x > 1.0 - d.cut {
                    continue;
                }
                let (c, dd) = (x * x - y * y, 2.0 * x * y);
                let sx = d.star[0]
                    + d.across / 2.0 * x
                    + b * (2.0 * r2 * h_star[0] + c * h_star[0] + dd * h_star[1]);
                let sy = d.star[1]
                    + d.across / 2.0 * y
                    + b * (2.0 * r2 * h_star[1] + dd * h_star[0] - c * h_star[1]);
                let px = sx / mm + w as f64 / 2.0 - 0.5;
                let py = sy / mm + h as f64 / 2.0 - 0.5;
                if px < 0.0 || py < 0.0 || px >= (w - 1) as f64 || py >= (h - 1) as f64 {
                    continue;
                }
                let (col, row) = (px as usize, py as usize);
                let (tx, ty) = (px - col as f64, py - row as f64);
                let own = each * (1.0 + d.shade * x);
                light[row * w + col] += own * (1.0 - tx) * (1.0 - ty);
                light[row * w + col + 1] += own * tx * (1.0 - ty);
                light[(row + 1) * w + col] += own * (1.0 - tx) * ty;
                light[(row + 1) * w + col + 1] += own * tx * ty;
            }
        }
        let light = blurred(&light, w, h, 0.012 / mm);
        (photo(&light, w, h, d), 2.0 * mm)
    }

    fn blurred(light: &[f64], w: usize, h: usize, sigma: f64) -> Vec<f64> {
        let reach = (3.0 * sigma).ceil() as isize;
        let kernel: Vec<f64> = (-reach..=reach)
            .map(|i| (-0.5 * (i as f64 / sigma).powi(2)).exp())
            .collect();
        let total: f64 = kernel.iter().sum();
        let pass = |from: &[f64], along: (isize, isize)| -> Vec<f64> {
            (0..w * h)
                .map(|index| {
                    let (col, row) = ((index % w) as isize, (index / w) as isize);
                    let mut sum = 0.0;
                    for (k, part) in (-reach..=reach).zip(&kernel) {
                        let (x, y) = (col + k * along.0, row + k * along.1);
                        if x >= 0 && y >= 0 && x < w as isize && y < h as isize {
                            sum += part * from[y as usize * w + x as usize];
                        }
                    }
                    sum / total
                })
                .collect()
        };
        pass(&pass(light, (1, 0)), (0, 1))
    }

    /// Sky and noise added, clipped at full scale.
    fn photo(light: &[f64], w: usize, h: usize, d: Drawn) -> Plane {
        let mut seed = 0x2545_f491_4f6c_dd1d_u64;
        let mut uniform = move || {
            seed ^= seed << 13;
            seed ^= seed >> 7;
            seed ^= seed << 17;
            (seed >> 11) as f64 / (1_u64 << 53) as f64
        };
        let samples: Vec<u8> = light
            .iter()
            .enumerate()
            .flat_map(|(index, &own)| {
                // -0.5 to 0.5 from edge to edge.
                let x = ((index % w) as f64 + 0.5) / w as f64 - 0.5;
                let y = ((index / w) as f64 + 0.5) / h as f64 - 0.5;
                // 1 at a corner.
                let out =
                    (x * w as f64).hypot(y * h as f64) / (w as f64 / 2.0).hypot(h as f64 / 2.0);
                let kept = 1.0 - d.falloff * out * out;
                let gauss = (-2.0 * (1.0 - uniform()).ln()).sqrt() * (TAU * uniform()).cos();
                let value = ((own + d.sky + d.slope * x) * kept + NOISE_ADU * gauss).round();
                (value.clamp(0.0, 65535.0) as u16).to_le_bytes()
            })
            .collect();
        Plane::new(&samples, w as u32, h as u32, BITS, Some("RGGB"), 1)
    }

    fn ring(d: Drawn) -> Result<Ring, NoRing> {
        let (plane, cell_mm) = draw(d);
        read(&plane, cell_mm, F, FULL)
    }

    fn apart(a: Place, b: Place) -> f64 {
        (a[0] - b[0]).hypot(a[1] - b[1])
    }

    const AXES: [Place; 4] = [[0.0, 0.0], [1.5, -1.0], [-2.0, 1.5], [0.3, 2.4]];

    /// T1: even rings on both sides of focus.
    #[test]
    fn even_rings_show_the_axis_by_their_light_and_by_their_shadow() {
        for sample_um in [9.56, 19.12] {
            for axis in AXES {
                for star in [[0.0, 0.0], [2.0, -1.0]] {
                    for across in [1.2, -1.2] {
                        let drawn = Drawn {
                            sample_um,
                            star,
                            axis,
                            across,
                            ..Drawn::default()
                        };
                        let got = ring(drawn).expect("a ring");
                        let case = format!("{sample_um} {axis:?} {star:?} {across}: {got:?}");
                        assert!(apart(got.a, axis) <= 0.4, "a: {case}");
                        assert!(apart(got.b, axis) <= 0.3, "b: {case}");
                        assert!(apart(got.p, star) <= 0.05, "p: {case}");
                        assert!((got.w - 1.2).abs() <= 0.06, "w: {case}");
                        let level = 4.0 * (RING_ADU + SKY_ADU) / FULL;
                        assert!((got.level - level).abs() <= 0.03, "level: {case}");
                    }
                }
            }
        }
    }

    /// T1: the outer 0.18 of the radius cut off straight on one side.
    #[test]
    fn a_straight_cut_in_the_rim_does_not_pull_the_shadows_axis() {
        for sample_um in [9.56, 19.12] {
            for axis in AXES {
                for across in [1.2, -1.2] {
                    let got = ring(Drawn {
                        sample_um,
                        axis,
                        across,
                        cut: 0.18,
                        ..Drawn::default()
                    })
                    .expect("a ring");
                    assert!(
                        apart(got.b, axis) <= 0.6,
                        "{sample_um} {axis:?} {across}: {got:?}"
                    );
                }
            }
        }
    }

    /// T2: shifted shadow, uneven light and a cut rim at once, read on both
    /// sides of focus.
    #[test]
    fn both_sides_together_take_the_openings_faults_out() {
        for axis in AXES {
            for (first, other) in [(0.7, -1.1), (-0.7, 1.1), (1.1, -0.7), (-1.1, 0.7)] {
                let read = |across| {
                    ring(Drawn {
                        axis,
                        across,
                        shade: 0.14,
                        shadow_x: 0.03,
                        cut: 0.18,
                        ..Drawn::default()
                    })
                    .expect("a ring")
                };
                let (one, two) = (read(first), read(other));
                let got = lean(&one, &two).axis(&two);
                let case = format!("{axis:?} {first} {other}: {one:?} {two:?} {got:?}");
                assert!(apart(got.b, axis) <= 0.3, "b: {case}");
                assert!(apart(got.a, axis) <= 0.5, "a: {case}");
            }
        }
    }

    /// The lean and the correction are the spec's arithmetic: for b of
    /// (1, 2) at width 0.5 and (0, 0) at width 1.5 the lean is (0.5, 1), and
    /// the axis on the second side (0.75, 1.5).
    #[test]
    fn the_lean_is_the_difference_over_the_sum_of_the_widths() {
        let one = Ring {
            p: [0.0, 0.0],
            w: 0.5,
            a: [2.0, 0.0],
            b: [1.0, 2.0],
            level: 0.5,
        };
        let two = Ring {
            w: 1.5,
            a: [0.0, 0.0],
            b: [0.0, 0.0],
            ..one
        };
        let lean = lean(&one, &two);
        assert_eq!((lean.a, lean.b), ([1.0, 0.0], [0.5, 1.0]));
        let axis = lean.axis(&two);
        assert_eq!((axis.a, axis.b), ([1.5, 0.0], [0.75, 1.5]));
    }

    /// Before dark the background is never even: a sky that rises across the
    /// photo, or falls towards its corners, leaves a ring a ring.
    #[test]
    fn a_ring_is_read_on_an_uneven_background() {
        let axis = [1.5, -1.0];
        for across in [0.7, -1.1, 1.0, 1.2, -1.2, 1.5] {
            // T1's even ring, and T2's shade and shadow.
            for (shade, shadow_x) in [(0.0, 0.0), (0.14, 0.03)] {
                let even = Drawn {
                    axis,
                    across,
                    shade,
                    shadow_x,
                    ..Drawn::default()
                };
                let want = ring(even).expect("a ring on an even sky");
                // The rise is what it would be across the whole sensor, 23.6 mm.
                for (rise, falloff) in [(20.0, 0.0), (400.0, 0.0), (2000.0, 0.0), (0.0, 0.1)] {
                    let slope = rise * SIZE_MM.0 / 23.6;
                    let got = ring(Drawn {
                        slope,
                        falloff,
                        sky: 1200.0,
                        ..even
                    });
                    let case = format!("{across} {shade} {rise} {falloff}: {got:?} {want:?}");
                    let got = got.unwrap_or_else(|_| panic!("{case}"));
                    assert!(apart(got.p, want.p) <= 0.05, "p: {case}");
                    assert!((got.w - want.w).abs() <= 0.06, "w: {case}");
                    // R2 takes one median for the sky, so a rise across it moves the
                    // light's middle a little: up to T1's own bound at the steepest.
                    assert!(apart(got.a, want.a) <= 0.4, "a: {case}");
                    assert!(apart(got.b, want.b) <= 0.15, "b: {case}");
                }
            }
        }
    }

    /// The same over the whole of a real sensor, and no star on such a sky.
    #[test]
    fn an_uneven_sky_over_the_whole_sensor_is_no_ring_and_hides_none() {
        for (slope, falloff) in [(20.0, 0.0), (2000.0, 0.0), (0.0, 0.2)] {
            let sky = Drawn {
                size_mm: (23.6, 15.7),
                axis: [1.5, -1.0],
                sky: 1200.0,
                slope,
                falloff,
                ..Drawn::default()
            };
            let got = ring(sky).unwrap_or_else(|reason| panic!("{slope} {falloff}: {reason:?}"));
            assert!(apart(got.b, sky.axis) <= 0.3, "{slope} {falloff}: {got:?}");
            let blank = Drawn { level: 0.0, ..sky };
            assert_eq!(ring(blank), Err(NoRing::NoStar), "{slope} {falloff}");
        }
    }

    /// T2: one photo for each reason of R4.
    #[test]
    fn each_reason_comes_from_a_photo_made_for_it() {
        let blank = Drawn {
            level: 0.0,
            ..Drawn::default()
        };
        let cases = [
            (blank, NoRing::NoStar),
            (
                Drawn {
                    across: 0.2,
                    ..Drawn::default()
                },
                NoRing::TooSmall,
            ),
            (
                Drawn {
                    across: 2.0,
                    ..Drawn::default()
                },
                NoRing::TooLarge,
            ),
            (
                Drawn {
                    star: [3.1, 0.0],
                    ..Drawn::default()
                },
                NoRing::Edge,
            ),
            (
                Drawn {
                    level: 80_000.0,
                    ..Drawn::default()
                },
                NoRing::TooBright,
            ),
            (
                Drawn {
                    hole: 0.0,
                    ..Drawn::default()
                },
                NoRing::Unclear,
            ),
        ];
        for (drawn, reason) in cases {
            assert_eq!(ring(drawn), Err(reason));
        }
    }
}
