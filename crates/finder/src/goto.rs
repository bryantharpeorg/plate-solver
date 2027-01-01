//! Safe GoTo planning and the solve/correct loop.

use crate::{
    ephemeris,
    link::{LinkManager, MountClient},
    live::Live,
    model::{self, separation, Model},
    session::{Clock, Session, Site, POWER_CYCLED},
    sky::{self, Observer},
    targets::Target,
};
use scope_link::proto::{self, Axis};
use serde::{Deserialize, Serialize};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    sync::{watch, Mutex as AsyncMutex},
    task::JoinHandle,
};

const APPROACH: f64 = 0.5;
/// Degrees by which a count beyond one turn may grow and still not have turned
/// out: counts are whole, so a step straight up or down can end a hair out.
const TURN_SLACK: f64 = 0.001;
/// A direct move accepted this near one turn, or beyond it, has its count judged
/// once, on acceptance: a sync on the way can shift the count by a part of a
/// degree, and the motors only follow what was accepted.
const JUDGED_ONCE: f64 = 359.0;
/// Twice GoTo's approach: the height above the minimum altitude every GoTo reaches.
pub const REACH_MARGIN_DEG: f64 = 2.0 * APPROACH;
const ACCELERATION: f64 = 3.0;
/// The second sync's altitude band, degrees (053): searched first.
const SECOND_SYNC_BAND: [f64; 2] = [30.0, 60.0];
pub(crate) const TICK: Duration = Duration::from_millis(50);
/// The wait after both axes stop before a measuring frame may start.
const SETTLE: Duration = Duration::from_millis(500);
/// How much later than the estimate a move may end and still be measured by
/// the frame it aimed at (067).
const MARGIN: Duration = Duration::from_millis(250);
/// The longest the axes are read after a move has ended, for the count of
/// turns, while they still move or the mount does not answer.
const REST_WAIT: Duration = Duration::from_secs(15);
/// The longest a GoTo or second sync waits, after settling, for a solve the
/// model takes as a sync (096): long enough to outlast a short gap in the solves.
const SOLVE_WAIT: Duration = Duration::from_secs(60);
/// The done line, on the sky: the least the follow check allows the counts to
/// turn an axis without the telescope (067).
const FOLLOW_FLOOR_ARCSEC: f64 = 60.0;
/// The largest base tilt the pointing model fits, degrees (053's limit): until
/// the night's model holds one, its map of a move may differ from the sky's by
/// up to this tilt times the move's chord (067).
const MOST_BASE_TILT_DEG: f64 = 6.0;
const AXES: [Axis; 2] = [Axis::Azimuth, Axis::Altitude];
const WATCHDOG_HALT: &str = "halted by the scope node's watchdog";
const RESET_FAILURE: &str = "mount power-cycled during the move";
/// The Earth's turn against the stars, degrees a second: a telescope at rest
/// keeps its place on the ground, so its right ascension grows by this (067).
const SIDEREAL_DEG_PER_S: f64 = 360.985_647_366_29 / 86_400.0;
fn wrap(angle: f64) -> f64 {
    (angle + 180.0).rem_euclid(360.0) - 180.0
}

/// An angle on the sky in degrees from 1° up in size, or else in arcminutes,
/// under 0.05′ in size as `0.0′` (067).
fn angle(arcsec: f64) -> String {
    if arcsec.abs() >= 3600.0 {
        format!("{:.1}°", arcsec / 3600.0)
    } else if arcsec.abs() < 0.05 * 60.0 {
        "0.0′".into()
    } else {
        format!("{:.1}′", arcsec / 60.0)
    }
}

/// Whether the telescope followed a move between two syncs at rest (067).
fn unfollowed(model: &Model, before: &model::Sync, after: &model::Sync) -> Option<String> {
    let from = model.predict(before.axis, after.counts_per_revolution)?;
    let to = model.predict(after.axis, after.counts_per_revolution)?;
    let chord = 2.0
        * (separation(from.az_deg, from.alt_deg, to.az_deg, to.alt_deg).to_radians() / 2.0).sin();
    let least = 2.0
        * if model.base_tilt.is_none() {
            FOLLOW_FLOOR_ARCSEC.max(MOST_BASE_TILT_DEG * 3600.0 * chord)
        } else {
            FOLLOW_FLOOR_ARCSEC
        };
    let turned = [wrap(to.az_deg - from.az_deg), to.alt_deg - from.alt_deg];
    // An unfitted lean changes the height with the whole turn in azimuth,
    // which near the top is far more than the move's chord on the sky.
    let least_alt = if model.base_tilt.is_none() {
        let swing = 2.0 * (turned[0].abs().to_radians() / 2.0).sin();
        least.max(2.0 * MOST_BASE_TILT_DEG * 3600.0 * swing)
    } else {
        least
    };
    // Read the solved azimuth on the counts' side of the half turn: a solve
    // just beyond 180° may have followed a turn just below it.
    let moved = [
        turned[0] + wrap(after.az_deg - before.az_deg - turned[0]),
        after.alt_deg - before.alt_deg,
    ];
    for (i, axis) in ["azimuth", "altitude"].into_iter().enumerate() {
        let (scale, least) = if i == 0 {
            (after.alt_deg.to_radians().cos(), least)
        } else {
            (1.0, least_alt)
        };
        let turn = turned[i].abs() * 3600.0;
        let moved = moved[i] * turned[i].signum() * 3600.0;
        if turn * scale > least && moved < turn / 2.0 {
            return Some(format!(
                "the {axis} axis turned {} but the telescope moved {}: check the mount for a snag or a slipping clutch",
                angle(turn), angle(moved)
            ));
        }
    }
    None
}

/// A direct request in the mount's counts or signed degrees per second.
#[derive(Clone, Copy, Debug)]
pub enum AxisMove {
    /// Move one axis to absolute counts, leaving the other at rest.
    Position { axis: Axis, position: i32 },
    /// Drive one axis for a bounded time, then stop both axes.
    Rate {
        axis: Axis,
        deg_per_s: f64,
        duration_s: f64,
    },
    /// Move the telescope by an offset on the sky from where it points: up in
    /// altitude, and across the sky the way azimuth grows, in arcseconds (055).
    /// Checked into `Through`.
    Offset { up_arcsec: f64, right_arcsec: f64 },
    /// Move both axes to `first`, then to `last`: an offset as checked, ending
    /// on each axis the way a GoTo's approach ends (055).
    Through { first: [i32; 2], last: [i32; 2] },
}
fn axis_index(axis: Axis) -> Result<usize, String> {
    match axis {
        Axis::Azimuth => Ok(0),
        Axis::Altitude => Ok(1),
        _ => Err("an azimuth or altitude axis is required".into()),
    }
}

/// A refusal of a path by the Sun guard, the minimum altitude or the count of turns.
const NO_PATH: &str = "no path keeps clear of the Sun guard, minimum altitude and cable wind";
/// The same of a second sync, which found no spot that a path reaches.
const NO_SPOT: &str =
    "no pointable second-sync spot at least 90 degrees from every nightly sync has a safe path";
/// A refusal of a move that would be made with the count of turns at 0.
const ONLY_CABLE: &str = "that would turn the telescope more than once round its cable";

/// Continuous telescope azimuth, independent of counts and zero-point epochs.
#[derive(Clone, Copy, Default, Debug)]
pub struct Wind {
    last: Option<f64>,
    /// Degrees turned since the night's first sync, clockwise positive.
    pub travel: f64,
    /// The count was judged when the direct move being rechecked was accepted.
    judged: bool,
}
impl Wind {
    /// Observe a telescope direction less than half a revolution from the last.
    pub fn observe(&mut self, az: f64) {
        if let Some(last) = self.last {
            self.travel += wrap(az - last);
        }
        self.last = Some(az);
    }
}

/// The cable wind as a record: degrees turned tonight, the last observed
/// azimuth and the night it belongs to.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WindRecord {
    pub travel_deg: f64,
    pub last_az_deg: Option<f64>,
    pub night: Option<f64>,
}

/// What a start request moves the telescope to.
enum Request {
    Target(Box<Target>),
    SecondSync,
    Rest(f64, f64),
}

/// Sun centre's geometric (altitude, azimuth), degrees, at supplied Unix UT.
/// Meeus ch. 13 and 25: solar coordinates already refer to the equinox of date.
pub fn sun_horizontal(lat: f64, lon: f64, time: f64) -> (f64, f64) {
    let jd = sky::julian_date(time);
    let (ra, dec) = ephemeris::sun(jd);
    let h = (sky::gmst_deg(jd) + lon - ra).to_radians();
    let (d, l) = (dec.to_radians(), lat.to_radians());
    let alt = (l.sin() * d.sin() + l.cos() * d.cos() * h.cos()).asin();
    let az = (-h.sin() * d.cos()).atan2(l.cos() * d.sin() - l.sin() * d.cos() * h.cos());
    (alt.to_degrees(), az.to_degrees().rem_euclid(360.0))
}

/// A path of stopped waypoints in absolute counts, including the final approach.
#[derive(Clone, Debug)]
pub struct Plan {
    /// Each pair can be sent simultaneously; wait for both axes before the next.
    pub waypoints: Vec<[i32; 2]>,
    /// Final aim point in counts.
    pub destination: [i32; 2],
    /// Console time at which the target's apparent place was evaluated: for a
    /// GoTo, the expected mid-exposure of the frame that will measure it (067).
    pub arrival: f64,
    /// Estimated motion duration, including acceleration and the last approach.
    pub duration: f64,
}
/// Inputs are snapshots; planning never moves an axis.
pub struct Planner<'a> {
    /// Current nightly model.
    pub model: &'a Model,
    /// Reported mount capabilities, azimuth then altitude.
    pub axes: [proto::AxisInfo; 2],
    /// Current absolute counts, both axes stopped.
    pub current: [i32; 2],
    /// Continuously observed cable wind.
    pub wind: Wind,
    /// Observing site.
    pub site: Site,
    /// Planning time, Unix seconds.
    pub start: f64,
    /// Minimum geometric altitude, degrees.
    pub min_alt: f64,
}
// Rest-to-rest trapezoid, as specified for the mount. The hardware's goto uses
// its reported top speed. Sample each axis independently, including acceleration.
fn travel_time(distance: f64, rate: f64) -> f64 {
    let distance = distance.abs();
    if distance <= rate * rate / ACCELERATION {
        2.0 * (distance / ACCELERATION).sqrt()
    } else {
        distance / rate + rate / ACCELERATION
    }
}
fn travelled(distance: f64, rate: f64, time: f64) -> f64 {
    let total = travel_time(distance, rate);
    let peak = rate.min((distance.abs() * ACCELERATION).sqrt());
    let ramp = peak / ACCELERATION;
    let d = if time >= total {
        distance.abs()
    } else if time < ramp {
        ACCELERATION * time * time / 2.0
    } else if time <= total - ramp {
        peak * (time - ramp / 2.0)
    } else {
        distance.abs() - ACCELERATION * (total - time).powi(2) / 2.0
    };
    distance.signum() * d
}
impl Planner<'_> {
    fn counts(&self) -> [u32; 2] {
        self.axes.each_ref().map(|a| a.counts_per_revolution)
    }
    fn degrees(&self, counts: [i32; 2]) -> [f64; 2] {
        [0, 1].map(|i| f64::from(counts[i]) * 360.0 / f64::from(self.counts()[i]))
    }
    fn encode(&self, degrees: [f64; 2]) -> Result<[i32; 2], String> {
        let values = [0, 1].map(|i| (degrees[i] * f64::from(self.counts()[i]) / 360.0).round());
        if values
            .iter()
            .any(|v| !v.is_finite() || *v < f64::from(i32::MIN) || *v > f64::from(i32::MAX))
        {
            return Err("axis position is outside the mount's range".into());
        }
        Ok(values.map(|v| v as i32))
    }
    fn predict(&self, degrees: [f64; 2]) -> Result<(f64, f64), String> {
        let p = self
            .model
            .predict(
                [0, 1].map(|i| degrees[i] * f64::from(self.counts()[i]) / 360.0),
                self.counts(),
            )
            .ok_or("the night has no sync yet")?;
        Ok((ephemeris::true_from_apparent(p.alt_deg), p.az_deg))
    }
    /// Check a direct, single-axis path through the ordinary GoTo guards.
    pub fn axis_path(&self, destination: [i32; 2]) -> Result<Plan, String> {
        self.ready()?;
        let current_alt = self.predict(self.degrees(self.current))?.0;
        if self.predict(self.degrees(destination))?.0 < current_alt.min(self.min_alt) - 1e-6 {
            return Err("the position is below the minimum altitude".into());
        }
        let duration = self.safe_path(&[destination])?.ok_or(NO_PATH)?;
        Ok(Plan {
            destination,
            waypoints: vec![destination],
            arrival: self.start + duration,
            duration,
        })
    }
    /// Forecast the signed rate for its duration and the full braking distance.
    /// Starting at full rate conservatively includes the acceleration ramp.
    pub fn rate_path(&self, axis: Axis, deg_per_s: f64, duration_s: f64) -> Result<Plan, String> {
        self.ready()?;
        let i = axis_index(axis)?;
        let rate = deg_per_s.clamp(
            -self.axes[i].top_rate_deg_per_s,
            self.axes[i].top_rate_deg_per_s,
        );
        let brake = rate.abs() / ACCELERATION;
        let duration = duration_s + brake;
        let from = self.degrees(self.current);
        let at = |time: f64| {
            let mut position = from;
            let stopping = (time - duration_s).max(0.0);
            position[i] += rate * time.min(duration_s) + rate * stopping
                - rate.signum() * ACCELERATION * stopping * stopping / 2.0;
            position
        };
        let destination = self.encode(at(duration))?;
        if self.predict(at(duration))?.0 < self.predict(from)?.0.min(self.min_alt) - 1e-6 {
            return Err("the position is below the minimum altitude".into());
        }
        let steps = (duration / TICK.as_secs_f64()).ceil().max(1.0) as usize;
        let samples = (0..=steps).map(|step| {
            let time = duration * step as f64 / steps as f64;
            (at(time), time, i == 0 && rate != 0.0)
        });
        if !self.safe_samples(samples)? {
            return Err(NO_PATH.into());
        }
        Ok(Plan {
            destination,
            waypoints: vec![destination],
            arrival: self.start + duration,
            duration,
        })
    }
    fn direct(&self, request: AxisMove) -> Result<AxisMove, String> {
        match request {
            AxisMove::Position { axis, position } => {
                let mut destination = self.current;
                destination[axis_index(axis)?] = position;
                self.axis_path(destination)?;
                Ok(request)
            }
            AxisMove::Rate {
                axis,
                deg_per_s,
                duration_s,
            } => {
                if !deg_per_s.is_finite() || !duration_s.is_finite() || duration_s < 0.0 {
                    return Err("axis rate and duration must be finite".into());
                }
                self.rate_path(axis, deg_per_s, duration_s)?;
                let top = self.axes[axis_index(axis)?].top_rate_deg_per_s;
                Ok(AxisMove::Rate {
                    axis,
                    deg_per_s: deg_per_s.clamp(-top, top),
                    duration_s,
                })
            }
            AxisMove::Offset {
                up_arcsec,
                right_arcsec,
            } => {
                if !up_arcsec.is_finite() || !right_arcsec.is_finite() {
                    return Err("the offset must be finite".into());
                }
                self.ready()?;
                let (alt, az) = self.predict(self.degrees(self.current))?;
                if alt >= 88.0 {
                    return Err(
                        "the telescope is too near the zenith: nudges stop at 88° altitude".into(),
                    );
                }
                let counts = self.counts();
                let to_alt = alt + up_arcsec / 3600.0;
                let to_az = az + right_arcsec / 3600.0 / alt.to_radians().cos();
                // Each inverse starts from its own uncorrected place, so their
                // difference is the step's counts on whichever turn the axes are.
                let here = self
                    .model
                    .inverse(az, ephemeris::apparent_from_true(alt), counts)
                    .ok_or("the night has no sync yet")?;
                let there = self
                    .model
                    .inverse(to_az, ephemeris::apparent_from_true(to_alt), counts)
                    .ok_or("the night has no sync yet")?;
                let mut last = [0; 2];
                let mut first = [0; 2];
                for i in 0..2 {
                    let delta = (there[i] - here[i]).round();
                    if !delta.is_finite() || delta.abs() > f64::from(i32::MAX) {
                        return Err("axis position is outside the mount's range".into());
                    }
                    last[i] = self.current[i]
                        .checked_add(delta as i32)
                        .ok_or("axis position is outside the mount's range")?;
                    first[i] = if last[i] == self.current[i] {
                        last[i]
                    } else {
                        last[i] - (APPROACH * f64::from(counts[i]) / 360.0).round() as i32
                    };
                }
                self.through(first, last)?;
                Ok(AxisMove::Through { first, last })
            }
            AxisMove::Through { first, last } => {
                self.through(first, last)?;
                Ok(request)
            }
        }
    }
    /// Check a move through two waypoints: the end, and the approach below it,
    /// against the minimum altitude and the path's guards. Answers the path's duration.
    pub(crate) fn through(&self, first: [i32; 2], last: [i32; 2]) -> Result<f64, String> {
        self.ready()?;
        let floor = self
            .predict(self.degrees(self.current))?
            .0
            .min(self.min_alt)
            - 1e-6;
        if self.predict(self.degrees(last))?.0 < floor {
            return Err("the position is below the minimum altitude".into());
        }
        if self.predict(self.degrees(first))?.0 < floor {
            return Err("approach would go below the minimum altitude".into());
        }
        let waypoints = if first == last {
            vec![last]
        } else {
            vec![first, last]
        };
        self.safe_path(&waypoints)?.ok_or_else(|| NO_PATH.into())
    }
    /// Two arrival-time estimates, then the apparent place and model inverse.
    pub fn plan(&self, target: &Target) -> Result<Plan, String> {
        self.plan_place(|time| {
            let (ra_deg, dec_deg) = target.place(time);
            sky::alt_az(
                ra_deg,
                dec_deg,
                &Observer {
                    lat: self.site.lat_deg,
                    lon: self.site.lon_deg,
                    time,
                },
            )
        })
    }
    /// Plan to the target's place at the time `when` gives for a move of the
    /// estimated seconds through the given number of waypoints (067).
    pub fn plan_at(
        &self,
        target: &Target,
        when: impl Fn(f64, usize) -> f64,
    ) -> Result<Plan, String> {
        self.plan_place_at(
            |time| {
                let (ra_deg, dec_deg) = target.place(time);
                sky::alt_az(
                    ra_deg,
                    dec_deg,
                    &Observer {
                        lat: self.site.lat_deg,
                        lon: self.site.lon_deg,
                        time,
                    },
                )
            },
            when,
        )
    }
    /// Choose the nearest pointable second-sync spot in turn/tilt coordinates.
    /// Include every exact 90° boundary, including gaps crossing north. The
    /// half-degree mesh also searches alternate altitudes when a path is blocked,
    /// at the same resolution as the motion guard. Every candidate passes the
    /// ordinary planner, including the Sun, approach and cable-wind checks.
    pub fn second_sync(&self) -> Result<Plan, String> {
        self.ready()?;
        if self.model.syncs.is_empty() {
            return Err("the night has no sync yet".into());
        }
        let (alt, az) = self.predict(self.degrees(self.current))?;
        // Before the base is fitted the model can miss by the pre-fit slip
        // threshold (2.5° on the sky). Reserve that uncertainty in azimuth so
        // a nominal 90° move cannot produce a sync less than 90° away. Project
        // at both ends of the move; lowering alone must not shrink the allowance.
        let clearance = if self.model.base_tilt.is_none() {
            2.5_f64
        } else {
            0.0
        };
        let mut altitudes = vec![alt.max(self.min_alt)];
        altitudes.extend(
            (0..180)
                .map(|i| f64::from(i) * 0.5)
                .filter(|e| *e >= self.min_alt),
        );
        let mut spots = Vec::new();
        for e in altitudes {
            let cone = clearance.to_radians().sin() / e.max(alt).to_radians().cos();
            if cone >= 1.0 {
                continue;
            }
            let distance = 90.0 + cone.asin().to_degrees();
            let azimuths = std::iter::once(az)
                .chain(
                    self.model
                        .syncs
                        .iter()
                        .flat_map(|s| [s.az_deg - distance, s.az_deg + distance]),
                )
                .chain((0..720).map(|i| f64::from(i) * 0.5));
            for a in azimuths {
                if self
                    .model
                    .syncs
                    .iter()
                    .all(|s| wrap(a - s.az_deg).abs() >= distance)
                {
                    spots.push((e, a));
                }
            }
        }
        spots.sort_by(|a, b| {
            let band = SECOND_SYNC_BAND[0]..=SECOND_SYNC_BAND[1];
            (!band.contains(&a.0))
                .cmp(&!band.contains(&b.0))
                .then_with(|| {
                    wrap(a.1 - az)
                        .hypot(a.0 - alt)
                        .total_cmp(&wrap(b.1 - az).hypot(b.0 - alt))
                })
        });
        for spot in spots {
            if let Ok(plan) = self.plan_place(|_| spot) {
                return Ok(plan);
            }
        }
        Err(NO_SPOT.into())
    }
    fn ready(&self) -> Result<(), String> {
        if self.axes.iter().any(|a| {
            a.counts_per_revolution == 0
                || !a.can_goto
                || !a.top_rate_deg_per_s.is_finite()
                || a.top_rate_deg_per_s <= 0.0
        }) {
            return Err("no mount capable of positioning both axes is connected".into());
        }
        if sun_horizontal(self.site.lat_deg, self.site.lon_deg, self.start).0 >= -0.83 {
            return Err("Sun is up".into());
        }
        Ok(())
    }
    fn plan_place(&self, place: impl Fn(f64) -> (f64, f64)) -> Result<Plan, String> {
        self.plan_place_at(place, |estimate, _| self.start + estimate)
    }
    fn plan_place_at(
        &self,
        place: impl Fn(f64) -> (f64, f64),
        when: impl Fn(f64, usize) -> f64,
    ) -> Result<Plan, String> {
        self.ready()?;
        let mut estimate = 0.0;
        let mut legs = 2;
        for iteration in 0..=2 {
            let arrival = when(estimate, legs);
            let (alt, az) = place(arrival);
            if alt < self.min_alt {
                return Err("target is below the minimum altitude at arrival".into());
            }
            let axis = self
                .model
                .inverse(az, ephemeris::apparent_from_true(alt), self.counts())
                .ok_or("the night has no sync yet")?;
            let axis = [0, 1].map(|i| axis[i] * 360.0 / f64::from(self.counts()[i]));
            let current = self.degrees(self.current);
            let current_sky = self.predict(current)?;
            let nearest = ((current[0] - axis[0]) / 360.0).round();
            let mut candidates: Vec<_> = (-2..=2)
                .map(|k| [axis[0] + (nearest + f64::from(k)) * 360.0, axis[1]])
                .filter(|candidate| {
                    let turn = candidate[0] - current[0];
                    let wind = self.wind.travel + turn + wrap(az - current_sky.1 - turn);
                    (-360.0..=360.0).contains(&wind)
                })
                .collect();
            candidates.sort_by(|a, b| {
                (a[0] - current[0])
                    .abs()
                    .total_cmp(&(b[0] - current[0]).abs())
            });
            let mut chosen = None;
            for destination in candidates {
                let pre = destination.map(|d| d - APPROACH);
                if self.predict(pre)?.0 < self.min_alt {
                    return Err("approach would go below the minimum altitude".into());
                }
                let high_sky = current_sky
                    .0
                    .max(alt)
                    .max(sun_horizontal(self.site.lat_deg, self.site.lon_deg, self.start).0 + 20.0);
                let high = self
                    .model
                    .inverse(
                        current_sky.1,
                        ephemeris::apparent_from_true(high_sky.min(89.0)),
                        self.counts(),
                    )
                    .ok_or("cannot plan the high altitude path")?[1]
                    * 360.0
                    / f64::from(self.counts()[1]);
                // A high leg must stay high for the full azimuth turn, including
                // the fitted base tilt. Add its full possible vertical excursion.
                let high = high.max(current[1]).max(destination[1])
                    + 2.0 * self.model.base_tilt.map_or(0.0, |b| b.deg());
                let paths = [
                    vec![pre, destination],
                    vec![[current[0], pre[1]], pre, destination],
                    vec![[pre[0], current[1]], pre, destination],
                    vec![[current[0], high], [pre[0], high], pre, destination],
                ];
                for path in paths {
                    let waypoints = path
                        .into_iter()
                        .map(|p| self.encode(p))
                        .collect::<Result<Vec<_>, _>>()?;
                    if let Some(duration) = self.safe_path(&waypoints)? {
                        chosen = Some(Plan {
                            destination: self.encode(destination)?,
                            waypoints,
                            duration,
                            arrival,
                        });
                        break;
                    }
                }
                if chosen.is_some() {
                    break;
                }
            }
            let plan = chosen.ok_or(NO_PATH)?;
            if iteration == 2 {
                return Ok(plan);
            }
            estimate = plan.duration;
            legs = plan.waypoints.len();
        }
        unreachable!()
    }
    fn safe_path(&self, waypoints: &[[i32; 2]]) -> Result<Option<f64>, String> {
        let mut from = self.degrees(self.current);
        let mut elapsed = 0.0;
        let samples = waypoints.iter().flat_map(|&waypoint| {
            let to = self.degrees(waypoint);
            let distances = [0, 1].map(|i| to[i] - from[i]);
            let duration = (0..2)
                .map(|i| travel_time(distances[i], self.axes[i].top_rate_deg_per_s))
                .fold(0.0, f64::max);
            let steps = (duration
                * self
                    .axes
                    .iter()
                    .map(|a| a.top_rate_deg_per_s)
                    .fold(0.0, f64::max)
                / 0.5)
                .ceil()
                .max(1.0) as usize;
            let start = elapsed;
            elapsed += duration;
            let from = std::mem::replace(&mut from, to);
            (0..=steps).map(move |step| {
                let time = duration * step as f64 / steps as f64;
                let axis = [0, 1].map(|i| {
                    from[i] + travelled(distances[i], self.axes[i].top_rate_deg_per_s, time)
                });
                (axis, start + time, distances[0].abs() > 1e-9)
            })
        });
        Ok(self.safe_samples(samples)?.then_some(elapsed))
    }
    // Both positioning profiles and rate/braking profiles use this one guard.
    fn safe_samples(
        &self,
        samples: impl IntoIterator<Item = ([f64; 2], f64, bool)>,
    ) -> Result<bool, String> {
        let initial = self.degrees(self.current);
        let mut previous = self.predict(initial)?;
        let initial_az = previous.1;
        let mut below = previous.0 < self.min_alt;
        // The count's size where the telescope stands, and the smallest on the path.
        let stands = self.wind.travel.abs();
        let mut least = stands;
        // A step's approach is the path's last half degree of each axis.
        let approach = self
            .counts()
            .map(|c| ((APPROACH * f64::from(c) / 360.0).round() + 1.0) * 360.0 / f64::from(c));
        let samples: Vec<_> = samples.into_iter().collect();
        let end = samples.last().map_or(initial, |sample| sample.0);
        for (axis, time, turning) in samples {
            let sky = self.predict(axis)?;
            // A telescope already below the minimum can only lift to safety.
            // No azimuth turn is permitted until it has cleared the minimum.
            if sky.0 < self.min_alt {
                if !below || turning || sky.0 < previous.0 - 1e-6 {
                    return Ok(false);
                }
            } else {
                below = false;
            }
            let turn = axis[0] - initial[0];
            let wind = self.wind.travel + turn + wrap(sky.1 - initial_az - turn);
            // Beyond one turn a path may only turn back. Its approach may turn
            // out again, never past where the telescope stands.
            let size = wind.abs();
            let approaching = (0..2).all(|i| (axis[i] - end[i]).abs() <= approach[i]);
            if !self.wind.judged
                && size > 360.0 + 1e-8
                && (size > stands + TURN_SLACK || (size > least + TURN_SLACK && !approaching))
            {
                return Ok(false);
            }
            least = least.min(size);
            let sun = sun_horizontal(self.site.lat_deg, self.site.lon_deg, self.start + time);
            if separation(sky.1, sky.0, sun.1, sun.0) <= 15.0 {
                return Ok(false);
            }
            previous = sky;
        }
        Ok(true)
    }
}

/// GoTo progress retained in the session until the next requested GoTo.
#[derive(Clone, Debug, Serialize)]
pub struct Progress {
    /// `slewing`, `solving`, `correcting`, `done`, `failed`, or `halted`.
    /// Solving includes the settle wait before the first eligible exposure.
    pub state: &'static str,
    /// Number of correction slews started (zero for the initial slew).
    pub correction: u8,
    /// The last move's error: the target's distance from the aim point's place at the
    /// moment the move aimed for, in arcseconds; the resting telescope then drifts from it
    /// with the sky (067).
    pub error_arcsec: Option<f64>,
    /// That error's part along increasing right ascension, in arcseconds on the
    /// sky: the aim point's less the target's (067).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_east_arcsec: Option<f64>,
    /// That error's part toward the north celestial pole, in arcseconds (067).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_north_arcsec: Option<f64>,
    /// Terminal failure or halt reason.
    pub reason: Option<String>,
    /// The star frame whose solve, taken as a sync, gave `error_arcsec` or ended
    /// the second sync (053).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_id: Option<u64>,
    /// That frame's mid-exposure, console Unix seconds (053).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_time: Option<f64>,
    /// The id of the target this GoTo was started for (FR-030); a second sync's
    /// progress names none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_id: Option<String>,
    /// Where the move under way is going, while the GoTo or second sync runs (067).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub destination: Option<Destination>,
}

/// Where a move of a GoTo or second sync is going: the pointing model's place
/// for its destination's counts, in the counted pointing's terms (067).
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Destination {
    /// Altitude in degrees, with refraction removed.
    pub alt_deg: f64,
    /// Azimuth in degrees north through east.
    pub az_deg: f64,
    /// Distance on the sky from the session's counted pointing, in degrees.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub to_go_deg: Option<f64>,
}
#[derive(Default)]
struct State {
    progress: Option<Progress>,
    frame: Option<(u64, f64)>,
    parts: Option<(f64, f64)>,
    /// The target id carried by every progress of the running GoTo (FR-030).
    target_id: Option<String>,
    destination: Option<Destination>,
    busy: bool,
    generation: u64,
    wind: Wind,
    wind_time: f64,
    night: Option<f64>,
    cadence: Option<(u64, f64, f64)>,
    lag_per_leg: f64,
}
impl State {
    /// Begin the count at the night's first sync, if it is not of this night.
    fn begin_night(&mut self, model: &Model) {
        if self.night != model.expires_at || self.wind.last.is_none() {
            self.night = model.expires_at;
            self.wind = Wind::default();
            self.wind.observe(model.syncs[0].az_deg);
        }
    }
}
/// One session's motion owner. Dropping it cancels its observation task.
pub struct GoTo {
    session: Arc<Session>,
    clock: Arc<dyn Clock>,
    link: Arc<LinkManager>,
    live: Arc<Live>,
    state: Arc<Mutex<State>>,
    cancel: watch::Sender<u64>,
    start_gate: AsyncMutex<()>,
    monitor: JoinHandle<()>,
}
impl Drop for GoTo {
    fn drop(&mut self) {
        self.monitor.abort();
    }
}
impl GoTo {
    /// Observe solved telescope azimuth continuously, across syncs and epochs.
    pub fn new(
        session: Arc<Session>,
        clock: Arc<dyn Clock>,
        link: Arc<LinkManager>,
        live: Arc<Live>,
    ) -> Self {
        let state = Arc::new(Mutex::new(State::default()));
        let observed = state.clone();
        let mut reports = live.subscribe();
        let sync_session = session.clone();
        let monitor = tokio::spawn(async move {
            let mut last: Option<(u64, f64, f64)> = None;
            loop {
                let report = match reports.recv().await {
                    Ok(r) => r,
                    Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                    Err(_) => return,
                };
                let every = last.map_or(0.0, |(id, time, every)| {
                    if report.frame_id > id {
                        (report.time - time) / (report.frame_id - id) as f64
                    } else {
                        every
                    }
                });
                last = Some((report.frame_id, report.time, every));
                observed.lock().unwrap().cadence = last.filter(|c| c.2 > 0.0);
                if report.pointing_seq.is_none() {
                    continue;
                }
                let model = sync_session.model(report.time);
                let Some(first) = model.syncs.first() else {
                    continue;
                };
                let pointing = sync_session.snapshot(report.time).pointing;
                let Some(az) = pointing.and_then(|p| p.az_deg) else {
                    continue;
                };
                let mut state = observed.lock().unwrap();
                if state.night != model.expires_at {
                    state.night = model.expires_at;
                    state.wind = Wind::default();
                    state.wind.observe(first.az_deg);
                    state.wind_time = first.time;
                }
                if report.time >= state.wind_time {
                    state.wind.observe(az);
                    state.wind_time = report.time;
                }
            }
        });
        Self {
            session,
            clock,
            link,
            live,
            state,
            cancel: watch::channel(0).0,
            start_gate: AsyncMutex::new(()),
            monitor,
        }
    }
    /// Latest progress, absent before the first request.
    pub fn progress(&self) -> Option<Progress> {
        self.state.lock().unwrap().progress.clone()
    }
    /// Forget a finished GoTo's progress (`done`, `failed` or `halted`) that
    /// names a target (FR-030). A running GoTo's is kept, and a second sync's,
    /// which names none and whose watcher reads its end for Start's message,
    /// is kept too.
    pub fn forget_finished(&self) {
        let mut state = self.state.lock().unwrap();
        if state.progress.as_ref().is_some_and(|progress| {
            matches!(progress.state, "done" | "failed" | "halted") && progress.target_id.is_some()
        }) {
            state.progress = None;
        }
    }
    /// Idle GoTo eligibility, using the request's planner without commanding motion.
    /// Active GoTos and second syncs report progress instead of a refusal.
    pub async fn refusal(&self) -> Option<String> {
        let _gate = self.start_gate.lock().await;
        if self.state.lock().unwrap().busy {
            return None;
        }
        match self.target() {
            Ok(target) => self
                .check_request(&Request::Target(Box::new(target)))
                .await
                .err(),
            Err(reason) => Some(reason),
        }
    }
    fn target(&self) -> Result<Target, String> {
        self.session
            .snapshot(self.clock.now())
            .target
            .ok_or_else(|| "no target is selected".into())
    }
    /// The console's Stop count: `GoTo::stop` advances it.
    pub fn stop_count(&self) -> u64 {
        *self.cancel.borrow()
    }
    /// The cable wind kept for the night.
    pub fn wind(&self) -> WindRecord {
        let state = self.state.lock().unwrap();
        WindRecord {
            travel_deg: state.wind.travel,
            last_az_deg: state.wind.last,
            night: state.night,
        }
    }
    /// Restore a saved cable wind for the pointing model's own night.
    pub fn restore_wind(&self, record: WindRecord) {
        if record.night != self.session.model(self.clock.now()).expires_at {
            return;
        }
        let mut state = self.state.lock().unwrap();
        state.night = record.night;
        state.wind = Wind {
            last: record.last_az_deg,
            travel: record.travel_deg,
            judged: false,
        };
    }
    /// The observer says that the cables are free: the count of turns is 0 where
    /// the telescope stands. Refused while a GoTo runs or either axis moves, and
    /// before the night's first sync.
    pub async fn cable_free(&self) -> Result<(), String> {
        let _gate = self.start_gate.lock().await;
        if self.state.lock().unwrap().busy {
            return Err("the mount is already moving".into());
        }
        let now = self.clock.now();
        let model = self.session.model(now);
        if model.syncs.is_empty() {
            return Err("the night has no sync yet".into());
        }
        let mut client = self.link.mount().ok_or("no mount is connected")?;
        let (axes, azimuth, altitude) = tokio::time::timeout(Duration::from_secs(1), async {
            Ok::<_, tonic::Status>((
                client.describe_mount().await?.axes,
                client.axis_state(Axis::Azimuth).await?,
                client.axis_state(Axis::Altitude).await?,
            ))
        })
        .await
        .map_err(|_| "mount did not answer")?
        .map_err(|_| "mount did not answer")?;
        if azimuth.moving || altitude.moving {
            return Err("the mount is already moving".into());
        }
        let axes: [proto::AxisInfo; 2] = axes.try_into().map_err(|_| "no mount is connected")?;
        // The night and the azimuth first: without them the next move would
        // begin the count anew.
        self.count_with(
            &model,
            now,
            [azimuth.position, altitude.position],
            [azimuth.mount_resets, altitude.mount_resets],
            axes.map(|a| a.counts_per_revolution),
        );
        self.state.lock().unwrap().wind.travel = 0.0;
        Ok(())
    }
    /// Start toward the session's canonical target, refusing before any movement.
    pub async fn start(self: &Arc<Self>) -> Result<(), String> {
        self.start_target(self.target()?).await
    }
    /// Plan a supplied celestial direction through the same mandatory guards.
    pub async fn start_target(self: &Arc<Self>, target: Target) -> Result<(), String> {
        self.start_request(Request::Target(Box::new(target)), None)
            .await
    }
    /// Slew to a second-sync spot, settle and solve once, with no corrections.
    /// The observing session's selected target is left intact.
    pub async fn second_sync(self: &Arc<Self>) -> Result<(), String> {
        self.start_request(Request::SecondSync, None).await
    }
    /// Move to a direction on the sky and stop there, under every GoTo guard,
    /// with no frame waited for and no correction.
    pub async fn rest(self: &Arc<Self>, alt_deg: f64, az_deg: f64) -> Result<(), String> {
        let since = self.stop_count();
        self.rest_since(since, alt_deg, az_deg).await
    }
    /// `rest` from a Stop count read earlier: a Stop since then moves nothing.
    pub async fn rest_since(
        self: &Arc<Self>,
        since: u64,
        alt_deg: f64,
        az_deg: f64,
    ) -> Result<(), String> {
        let mut cancel = self.cancel.subscribe();
        if *cancel.borrow() != since {
            return Err("the observer stopped it".into());
        }
        let mut client = self.link.mount().ok_or("no mount is connected")?;
        let deadline = tokio::time::Instant::now() + Duration::from_secs(15);
        loop {
            if *cancel.borrow() != since {
                return Err("the observer stopped it".into());
            }
            let mut still = true;
            for axis in AXES {
                let reading = client
                    .axis_state(axis)
                    .await
                    .map_err(|_| "mount did not answer")?;
                still &= !reading.moving;
            }
            if *cancel.borrow() != since {
                return Err("the observer stopped it".into());
            }
            if (still && !self.state.lock().unwrap().busy)
                || tokio::time::Instant::now() >= deadline
            {
                break;
            }
            tokio::select! {
                _ = tokio::time::sleep(TICK) => {},
                _ = cancel.changed() => {},
            }
        }
        self.start_request(Request::Rest(alt_deg, az_deg), Some(since))
            .await?;
        loop {
            {
                let state = self.state.lock().unwrap();
                if !state.busy || state.generation != since {
                    let Some(progress) = state.progress.as_ref() else {
                        return Err("the GoTo failed".into());
                    };
                    return if progress.state == "done" {
                        Ok(())
                    } else {
                        Err(progress
                            .reason
                            .clone()
                            .unwrap_or_else(|| "the GoTo failed".into()))
                    };
                }
            }
            tokio::time::sleep(TICK).await;
        }
    }
    async fn start_request(
        self: &Arc<Self>,
        request: Request,
        since: Option<u64>,
    ) -> Result<(), String> {
        let _gate = self.start_gate.lock().await;
        let generation = since.unwrap_or_else(|| *self.cancel.borrow());
        if *self.cancel.borrow() != generation {
            return Err("the observer stopped it".into());
        }
        let (client, plan) = self.check_request(&request).await?;
        let resets = self.session.mount_resets();
        if *self.cancel.borrow() != generation {
            return Err("the observer stopped it".into());
        }
        {
            let mut state = self.state.lock().unwrap();
            state.busy = true;
            state.generation = generation;
            state.frame = None;
            state.parts = None;
            state.target_id = match &request {
                Request::Target(target) => Some(target.id.clone()),
                _ => None,
            };
            state.destination = None;
            state.progress = Some(Progress {
                state: "slewing",
                correction: 0,
                error_arcsec: None,
                error_east_arcsec: None,
                error_north_arcsec: None,
                reason: None,
                frame_id: None,
                frame_time: None,
                target_id: state.target_id.clone(),
                destination: None,
            });
        }
        let owner = self.clone();
        tokio::spawn(async move {
            owner.run(request, client, plan, generation, resets).await;
        });
        Ok(())
    }
    // Shared by session reads and motion requests: every refusal and path guard
    // stays in prepare/Planner, with the same bounded wait for mount telemetry.
    async fn check_request(&self, request: &Request) -> Result<(MountClient, Plan), String> {
        if self.state.lock().unwrap().busy {
            return Err("a GoTo is already running".into());
        }
        let mut client = self.link.mount().ok_or("no mount is connected")?;
        if self.session.sync_needed() {
            return Err(POWER_CYCLED.into());
        }
        let plan = tokio::time::timeout(
            Duration::from_secs(1),
            self.prepare(request, &mut client, false),
        )
        .await
        .map_err(|_| "mount did not answer")??;
        Ok((client, plan.0))
    }
    async fn prepare(
        &self,
        request: &Request,
        client: &mut MountClient,
        anchor: bool,
    ) -> Result<(Plan, [proto::AxisInfo; 2]), String> {
        let target = match request {
            Request::Target(target) => Some(target.as_ref()),
            _ => None,
        };
        self.prepare_with(target, client, anchor, false, |planner| match request {
            Request::Target(target) => planner.plan_at(target, |estimate, legs| {
                self.measuring(planner.start + estimate, legs)
            }),
            Request::SecondSync => planner.second_sync(),
            Request::Rest(alt, az) => planner.plan_place(|_| (*alt, *az)),
        })
        .await
    }
    /// Expected mid-exposure of the first finder camera frame after settling.
    fn measuring(&self, end: f64, legs: usize) -> f64 {
        let exposure = self
            .link
            .frames()
            .borrow()
            .as_ref()
            .map_or(0.0, |frame| frame.end_s - frame.start_s);
        let state = self.state.lock().unwrap();
        let settled =
            end + state.lag_per_leg * legs as f64 + SETTLE.as_secs_f64() + MARGIN.as_secs_f64();
        if let Some((_, mid, every)) = state.cadence {
            let start = mid - exposure / 2.0;
            let frames = ((settled - start) / every).ceil().max(1.0);
            start + frames * every + exposure / 2.0
        } else {
            settled + exposure / 2.0
        }
    }
    async fn prepare_with<T>(
        &self,
        target: Option<&Target>,
        client: &mut MountClient,
        anchor: bool,
        moving: bool,
        plan: impl Fn(Planner<'_>) -> Result<T, String>,
    ) -> Result<(T, [proto::AxisInfo; 2]), String> {
        let now = self.clock.now();
        let view = self.session.snapshot(now);
        if !self.link.status().borrow().connected {
            return Err("no mount is connected".into());
        }
        let axes: [proto::AxisInfo; 2] = client
            .describe_mount()
            .await
            .map_err(|_| "no mount is connected")?
            .axes
            .try_into()
            .map_err(|_| "no mount is connected")?;
        let mut model = self.session.model(now);
        if model.syncs.is_empty() {
            return Err("the night has no sync yet".into());
        }
        // A centring correction uses the fresh sync as a local zero-point
        // measurement. The global fit retains all nightly evidence; anchoring
        // its zero points here prevents older residuals from diluting the loop.
        if anchor {
            let sync = model.syncs.last().unwrap().clone();
            for _ in 0..4 {
                let expected = model
                    .inverse(sync.az_deg, sync.alt_deg, sync.counts_per_revolution)
                    .ok_or("cannot refine the sync zero points")?;
                let epoch = model.epochs.last_mut().unwrap();
                epoch.ia +=
                    (sync.axis[0] - expected[0]) * 360.0 / f64::from(sync.counts_per_revolution[0]);
                epoch.ie +=
                    (expected[1] - sync.axis[1]) * 360.0 / f64::from(sync.counts_per_revolution[1]);
            }
        }
        let site = view.site.ok_or("a site is needed")?;
        if sun_horizontal(site.lat_deg, site.lon_deg, now).0 >= -0.83 {
            return Err("Sun is up".into());
        }
        if let Some(target) = target {
            let name = target.messier.as_ref().unwrap_or(&target.id);
            match crate::pushto::class(target, Some(site), view.min_alt_deg, now) {
                crate::pushto::Class::Pointable => {}
                crate::pushto::Class::BelowHorizon => {
                    return Err(format!("{name} is below the horizon"))
                }
                crate::pushto::Class::TooLow => {
                    return Err(format!("{name} is below the minimum altitude"))
                }
                _ => return Err(format!("{name} is not pointable: Sun guard")),
            }
        }
        let mut current = [0; 2];
        let mut resets = [0; 2];
        for (i, axis) in AXES.into_iter().enumerate() {
            let reading = client
                .axis_state(axis)
                .await
                .map_err(|_| "mount did not answer")?;
            if reading.moving && !moving {
                return Err("the mount is already moving".into());
            }
            current[i] = reading.position;
            resets[i] = reading.mount_resets;
        }
        let wind = self.count_with(
            &model,
            now,
            current,
            resets,
            axes.each_ref().map(|a| a.counts_per_revolution),
        );
        let planner = |wind| Planner {
            model: &model,
            axes,
            current,
            wind,
            site,
            start: now,
            min_alt: view.min_alt_deg,
        };
        let result = match plan(planner(wind)) {
            // Where the count may be why, ask once more as if the cables were free.
            Err(refusal) if wind.travel != 0.0 && (refusal == NO_PATH || refusal == NO_SPOT) => {
                let free = Wind {
                    travel: 0.0,
                    ..wind
                };
                return Err(match plan(planner(free)) {
                    Ok(_) => ONLY_CABLE.into(),
                    Err(_) => refusal,
                });
            }
            result => result?,
        };
        Ok((result, axes))
    }
    /// Keep the night's count of turns, taking one in from the axes' positions.
    /// Positions that a mount gives after it lost its power mean nothing until
    /// the next sync, so they are left out.
    fn count_with(
        &self,
        model: &Model,
        now: f64,
        positions: [i32; 2],
        resets: [u64; 2],
        counts: [u32; 2],
    ) -> Wind {
        // The resets first: a power loss recorded between the two reads then
        // shows in the second.
        let lost = self
            .session
            .mount_resets()
            .is_some_and(|seen| resets.iter().any(|r| *r != seen))
            || self.session.sync_needed();
        let mut state = self.state.lock().unwrap();
        state.begin_night(model);
        if !lost {
            if let Some(p) = model.predict(positions.map(f64::from), counts) {
                state.wind.observe(p.az_deg);
                state.wind_time = now;
            }
        }
        state.wind
    }
    /// Take one read of both axes into the count of turns.
    fn count(&self, azimuth: &proto::AxisState, altitude: &proto::AxisState) {
        let now = self.clock.now();
        let model = self.session.model(now);
        let Some(counts) = model.syncs.last().map(|s| s.counts_per_revolution) else {
            return;
        };
        self.count_with(
            &model,
            now,
            [azimuth.position, altitude.position],
            [azimuth.mount_resets, altitude.mount_resets],
            counts,
        );
    }
    /// Count the axes after a move has ended, until both are at rest: a mount
    /// still brakes after its last command.
    pub(crate) async fn count_until_rest(&self) {
        let deadline = tokio::time::Instant::now() + REST_WAIT;
        while tokio::time::Instant::now() < deadline {
            if let Some(mut client) = self.link.mount() {
                let read = tokio::time::timeout(Duration::from_secs(1), async {
                    Ok::<_, tonic::Status>((
                        client.axis_state(Axis::Azimuth).await?,
                        client.axis_state(Axis::Altitude).await?,
                    ))
                })
                .await;
                if let Ok(Ok((azimuth, altitude))) = read {
                    self.count(&azimuth, &altitude);
                    if !azimuth.moving && !altitude.moving {
                        return;
                    }
                }
            }
            tokio::time::sleep(TICK).await;
        }
    }
    /// The count of turns for a Track that begins now, and the night it is of.
    pub(crate) fn wind_for_track(&self) -> (Wind, Option<f64>) {
        let model = self.session.model(self.clock.now());
        let mut state = self.state.lock().unwrap();
        if !model.syncs.is_empty() {
            state.begin_night(&model);
        }
        (state.wind, state.night)
    }
    /// The motors turned `by` degrees of azimuth under a Track of `night`:
    /// add them, unless the night has changed since, and answer the count. The
    /// azimuth moves on with them, so that a later solve adds only what the
    /// motors did not turn, such as a push by hand.
    pub(crate) fn turned_under_track(&self, by: f64, night: Option<f64>) -> Wind {
        let now = self.clock.now();
        let mut state = self.state.lock().unwrap();
        if state.night == night {
            if let Some(last) = state.wind.last {
                state.wind.travel += by;
                state.wind.last = Some((last + by).rem_euclid(360.0));
                // After a slew a late solve from the middle of it is too old.
                if by.abs() > APPROACH {
                    state.wind_time = now;
                }
            }
        }
        state.wind
    }

    /// Check a direct move with the same eligibility and bounded telemetry wait.
    /// Also answers whether its rechecks may take the count as judged.
    pub async fn check_axis_move(
        &self,
        request: AxisMove,
    ) -> Result<(MountClient, AxisMove, bool), String> {
        let _gate = self.start_gate.lock().await;
        if self.state.lock().unwrap().busy {
            return Err("a GoTo is already running".into());
        }
        let mut client = self.link.mount().ok_or("no mount is connected")?;
        let checked = tokio::time::timeout(
            Duration::from_secs(1),
            self.prepare_with(None, &mut client, false, false, |p| {
                let judged = p.wind.travel.abs() > JUDGED_ONCE;
                Ok((p.direct(request)?, judged))
            }),
        )
        .await
        .map_err(|_| "mount did not answer")??;
        let (request, judged) = checked.0;
        Ok((client, request, judged))
    }
    /// Re-forecast from live counts, permitting the direct move's own motion.
    /// `judged` is what `check_axis_move` answered.
    pub async fn recheck_axis_move(&self, request: AxisMove, judged: bool) -> Result<(), String> {
        let mut client = self.link.mount().ok_or("no mount is connected")?;
        tokio::time::timeout(
            Duration::from_secs(1),
            self.prepare_with(None, &mut client, false, true, |mut p| {
                p.wind.judged = judged;
                p.direct(request)
            }),
        )
        .await
        .map_err(|_| "mount did not answer")??;
        Ok(())
    }
    /// Stop generation, advanced before Stop sends any command to the mount.
    pub fn stops(&self) -> watch::Receiver<u64> {
        self.cancel.subscribe()
    }

    /// The ordinary GoTo's live link and sunrise guards, shared with direct moves.
    pub fn halt_reason(&self) -> Option<String> {
        let status = self.link.status().borrow().clone();
        if !status.connected
            || status
                .last_heartbeat_at
                .is_none_or(|t| t.elapsed() >= Duration::from_secs(1))
        {
            return Some("halted by a lost link".into());
        }
        if let Some(site) = self.session.snapshot(self.clock.now()).site {
            if sun_horizontal(site.lat_deg, site.lon_deg, self.clock.now()).0 >= -0.83 {
                return Some("halted by the Sun guard".into());
            }
        }
        None
    }
    fn destination(&self, plan: &Plan) -> Option<Destination> {
        let model = self.session.model(self.clock.now());
        let counts = model.syncs.last()?.counts_per_revolution;
        let prediction = model.predict(plan.destination.map(f64::from), counts)?;
        Some(Destination {
            alt_deg: ephemeris::true_from_apparent(prediction.alt_deg),
            az_deg: prediction.az_deg,
            to_go_deg: None,
        })
    }

    fn update(
        &self,
        generation: u64,
        phase: &'static str,
        correction: u8,
        error: Option<f64>,
        reason: Option<String>,
    ) {
        let mut state = self.state.lock().unwrap();
        if state.busy && state.generation == generation && *self.cancel.borrow() == generation {
            if matches!(phase, "done" | "failed" | "halted") {
                state.destination = None;
            }
            state.progress = Some(Progress {
                state: phase,
                correction,
                error_arcsec: error,
                error_east_arcsec: error.and(state.parts.map(|parts| parts.0)),
                error_north_arcsec: error.and(state.parts.map(|parts| parts.1)),
                reason,
                frame_id: state.frame.map(|frame| frame.0),
                frame_time: state.frame.map(|frame| frame.1),
                target_id: state.target_id.clone(),
                destination: state.destination,
            });
        }
    }
    /// Stop bypasses planning and solving, and is safe even without a running GoTo.
    pub async fn stop(&self) -> bool {
        self.cancel.send_modify(|n| *n = n.wrapping_add(1));
        {
            let mut state = self.state.lock().unwrap();
            state.destination = None;
            if state.busy {
                if let Some(progress) = &mut state.progress {
                    progress.state = "halted";
                    progress.reason = Some("the observer stopped it".into());
                    progress.destination = None;
                }
            }
        }
        self.link
            .clone()
            .stop_until_acknowledged(None, crate::link::stop_deadline())
            .await
    }
    async fn guard(&self, generation: u64) -> String {
        let mut cancel = self.cancel.subscribe();
        let mut ticks = tokio::time::interval(TICK);
        loop {
            if *cancel.borrow_and_update() != generation {
                return "the observer stopped it".into();
            }
            if let Some(reason) = self.halt_reason() {
                return reason;
            }
            tokio::select! { _ = ticks.tick() => {}, _ = cancel.changed() => {} }
        }
    }
    async fn run(
        self: Arc<Self>,
        request: Request,
        client: MountClient,
        plan: Plan,
        generation: u64,
        resets: Option<u64>,
    ) {
        let mut movement = client.clone();
        let result = tokio::select! {
            biased;
            reason = self.guard(generation) => Err((true, reason)),
            result = self.motion(&request, &mut movement, plan, generation, resets) => result.map_err(|reason| (reason == WATCHDOG_HALT, reason)),
        };
        if let Err((halted, reason)) = result {
            let progress = self.progress().unwrap();
            self.update(
                generation,
                if halted { "halted" } else { "failed" },
                progress.correction,
                progress.error_arcsec,
                Some(reason),
            );
            self.link
                .clone()
                .stop_until_acknowledged(Some(client), crate::link::stop_deadline())
                .await;
        }
        let ended_early = {
            let mut state = self.state.lock().unwrap();
            if state.generation == generation {
                state.busy = false;
            }
            state.progress.as_ref().is_some_and(|p| p.state != "done")
        };
        // A move that did not finish may still be braking. The GoTo has ended;
        // only the count of turns goes on reading.
        if ended_early {
            self.count_until_rest().await;
        }
    }
    async fn motion(
        &self,
        request: &Request,
        client: &mut MountClient,
        mut plan: Plan,
        generation: u64,
        resets: Option<u64>,
    ) -> Result<(), String> {
        let mut reports = self.live.subscribe();
        let mut correction = 0;
        let mut error = None;
        let mut carried = None;
        let initial = client
            .axis_state(AXES[0])
            .await
            .map_err(|_| "mount did not answer")?;
        let resets = resets.unwrap_or(initial.mount_resets);
        if initial.mount_resets != resets {
            return Err(RESET_FAILURE.into());
        }
        let watchdog_stops = initial.watchdog_stops;
        loop {
            let before = if let Some(sync) = carried.take() {
                Some(sync)
            } else {
                let az = client
                    .axis_state(Axis::Azimuth)
                    .await
                    .map_err(|_| "mount did not answer")?;
                let alt = client
                    .axis_state(Axis::Altitude)
                    .await
                    .map_err(|_| "mount did not answer")?;
                self.session
                    .model(self.clock.now())
                    .syncs
                    .iter()
                    .rev()
                    .find(|sync| {
                        (sync.axis[0] - f64::from(az.position)).abs() <= 1.0
                            && (sync.axis[1] - f64::from(alt.position)).abs() <= 1.0
                    })
                    .cloned()
            };
            let destination = self.destination(&plan);
            self.state.lock().unwrap().destination = destination;
            self.update(generation, "slewing", correction, error, None);
            let sent = self.clock.now();
            for waypoint in &plan.waypoints {
                for (i, axis) in AXES.into_iter().enumerate() {
                    client
                        .goto_axis(axis, waypoint[i])
                        .await
                        .map_err(|_| "mount refused the slew")?;
                }
                loop {
                    let az = client
                        .axis_state(Axis::Azimuth)
                        .await
                        .map_err(|_| "mount did not answer")?;
                    let alt = client
                        .axis_state(Axis::Altitude)
                        .await
                        .map_err(|_| "mount did not answer")?;
                    if az.mount_resets != resets || alt.mount_resets != resets {
                        return Err(RESET_FAILURE.into());
                    }
                    self.count(&az, &alt);
                    if az.watchdog_stops != watchdog_stops || alt.watchdog_stops != watchdog_stops {
                        return Err(WATCHDOG_HALT.into());
                    }
                    if !az.moving && !alt.moving {
                        break;
                    }
                    tokio::time::sleep(TICK).await;
                }
            }
            // Every plan ends with the upward approach (`plan_place_at`).
            self.session
                .model(self.clock.now())
                .motion
                .approached_from_below();
            self.state.lock().unwrap().lag_per_leg = ((self.clock.now() - sent - plan.duration)
                / plan.waypoints.len().max(1) as f64)
                .max(0.0);
            if matches!(request, Request::Rest(..)) {
                self.update(generation, "done", correction, error, None);
                return Ok(());
            }
            self.update(generation, "solving", correction, error, None);
            tokio::time::sleep(SETTLE).await;
            let settled = self.clock.now();
            // Identify the first exposure STARTING after settle, not a late solve
            // of an exposure made during motion. The live loop takes the sync.
            let mut passed_over = None;
            let mut taken = None;
            let solve = async {
                let mut frames = self.link.frames();
                let first_id = loop {
                    let status = self.link.status().borrow().clone();
                    let frame = frames.borrow_and_update().clone();
                    if let Some(frame) = frame {
                        if status
                            .offset_s
                            .is_some_and(|offset| frame.start_s - offset >= settled)
                        {
                            break frame.id;
                        }
                    }
                    frames.changed().await.map_err(|_| "scope link ended")?;
                };
                loop {
                    let report = match reports.recv().await {
                        Ok(r) => r,
                        Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => continue,
                        Err(_) => return Err("live solving ended"),
                    };
                    if report.frame_id >= first_id && report.pointing_seq.is_some() {
                        let view = self.session.snapshot(report.time);
                        let pointing = view.pointing.ok_or("solve did not yield an aim point")?;
                        if pointing.frame_id != Some(report.frame_id) {
                            continue;
                        }
                        // The live loop records first. Only a solve taken by
                        // the model may finish the second sync or steer a GoTo.
                        let sync = self
                            .session
                            .model(report.time)
                            .syncs
                            .iter()
                            .find(|s| s.time == report.time)
                            .cloned();
                        if sync.is_none() {
                            passed_over = Some(report.frame_id);
                            continue;
                        }
                        taken = sync;
                        self.state.lock().unwrap().frame = Some((report.frame_id, report.time));
                        if let Request::Target(target) = request {
                            let aim = plan.arrival;
                            // The telescope rests from the move's end to the frame, so its
                            // place at the moment the move aimed for is the solve's with
                            // the Earth's turn between them (067).
                            let ra = pointing.ra_deg + (aim - pointing.time) * SIDEREAL_DEG_PER_S;
                            let (ra_deg, dec_deg) = target.place(aim);
                            self.state.lock().unwrap().parts = Some((
                                wrap(ra - ra_deg) * dec_deg.to_radians().cos() * 3600.0,
                                (pointing.dec_deg - dec_deg) * 3600.0,
                            ));
                            return Ok(Some(
                                separation(ra, pointing.dec_deg, ra_deg, dec_deg) * 3600.0,
                            ));
                        }
                        return Ok(None);
                    }
                }
            };
            error = tokio::time::timeout(SOLVE_WAIT, solve).await.map_err(
                |_| match passed_over {
                    Some(frame) => format!("frame {frame} solved but was not taken as a sync"),
                    None => "no frame solved after settling".into(),
                },
            )??;
            self.update(generation, "solving", correction, error, None);
            if let (Some(before), Some(after)) = (&before, &taken) {
                eprintln!("GoTo move {correction}: checked against the telescope");
                if let Some(reason) =
                    unfollowed(&self.session.model(self.clock.now()), before, after)
                {
                    return Err(reason);
                }
            } else {
                eprintln!("GoTo move {correction}: not checked, no sync where it started");
            }
            carried = taken;
            if matches!(request, Request::SecondSync)
                && self.session.model(self.clock.now()).base_tilt.is_none()
            {
                return Err("taken as a slip: no base tilt fitted".into());
            }
            if matches!(request, Request::SecondSync) || error.is_some_and(|e| e < 60.0) {
                self.update(generation, "done", correction, error, None);
                return Ok(());
            }
            if correction == 5 {
                return Err("failed after 5 corrections".into());
            }
            correction += 1;
            self.update(generation, "correcting", correction, error, None);
            // Retain the numbered correction long enough for session readers.
            tokio::time::sleep(Duration::from_millis(100)).await;
            plan = self.prepare(request, client, true).await?.0;
            // A correction planned through old zero points must never be sent.
            let state = client
                .axis_state(Axis::Azimuth)
                .await
                .map_err(|_| "mount did not answer")?;
            if state.mount_resets != resets {
                return Err(RESET_FAILURE.into());
            }
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Epoch, Sync};

    fn model() -> Model {
        let mut model = Model::default();
        model.add_sync(Sync {
            time: 0.0,
            axis: [0.0, 45.0],
            counts_per_revolution: [360; 2],
            az_deg: 0.0,
            alt_deg: 45.0,
            roll_deg: None,
            rms_arcsec: 1.0,
            epoch: 0,
        });
        model
    }
    // Oracle: 179.9° of counts and a solve at 180.1° are on the same side
    // of the turn; a solve at 2.0° followed less than half of that move (067).
    #[test]
    fn a_half_turn_reads_the_solved_azimuth_on_the_counts_turns_side() {
        let model = model();
        let before = &model.syncs[0];
        let mut after = before.clone();
        after.axis = [179.9, 45.0];
        after.az_deg = 180.1;
        assert_eq!(unfollowed(&model, before, &after), None);
        after.az_deg = 2.0;
        assert_eq!(
            unfollowed(&model, before, &after).as_deref(),
            Some("the azimuth axis turned 179.9° but the telescope moved 2.0°: check the mount for a snag or a slipping clutch")
        );
    }
    fn planner(model: &Model, current: [i32; 2], wind: Wind) -> Planner<'_> {
        Planner {
            model,
            current,
            wind,
            axes: [0, 1].map(|_| proto::AxisInfo {
                counts_per_revolution: 360,
                top_rate_deg_per_s: 3.4,
                can_goto: true,
            }),
            site: Site {
                lat_deg: 40.0,
                lon_deg: -75.0,
            },
            start: 1768528800.0,
            min_alt: 15.0,
        }
    }
    // Oracle: 350 + 30 exceeds +360; the equivalent turn is 30 - 360 = -330.
    #[test]
    fn cable_unwinds_after_three_hundred_fifty_degrees() {
        let model = model();
        let mut wind = Wind::default();
        for az in [0.0, 90.0, 180.0, 270.0, 350.0] {
            wind.observe(az);
        }
        let p = planner(&model, [350, 45], wind);
        let plan = p.plan_place(|_| (45.0, 20.0)).unwrap();
        assert_eq!(plan.destination[0] - 350, -330);
    }
    #[test]
    fn cable_wind_survives_a_power_cycle_and_zero_point_epoch() {
        let mut model = model();
        let mut wind = Wind::default();
        for az in [0.0, 90.0, 180.0, 270.0, 350.0] {
            wind.observe(az);
        }
        // Power cycle resets counts, while a new sync sees the same telescope azimuth.
        model.epochs.push(Epoch { ia: 10.0, ie: 0.0 });
        wind.observe(350.0);
        let p = planner(&model, [0, 45], wind);
        let plan = p.plan_place(|_| (45.0, 20.0)).unwrap();
        assert_eq!(plan.destination[0], -330);
        assert_eq!(wind.travel, 350.0);
    }
    // Oracle: independently integrate a 3.4 deg/s, 3 deg/s² trapezoid,
    // including the 0.5-degree approach. The selected distance makes 40 s.
    #[test]
    fn apparent_place_is_evaluated_at_arrival_within_one_second() {
        let model = model();
        let mut p = planner(&model, [0, 45 * 4500], Wind::default());
        for axis in &mut p.axes {
            axis.counts_per_revolution = 1_620_000;
        }
        let distance = (40.0 - 2.0 * (0.5_f64 / 3.0).sqrt() - 3.4 / 3.0) * 3.4 + 0.5;
        let plan = p
            .plan_place(|time| (45.0, distance + (time - p.start - 40.0) / 240.0))
            .unwrap();
        assert!((plan.arrival - p.start - 40.0).abs() < 1.0);
        let expected = model
            .inverse(
                distance,
                ephemeris::apparent_from_true(45.0),
                [1_620_000; 2],
            )
            .unwrap();
        for (actual, expected) in plan.destination.into_iter().zip(expected) {
            assert!((f64::from(actual) - expected).abs() <= 1.0);
        }
    }
}
