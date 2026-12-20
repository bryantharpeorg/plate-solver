//! Focus (033): the focus reading, the focus region, the focus record and the
//! verdict.
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use super::{
    relation::CameraId,
    solver::{ImagingSolver, Region, SolveError, SolveFrame},
};

pub mod aid;
pub mod run;
pub mod star;

/// Fewer stars than this in a star measure are no reading.
pub const MIN_STARS: u32 = 5;
/// A star measure above this many frame pixels is "far out". 20 frame pixels is
/// ASTAP's limit on a mono frame, and half of it on a colour mosaic that the
/// adapter averages 2 × 2 (`docs/research/2026-11-15-imaging-camera.md` § 3.
/// ASTAP).
pub const FAR_OUT_PX: f64 = 20.0;

/// What one imaging frame, or a region of it, says about focus.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct FocusReading {
    pub frame_id: u64,
    /// The median half-flux diameter in sensor pixels.
    pub px: f64,
    /// The same in arcseconds, when a scale was given.
    pub arcsec: Option<f64>,
    pub stars: u32,
    /// The part of the sensor that was measured, in sensor pixels.
    pub region: Region,
    /// The middle of the exposure, console Unix seconds.
    pub at: f64,
}

/// Why a frame, or a region of it, says nothing about focus.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Unmeasurable {
    TooFewStars {
        stars: u32,
    },
    /// The size in sensor pixels, for showing only.
    FarOut {
        px: f64,
        stars: u32,
    },
}

pub type Read = Result<FocusReading, Unmeasurable>;

/// `region` is in the frame's pixels; `None` is the whole frame. `scale` is
/// arcseconds a sensor pixel.
pub async fn read(
    solver: &dyn ImagingSolver,
    frame: SolveFrame,
    frame_id: u64,
    region: Option<Region>,
    scale: Option<f64>,
) -> Result<Read, SolveError> {
    let binning = frame.binning;
    // The solver's own too-few-stars is a reading that says nothing, whatever
    // its words; any other error of the solver is `read`'s own, unchanged.
    let measure = match solver.measure(frame.clone(), region).await {
        Ok(measure) => measure,
        Err(SolveError::TooFewStars { .. }) => {
            return Ok(Err(Unmeasurable::TooFewStars { stars: 0 }));
        }
        Err(error) => return Err(error),
    };
    if measure.stars < MIN_STARS {
        return Ok(Err(Unmeasurable::TooFewStars {
            stars: measure.stars,
        }));
    }
    // The star measure is in the frame's own pixels, so the limit is read there
    // and the reading is the size in sensor pixels.
    if measure.half_flux_px > FAR_OUT_PX {
        return Ok(Err(Unmeasurable::FarOut {
            px: measure.half_flux_px * f64::from(binning),
            stars: measure.stars,
        }));
    }
    let r = region.unwrap_or(Region {
        x: 0,
        y: 0,
        width: frame.width,
        height: frame.height,
    });
    let px = measure.half_flux_px * f64::from(binning);
    Ok(Ok(FocusReading {
        frame_id,
        px,
        arcsec: scale.map(|scale| px * scale),
        stars: measure.stars,
        region: Region {
            x: frame.roi.x + r.x * binning,
            y: frame.roi.y + r.y * binning,
            width: r.width * binning,
            height: r.height * binning,
        },
        at: frame.start + frame.exposure_s / 2.0,
    }))
}

/// Tiles across and down (FR-006).
pub const GRID: u32 = 3;

/// One of the nine tiles of the sensor (FR-006).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Tile {
    pub col: u32,
    pub row: u32,
}

impl Tile {
    /// `None` unless both are below `GRID`.
    pub fn new(col: u32, row: u32) -> Option<Self> {
        (col < GRID && row < GRID).then_some(Self { col, row })
    }
}

/// The sensor pixels of a tile of `sensor`, for a camera at `binning` (FR-006):
/// a third of the sensor each way, rounded down to a multiple of twice the
/// binning — 030's rule for a region of interest, so every tile can be asked
/// of the camera as it is. A few pixels at the right and bottom edges belong
/// to no tile.
pub fn tile_region(sensor: Region, binning: u32, tile: Tile) -> Region {
    let unit = 2 * binning;
    let width = sensor.width / GRID / unit * unit;
    let height = sensor.height / GRID / unit * unit;
    Region {
        x: sensor.x + tile.col * width,
        y: sensor.y + tile.row * height,
        width,
        height,
    }
}

/// One tile of a frame and what it said (FR-007).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct TileRead {
    pub tile: Tile,
    pub read: Read,
}

/// The nine tiles of a frame, the sharpest one and, when none could be
/// measured, the far-out tile with the smallest size (FR-007).
#[derive(Debug, Clone, PartialEq)]
pub struct Search {
    /// All nine, in row-major order.
    pub tiles: Vec<TileRead>,
    /// The tile with the smallest reading; `None` when no tile could be
    /// measured.
    pub best: Option<Tile>,
    /// Only while `best` is `None`: the far-out tile with the smallest size.
    /// `None` when there is a `best` or no tile is far out.
    pub far_out: Option<Tile>,
}

/// Measure the nine tiles of an imaging frame, one after another, and name
/// the sharpest (FR-007). The tiles are those of the frame's region of
/// interest at its binning, and each is measured through `read` in the frame's
/// own pixels. An error of the solver other than `TooFewStars` — which `read`
/// has already turned into an unmeasurable tile — ends the search with that
/// error.
pub async fn find_region(
    solver: &dyn ImagingSolver,
    frame: SolveFrame,
    frame_id: u64,
    scale: Option<f64>,
) -> Result<Search, SolveError> {
    let binning = frame.binning;
    let mut tiles = Vec::new();
    let mut best: Option<(Tile, f64)> = None;
    let mut far: Option<(Tile, f64)> = None;
    for row in 0..GRID {
        for col in 0..GRID {
            let tile = Tile::new(col, row).expect("row and column within the grid");
            // The tile's sensor pixels, then the same in the frame's pixels.
            let sensor = tile_region(frame.roi, binning, tile);
            let region = Region {
                x: (sensor.x - frame.roi.x) / binning,
                y: (sensor.y - frame.roi.y) / binning,
                width: sensor.width / binning,
                height: sensor.height / binning,
            };
            let read = read(solver, frame.clone(), frame_id, Some(region), scale).await?;
            match read {
                // The smallest reading, compared with `<` so the first of
                // equal ones stays; an unmeasurable tile is never the best.
                Ok(reading) => {
                    if best.is_none_or(|(_, kept)| reading.px < kept) {
                        best = Some((tile, reading.px));
                    }
                }
                Err(Unmeasurable::FarOut { px, .. }) => {
                    if far.is_none_or(|(_, kept)| px < kept) {
                        far = Some((tile, px));
                    }
                }
                Err(Unmeasurable::TooFewStars { .. }) => {}
            }
            tiles.push(TileRead { tile, read });
        }
    }
    Ok(Search {
        tiles,
        best: best.map(|(tile, _)| tile),
        // A far-out tile is named only when no tile could be measured.
        far_out: if best.is_some() {
            None
        } else {
            far.map(|(tile, _)| tile)
        },
    })
}

/// A night for the focus record (FR-011): 12 hours, counted from the night's
/// first settled reading and not from its record's time.
pub const NIGHT_S: f64 = 43_200.0;
/// At most this fraction above the reference is `good` (FR-010).
pub const GOOD_FRACTION: f64 = 0.10;
/// At most this fraction above the reference is `slightly_soft`; beyond that
/// `clearly_out` (FR-010).
pub const SOFT_FRACTION: f64 = 0.30;
/// A record made at a measured scale farther than this from the scale in
/// force is another telescope's (FR-013).
pub const SCALE_TOLERANCE: f64 = 0.05;
/// Seeing widens a star as the airmass to this power (054): the record, read
/// at one altitude, is carried to a reading's altitude by it.
pub const SEEING_EXPONENT: f64 = 0.6;
/// The most the air may loosen the record (054): a low target is never let
/// off by more than this factor, so `clearly_out` stays reachable.
pub const CARRY_CAP: f64 = 1.30;

/// How a reading compares with the sharpest this camera has been on this
/// telescope (FR-010). Focus is never said to be good in absolute terms.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Good,
    SlightlySoft,
    ClearlyOut,
    Unmeasurable,
    NoRecord,
}

impl Verdict {
    /// `good`, `slightly_soft`, `clearly_out`, `unmeasurable` or `no_record`.
    pub fn as_str(self) -> &'static str {
        match self {
            Verdict::Good => "good",
            Verdict::SlightlySoft => "slightly_soft",
            Verdict::ClearlyOut => "clearly_out",
            Verdict::Unmeasurable => "unmeasurable",
            Verdict::NoRecord => "no_record",
        }
    }
}

/// Judge a reading against the reference, in this order (FR-010): too few
/// stars is `unmeasurable` and far out `clearly_out`, whatever the record;
/// without a reference there is `no_record`; at most a `GOOD_FRACTION` above
/// it is `good`, at most a `SOFT_FRACTION` above it `slightly_soft`, and
/// beyond that `clearly_out`. A reading below the reference is `good`.
pub fn judge(px: Result<f64, Unmeasurable>, reference: Option<f64>) -> Verdict {
    match px {
        Err(Unmeasurable::TooFewStars { .. }) => Verdict::Unmeasurable,
        Err(Unmeasurable::FarOut { .. }) => Verdict::ClearlyOut,
        Ok(px) => match reference {
            None => Verdict::NoRecord,
            Some(reference) => {
                if px <= reference * (1.0 + GOOD_FRACTION) {
                    Verdict::Good
                } else if px <= reference * (1.0 + SOFT_FRACTION) {
                    Verdict::SlightlySoft
                } else {
                    Verdict::ClearlyOut
                }
            }
        },
    }
}

/// One part of the focus record: a size in sensor pixels and when it was read.
/// The sizes are sensor pixels and never arcseconds, so a record does not move
/// when the kept scale is refined by a later imaging solve.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Mark {
    pub px: f64,
    /// Console Unix seconds.
    pub at: f64,
}

/// The record as it reads at one moment (FR-011, FR-012): tonight's part,
/// while its night began at most `NIGHT_S` ago, and the earlier nights';
/// a night past that counts with the earlier nights', of which the smaller is
/// shown. Empty — with `passed` false — while the record is another
/// telescope's (FR-013).
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct RecordView {
    pub tonight: Option<Mark>,
    pub earlier: Option<Mark>,
    /// Whether the focus aid has passed through focus tonight. False without a
    /// `tonight`.
    pub passed: bool,
}

/// Which part of the record a reading was judged against.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Of {
    Tonight,
    Earlier,
}

/// The altitudes, in degrees, the two parts of the record were read at, each
/// when known (054).
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Altitudes {
    pub tonight: Option<f64>,
    pub earlier: Option<f64>,
}

impl Altitudes {
    /// The altitude of the part `of` names.
    pub fn of(self, of: Of) -> Option<f64> {
        match of {
            Of::Tonight => self.tonight,
            Of::Earlier => self.earlier,
        }
    }
}

/// The record's size `px`, read at `from_alt_deg`, as it judges a reading at
/// `to_alt_deg` (054): times the ratio of the two airmasses, each the secant of
/// the zenith distance (`1 / sin` of the geometric altitude, no refraction), to
/// the power `SEEING_EXPONENT`, that factor held between 1 and `CARRY_CAP`, so
/// the air never makes the record stricter.
pub fn carry(px: f64, from_alt_deg: f64, to_alt_deg: f64) -> f64 {
    let airmass = |alt_deg: f64| 1.0 / alt_deg.to_radians().sin();
    let factor = (airmass(to_alt_deg) / airmass(from_alt_deg)).powf(SEEING_EXPONENT);
    px * factor.clamp(1.0, CARRY_CAP)
}

/// The format line of `focus.json` (FR-008).
pub const FORMAT: &str = "imaging-focus/1";

/// How the focus region was chosen (FR-008, FR-009).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Source {
    Found,
    Fixed,
}

/// The focus region as it is kept (FR-008, FR-009). `x` to `height` are sensor
/// pixels; a found one holds the reading it was found from, and a fixed one
/// holds none of the three.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct KeptRegion {
    pub col: u32,
    pub row: u32,
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
    pub source: Source,
    /// For a found one: the reading it was found from. Skipped while `None`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub px: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub stars: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub frame_id: Option<u64>,
    /// Console Unix seconds.
    pub at: f64,
}

impl KeptRegion {
    /// The region found from a reading: its rectangle from `tile_region`, its
    /// size, star count, frame and time from the reading (FR-007, FR-008).
    pub fn found(sensor: Region, binning: u32, tile: Tile, reading: &FocusReading) -> Self {
        let region = tile_region(sensor, binning, tile);
        Self {
            col: tile.col,
            row: tile.row,
            x: region.x,
            y: region.y,
            width: region.width,
            height: region.height,
            source: Source::Found,
            px: Some(reading.px),
            stars: Some(reading.stars),
            frame_id: Some(reading.frame_id),
            at: reading.at,
        }
    }

    /// A region fixed by hand: its rectangle and the time, and no reading
    /// (FR-009).
    pub fn fixed(sensor: Region, binning: u32, tile: Tile, at: f64) -> Self {
        let region = tile_region(sensor, binning, tile);
        Self {
            col: tile.col,
            row: tile.row,
            x: region.x,
            y: region.y,
            width: region.width,
            height: region.height,
            source: Source::Fixed,
            px: None,
            stars: None,
            frame_id: None,
            at,
        }
    }

    /// The tile that was kept.
    pub fn tile(&self) -> Tile {
        Tile {
            col: self.col,
            row: self.row,
        }
    }
}

/// Tonight's part of the record as it is kept in the file (FR-011): `passed`
/// is left out while false, and read as false when absent, so a file written
/// by hand without it is a record that has not been passed through.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
struct StoredNight {
    px: f64,
    /// Console Unix seconds.
    at: f64,
    /// When this night began, console Unix seconds.
    since: f64,
    #[serde(default, skip_serializing_if = "is_false")]
    passed: bool,
    /// The altitude tonight's reading was read at, when known (054).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    alt_deg: Option<f64>,
}

fn is_false(passed: &bool) -> bool {
    !*passed
}

/// The record as it is kept in `focus.json` (FR-011, FR-013): the measured
/// scale it was made at, tonight's part and the earlier nights', each left out
/// while there is none.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
struct StoredRecord {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    arcsec_per_px: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    tonight: Option<StoredNight>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    earlier: Option<Mark>,
    #[serde(default, skip_serializing_if = "is_false")]
    earlier_set_aside: bool,
    /// The altitude the earlier nights' record was read at, when known (054).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    earlier_alt_deg: Option<f64>,
}

/// `focus.json`: the camera, the focus region and the focus record, each left
/// out while there is none, and so is every `None` inside them (FR-008).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
struct Stored {
    format: String,
    camera: CameraId,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    region: Option<KeptRegion>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    record: Option<StoredRecord>,
}

/// What the console keeps about focus for one camera (FR-008, FR-011): the
/// file's path, the camera, the focus region and the focus record — the
/// measured scale it was made at, tonight's part and the earlier nights'.
#[derive(Debug)]
pub struct Kept {
    /// `<imaging folder>/focus.json`.
    path: PathBuf,
    /// The camera the region belongs to; `None` before the camera is described.
    camera: Option<CameraId>,
    region: Option<KeptRegion>,
    /// The measured scale the record was made at (FR-013).
    scale: Option<f64>,
    /// Tonight's record: its size, when it was read, when its night began and
    /// whether the focus aid has passed through focus tonight (FR-011).
    tonight: Option<(f64, f64, f64, bool)>,
    /// The smaller record of the earlier nights (FR-011).
    earlier: Option<Mark>,
    earlier_set_aside: bool,
    /// The altitude tonight's record was read at, when known (054).
    tonight_alt: Option<f64>,
    /// The altitude the earlier nights' record was read at, when known (054).
    earlier_alt: Option<f64>,
}

impl Kept {
    /// Nothing known yet. `path` is `<imaging folder>/focus.json`; nothing is
    /// read (FR-008).
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            camera: None,
            region: None,
            scale: None,
            tonight: None,
            earlier: None,
            earlier_set_aside: false,
            tonight_alt: None,
            earlier_alt: None,
        }
    }

    /// The camera was described (FR-008, FR-014). For the camera already held
    /// this does nothing. Otherwise the file is read and what it holds for this
    /// camera is taken — the region and the record; a file that is missing,
    /// unreadable, of another format or of another camera answers nothing.
    pub fn describe(&mut self, camera: CameraId) {
        if self.camera.as_ref() == Some(&camera) {
            return;
        }
        let stored = std::fs::read(&self.path)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<Stored>(&bytes).ok())
            .filter(|stored| stored.format == FORMAT && stored.camera == camera);
        let (region, record) = match stored {
            Some(stored) => (stored.region, stored.record),
            None => (None, None),
        };
        // Older files may hold a tile fixed by hand; only a found region is reused.
        self.region = region.filter(|region| region.source != Source::Fixed);
        self.scale = record.as_ref().and_then(|record| record.arcsec_per_px);
        self.tonight = record
            .as_ref()
            .and_then(|record| record.tonight)
            .map(|night| (night.px, night.at, night.since, night.passed));
        self.tonight_alt = record
            .as_ref()
            .and_then(|record| record.tonight)
            .and_then(|night| night.alt_deg);
        self.earlier = record.as_ref().and_then(|record| record.earlier);
        self.earlier_set_aside = record.is_some_and(|record| record.earlier_set_aside);
        // The earlier nights' altitude is kept only while that part is.
        self.earlier_alt = record
            .as_ref()
            .and_then(|record| record.earlier.and(record.earlier_alt_deg));
        self.camera = Some(camera);
    }

    /// The focus region kept for the camera (FR-008).
    pub fn region(&self) -> Option<KeptRegion> {
        self.region
    }

    /// Keep the earlier part out of use until restored or replaced by another
    /// night (075 FR-012, FR-014), writing the mark with the record. A tonight
    /// part whose night began more than 12 hours before `now` is a past night
    /// and joins the earlier part first, as the next settled reading would
    /// join it (091 FR-005); the mark is then held exactly while an earlier
    /// part is. Before the camera is described this does nothing.
    pub fn set_aside_earlier(&mut self, now: f64) {
        if self.camera.is_none() {
            return;
        }
        self.join_past_night(now);
        self.earlier_set_aside = self.earlier.is_some();
        self.save();
    }

    /// Bring the earlier part back into use after Keep or Start setup again
    /// (075 FR-014). While the earlier part is set aside, a past night's
    /// tonight part at `now` joins it first, replacing it whatever its size
    /// (091 FR-003). Tonight's part and the region are otherwise unchanged.
    /// Before the camera is described the same change is made to the file
    /// (091 FR-003); with no mark nothing is changed or written.
    pub fn restore_earlier(&mut self, now: f64) {
        if self.camera.is_none() {
            self.in_the_file(|file| file.restore_earlier(now));
            return;
        }
        if self.earlier_set_aside {
            self.join_past_night(now);
            self.earlier_set_aside = false;
            self.save();
        }
    }

    /// Whether the earlier part is kept but judges nothing after Redo
    /// (075 FR-012): the mark as held, whatever the time. Its size and time
    /// remain available through `record`.
    pub fn earlier_set_aside(&self) -> bool {
        self.earlier_set_aside
    }

    /// Whether the earlier part, as `record` shows it at `now`, is set aside
    /// (091 FR-006): the mark, and false while a past night sits in tonight's
    /// place, since `record` then shows that night as the earlier part and it
    /// is not set aside.
    pub fn earlier_set_aside_at(&self, now: f64) -> bool {
        self.earlier_set_aside && !self.past_night(now)
    }

    /// Whether tonight's part is a past night at `now`: its night began more
    /// than `NIGHT_S` before.
    fn past_night(&self, now: f64) -> bool {
        self.tonight
            .is_some_and(|(_, _, since, _)| now - since > NIGHT_S)
    }

    /// A past night's tonight part at `now` joins the earlier nights' part as
    /// a settled reading would join it (033 FR-011, 054 FR-006, 075 FR-014):
    /// it becomes the earlier part when there is none, when it is strictly the
    /// smaller, or when the earlier part is set aside, whatever its size, and
    /// then brings its altitude and clears the mark; tonight's part and its
    /// altitude are dropped either way. True when anything changed; nothing is
    /// written.
    fn join_past_night(&mut self, now: f64) -> bool {
        let Some((px, at, since, _)) = self.tonight else {
            return false;
        };
        if now - since <= NIGHT_S {
            return false;
        }
        if self.earlier_set_aside || self.earlier.is_none_or(|earlier| px < earlier.px) {
            self.earlier = Some(Mark { px, at });
            self.earlier_alt = self.tonight_alt;
            self.earlier_set_aside = false;
        }
        self.tonight = None;
        self.tonight_alt = None;
        true
    }

    /// Make `change` to the file's own record while no camera is described
    /// (091 FR-002): a `Kept` over the same path is described for the camera
    /// the file names and the change made on it, which writes the file whole.
    /// `self` stays undescribed; the camera's own `describe` later reads the
    /// edited file. A file that is missing, unreadable or of another format is
    /// left as it is.
    fn in_the_file(&self, change: impl FnOnce(&mut Kept)) {
        let Some(stored) = std::fs::read(&self.path)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<Stored>(&bytes).ok())
            .filter(|stored| stored.format == FORMAT)
        else {
            return;
        };
        let mut file = Kept::new(self.path.clone());
        file.describe(stored.camera);
        change(&mut file);
    }

    /// Keep a region in place of the last, and write the file (FR-008). Before
    /// the camera is described this does nothing. A failed write is printed
    /// to standard error and the region stays in memory.
    pub fn keep_region(&mut self, region: KeptRegion) {
        if self.camera.is_none() {
            return;
        }
        self.region = Some(region);
        self.save();
    }

    /// A settled reading of the focus aid with no altitude (FR-011, FR-013;
    /// 054): `note_at` with `alt_deg` `None`.
    pub fn note(&mut self, px: f64, at: f64, scale: Option<f64>, passed: bool) -> bool {
        self.note_at(px, at, scale, passed, None)
    }

    /// A settled reading of the focus aid, with the altitude it was read at when
    /// known (FR-011, FR-013; 054). `passed` is the aid's `found()` after that
    /// reading. `scale` is the measured scale, an imaging solve's, or `None`
    /// while none has solved. Sizes are compared as read, whatever their
    /// altitudes. The altitude is kept with the part the reading makes: a
    /// reading that starts a night or replaces tonight's record sets tonight's
    /// altitude to `alt_deg`, and a night's record that joins the earlier nights'
    /// brings its altitude with it. A note that changes no size changes no
    /// altitude. True when the record changed; before the camera is described
    /// this does nothing.
    pub fn note_at(
        &mut self,
        px: f64,
        at: f64,
        scale: Option<f64>,
        passed: bool,
        alt_deg: Option<f64>,
    ) -> bool {
        if self.camera.is_none() {
            return false;
        }
        // Another telescope's record is dropped, its altitudes with it; the next
        // note replaces it.
        if self.foreign(scale) {
            self.tonight = None;
            self.earlier = None;
            self.earlier_set_aside = false;
            self.tonight_alt = None;
            self.earlier_alt = None;
        }
        // When a scale is given it is held; a note that then changes nothing
        // writes it at the next change only.
        if scale.is_some() {
            self.scale = scale;
        }
        let mut changed = false;
        match self.tonight {
            // No record of tonight: a night begins with this reading, and its
            // first reading carries the mark it is given.
            None => {
                self.tonight = Some((px, at, at, passed));
                self.tonight_alt = alt_deg;
                changed = true;
            }
            // A night that began more than 12 hours before this reading is
            // over: its record joins the earlier nights' if it is the smaller,
            // and a new night begins.
            Some((_, _, since, _)) if at - since > NIGHT_S => {
                self.join_past_night(at);
                self.tonight = Some((px, at, at, passed));
                self.tonight_alt = alt_deg;
                changed = true;
            }
            // Otherwise tonight's record is replaced only when smaller, and the
            // mark is set by a `passed` note and never set back within a night.
            Some((mut kept_px, mut kept_at, since, mut kept_passed)) => {
                if px < kept_px {
                    kept_px = px;
                    kept_at = at;
                    self.tonight_alt = alt_deg;
                    changed = true;
                }
                if passed && !kept_passed {
                    kept_passed = true;
                    changed = true;
                }
                self.tonight = Some((kept_px, kept_at, since, kept_passed));
            }
        }
        if changed {
            self.save();
        }
        changed
    }

    /// The record as it reads at `now`, for the measured scale in force
    /// (FR-012, FR-013). Tonight's part is shown while its night began at most
    /// 12 hours ago, and carries its mark; a night past that counts with the
    /// earlier nights', of which the smaller is shown, and the mark is then
    /// false. Beside a set-aside earlier part a past night is shown as the
    /// earlier part whatever its size (091 FR-006). Reading never writes.
    pub fn record(&self, now: f64, scale: Option<f64>) -> RecordView {
        if self.foreign(scale) {
            return RecordView::default();
        }
        match self.tonight {
            Some((px, at, since, passed)) if now - since <= NIGHT_S => RecordView {
                tonight: Some(Mark { px, at }),
                earlier: self.earlier,
                passed,
            },
            tonight => RecordView {
                // A night past counts with the earlier nights': the smaller of
                // the two is shown, and tonight's part is not.
                tonight: None,
                earlier: match tonight {
                    Some((px, at, ..)) => match self.earlier {
                        Some(kept) if kept.px <= px && !self.earlier_set_aside => Some(kept),
                        _ => Some(Mark { px, at }),
                    },
                    None => self.earlier,
                },
                passed: false,
            },
        }
    }

    /// What a reading is judged against at `now` (FR-009): tonight's part
    /// while its night began at most 12 hours ago, whether or not it is marked
    /// as passed; the earlier nights' part only without tonight's and while it
    /// is not set aside at `now` (`earlier_set_aside_at`); and none with
    /// neither. A pass through focus still marks tonight's part
    /// (062 FR-016) and no longer changes the reference.
    pub fn reference(&self, now: f64, scale: Option<f64>) -> Option<(f64, Of)> {
        let record = self.record(now, scale);
        match record.tonight {
            Some(tonight) => Some((tonight.px, Of::Tonight)),
            None if !self.earlier_set_aside_at(now) => {
                record.earlier.map(|earlier| (earlier.px, Of::Earlier))
            }
            None => None,
        }
    }

    /// What a reading is judged against at `now`, with the altitude of the part
    /// it names (054): `reference`, and that part's altitude from `altitudes`.
    pub fn reference_at(&self, now: f64, scale: Option<f64>) -> Option<(f64, Of, Option<f64>)> {
        let (px, of) = self.reference(now, scale)?;
        Some((px, of, self.altitudes(now, scale).of(of)))
    }

    /// The altitude each part of the record was read at, as `record` shows the
    /// parts at `now` (054): tonight's while its night began at most `NIGHT_S`
    /// ago, and the earlier part's that of whichever record `record` shows
    /// there. Nothing at a foreign scale, as `record` shows nothing there.
    pub fn altitudes(&self, now: f64, scale: Option<f64>) -> Altitudes {
        if self.foreign(scale) {
            return Altitudes::default();
        }
        match self.tonight {
            Some((_, _, since, _)) if now - since <= NIGHT_S => Altitudes {
                tonight: self.tonight_alt,
                earlier: self.earlier_alt,
            },
            // A night past counts with the earlier nights': the part shown as
            // earlier is the smaller record, and its altitude is that record's.
            tonight => Altitudes {
                tonight: None,
                earlier: match tonight {
                    Some((px, ..)) => match self.earlier {
                        Some(kept) if kept.px <= px && !self.earlier_set_aside => self.earlier_alt,
                        _ => self.tonight_alt,
                    },
                    None => self.earlier_alt,
                },
            },
        }
    }

    /// Whether the record was made at another measured scale than the one in
    /// force (FR-013): both known and more than `SCALE_TOLERANCE` apart. A
    /// record that holds no scale is never foreign.
    fn foreign(&self, scale: Option<f64>) -> bool {
        match (self.scale, scale) {
            (Some(held), Some(given)) => (given / held - 1.0).abs() > SCALE_TOLERANCE,
            _ => false,
        }
    }

    /// The record's own scale while the one in force sets the record aside
    /// (033 FR-013, 075 FR-022), and none when it judges as it is.
    pub fn set_aside_scale(&self, scale: Option<f64>) -> Option<f64> {
        self.foreign(scale).then_some(self.scale).flatten()
    }

    /// The optics changed (075 FR-018): forget tonight's part and the kept
    /// region, and set aside the earlier part. A tonight part whose night began
    /// more than 12 hours before `now` is a past night: it joins the earlier
    /// part first, as the next settled reading would (091 FR-001), and is set
    /// aside with it; a night begun at most 12 hours before is tonight's and
    /// is forgotten. The mark is held exactly while an earlier part is. With no
    /// camera described yet the same change is made to the file itself, since
    /// there is no state to hold it (091 FR-002).
    pub fn forget_tonight(&mut self, now: f64) {
        if self.camera.is_none() {
            self.in_the_file(|file| file.forget_tonight(now));
            return;
        }
        self.join_past_night(now);
        self.earlier_set_aside = self.earlier.is_some();
        self.tonight = None;
        self.tonight_alt = None;
        self.region = None;
        self.save();
    }

    /// Write everything held to the file (FR-008, FR-014): the region and the
    /// record, so that a change of the one never loses the other. Whole under
    /// a `.part` name and renamed, creating the imaging folder first when it
    /// is missing.
    fn save(&self) {
        let record = (self.tonight.is_some() || self.earlier.is_some()).then(|| StoredRecord {
            arcsec_per_px: self.scale,
            tonight: self.tonight.map(|(px, at, since, passed)| StoredNight {
                px,
                at,
                since,
                passed,
                alt_deg: self.tonight_alt,
            }),
            earlier: self.earlier,
            earlier_set_aside: self.earlier_set_aside,
            earlier_alt_deg: self.earlier.and(self.earlier_alt),
        });
        let stored = Stored {
            format: FORMAT.to_string(),
            camera: self.camera.clone().expect("the camera is described"),
            region: self.region,
            record,
        };
        let bytes = serde_json::to_vec(&stored).expect("the focus region's numbers are finite");
        let part = self.path.with_extension("json.part");
        let written: std::io::Result<()> = (|| {
            if let Some(folder) = self.path.parent() {
                std::fs::create_dir_all(folder)?;
            }
            std::fs::write(&part, bytes)?;
            std::fs::rename(&part, &self.path)
        })();
        if let Err(error) = written {
            eprintln!("focus: could not write {}: {error}", self.path.display());
        }
    }
}
