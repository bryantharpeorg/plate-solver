//! A mosaic: one item of the imaging plan's request that becomes a panel after
//! another, each a sky position offset from a catalog object (094), along a grid:
//! the typed step with north up (095), a typed grid, or one laid along the
//! camera's frame (101).

use std::sync::Arc;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::{
    grid::{self, Grid},
    rule, Share,
};
use crate::{targets, tube_up};

const SIZE: &str = "a mosaic takes columns and rows from 1 to 20, and at least 2 panels";
const OBJECT: &str = "a mosaic's target must be a catalog object";
const SHARE: &str = "a mosaic's panels take duration_s or subs";
const NUMBERS: &str = "half, stars_only and leave_out take panel numbers of the mosaic, each once";
const NONE_KEPT: &str = "a mosaic must keep at least one panel";
const HALF: &str = "half a panel's duration_s must be at least 300";
const STEP: &str = "step_arcmin must be a whole number from 1 to 60";
const UNKNOWN_SIZE: &str =
    "the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin";
const NIGHTS: &str = "nights must be a whole number from 1 to 20";
const GRID: &str =
    "grid takes angle_deg from 0 to below 360, and step_arcmin, two numbers from 1 to 600";
const BOTH: &str = "give grid or step_arcmin, not both";
const FAR: &str = "a mosaic's panels must lie within 600′ of its object";
/// The farthest a panel may lie from its object, as far as 094's offsets go.
const FARTHEST_ARCMIN: f64 = 600.0;

/// What a mosaic's request says of where its panels lie.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Given {
    /// `step_arcmin`: this many arcminutes both ways, north up.
    Step(u32),
    /// `grid`.
    Grid,
    /// Neither: the console lays the grid.
    Neither,
}

/// One mosaic as requested, with its grid.
#[derive(Clone, Debug, PartialEq)]
pub struct Mosaic {
    /// The object's Messier id when it has one, otherwise its catalog id.
    pub name: String,
    /// The object as typed.
    pub target: String,
    /// Panels in a row, along the grid's upper side from its left.
    pub columns: u32,
    /// Rows of panels, the upper one first.
    pub rows: u32,
    /// What the request says of where the panels lie.
    pub given: Given,
    /// Where they lie.
    pub grid: Grid,
    /// The console times a grid was laid for, kept until it is fixed.
    pub laid_for: Option<(f64, f64)>,
    /// On how many nights each panel gets its share.
    pub nights: u32,
    /// The numbers of the panels given half the share.
    pub half: Vec<u32>,
    /// The numbers of the panels given a quarter of the share, mainly for their
    /// stars: of a time, at least 300 s.
    pub stars_only: Vec<u32>,
    /// The numbers of the panels not imaged.
    pub leave_out: Vec<u32>,
    /// A panel's share, before any halving or quartering.
    pub share: Share,
    /// Whether the panels' runs keep their subs.
    pub keep_subs: bool,
}

/// The panel of a mosaic that one plan item images.
#[derive(Clone, Debug, PartialEq)]
pub struct Panel {
    /// The mosaic it is part of.
    pub of: Arc<Mosaic>,
    /// The mosaic's place among the request's mosaics.
    pub index: usize,
    /// Counted from 1 along each row, the upper row first, from its left.
    pub number: u32,
}

impl Mosaic {
    /// Read an item's `mosaic` beside its target, share and `keep_subs`, which
    /// the plan has read. `frame` answers the imaging frame's size for one that
    /// gives neither a step nor a grid; its grid is laid for any angle, until
    /// the plan lays it for its time.
    pub(super) fn read(
        mosaic: &Value,
        typed: &str,
        share: Share,
        keep_subs: bool,
        frame: &dyn Fn() -> Option<[f64; 2]>,
    ) -> Result<Self, String> {
        let mosaic = mosaic.as_object().ok_or(SIZE)?;
        for key in mosaic.keys() {
            if !matches!(
                key.as_str(),
                "columns"
                    | "rows"
                    | "step_arcmin"
                    | "grid"
                    | "nights"
                    | "half"
                    | "stars_only"
                    | "leave_out"
            ) {
                return Err(format!("unknown key {key}"));
            }
        }
        let side = |key| {
            mosaic
                .get(key)
                .and_then(Value::as_u64)
                .filter(|side| (1..=20).contains(side))
                .map(|side| side as u32)
                .ok_or(SIZE)
        };
        let (columns, rows) = (side("columns")?, side("rows")?);
        let count = columns * rows;
        if count < 2 {
            return Err(SIZE.into());
        }
        let object = targets::find(typed)
            .filter(|object| object.body.is_none())
            .ok_or(OBJECT)?;
        if share == Share::UntilSet {
            return Err(SHARE.into());
        }
        let mut seen = Vec::new();
        let mut numbers = |key| -> Result<Vec<u32>, String> {
            let Some(list) = mosaic.get(key) else {
                return Ok(Vec::new());
            };
            list.as_array()
                .ok_or(NUMBERS)?
                .iter()
                .map(|number| {
                    let number = number
                        .as_u64()
                        .filter(|number| (1..=u64::from(count)).contains(number))
                        .ok_or(NUMBERS)? as u32;
                    if seen.contains(&number) {
                        return Err(NUMBERS.into());
                    }
                    seen.push(number);
                    Ok(number)
                })
                .collect()
        };
        let half = numbers("half")?;
        let stars_only = numbers("stars_only")?;
        let leave_out = numbers("leave_out")?;
        if leave_out.len() == count as usize {
            return Err(NONE_KEPT.into());
        }
        if !half.is_empty() && matches!(share, Share::Time(seconds) if seconds < 600.0) {
            return Err(HALF.into());
        }
        let nights = match mosaic.get("nights") {
            Some(given) => given
                .as_u64()
                .filter(|nights| (1..=20).contains(nights))
                .ok_or(NIGHTS)? as u32,
            None => 1,
        };
        // With the grid goes the step by which a panel could lie too far: a
        // typed step, 60′ at most, never takes one there.
        let (given, grid, widest) = match (mosaic.get("step_arcmin"), mosaic.get("grid")) {
            (Some(_), Some(_)) => return Err(BOTH.into()),
            (Some(step), None) => {
                let step = step
                    .as_u64()
                    .filter(|step| (1..=60).contains(step))
                    .ok_or(STEP)? as u32;
                let grid = Grid {
                    angle_deg: 0.0,
                    step_arcmin: [f64::from(step); 2],
                    turn_deg: None,
                    fixed: true,
                };
                (Given::Step(step), grid, None)
            }
            (None, Some(grid)) => {
                let grid = typed_grid(grid).ok_or(GRID)?;
                (Given::Grid, grid, Some(grid))
            }
            (None, None) => {
                let frame = frame().ok_or(UNKNOWN_SIZE)?;
                let grid = grid::lay(frame, None, None);
                // The largest cell it can be laid with.
                let widest = Grid {
                    step_arcmin: grid::cell(frame, grid::SPARE_DEG),
                    ..grid
                };
                (Given::Neither, grid, Some(widest))
            }
        };
        let read = Self {
            name: object.messier.clone().unwrap_or_else(|| object.id.clone()),
            target: typed.to_string(),
            columns,
            rows,
            given,
            grid,
            laid_for: None,
            nights,
            half,
            stars_only,
            leave_out,
            share,
            keep_subs,
        };
        let too_far = |widest: Grid| {
            read.kept().any(|number| {
                let [east, north] = read.place(number, &widest);
                east.hypot(north) > FARTHEST_ARCMIN
            })
        };
        if widest.is_some_and(too_far) {
            return Err(FAR.into());
        }
        Ok(read)
    }

    /// Whether the console has still to lay the grid, or to lay it anew.
    pub fn pending(&self) -> bool {
        self.given == Given::Neither && !self.grid.fixed
    }

    /// The numbers of the panels imaged, in order.
    fn kept(&self) -> impl Iterator<Item = u32> + '_ {
        (1..=self.columns * self.rows).filter(|number| !self.leave_out.contains(number))
    }

    /// Where the panel `number` lies on `grid`, arcminutes east and north.
    fn place(&self, number: u32, grid: &Grid) -> [f64; 2] {
        let at = ((number - 1) % self.columns, (number - 1) / self.columns);
        grid.place(at, (self.columns, self.rows))
    }

    /// Each panel kept, in number order: its number, its target's text, which is
    /// 094's canonical one, and its share.
    pub fn panels(&self) -> Vec<(u32, String, Share)> {
        self.kept()
            .map(|number| {
                let [east, north] = self.place(number, &self.grid);
                let mut target = self.name.clone();
                for (arcmin, positive, negative) in [(east, 'E', 'W'), (north, 'N', 'S')] {
                    // 094's offsets are to 0.1′.
                    let tenths = (arcmin * 10.0).round() as i64;
                    if tenths != 0 {
                        let direction = if tenths > 0 { positive } else { negative };
                        let arcmin = tenths.unsigned_abs() as f64 / 10.0;
                        target.push_str(&format!(" {arcmin}' {direction}"));
                    }
                }
                let half = self.half.contains(&number);
                let stars = self.stars_only.contains(&number);
                let share = match self.share {
                    Share::Time(seconds) if half => Share::Time(seconds / 2.0),
                    Share::Time(seconds) if stars => {
                        Share::Time((seconds / 4.0).max(rule::STRETCH_S))
                    }
                    Share::Subs(subs) if half => Share::Subs(subs.div_ceil(2)),
                    Share::Subs(subs) if stars => Share::Subs(subs.div_ceil(4)),
                    share => share,
                };
                (number, target, share)
            })
            .collect()
    }

    /// The item that makes the same mosaic: with its typed step, or its grid
    /// once that is fixed, or neither.
    pub fn request(&self) -> Value {
        let mut mosaic = json!({
            "columns": self.columns,
            "rows": self.rows,
        });
        match self.given {
            Given::Step(step) => mosaic["step_arcmin"] = json!(step),
            Given::Neither if !self.grid.fixed => {}
            Given::Grid | Given::Neither => mosaic["grid"] = self.grid.request(),
        }
        if self.nights > 1 {
            mosaic["nights"] = json!(self.nights);
        }
        for (key, numbers) in [
            ("half", &self.half),
            ("stars_only", &self.stars_only),
            ("leave_out", &self.leave_out),
        ] {
            if !numbers.is_empty() {
                mosaic[key] = json!(numbers);
            }
        }
        let mut item = json!({
            "target": self.target,
            "mosaic": mosaic,
            "keep_subs": self.keep_subs,
        });
        match self.share {
            Share::Time(seconds) => item["duration_s"] = json!(seconds),
            Share::Subs(subs) => item["subs"] = json!(subs),
            Share::UntilSet => item["until_set"] = json!(true),
        }
        item
    }
}

/// A request's `grid`, which is fixed where it says.
fn typed_grid(value: &Value) -> Option<Grid> {
    let grid = value.as_object().filter(|grid| grid.len() == 2)?;
    let angle = grid
        .get("angle_deg")?
        .as_f64()
        .filter(|angle| (0.0..360.0).contains(angle))?;
    let steps = grid
        .get("step_arcmin")?
        .as_array()
        .filter(|steps| steps.len() == 2)?;
    let step = |at: usize| {
        let step = steps[at]
            .as_f64()
            .filter(|step| (1.0..=600.0).contains(step))?;
        Some(grid::tenth(step))
    };
    Some(Grid {
        // An angle that rounds to 360° is 0°.
        angle_deg: tube_up::in_circle(grid::tenth(angle)),
        step_arcmin: [step(0)?, step(1)?],
        turn_deg: None,
        fixed: true,
    })
}
