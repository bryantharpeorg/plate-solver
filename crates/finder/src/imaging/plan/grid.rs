//! Where a mosaic's panels lie: an angle and two steps (101). The angle is the way
//! the camera's frame will lie in the middle of the time the panels take, and the
//! steps are the sides of the largest rectangle that stays inside the frame while
//! it turns.

use serde::{Deserialize, Serialize, Serializer};
use serde_json::{json, Value};

use super::rule;
use crate::{
    imaging::run::console::{CENTRE_FLOOR_ARCSEC, CENTRE_SHARE},
    tube_up,
};

/// Degrees beyond half the forecast turn that a laid cell allows for (FR-006).
pub const SPARE_DEG: f64 = 3.0;
/// The most a cell is laid for either way: the one for 45° meets at any angle.
const WIDEST_TURN_DEG: f64 = 45.0;

/// Which way the frame's up lies, degrees east of north, at a console time.
pub type FrameUp<'a> = Box<dyn Fn(f64) -> f64 + 'a>;

/// Where a mosaic's panels lie (FR-005).
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Grid {
    /// Degrees east of north toward which the upper row lies, 0 to below 360.
    #[serde(serialize_with = "whole")]
    pub angle_deg: f64,
    /// Arcminutes between neighbouring panels, across and down.
    #[serde(serialize_with = "wholes")]
    pub step_arcmin: [f64; 2],
    /// Degrees the frame was forecast to turn while the panels are
    /// photographed, where that was known.
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        serialize_with = "whole_some"
    )]
    pub turn_deg: Option<f64>,
    /// Whether the grid stays where it is.
    pub fixed: bool,
}

impl Grid {
    /// Arcminutes east and north of the object, on the plane that touches the
    /// sky there, of the panel in `column` and `row`, both from 0, of a mosaic
    /// of `columns` by `rows` (FR-005).
    pub fn place(&self, (column, row): (u32, u32), (columns, rows): (u32, u32)) -> [f64; 2] {
        let from_the_middle = |of: u32, at: u32| (f64::from(of) - 1.0) / 2.0 - f64::from(at);
        let u = from_the_middle(columns, column) * self.step_arcmin[0];
        let v = from_the_middle(rows, row) * self.step_arcmin[1];
        let (sin, cos) = self.angle_deg.to_radians().sin_cos();
        [u * cos + v * sin, v * cos - u * sin]
    }

    /// The grid as a request's `grid` says it.
    pub(super) fn request(&self) -> Value {
        json!({
            "angle_deg": number(self.angle_deg),
            "step_arcmin": self.step_arcmin.map(number),
        })
    }
}

/// The frame's sides, each less twice the run's centring tolerance.
fn inside(frame_arcmin: [f64; 2]) -> [f64; 2] {
    let shorter = frame_arcmin[0].min(frame_arcmin[1]);
    let tolerance = (CENTRE_SHARE * shorter).max(CENTRE_FLOOR_ARCSEC / 60.0);
    frame_arcmin.map(|side| (side - 2.0 * tolerance).max(0.0))
}

/// Whether the frame, each side less twice the run's centring tolerance, holds a
/// cell of these steps that is turned by `turned_deg` against it (FR-013).
pub fn holds(frame_arcmin: [f64; 2], step_arcmin: [f64; 2], turned_deg: f64) -> bool {
    let [width, height] = inside(frame_arcmin);
    let (sin, cos) = turned_deg.to_radians().sin_cos();
    let (sin, cos) = (sin.abs(), cos.abs());
    let [across, down] = step_arcmin;
    across * cos + down * sin <= width + 1e-6 && across * sin + down * cos <= height + 1e-6
}

/// `holds` with 0.01° to spare beyond what the times allow, so that a run started
/// on the first second of a time is not stopped by a hair.
pub(super) fn still_holds(frame_arcmin: [f64; 2], step_arcmin: [f64; 2], turned_deg: f64) -> bool {
    [0.0, -0.01, 0.01]
        .iter()
        .any(|spare| holds(frame_arcmin, step_arcmin, turned_deg + spare))
}

/// Degrees east of north toward which the grid's upper side lies at the place
/// `[east, north]` arcminutes from an object at `object_dec_deg`: the bearing from
/// there to the place 0.01′ further along the grid's up, on the plane that touches
/// the sky at the object.
pub(super) fn lines_deg(angle_deg: f64, object_dec_deg: f64, [east, north]: [f64; 2]) -> f64 {
    let (sin_dec, cos_dec) = object_dec_deg.to_radians().sin_cos();
    // Where on the sky a place of that plane lies, by 094's projection.
    let sky = |east: f64, north: f64| {
        let [x, y] = [east, north].map(|arcmin| (arcmin / 60.0).to_radians().tan());
        let dec = ((sin_dec + y * cos_dec) / (1.0 + x * x + y * y).sqrt()).asin();
        (x.atan2(cos_dec - y * sin_dec), dec)
    };
    let (sin, cos) = angle_deg.to_radians().sin_cos();
    let (ra, dec) = sky(east, north);
    let (ra_on, dec_on) = sky(east + 0.01 * sin, north + 0.01 * cos);
    let turned = (ra_on - ra).sin().atan2((ra_on - ra).cos());
    (turned * dec.cos()).atan2(dec_on - dec).to_degrees()
}

/// A panel's cell as the frame has to hold it.
pub(super) struct Cell<'a> {
    /// Which way the frame's up lies at the panel's own place.
    pub up: FrameUp<'a>,
    /// Which way the grid's lines lie there.
    pub lines_deg: f64,
}

/// The times within `from..to` at which every one of `cells` lies inside the
/// frame (FR-013).
pub(super) fn times(
    frame_arcmin: [f64; 2],
    step_arcmin: [f64; 2],
    cells: &[Cell],
    from: f64,
    to: f64,
) -> Vec<(f64, f64)> {
    let all = |time| {
        let inside =
            |cell: &Cell| holds(frame_arcmin, step_arcmin, (cell.up)(time) - cell.lines_deg);
        f64::from(u8::from(cells.iter().all(inside)))
    };
    rule::spans(all, from, to, 0.5)
}

/// The cell of a frame that turns by up to `turn_deg` either way, at most 45°
/// (FR-004): the largest rectangle that stays inside it at all those angles, the
/// frame's sides each less twice the run's centring tolerance. Its sides across
/// and down, in arcminutes rounded down to 0.1′ and at least 1′.
pub fn cell(frame_arcmin: [f64; 2], turn_deg: f64) -> [f64; 2] {
    let [across, down] = frame_arcmin;
    let [width, height] = inside(frame_arcmin);
    let (long, short) = (width.max(height), width.min(height));
    let turn = turn_deg.abs().min(WIDEST_TURN_DEG).to_radians();
    let (sin, cos) = turn.sin_cos();
    let (sin_twice, cos_twice) = (2.0 * turn).sin_cos();
    // The first of the two lies along the frame's longer side.
    let sides = if short > long * sin_twice {
        [
            (long * cos - short * sin) / cos_twice,
            (short * cos - long * sin) / cos_twice,
        ]
    } else {
        [short / (2.0 * sin), short / (2.0 * cos)]
    };
    // A rounding error must not cost a tenth, as 45.1 − 3 is a hair under 42.1.
    let [along, beside] = sides.map(|side| ((side * 10.0 + 1e-6).floor() / 10.0).max(1.0));
    if across >= down {
        [along, beside]
    } else {
        [beside, along]
    }
}

/// The grid, not fixed, for a frame whose up is `up` and panels photographed in
/// `hours` (FR-006): at the angle midway between the least and the greatest the
/// frame takes then, with the cell for half their difference and `SPARE_DEG`.
/// With either unknown the angle is 0 and the cell the one for 45°.
pub fn lay(frame_arcmin: [f64; 2], up: Option<&FrameUp>, hours: Option<(f64, f64)>) -> Grid {
    let Some((up, (from, to))) = up.zip(hours) else {
        return Grid {
            angle_deg: 0.0,
            step_arcmin: cell(frame_arcmin, WIDEST_TURN_DEG),
            turn_deg: None,
            fixed: false,
        };
    };
    let (mut time, mut turned) = (from, Turned::new(up(from)));
    while time < to {
        time = (time + rule::SAMPLE_S).min(to);
        turned.follow(up(time));
    }
    let turn = turned.by();
    Grid {
        angle_deg: tube_up::in_circle(tenth((turned.least + turned.greatest) / 2.0)),
        step_arcmin: cell(frame_arcmin, turn / 2.0 + SPARE_DEG),
        turn_deg: Some(tenth(turn)),
        fixed: false,
    }
}

/// Where the longest whole number of minutes from `from` ends, none of them past
/// `to`, in which the frame turns by no more than `most_deg`. A frame whose up is
/// unknown is not known to turn.
pub(super) fn steady_until(up: Option<&FrameUp>, from: f64, to: f64, most_deg: f64) -> f64 {
    let mut turned = up.map(|up| Turned::new(up(from)));
    let mut until = from;
    // These are the minutes `lay` reads, so the turn it finds is the one held to
    // here. A span's end may come out a hair short of its minute.
    while until + rule::SAMPLE_S <= to + 1e-3 {
        let next = until + rule::SAMPLE_S;
        if let Some((up, turned)) = up.zip(turned.as_mut()) {
            turned.follow(up(next));
            if turned.by() > most_deg + 1e-6 {
                break;
            }
        }
        until = next;
    }
    until
}

/// The frame's up as it is followed from one reading to the next, and the least
/// and the greatest it has been.
struct Turned {
    last: f64,
    angle: f64,
    least: f64,
    greatest: f64,
}

impl Turned {
    fn new(up: f64) -> Self {
        Self {
            last: up,
            angle: up,
            least: up,
            greatest: up,
        }
    }

    fn follow(&mut self, up: f64) {
        // An angle has no end at 360°: go on by the nearer way around.
        self.angle += (up - self.last + 180.0).rem_euclid(360.0) - 180.0;
        self.last = up;
        self.least = self.least.min(self.angle);
        self.greatest = self.greatest.max(self.angle);
    }

    /// Degrees it has turned in all.
    fn by(&self) -> f64 {
        self.greatest - self.least
    }
}

/// To the nearest 0.1 of a degree or an arcminute.
pub(super) fn tenth(value: f64) -> f64 {
    (value * 10.0).round() / 10.0
}

/// A number of degrees or arcminutes as JSON says it: a whole one without a
/// decimal part (FR-008).
fn number(value: f64) -> Value {
    if value.fract() == 0.0 {
        json!(value as i64)
    } else {
        json!(value)
    }
}

fn whole<S: Serializer>(value: &f64, serializer: S) -> Result<S::Ok, S::Error> {
    number(*value).serialize(serializer)
}

/// Two numbers, each written as `number` says.
pub(super) fn wholes<S: Serializer>(values: &[f64; 2], serializer: S) -> Result<S::Ok, S::Error> {
    values.map(number).serialize(serializer)
}

fn whole_some<S: Serializer>(value: &Option<f64>, serializer: S) -> Result<S::Ok, S::Error> {
    value.map(number).serialize(serializer)
}
