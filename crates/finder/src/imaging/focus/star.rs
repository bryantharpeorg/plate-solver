//! One focus star measured on linear samples (066 US1, FR-001 to FR-004).
//! Mosaic samples are summed in whole 2 × 2 cells, without debayering. A
//! background-subtracted circle is integrated in sub-cell parts to find the
//! half-flux diameter. All places and sizes at the public boundary are sensor
//! pixels; inside the measure they are cells. No exposure or transport is needed.

pub const SATURATED_SHARE: f64 = 0.98;
pub const INNER_SHARE: f64 = 0.75;
pub const FOLLOW_PX: f64 = 96.0;
pub const APERTURE_TIMES: f64 = 3.0;
pub const LOST_SNR: f64 = 5.0;
pub const WINDOW_TIMES: f64 = 3.0;
pub const WINDOW_PX: u32 = 256;
pub const WINDOW_UNIT_PX: u32 = 64;
/// The largest star the window holds three times over, in sensor pixels.
pub const LARGEST_PX: f64 = WINDOW_PX as f64 / WINDOW_TIMES;

const SUB: usize = 3;
const BINS_PER_CELL: f64 = 20.0;

/// A linear frame in cells, with the saturation of each cell kept separately.
#[derive(Debug, Clone)]
pub struct Plane {
    pub width: usize,
    pub height: usize,
    pub cell_px: f64,
    cells: Vec<f64>,
    saturated: Vec<bool>,
}

impl Plane {
    /// Read row-major samples: bytes at 8 bits, otherwise little-endian u16.
    /// A named Bayer mosaic uses whole 2 × 2 cells, discarding any odd edge;
    /// mono uses one sample per cell. Binning scales cell places and sizes.
    pub fn new(
        samples: &[u8],
        width: u32,
        height: u32,
        bits: u32,
        bayer: Option<&str>,
        binning: u32,
    ) -> Self {
        assert!((1..=16).contains(&bits));
        assert!(binning > 0);
        let bytes = if bits == 8 { 1 } else { 2 };
        let (width, height) = (width as usize, height as usize);
        assert_eq!(samples.len(), width * height * bytes);
        let side = if matches!(bayer, Some("RGGB" | "BGGR" | "GRBG" | "GBRG")) {
            2
        } else {
            1
        };
        let (w, h) = (width / side, height / side);
        let threshold = SATURATED_SHARE * f64::from((1_u32 << bits) - 1);
        let mut cells = Vec::with_capacity(w * h);
        let mut saturated = Vec::with_capacity(w * h);
        for row in 0..h {
            for col in 0..w {
                let (mut sum, mut clipped) = (0.0, false);
                for dy in 0..side {
                    for dx in 0..side {
                        let index = ((row * side + dy) * width + col * side + dx) * bytes;
                        let value = if bytes == 1 {
                            f64::from(samples[index])
                        } else {
                            f64::from(u16::from_le_bytes([samples[index], samples[index + 1]]))
                        };
                        sum += value;
                        clipped |= value >= threshold;
                    }
                }
                cells.push(sum);
                saturated.push(clipped);
            }
        }
        Self {
            width: w,
            height: h,
            cell_px: side as f64 * f64::from(binning),
            cells,
            saturated,
        }
    }

    // The clipped bounding square of a circle, in row order. Callers apply
    // their own distance test, including the sub-cell margin when needed.
    fn around(&self, x: f64, y: f64, radius: f64) -> impl Iterator<Item = (usize, f64, f64)> + '_ {
        let x0 = (x - radius).floor().max(0.0).min(self.width as f64) as usize;
        let y0 = (y - radius).floor().max(0.0).min(self.height as f64) as usize;
        let x1 = (x + radius).ceil().max(0.0).min(self.width as f64) as usize;
        let y1 = (y + radius).ceil().max(0.0).min(self.height as f64) as usize;
        (y0..y1).flat_map(move |row| {
            (x0..x1).map(move |col| (row * self.width + col, col as f64 + 0.5, row as f64 + 0.5))
        })
    }
}

/// The last circle's size, place, flux and saturation, and the largest snr
/// seen during its circle iteration.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Measure {
    pub px: f64,
    pub x: f64,
    pub y: f64,
    pub flux: f64,
    pub snr: f64,
    pub saturated: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Star {
    Measured(Measure),
    Lost { snr: f64 },
}

// Upper median and median absolute deviation (FR-001), including the noise floor.
fn level(mut values: Vec<f64>) -> (f64, f64) {
    if values.is_empty() {
        return (0.0, 1.0);
    }
    let rank = values.len() / 2;
    values.select_nth_unstable_by(rank, f64::total_cmp);
    let middle = values[rank];
    for value in &mut values {
        *value = (*value - middle).abs();
    }
    values.select_nth_unstable_by(rank, f64::total_cmp);
    (middle, (1.4826 * values[rank]).max(1.0))
}

/// Follow the star last seen `expect` sensor pixels across, within a window.
pub fn measure_window(plane: &Plane, expect: f64) -> Star {
    let (w, h) = (plane.width, plane.height);
    if w == 0 || h == 0 {
        return Star::Lost { snr: 0.0 };
    }
    let (cx, cy) = (w as f64 / 2.0, h as f64 / 2.0);
    let limit = INNER_SHARE * cx.min(cy);
    let (background, noise) = level(
        plane
            .cells
            .iter()
            .enumerate()
            .filter(|(index, _)| {
                let dx = (index % w) as f64 + 0.5 - cx;
                let dy = (index / w) as f64 + 0.5 - cy;
                dx.hypot(dy) > limit
            })
            .map(|(_, &value)| value)
            .collect(),
    );
    let expected = expect / plane.cell_px;
    let side = expected.round().clamp(1.0, w.min(h) as f64) as usize;
    let reach = (FOLLOW_PX / plane.cell_px).max(1.5 * expected).min(limit);

    // Summed-area table: each box costs four lookups, even for a large star.
    let stride = w + 1;
    let mut sums = vec![0.0; stride * (h + 1)];
    for row in 0..h {
        let mut sum = 0.0;
        for col in 0..w {
            sum += plane.cells[row * w + col] - background;
            sums[(row + 1) * stride + col + 1] = sums[row * stride + col + 1] + sum;
        }
    }
    let mut start = (cx, cy);
    let mut largest = f64::NEG_INFINITY;
    for row in 0..=h - side {
        for col in 0..=w - side {
            let (x, y) = (
                col as f64 + side as f64 / 2.0,
                row as f64 + side as f64 / 2.0,
            );
            if (x - cx).hypot(y - cy) > reach {
                continue;
            }
            let sum = sums[(row + side) * stride + col + side]
                - sums[row * stride + col + side]
                - sums[(row + side) * stride + col]
                + sums[row * stride + col];
            if sum > largest {
                largest = sum;
                start = (x, y);
            }
        }
    }
    let radius = (APERTURE_TIMES * expected / 2.0).max(4.0).min(limit);
    iterate(plane, start, radius, limit, background, noise)
}

/// Measure a whole-frame place with background from the annulus (r, 2r].
/// The place and radius are sensor pixels, relative to this frame's corner.
pub fn measure_at(plane: &Plane, x: f64, y: f64, radius: f64) -> Star {
    let (x, y, radius) = (x / plane.cell_px, y / plane.cell_px, radius / plane.cell_px);
    let (background, noise) = level(
        plane
            .around(x, y, 2.0 * radius)
            .filter(|&(_, cx, cy)| {
                let distance = (cx - x).hypot(cy - y);
                distance > radius && distance <= 2.0 * radius
            })
            .map(|(index, _, _)| plane.cells[index])
            .collect(),
    );
    iterate(plane, (x, y), radius, radius, background, noise)
}

fn iterate(
    plane: &Plane,
    (mut x, mut y): (f64, f64),
    mut radius: f64,
    limit: f64,
    background: f64,
    noise: f64,
) -> Star {
    let mut last = None;
    let mut largest_snr: f64 = 0.0;
    for _ in 0..8 {
        let (mut weight, mut wx, mut wy) = (0.0, 0.0, 0.0);
        for (index, cx, cy) in plane.around(x, y, radius) {
            if (cx - x).hypot(cy - y) <= radius {
                let own = (plane.cells[index] - background - noise).max(0.0);
                weight += own;
                wx += own * cx;
                wy += own * cy;
            }
        }
        if weight > 0.0 {
            x = wx / weight;
            y = wy / weight;
        }

        let mut bins = vec![0.0; (radius * BINS_PER_CELL).ceil() as usize + 1];
        let (mut flux, mut count, mut saturated) = (0.0, 0_usize, false);
        for (index, cx, cy) in plane.around(x, y, radius + 1.0) {
            if (cx - x).hypot(cy - y) > radius + 1.0 {
                continue;
            }
            let part = (plane.cells[index] - background) / (SUB * SUB) as f64;
            let mut inside = false;
            for row in 0..SUB {
                for col in 0..SUB {
                    let dx = cx - 0.5 + (col as f64 + 0.5) / SUB as f64 - x;
                    let dy = cy - 0.5 + (row as f64 + 0.5) / SUB as f64 - y;
                    let distance = dx.hypot(dy);
                    if distance <= radius {
                        let bin = ((distance * BINS_PER_CELL).floor() as usize).min(bins.len() - 1);
                        bins[bin] += part;
                        flux += part;
                        inside = true;
                    }
                }
            }
            if inside {
                count += 1;
                saturated |= plane.saturated[index];
            }
        }
        if flux <= 0.0 || count == 0 {
            break;
        }
        let mut rho = radius;
        let mut enclosed = 0.0;
        for (index, own) in bins.into_iter().enumerate() {
            if own > 0.0 && enclosed + own >= flux / 2.0 {
                rho = (index as f64 + (flux / 2.0 - enclosed) / own) / BINS_PER_CELL;
                break;
            }
            enclosed += own;
        }
        // PHD2's flux / (noise sqrt(n)), as cited by the imaging-camera survey § 6.
        largest_snr = largest_snr.max(flux / (noise * (count as f64).sqrt()));
        last = Some(Measure {
            px: 2.0 * rho * plane.cell_px,
            x: x * plane.cell_px,
            y: y * plane.cell_px,
            flux,
            snr: largest_snr,
            saturated,
        });
        let next = (APERTURE_TIMES * rho).clamp(4.0, limit.max(4.0));
        if (next - radius).abs() < 0.01 * radius {
            break;
        }
        radius = next;
    }
    match last {
        Some(reading) if largest_snr >= LOST_SNR => Star::Measured(reading),
        _ => Star::Lost { snr: largest_snr },
    }
}

/// A 256 sensor-pixel window on whole 64s, or at the sensor's even far edge.
pub fn window(x: f64, y: f64, width: u32, height: u32) -> (u32, u32, u32, u32) {
    let w = WINDOW_PX.min(width / WINDOW_UNIT_PX * WINDOW_UNIT_PX);
    let h = WINDOW_PX.min(height / WINDOW_UNIT_PX * WINDOW_UNIT_PX);
    let corner = |place: f64, side: u32, sensor: u32| {
        let units = ((place - f64::from(side) / 2.0).max(0.0) / f64::from(WINDOW_UNIT_PX)).round();
        (units * f64::from(WINDOW_UNIT_PX)).min(f64::from((sensor - side) / 2 * 2)) as u32
    };
    (corner(x, w, width), corner(y, h, height), w, h)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// FR-001: fixed row-major 12-bit samples give two whole Bayer cells;
    /// the odd column and row do not enter them. 4014 exceeds 0.98 × 4095.
    #[test]
    fn named_mosaics_sum_whole_cells_with_the_original_row_stride() {
        let samples: Vec<_> = [
            1_u16, 2, 3, 4, 4000, 5, 6, 7, 4014, 100, 100, 100, 100, 100, 100,
        ]
        .into_iter()
        .flat_map(u16::to_le_bytes)
        .collect();
        for bayer in ["RGGB", "BGGR", "GRBG", "GBRG"] {
            let plane = Plane::new(&samples, 5, 3, 12, Some(bayer), 3);
            assert_eq!((plane.width, plane.height, plane.cell_px), (2, 1, 6.0));
            assert_eq!(plane.cells, [14.0, 4028.0]);
            assert_eq!(plane.saturated, [false, true]);
        }
    }

    /// FR-001: mono keeps each sample and scales by binning; thresholds are
    /// 249.9 at 8 bits and 64224.3 at 16 bits (exact flags, no tolerance).
    #[test]
    fn mono_reads_bytes_or_little_endian_words_at_the_given_depth() {
        let plane = Plane::new(&[1, 249, 250, 255], 2, 2, 8, None, 2);
        assert_eq!((plane.width, plane.height, plane.cell_px), (2, 2, 2.0));
        assert_eq!(plane.cells, [1.0, 249.0, 250.0, 255.0]);
        assert_eq!(plane.saturated, [false, false, true, true]);
        let plane = Plane::new(&[0x34, 0x12, 0xe0, 0xfa, 0xe1, 0xfa], 3, 1, 16, None, 1);
        assert_eq!(plane.cells, [4660.0, 64224.0, 64225.0]);
        assert_eq!(plane.saturated, [false, false, true]);
        assert_eq!(plane.cell_px, 1.0);
    }

    /// FR-001: [0, 1, 2, 8] has upper median 2, upper MAD 2; empty and
    /// constant inputs have the stated noise floor (tolerance 1e-12).
    #[test]
    fn the_level_uses_upper_ranks_and_the_noise_floor() {
        let (middle, noise) = level(vec![8.0, 1.0, 0.0, 2.0]);
        assert_eq!(middle, 2.0);
        assert!((noise - 2.9652).abs() < 1e-12);
        assert_eq!(level(vec![]), (0.0, 1.0));
        assert_eq!(level(vec![4.0, 4.0]), (4.0, 1.0));
    }
}
