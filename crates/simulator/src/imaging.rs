//! A 16-bit Bayer camera along the main telescope's axis, with its own seeded sky.
use crate::{noise::SplitMix64, Simulator};
use math_core::{attitude::RotationMatrix, PinholeCamera, UnitVector};
use scope_node::imaging::{
    check_exposure, check_settings, BayerPattern, Exposure, ImagingCamera, ImagingError,
    ImagingFrame, ImagingFuture, ImagingInfo, ImagingSettings, ImagingStatus, Range, Roi,
};
use std::{
    borrow::Cow,
    f64::consts::{PI, TAU},
    sync::Mutex,
    time::Duration,
};
use tokio::sync::Notify;

/// The seed of the simulated imaging camera's own field.
pub const FIELD_SEED: u64 = 20_261_115;
/// Stars a square degree brighter than [`MAG_FAINT`].
pub const STARS_PER_SQ_DEG: f64 = 320.0;
/// The brightest magnitude the field draws.
pub const MAG_BRIGHT: f64 = 8.0;
/// The faintest magnitude the field draws.
pub const MAG_FAINT: f64 = 16.0;
/// Log10 of the star count, per magnitude.
pub const MAG_SLOPE: f64 = 0.33;
/// Electrons a magnitude-10 star delivers a second.
pub const ELECTRONS_MAG10_PER_S: f64 = 400_000.0;
/// Electrons of sky a sample collects a second.
pub const SKY_E_PER_S: f64 = 20.0;
/// Read noise, in electrons.
pub const READ_NOISE_E: f64 = 3.0;
/// The star profile's width in focus, in pixels.
pub const PSF_SIGMA_PX: f64 = 1.2;
/// Added in quadrature per unit of focus error, in pixels.
pub const FOCUS_SIGMA_PX: f64 = 1.0;
/// Counts an electron makes at gain 0, times 10 for every 200 of gain.
pub const ADU_PER_E_AT_GAIN_0: f64 = 0.25;
/// Counts a unit of offset makes.
pub const ADU_PER_OFFSET: f64 = 16.0;
/// The focal ratio of the mirror the artificial star's ring is drawn for.
const RING_F_RATIO: f64 = 1800.0 / 406.0;
/// The radius of the secondary's shadow, in mirror radii.
const RING_SHADOW: f64 = 0.25;
/// The Gaussian width the ring is blurred by, in millimetres.
const RING_BLUR_MM: f64 = 0.012;
/// Electrons the whole ring brings a second.
const RING_E_PER_S: f64 = 30_000_000.0;

/// A satellite's streak across chosen frames (035). Sensor pixels, unbinned.
#[derive(Clone, Debug, PartialEq)]
pub struct SatelliteStreak {
    /// The camera's frame numbers it crosses, counted from 0 as `frames_taken` counts.
    pub frames: Vec<u64>,
    pub from: (f64, f64),
    pub to: (f64, f64),
    /// Electrons in a sample on the streak's centre line, whatever its filter.
    pub electrons: f64,
}

/// A faint round glow fixed on the sky (035).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ExtendedSource {
    /// J2000 degrees of its centre.
    pub ra_deg: f64,
    pub dec_deg: f64,
    /// Its Gaussian width on the sky.
    pub sigma_arcsec: f64,
    /// Electrons a second at its centre in a sample whose filter passes all of it.
    pub electrons_per_s: f64,
    /// Relative light in red, green and blue.
    pub colour: [f64; 3],
}

/// What else is in the simulated sky (035).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Scene {
    pub satellites: Vec<SatelliteStreak>,
    pub sources: Vec<ExtendedSource>,
}

/// One sensor sample that gathers charge by itself (034). Sensor pixels, unbinned.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct HotPixel {
    pub x: u32,
    pub y: u32,
    pub electrons_per_s: f64,
}

/// The sensor's own signal, there with or without light (034).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct SensorPattern {
    pub hot_pixels: Vec<HotPixel>,
    /// Counts from the pattern's lowest column to its highest; 0.0 is no pattern.
    pub column_amplitude: f64,
}

/// An evenly lit panel in front of the telescope (034).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct FlatPanel {
    /// Electrons a second in a sample whose filter passes all of it, before vignetting.
    pub electrons_per_s: f64,
    /// Relative light in red, green and blue.
    pub colour: [f64; 3],
}

/// A disc on the sensor that passes less light (034). Sensor pixels, unbinned.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct DustShadow {
    pub x: f64,
    pub y: f64,
    pub radius_px: f64,
    pub depth: f64,
}

/// What light meets on its way to the sensor (034).
#[derive(Clone, Debug, PartialEq)]
pub struct LightPath {
    /// A cover on the telescope: no light at all.
    pub cover: bool,
    pub flat_panel: Option<FlatPanel>,
    /// Light at the sensor's corner as a share of the light at its centre; 1.0 is none lost.
    pub corner_light: f64,
    pub dust: Vec<DustShadow>,
}

impl Default for LightPath {
    fn default() -> Self {
        Self {
            cover: false,
            flat_panel: None,
            corner_light: 1.0,
            dust: Vec::new(),
        }
    }
}

/// An artificial star seen out of focus through a mirror whose axis misses the
/// star. Places are in millimetres on the sensor from the middle of the whole
/// sensor, x to the right and y down.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CollimationRing {
    pub star_x_mm: f64,
    pub star_y_mm: f64,
    /// Where the mirror's axis meets the sensor.
    pub axis_x_mm: f64,
    pub axis_y_mm: f64,
    /// The ring's width; a negative one is the other side of focus.
    pub across_mm: f64,
    /// How much brighter the mirror's right edge is than its middle.
    pub shade: f64,
    /// The shadow's middle, right of the mirror's, in mirror radii.
    pub shadow_x: f64,
}

impl CollimationRing {
    pub(crate) fn is_finite(&self) -> bool {
        [
            self.star_x_mm,
            self.star_y_mm,
            self.axis_x_mm,
            self.axis_y_mm,
            self.across_mm,
            self.shade,
            self.shadow_x,
        ]
        .iter()
        .all(|value| value.is_finite())
    }

    /// Where the light of the mirror's point `(x, y)`, in mirror radii, lands,
    /// in millimetres: the ring's own place and third-order coma.
    fn lands(&self, x: f64, y: f64) -> (f64, f64) {
        let b = 1.0 / (16.0 * RING_F_RATIO * RING_F_RATIO);
        let (hx, hy) = (
            self.star_x_mm - self.axis_x_mm,
            self.star_y_mm - self.axis_y_mm,
        );
        let (s, c, d) = (x * x + y * y, x * x - y * y, 2.0 * x * y);
        let half = self.across_mm / 2.0;
        (
            self.star_x_mm + half * x + b * (2.0 * s * hx + c * hx + d * hy),
            self.star_y_mm + half * y + b * (2.0 * s * hy + d * hx - c * hy),
        )
    }
}

/// The imaging optics. Pixels are (x, y); the field is horizontal, in degrees.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ImagingOptics {
    pub width: u32,
    pub height: u32,
    pub fov_deg: f64,
    /// The imaging angle: positive turns frame-up toward the finder frame's
    /// left.
    pub angle_deg: f64,
    pub focus_error: f64,
    pub pixel_um: f64,
}

impl Default for ImagingOptics {
    fn default() -> Self {
        Self {
            width: 1236,
            height: 822,
            fov_deg: 0.75,
            angle_deg: 17.0,
            focus_error: 0.0,
            pixel_um: 19.12,
        }
    }
}

/// Where an imaging frame points, independent of any solve.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ImagingTruth {
    /// J2000 degrees of the frame's centre.
    pub ra_deg: f64,
    pub dec_deg: f64,
    /// The angle of frame-up east of celestial north, 0 to 360.
    pub up_east_of_north_deg: f64,
    pub arcsec_per_px: f64,
}

/// A star of the simulated field.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SimStar {
    pub ra_deg: f64,
    pub dec_deg: f64,
    pub magnitude: f64,
    /// Relative response in red, green and blue.
    pub colour: [f64; 3],
}

/// A Dec band's height, in degrees.
const BAND_DEG: f64 = 0.25;

/// The cells of a Dec band: the cells the plan's field cuts the sky into.
fn cells(band: i64) -> u32 {
    let middle = -90.0 + BAND_DEG * band as f64 + BAND_DEG / 2.0;
    (360.0 * middle.to_radians().cos() / BAND_DEG)
        .round()
        .max(1.0) as u32
}

/// One cell's stars: a Poisson count of the plan's density over the cell's
/// exact area, then a place, a magnitude and a colour from four uniforms.
fn cell_stars(seed: u64, band: i64, cell: u32) -> Vec<SimStar> {
    let count = cells(band);
    let delta = 360.0 / f64::from(count);
    let dec_lo = -90.0 + BAND_DEG * band as f64;
    let (dec_lo_r, dec_hi_r) = (dec_lo.to_radians(), (dec_lo + BAND_DEG).to_radians());
    let area = delta.to_radians() * (dec_hi_r.sin() - dec_lo_r.sin()) * (180.0 / PI).powi(2);
    // The plan names the cell's frame as j·2²⁰ + i, but SplitMix64's frames
    // sit one draw apart on one orbit, and its Poisson draws come in pairs, so
    // neighbouring cells of a band would draw the same stars and the field
    // would hold repeated magnitudes (US2-S8). Mixing the frame through the
    // golden constant spreads the cells; a cell still depends only on the
    // seed and its place on the sky.
    let frame = (band as u64 * (1_u64 << 20) + u64::from(cell)).wrapping_mul(0x9e3779b97f4a7c15);
    let mut random = SplitMix64::new(seed, frame);
    let mut stars = Vec::new();
    for _ in 0..random.poisson(STARS_PER_SQ_DEG * area) as usize {
        let ra = f64::from(cell) * delta + delta * random.uniform();
        let dec = dec_lo + BAND_DEG * random.uniform();
        let uniform = random.uniform();
        let magnitude =
            8.0 + (1.0 + uniform * (10f64.powf(MAG_SLOPE * 8.0) - 1.0)).log10() / MAG_SLOPE;
        let colour_uniform = random.uniform();
        stars.push(SimStar {
            ra_deg: ra,
            dec_deg: dec,
            magnitude,
            colour: [0.6 + 0.8 * colour_uniform, 1.0, 1.4 - 0.8 * colour_uniform],
        });
    }
    stars
}

/// The seeded field's stars within `radius_deg` of a place, brightest first.
/// The field depends only on the seed and the place on the sky.
pub fn deep_field(seed: u64, ra_deg: f64, dec_deg: f64, radius_deg: f64) -> Vec<SimStar> {
    assert!(ra_deg.is_finite() && dec_deg.is_finite() && dec_deg.abs() <= 90.0);
    assert!(radius_deg.is_finite() && radius_deg >= 0.0);
    let centre = UnitVector::from_radec(ra_deg.to_radians(), dec_deg.to_radians());
    let dec_lo = (dec_deg - radius_deg).max(-90.0);
    let dec_hi = (dec_deg + radius_deg).min(90.0);
    if dec_lo > dec_hi {
        return Vec::new();
    }
    // The RA reach of the circle, as far as the meridian from the pole that
    // touches it: asin(sin r / cos dec), or the whole sky at the pole.
    let (sin_r, cos_dec) = (radius_deg.to_radians().sin(), dec_deg.to_radians().cos());
    let half = if sin_r >= cos_dec {
        180.0
    } else {
        (sin_r / cos_dec).asin().to_degrees()
    };
    let mut stars = Vec::new();
    let band_lo = ((dec_lo + 90.0) / BAND_DEG).floor() as i64;
    let band_hi = (((dec_hi + 90.0) / BAND_DEG).floor() as i64).min(719);
    for band in band_lo..=band_hi {
        let count = cells(band);
        let delta = 360.0 / f64::from(count);
        let first = ((ra_deg - half) / delta).floor() as i64;
        let last = ((ra_deg + half) / delta).floor() as i64;
        // A reach that spans the band holds each cell once, not more.
        let touched: Box<dyn Iterator<Item = i64>> = if last - first + 1 >= count as i64 {
            Box::new(0..count as i64)
        } else {
            Box::new(first..=last)
        };
        for cell in touched.map(|index| index.rem_euclid(count as i64) as u32) {
            for star in cell_stars(seed, band, cell) {
                let place =
                    UnitVector::from_radec(star.ra_deg.to_radians(), star.dec_deg.to_radians());
                if math_core::angular_distance(centre, place).to_degrees() <= radius_deg {
                    stars.push(star);
                }
            }
        }
    }
    stars.sort_by(|a, b| {
        a.magnitude
            .total_cmp(&b.magnitude)
            .then_with(|| a.ra_deg.total_cmp(&b.ra_deg))
    });
    stars
}

/// What a camera whose cable is out answers everything with.
pub const UNPLUGGED: &str = "the simulated imaging camera is unplugged";

/// The words of a settings change refused while the camera is still stopping
/// an aborted exposure (054), as a real camera's driver refuses one.
pub const STILL_STOPPING: &str =
    "the camera refused the settings: it is still stopping an exposure";

/// The settings in force, whether an exposure runs, how many aborts have been
/// asked for, how many frames this camera has delivered, and until when the
/// settings are refused after an abort (054).
struct State {
    settings: ImagingSettings,
    exposing: bool,
    aborts: u64,
    frames: u64,
    refused_until: Option<tokio::time::Instant>,
}

/// Clears the exposing mark on every way out, a dropped future included.
struct ExposingGuard<'a>(&'a Mutex<State>);
impl Drop for ExposingGuard<'_> {
    fn drop(&mut self) {
        self.0.lock().unwrap().exposing = false;
    }
}

/// One exposure's fixed inputs: the settings, optics and axes in force when
/// it began, its length and the frame number its noise comes from.
struct Shot {
    settings: ImagingSettings,
    sensor_pattern: SensorPattern,
    light_path: LightPath,
    scene: Scene,
    collimation: Option<CollimationRing>,
    optics: ImagingOptics,
    rotation0: RotationMatrix,
    rotation1: RotationMatrix,
    seconds: f64,
    exposure_ms: f64,
    start_s: f64,
    frame_number: u64,
}

/// A 16-bit colour camera that looks where the main telescope looks, seeded
/// and repeatable, with the sky, its noise and the seeded field of
/// [`deep_field`].
pub struct SimImagingCamera {
    simulator: Simulator,
    seed: u64,
    stars: Option<Vec<SimStar>>,
    noise: bool,
    /// How long after an abort of an exposure the settings are refused (054).
    abort_settle: Duration,
    state: Mutex<State>,
    abort: Notify,
}

impl SimImagingCamera {
    /// The rig's camera: the deep field, noise on, seed 13.
    pub fn new(simulator: Simulator) -> Self {
        let (width, height) = {
            let optics = simulator.imaging_optics();
            (optics.width, optics.height)
        };
        Self {
            simulator,
            seed: 13,
            stars: None,
            noise: true,
            abort_settle: Duration::ZERO,
            state: Mutex::new(State {
                settings: ImagingSettings {
                    gain: Some(120.0),
                    offset: Some(10.0),
                    binning: Some(1),
                    roi: Some(Roi {
                        x: 0,
                        y: 0,
                        width,
                        height,
                    }),
                    cooler_on: Some(false),
                    set_temp_c: None,
                },
                exposing: false,
                aborts: 0,
                frames: 0,
                refused_until: None,
            }),
            abort: Notify::new(),
        }
    }

    pub fn with_seed(mut self, seed: u64) -> Self {
        self.seed = seed;
        self
    }

    /// Refuse every settings change that names a setting, with
    /// [`STILL_STOPPING`], for `settle` after each abort of an exposure, as a
    /// real camera's driver can while it stops one (054). Zero, the default,
    /// refuses none.
    pub fn with_abort_settle(mut self, settle: Duration) -> Self {
        self.abort_settle = settle;
        self
    }

    /// Draw these stars and no others.
    pub fn with_stars(mut self, stars: Vec<SimStar>) -> Self {
        self.stars = Some(stars);
        self
    }

    pub fn with_noise(mut self, on: bool) -> Self {
        self.noise = on;
        self
    }

    /// How many frames this camera has delivered. An aborted exposure takes
    /// none, so the frame number counts the frames delivered.
    pub fn frames_taken(&self) -> u64 {
        self.state.lock().unwrap().frames
    }

    /// The description: the optics in force and this camera's own constants.
    fn info(&self) -> ImagingInfo {
        let optics = self.simulator.imaging_optics();
        ImagingInfo {
            model: "simulated imaging camera".into(),
            serial: Some("SIM-0001".into()),
            width: optics.width,
            height: optics.height,
            pixel_um: optics.pixel_um,
            bits: 16,
            bayer: Some(BayerPattern::Rggb),
            exposure_ms: Range {
                min: 1.0,
                max: 3_600_000.0,
            },
            gain: Some(Range {
                min: 0.0,
                max: 300.0,
            }),
            offset: Some(Range {
                min: 0.0,
                max: 100.0,
            }),
            binnings: vec![1, 2],
            cooler: true,
        }
    }

    fn plugged_in(&self) -> Result<(), ImagingError> {
        match self.simulator.imaging_answers() {
            true => Ok(()),
            false => Err(ImagingError::Failed(UNPLUGGED.to_string())),
        }
    }

    /// The field this exposure draws: the stars it was given, or the seeded
    /// field about the truth at its start, out to half the frame's diagonal
    /// plus 0.05 degrees.
    fn stars_for(&self, shot: &Shot) -> Cow<'_, [SimStar]> {
        if let Some(stars) = &self.stars {
            return Cow::Borrowed(stars);
        }
        let boresight = UnitVector {
            x: shot.rotation0.rows[0][0],
            y: shot.rotation0.rows[0][1],
            z: shot.rotation0.rows[0][2],
        };
        let (ra, dec) = boresight.to_radec();
        let diagonal = 0.5
            * (f64::from(shot.optics.width).hypot(f64::from(shot.optics.height)))
            * shot.optics.fov_deg
            / f64::from(shot.optics.width);
        Cow::Owned(deep_field(
            FIELD_SEED,
            ra.to_degrees(),
            dec.to_degrees(),
            diagonal + 0.05,
        ))
    }

    /// One frame: stars, sky and noise as electrons, then counts, binning
    /// and rounding, by plan.md § A frame.
    fn render(&self, shot: &Shot, stars: &[SimStar]) -> ImagingFrame {
        let binning = shot.settings.binning.unwrap_or(1).max(1);
        let roi = shot.settings.roi.unwrap_or_default();
        let width = roi.width as usize;
        let height = roi.height as usize;
        let mut electrons = vec![0.0; width * height];
        let sigma = (PSF_SIGMA_PX * PSF_SIGMA_PX
            + (FOCUS_SIGMA_PX * shot.optics.focus_error).powi(2))
        .sqrt();
        let reach = (sigma.mul_add(4.0, 1.0)).ceil() as i64;
        let camera = PinholeCamera::new(
            f64::from(shot.optics.width),
            f64::from(shot.optics.height),
            shot.optics.fov_deg.to_radians(),
        );
        // The ring stands in place of the stars.
        let stars = match shot.collimation {
            Some(_) => &[],
            None => stars,
        };
        for star in stars {
            let Some(p0) = place(&camera, &shot.rotation0, star.ra_deg, star.dec_deg) else {
                continue;
            };
            let Some(p1) = place(&camera, &shot.rotation1, star.ra_deg, star.dec_deg) else {
                continue;
            };
            // The smear is drawn along the straight line from the star's
            // place at the start to its place at the end.
            let steps = (p1.0 - p0.0).hypot(p1.1 - p0.1).ceil().clamp(1.0, 64.0) as u32;
            let electrons_total =
                ELECTRONS_MAG10_PER_S * 10f64.powf(-0.4 * (star.magnitude - 10.0)) * shot.seconds;
            for step in 0..steps {
                let along = (f64::from(step) + 0.5) / f64::from(steps);
                let (px, py) = (p0.0 + along * (p1.0 - p0.0), p0.1 + along * (p1.1 - p0.1));
                // The samples whose column and row are each within reach of
                // the point, a square box, clipped to the region.
                let columns = (
                    (px - reach as f64 - 0.5).ceil() as i64,
                    (px + reach as f64 - 0.5).floor() as i64,
                );
                let rows = (
                    (py - reach as f64 - 0.5).ceil() as i64,
                    (py + reach as f64 - 0.5).floor() as i64,
                );
                let point = electrons_total / f64::from(steps);
                for row in
                    rows.0.max(i64::from(roi.y))..=rows.1.min(i64::from(roi.y + roi.height) - 1)
                {
                    for column in columns.0.max(i64::from(roi.x))
                        ..=columns.1.min(i64::from(roi.x + roi.width) - 1)
                    {
                        let distance =
                            (column as f64 + 0.5 - px).powi(2) + (row as f64 + 0.5 - py).powi(2);
                        // The sensor's mosaic: red at an even column and row,
                        // blue at odd and odd, green otherwise.
                        let filter = match (column % 2, row % 2) {
                            (0, 0) => 0,
                            (1, 1) => 2,
                            _ => 1,
                        };
                        let index = (row - i64::from(roi.y)) as usize * width
                            + (column - i64::from(roi.x)) as usize;
                        electrons[index] +=
                            point * star.colour[filter] * (-distance / (2.0 * sigma * sigma)).exp()
                                / (TAU * sigma * sigma);
                    }
                }
            }
        }
        if let Some(ring) = &shot.collimation {
            if !shot.light_path.cover && shot.light_path.flat_panel.is_none() {
                add_ring(&mut electrons, shot, ring);
            }
        }
        if !shot.light_path.cover {
            if let Some(panel) = shot.light_path.flat_panel {
                for (index, sample) in electrons.iter_mut().enumerate() {
                    let x = roi.x + (index % width) as u32;
                    let y = roi.y + (index / width) as u32;
                    let filter = match (x % 2, y % 2) {
                        (0, 0) => 0,
                        (1, 1) => 2,
                        _ => 1,
                    };
                    *sample = panel.electrons_per_s * shot.seconds * panel.colour[filter];
                }
            } else {
                // The sky falls on every sample of the region.
                let sky = SKY_E_PER_S * shot.seconds;
                for sample in &mut electrons {
                    *sample += sky;
                }
                add_scene(&mut electrons, shot, &camera, sigma);
            }
            // Light is attenuated at sensor coordinates, before the sensor's own charge.
            if shot.light_path.corner_light != 1.0 || !shot.light_path.dust.is_empty() {
                let half_w = f64::from(shot.optics.width) / 2.0;
                let half_h = f64::from(shot.optics.height) / 2.0;
                let radius_squared = half_w * half_w + half_h * half_h;
                for (index, sample) in electrons.iter_mut().enumerate() {
                    let x = f64::from(roi.x) + (index % width) as f64 + 0.5;
                    let y = f64::from(roi.y) + (index / width) as f64 + 0.5;
                    let vignette = 1.0
                        - (1.0 - shot.light_path.corner_light)
                            * ((x - half_w).powi(2) + (y - half_h).powi(2))
                            / radius_squared;
                    let mut dust = 1.0;
                    for shadow in &shot.light_path.dust {
                        if (x - shadow.x).powi(2) + (y - shadow.y).powi(2)
                            <= shadow.radius_px.powi(2)
                        {
                            dust *= 1.0 - shadow.depth;
                        }
                    }
                    *sample *= vignette * dust;
                }
            }
        }
        // Hot pixels gather charge even under the cover, before shot and read noise.
        for hot in &shot.sensor_pattern.hot_pixels {
            if hot.x >= roi.x && hot.y >= roi.y {
                let (x, y) = (hot.x - roi.x, hot.y - roi.y);
                if x < roi.width && y < roi.height {
                    electrons[y as usize * width + x as usize] +=
                        hot.electrons_per_s * shot.seconds;
                }
            }
        }
        if self.noise {
            let mut random = SplitMix64::new(self.seed, shot.frame_number);
            for sample in &mut electrons {
                let deviation = (*sample + READ_NOISE_E * READ_NOISE_E).sqrt();
                *sample += deviation * random.normal();
            }
        }
        // Electrons become counts; binning 2 averages samples of the same
        // colour, keeping the mosaic; rounding is half away from zero.
        let counts = ADU_PER_OFFSET * shot.settings.offset.unwrap_or(0.0);
        let scale = ADU_PER_E_AT_GAIN_0 * 10f64.powf(shot.settings.gain.unwrap_or(0.0) / 200.0);
        let sensor_counts = |index: usize| {
            let value = counts + electrons[index] * scale;
            if shot.sensor_pattern.column_amplitude == 0.0 {
                value
            } else {
                let x = roi.x + (index % width) as u32;
                value + shot.sensor_pattern.column_amplitude * (f64::from(x % 8) / 7.0 - 0.5)
            }
        };
        let delivered = |value: f64| (value.round().clamp(0.0, 65535.0) as u16).to_le_bytes();
        let mut samples = Vec::with_capacity(width * height * 2);
        if binning == 1 {
            for index in 0..electrons.len() {
                samples.extend_from_slice(&delivered(sensor_counts(index)));
            }
        } else {
            for row in 0..height / 2 {
                for column in 0..width / 2 {
                    // The four same-colour region samples the delivered one
                    // averages, of which those inside the region count.
                    let x0 = 2 * (column - column % 2) + column % 2;
                    let y0 = 2 * (row - row % 2) + row % 2;
                    let mut sum = 0.0;
                    let mut inside = 0.0;
                    for (dx, dy) in [(0, 0), (2, 0), (0, 2), (2, 2)] {
                        let (x, y) = (x0 + dx, y0 + dy);
                        if x < width && y < height {
                            sum += sensor_counts(y * width + x);
                            inside += 1.0;
                        }
                    }
                    samples.extend_from_slice(&delivered(sum / inside));
                }
            }
        }
        let (temp_c, _) = cooler(&shot.settings);
        ImagingFrame {
            samples,
            width: roi.width / binning,
            height: roi.height / binning,
            bits: 16,
            bayer: Some(BayerPattern::Rggb),
            start_s: shot.start_s,
            end_s: shot.start_s + shot.seconds,
            exposure_ms: shot.exposure_ms,
            gain: shot.settings.gain,
            offset: shot.settings.offset,
            binning,
            temp_c: Some(temp_c),
            roi,
        }
    }
}

/// Scene light joins stars and sky before vignetting, dust and shot noise.
fn add_scene(electrons: &mut [f64], shot: &Shot, camera: &PinholeCamera, sigma: f64) {
    // The artificial star's ring stands in place of the deep-sky objects too.
    let sources: &[ExtendedSource] = match shot.collimation {
        Some(_) => &[],
        None => &shot.scene.sources,
    };
    if sources.is_empty() && shot.scene.satellites.is_empty() {
        return;
    }
    let roi = shot.settings.roi.unwrap_or_default();
    let scale = 206_264.806 * 2.0 * (shot.optics.fov_deg.to_radians() / 2.0).tan()
        / f64::from(shot.optics.width);
    for source in sources {
        let Some(p0) = place(camera, &shot.rotation0, source.ra_deg, source.dec_deg) else {
            continue;
        };
        let Some(p1) = place(camera, &shot.rotation1, source.ra_deg, source.dec_deg) else {
            continue;
        };
        let (px, py) = ((p0.0 + p1.0) / 2.0, (p0.1 + p1.1) / 2.0);
        let s = source.sigma_arcsec / scale;
        let reach = (4.0 * s).ceil() + 1.0;
        add_profile(
            electrons,
            roi,
            ((px - reach, py - reach), (px + reach, py + reach)),
            |x, y, filter| {
                let distance_squared = (x - px).powi(2) + (y - py).powi(2);
                if distance_squared > reach * reach {
                    return 0.0;
                }
                source.electrons_per_s
                    * shot.seconds
                    * source.colour[filter]
                    * (-distance_squared / (2.0 * s * s)).exp()
            },
        );
    }
    let reach = (4.0 * sigma).ceil() + 1.0;
    for satellite in &shot.scene.satellites {
        if !satellite.frames.contains(&shot.frame_number) {
            continue;
        }
        let (ax, ay) = satellite.from;
        let (bx, by) = satellite.to;
        let (dx, dy) = (bx - ax, by - ay);
        let length_squared = dx * dx + dy * dy;
        add_profile(
            electrons,
            roi,
            (
                (ax.min(bx) - reach, ay.min(by) - reach),
                (ax.max(bx) + reach, ay.max(by) + reach),
            ),
            |x, y, _filter| {
                let along = if length_squared == 0.0 {
                    0.0
                } else {
                    (((x - ax) * dx + (y - ay) * dy) / length_squared).clamp(0.0, 1.0)
                };
                let distance_squared =
                    (x - ax - along * dx).powi(2) + (y - ay - along * dy).powi(2);
                if distance_squared > reach * reach {
                    return 0.0;
                }
                satellite.electrons * (-distance_squared / (2.0 * sigma * sigma)).exp()
            },
        );
    }
}

/// The artificial star's ring: the mirror's points laid down where their light
/// lands, then blurred, and added to the exposure's region.
fn add_ring(electrons: &mut [f64], shot: &Shot, ring: &CollimationRing) {
    let pixel_mm = shot.optics.pixel_um / 1000.0;
    let middle = (
        f64::from(shot.optics.width) / 2.0,
        f64::from(shot.optics.height) / 2.0,
    );
    // Enough points across the mirror for three to a sample across the ring.
    let across = (3.0 * ring.across_mm.abs() / pixel_mm)
        .ceil()
        .clamp(256.0, 2048.0) as usize;
    let mut points = Vec::new();
    let mut shares = 0.0;
    for row in 0..across {
        let y = (row as f64 + 0.5) * 2.0 / across as f64 - 1.0;
        for column in 0..across {
            let x = (column as f64 + 0.5) * 2.0 / across as f64 - 1.0;
            if x * x + y * y > 1.0 || (x - ring.shadow_x).hypot(y) <= RING_SHADOW {
                continue;
            }
            let (mm_x, mm_y) = ring.lands(x, y);
            let share = 1.0 + ring.shade * x;
            shares += share;
            // Sensor pixels, measured from the first sample's centre.
            points.push((
                middle.0 + mm_x / pixel_mm - 0.5,
                middle.1 + mm_y / pixel_mm - 0.5,
                share,
            ));
        }
    }
    // Sharing a point between its four samples blurs by a sixth of a sample
    // squared, so the Gaussian that follows leaves that much out.
    let sigma = RING_BLUR_MM / pixel_mm;
    let rest = (sigma * sigma - 1.0 / 6.0).max(0.01).sqrt();
    let reach = (4.0 * rest).ceil() as i64;
    let mut kernel: Vec<f64> = (-reach..=reach)
        .map(|step| (-((step * step) as f64) / (2.0 * rest * rest)).exp())
        .collect();
    let sum: f64 = kernel.iter().sum();
    kernel.iter_mut().for_each(|weight| *weight /= sum);

    let low = |values: &mut dyn Iterator<Item = f64>| values.fold(f64::INFINITY, f64::min);
    let high = |values: &mut dyn Iterator<Item = f64>| values.fold(f64::NEG_INFINITY, f64::max);
    let left = low(&mut points.iter().map(|p| p.0)).floor() as i64;
    let top = low(&mut points.iter().map(|p| p.1)).floor() as i64;
    let columns = (high(&mut points.iter().map(|p| p.0)).floor() as i64 + 2 - left) as usize;
    let rows = (high(&mut points.iter().map(|p| p.1)).floor() as i64 + 2 - top) as usize;
    let margin = reach as usize;
    let (wide, tall) = (columns + 2 * margin, rows + 2 * margin);
    let mut laid = vec![0.0; wide * tall];
    let each = RING_E_PER_S * shot.seconds / shares;
    for (x, y, share) in points {
        let (column, row) = (x.floor(), y.floor());
        let (fx, fy) = (x - column, y - row);
        let index = (row as i64 - top) as usize * wide
            + (column as i64 - left) as usize
            + margin * wide
            + margin;
        let light = each * share;
        laid[index] += light * (1.0 - fx) * (1.0 - fy);
        laid[index + 1] += light * fx * (1.0 - fy);
        laid[index + wide] += light * (1.0 - fx) * fy;
        laid[index + wide + 1] += light * fx * fy;
    }
    // Blur along the rows, then along the columns.
    let blur = |from: &[f64], step: usize| {
        let mut into = vec![0.0; from.len()];
        for (index, &light) in from.iter().enumerate() {
            if light != 0.0 {
                for (offset, weight) in kernel.iter().enumerate() {
                    into[index + offset * step - margin * step] += light * weight;
                }
            }
        }
        into
    };
    let blurred = blur(&blur(&laid, 1), wide);
    let roi = shot.settings.roi.unwrap_or_default();
    for (index, light) in blurred.iter().enumerate() {
        let column = left - reach + (index % wide) as i64 - i64::from(roi.x);
        let row = top - reach + (index / wide) as i64 - i64::from(roi.y);
        if (0..i64::from(roi.width)).contains(&column) && (0..i64::from(roi.height)).contains(&row)
        {
            electrons[row as usize * roi.width as usize + column as usize] += light;
        }
    }
}

/// Visit sample centres in a sensor-coordinate box, clipped to the exposure's region.
fn add_profile(
    electrons: &mut [f64],
    roi: Roi,
    bounds: ((f64, f64), (f64, f64)),
    profile: impl Fn(f64, f64, usize) -> f64,
) {
    let ((min_x, min_y), (max_x, max_y)) = bounds;
    let columns = ((min_x - 0.5).ceil() as i64).max(i64::from(roi.x))
        ..=((max_x - 0.5).floor() as i64).min(i64::from(roi.x + roi.width) - 1);
    let rows = ((min_y - 0.5).ceil() as i64).max(i64::from(roi.y))
        ..=((max_y - 0.5).floor() as i64).min(i64::from(roi.y + roi.height) - 1);
    for row in rows {
        for column in columns.clone() {
            let filter = match (column % 2, row % 2) {
                (0, 0) => 0,
                (1, 1) => 2,
                _ => 1,
            };
            let index = (row - i64::from(roi.y)) as usize * roi.width as usize
                + (column - i64::from(roi.x)) as usize;
            electrons[index] += profile(column as f64 + 0.5, row as f64 + 0.5, filter);
        }
    }
}

/// The cooler's rule: with the cooler off, or on with no set temperature, the
/// sensor reads 20.0 °C at power 0.0; on with a set temperature `T`, it reads
/// `T` at power `clamp(2.5·(20 − T), 0, 100)`.
fn cooler(settings: &ImagingSettings) -> (f64, f64) {
    match (settings.cooler_on, settings.set_temp_c) {
        (Some(true), Some(temp)) => (temp, (2.5 * (20.0 - temp)).clamp(0.0, 100.0)),
        _ => (20.0, 0.0),
    }
}

/// A sky direction's place in the frame, as (x, y), or none behind the boresight.
fn place(
    camera: &PinholeCamera,
    rotation: &RotationMatrix,
    ra_deg: f64,
    dec_deg: f64,
) -> Option<(f64, f64)> {
    let direction = UnitVector::from_radec(ra_deg.to_radians(), dec_deg.to_radians());
    let local = rotation.rotate(direction);
    if local.x <= 0.0 {
        return None;
    }
    let (pixels, _) = camera.project(&[local]);
    let (y, x) = pixels[0];
    Some((x, y))
}

impl ImagingCamera for SimImagingCamera {
    fn describe(&self) -> ImagingFuture<'_, ImagingInfo> {
        Box::pin(async move {
            self.plugged_in()?;
            Ok(self.info())
        })
    }

    fn status(&self) -> ImagingFuture<'_, ImagingStatus> {
        Box::pin(async move {
            self.plugged_in()?;
            let state = self.state.lock().unwrap();
            let (temp_c, cooler_power) = cooler(&state.settings);
            Ok(ImagingStatus {
                temp_c: Some(temp_c),
                cooler_power: Some(cooler_power),
                set_temp_c: state.settings.set_temp_c,
                exposing: state.exposing,
            })
        })
    }

    fn apply<'a>(&'a self, settings: &'a ImagingSettings) -> ImagingFuture<'a, ImagingSettings> {
        Box::pin(async move {
            self.plugged_in()?;
            let mut state = self.state.lock().unwrap();
            // While an exposure runs, an empty edit answers the settings in
            // force and any other is Busy before any check, changing nothing.
            if state.exposing {
                if *settings == ImagingSettings::default() {
                    return Ok(state.settings.clone());
                }
                return Err(ImagingError::Busy);
            }
            // After an abort, a camera still stopping its exposure refuses any
            // change that names a setting, until its settle has passed (054).
            if *settings != ImagingSettings::default()
                && state
                    .refused_until
                    .is_some_and(|until| tokio::time::Instant::now() < until)
            {
                return Err(ImagingError::Failed(STILL_STOPPING.to_string()));
            }
            let merged = check_settings(&self.info(), &state.settings, settings)?;
            state.settings = merged.clone();
            Ok(merged)
        })
    }

    fn expose<'a>(&'a self, exposure: &'a Exposure) -> ImagingFuture<'a, ImagingFrame> {
        Box::pin(async move {
            self.plugged_in()?;
            check_exposure(&self.info(), exposure)?;
            // The settings in force are fixed here, and their region is the
            // frame's roi; the frame number is the next one this camera
            // delivers.
            let (settings, frame_number, aborts, (sensor_pattern, light_path), scene) = {
                let mut state = self.state.lock().unwrap();
                if state.exposing {
                    return Err(ImagingError::Busy);
                }
                state.exposing = true;
                (
                    state.settings.clone(),
                    state.frames,
                    state.aborts,
                    self.simulator.imaging_bench.lock().unwrap().clone(),
                    self.simulator.scene(),
                )
            };
            let _clear = ExposingGuard(&self.state);
            let start_s = self.simulator.clock().node_now();
            let collimation = self.simulator.collimation();
            let (rotation0, optics) = self
                .simulator
                .imaging_rotation_at(self.simulator.clock().now());
            let wait = tokio::time::sleep(Duration::from_secs_f64(exposure.exposure_ms / 1000.0));
            tokio::pin!(wait);
            loop {
                tokio::select! {
                    _ = &mut wait => break,
                    _ = self.abort.notified() => {
                        // A permit an older exposure left behind is not ours.
                        let asked = self.state.lock().unwrap().aborts;
                        if asked != aborts {
                            return Err(ImagingError::Aborted);
                        }
                    }
                }
            }
            let rotation1 = self
                .simulator
                .imaging_rotation_at(self.simulator.clock().now())
                .0;
            self.plugged_in()?;
            let shot = Shot {
                settings,
                sensor_pattern,
                light_path,
                scene,
                collimation,
                optics,
                rotation0,
                rotation1,
                seconds: exposure.exposure_ms / 1000.0,
                exposure_ms: exposure.exposure_ms,
                start_s,
                frame_number,
            };
            let stars = if shot.collimation.is_some()
                || shot.light_path.cover
                || shot.light_path.flat_panel.is_some()
            {
                Cow::Borrowed(&[][..])
            } else {
                self.stars_for(&shot)
            };
            let frame = self.render(&shot, &stars);
            self.state.lock().unwrap().frames += 1;
            Ok(frame)
        })
    }

    fn abort(&self) -> ImagingFuture<'_, ()> {
        Box::pin(async move {
            let mut state = self.state.lock().unwrap();
            if state.exposing {
                state.aborts += 1;
                if !self.abort_settle.is_zero() {
                    state.refused_until = Some(tokio::time::Instant::now() + self.abort_settle);
                }
                drop(state);
                self.abort.notify_one();
            }
            Ok(())
        })
    }
}
