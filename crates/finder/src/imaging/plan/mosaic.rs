//! A mosaic: one item of the imaging plan's request that becomes a panel after
//! another, each a sky position offset from a catalog object (094), spaced so
//! that they meet whatever angle the frame is at (095).

use std::sync::Arc;

use serde_json::{json, Value};

use super::{rule, Share};
use crate::{
    imaging::run::console::{CENTRE_FLOOR_ARCSEC, CENTRE_SHARE},
    targets,
};

const SIZE: &str = "a mosaic takes columns and rows from 1 to 20, and at least 2 panels";
const OBJECT: &str = "a mosaic's target must be a catalog object";
const SHARE: &str = "a mosaic's panels take duration_s or subs";
const NUMBERS: &str = "half, stars_only and leave_out take panel numbers of the mosaic, each once";
const NONE_KEPT: &str = "a mosaic must keep at least one panel";
const HALF: &str = "half a panel's duration_s must be at least 300";
const STEP: &str = "step_arcmin must be a whole number from 1 to 60";
const UNKNOWN_SIZE: &str =
    "the imaging frame's size is not known yet: solve one imaging frame, or give step_arcmin";

/// One mosaic as requested, with its step settled.
#[derive(Clone, Debug, PartialEq)]
pub struct Mosaic {
    /// The object's Messier id when it has one, otherwise its catalog id.
    pub name: String,
    /// The object as typed.
    pub target: String,
    /// Panels in a row, from east to west.
    pub columns: u32,
    /// Rows of panels, from north to south.
    pub rows: u32,
    /// Arcminutes between neighbouring panels.
    pub step_arcmin: u32,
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
    /// Counted from 1 along each row, the north row first, from its east end.
    pub number: u32,
}

/// The step between panels for a frame with this shorter side: every point is
/// then within half that side, less the run's centring tolerance, of a panel's
/// centre. From 1′ to 60′.
pub fn step_arcmin(shorter_arcmin: f64) -> u32 {
    let tolerance = (CENTRE_SHARE * shorter_arcmin).max(CENTRE_FLOOR_ARCSEC / 60.0);
    ((shorter_arcmin - 2.0 * tolerance) / std::f64::consts::SQRT_2)
        .floor()
        .clamp(1.0, 60.0) as u32
}

impl Mosaic {
    /// Read an item's `mosaic` beside its target, share and `keep_subs`, which
    /// the plan has read. `step` answers the step of one that gives none.
    pub(super) fn read(
        mosaic: &Value,
        typed: &str,
        share: Share,
        keep_subs: bool,
        step: &dyn Fn() -> Option<u32>,
    ) -> Result<Self, String> {
        let mosaic = mosaic.as_object().ok_or(SIZE)?;
        for key in mosaic.keys() {
            if !matches!(
                key.as_str(),
                "columns" | "rows" | "step_arcmin" | "half" | "stars_only" | "leave_out"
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
        let step_arcmin = match mosaic.get("step_arcmin") {
            Some(given) => given
                .as_u64()
                .filter(|step| (1..=60).contains(step))
                .ok_or(STEP)? as u32,
            None => step().ok_or(UNKNOWN_SIZE)?,
        };
        Ok(Self {
            name: object.messier.clone().unwrap_or_else(|| object.id.clone()),
            target: typed.to_string(),
            columns,
            rows,
            step_arcmin,
            half,
            stars_only,
            leave_out,
            share,
            keep_subs,
        })
    }

    /// Each panel kept, in number order: its number, its target's text, which is
    /// 094's canonical one, and its share.
    pub fn panels(&self) -> Vec<(u32, String, Share)> {
        // Tenths of an arcminute from the object, east or north, of place `at`
        // of `of` places: half a whole step is a multiple of 0.5′.
        let tenths = |of: u32, at: u32| {
            (i64::from(of) - 1 - 2 * i64::from(at)) * i64::from(self.step_arcmin) * 5
        };
        (1..=self.columns * self.rows)
            .filter(|number| !self.leave_out.contains(number))
            .map(|number| {
                let column = (number - 1) % self.columns;
                let row = (number - 1) / self.columns;
                let mut target = self.name.clone();
                for (tenths, positive, negative) in [
                    (tenths(self.columns, column), 'E', 'W'),
                    (tenths(self.rows, row), 'N', 'S'),
                ] {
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

    /// The item that makes the same mosaic, its step included.
    pub fn request(&self) -> Value {
        let mut mosaic = json!({
            "columns": self.columns,
            "rows": self.rows,
            "step_arcmin": self.step_arcmin,
        });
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
