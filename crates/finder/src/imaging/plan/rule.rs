//! The imaging plan's rule, shared by its next start and its expected night.
//! All times are console Unix seconds supplied by the caller; nothing moves here.

use crate::{
    ephemeris,
    session::Site,
    sky::{self, Observer},
    targets::Target,
};

/// The least stacking a start must allow, in seconds; less when all that is left
/// of a time share is less.
pub const STRETCH_S: f64 = 300.0;
/// A start's allowance before stacking, in seconds.
pub const ALLOWANCE_S: f64 = 240.0;
/// The longest interval between altitude samples, in seconds.
pub const SAMPLE_S: f64 = 60.0;
/// The imaging run's maximum duration, used for shares without a time limit.
pub const LONGEST_S: f64 = 43_200.0;

/// Spans at or above `level` within `[from, to]`, in time order.
///
/// Samples include both bounds and are at most 60 s apart. Crossings are bisected
/// to a bracket of at most 0.5 s; a span shorter than 60 s may be missed.
pub fn spans(altitude: impl Fn(f64) -> f64, from: f64, to: f64, level: f64) -> Vec<(f64, f64)> {
    let mut spans = Vec::new();
    if to <= from {
        return spans;
    }
    let mut time = from;
    let mut up = altitude(time) >= level;
    let mut rise = up.then_some(from);
    while time < to {
        let next = (time + SAMPLE_S).min(to);
        let next_up = altitude(next) >= level;
        if up != next_up {
            let (mut a, mut b) = (time, next);
            while b - a > 0.5 {
                let middle = a + (b - a) / 2.0;
                if (altitude(middle) >= level) == up {
                    a = middle;
                } else {
                    b = middle;
                }
            }
            let crossing = a + (b - a) / 2.0;
            if next_up {
                rise = Some(crossing);
            } else if let Some(rise) = rise.take() {
                spans.push((rise, crossing));
            }
        }
        time = next;
        up = next_up;
    }
    if let Some(rise) = rise {
        spans.push((rise, to));
    }
    spans
}

/// The night ends at astronomical dawn, before sunrise.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Night {
    /// The next rising of the Sun through −18°, in console Unix seconds.
    pub end: f64,
    /// The next rising of the Sun through −0.83°, in console Unix seconds.
    pub sunrise: f64,
}

/// The night's end and sunrise, using the same Sun daily places as the simulator.
/// Refuses after astronomical dawn or when there is no dawn in the next 24 h.
pub fn night(lat_deg: f64, lon_deg: f64, now: f64) -> Result<Night, String> {
    const NO_NIGHT: &str = "the Sun does not reach 18° below the horizon in the next 24 hours";
    let site = Observer {
        lat: lat_deg,
        lon: lon_deg,
        time: now,
    };
    let jd = sky::julian_date(now.div_euclid(86_400.0) * 86_400.0);
    let sun = ephemeris::Position::Daily {
        epoch_jd: jd,
        coordinates: [-1.0, 0.0, 1.0].map(|offset| ephemeris::sun(jd + offset)),
        delta_t_seconds: 0.0,
    };
    let end = ephemeris::next_times(sun, &site, -18.0)
        .rise
        .filter(|end| *end <= now + 86_400.0)
        .ok_or(NO_NIGHT)?;
    let sunrise = ephemeris::next_times(sun, &site, -0.83)
        .rise
        .ok_or(NO_NIGHT)?;
    if sunrise < end {
        return Err("the night is over: astronomical dawn has passed".into());
    }
    Ok(Night { end, sunrise })
}

/// A target's spans above a level at a site, evaluating moving places at each time.
pub fn target_spans(
    target: &Target,
    site: Site,
    level_deg: f64,
    from: f64,
    to: f64,
) -> Vec<(f64, f64)> {
    spans(
        |time| {
            let place = target.at(time);
            sky::alt_az(
                place.ra_deg,
                place.dec_deg,
                &Observer {
                    lat: site.lat_deg,
                    lon: site.lon_deg,
                    time,
                },
            )
            .0
        },
        from,
        to,
        level_deg,
    )
}

/// An item's requested share of the night.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Share {
    /// Stack for this many seconds, across its runs.
    Time(f64),
    /// Stack whenever it can run, until it sets or the night ends.
    UntilSet,
    /// Stack this many subs, across its runs.
    Subs(u32),
}

/// An item's share, visibility and progress, as read by the rule.
#[derive(Clone, Debug, PartialEq)]
pub struct Item {
    /// Its requested share.
    pub share: Share,
    /// Whether its runs keep their subs after saving the stack.
    pub keep_subs: bool,
    /// Its (rise, set) spans: the times at which it is at the plan's lowest
    /// altitude or above and, for a mosaic's panel held to its hours, the camera's
    /// frame lies along the panels.
    pub spans: Vec<(f64, f64)>,
    /// Seconds already stacked.
    pub stacked_s: f64,
    /// Subs already stacked.
    pub stacked_subs: u64,
    /// The turn of its last start; turns count from 1.
    pub last_start: Option<u64>,
    /// The turn of its last start when that run failed.
    pub failed_at: Option<u64>,
}

/// The next imaging run's item and request settings.
#[derive(Clone, Debug, PartialEq)]
pub struct Start {
    /// Index in typed order.
    pub item: usize,
    /// Seconds left for a time share; otherwise 43,200.
    pub duration_s: f64,
    /// Subs left for a sub-count share, absent for the other shares.
    pub subs: Option<u32>,
    /// Whether the run keeps its subs.
    pub keep_subs: bool,
}

/// The rule's next action.
#[derive(Clone, Debug, PartialEq)]
pub enum Next {
    /// Start this imaging run now.
    Start(Start),
    /// Wait until this console time, when an item rises with room to run.
    Wait(f64),
    /// Nothing else can run before the night's end.
    End,
}

/// Whether an item's share is spent: less than 300 s of a time share left and
/// less than half of it, or no subs left.
pub fn done(item: &Item) -> bool {
    match item.share {
        Share::Time(seconds) => seconds - item.stacked_s < STRETCH_S.min(seconds / 2.0),
        Share::Subs(subs) => item.stacked_subs >= u64::from(subs),
        Share::UntilSet => false,
    }
}

fn time_left(item: &Item) -> f64 {
    match item.share {
        Share::Time(seconds) => seconds - item.stacked_s,
        _ => f64::INFINITY,
    }
}

fn has_stretch(item: &Item, time: f64, set: f64, night_end: f64) -> bool {
    !done(item) && set.min(night_end) - time - ALLOWANCE_S >= STRETCH_S.min(time_left(item))
}

/// Whether a run could be started on `item` within the span `rise..set`.
pub(super) fn usable(item: &Item, rise: f64, set: f64) -> bool {
    has_stretch(item, rise, set, f64::INFINITY)
}

/// Whether a run could be started on `item` between `now` and the night's end.
pub(super) fn startable(item: &Item, now: f64, night_end: f64) -> bool {
    item.spans.iter().any(|&(rise, set)| {
        let time = rise.max(now);
        time < set && has_stretch(item, time, set, night_end)
    })
}

fn runnable_set(item: &Item, time: f64, night_end: f64) -> Option<f64> {
    item.spans
        .iter()
        .filter(|&&(rise, set)| rise <= time && time < set)
        .map(|&(_, set)| set)
        .filter(|&set| has_stretch(item, time, set, night_end))
        .min_by(f64::total_cmp)
}

/// Of the items up now, start the one that sets soonest; ties keep typed order.
/// A failed item waits behind runnable items not started since that failure.
/// With none runnable, wait for the earliest usable rise, or end.
pub fn next(items: &[Item], now: f64, night_end: f64) -> Next {
    let runnable: Vec<_> = items
        .iter()
        .enumerate()
        .filter_map(|(index, item)| runnable_set(item, now, night_end).map(|set| (index, set)))
        .collect();
    let held = |index: usize| {
        items[index].failed_at.is_some_and(|failed| {
            runnable.iter().any(|&(other, _)| {
                other != index && items[other].last_start.is_none_or(|turn| turn <= failed)
            })
        })
    };
    if let Some(&(index, _)) = runnable.iter().min_by(|&&(a, a_set), &&(b, b_set)| {
        held(a)
            .cmp(&held(b))
            .then_with(|| a_set.min(night_end).total_cmp(&b_set.min(night_end)))
            .then_with(|| a.cmp(&b))
    }) {
        let item = &items[index];
        return Next::Start(Start {
            item: index,
            duration_s: match item.share {
                Share::Time(_) => time_left(item),
                _ => LONGEST_S,
            },
            subs: match item.share {
                Share::Subs(subs) => Some((u64::from(subs) - item.stacked_subs) as u32),
                _ => None,
            },
            keep_subs: item.keep_subs,
        });
    }
    items
        .iter()
        .flat_map(|item| {
            item.spans.iter().filter_map(move |&(rise, set)| {
                (rise > now && has_stretch(item, rise, set, night_end)).then_some(rise)
            })
        })
        .min_by(f64::total_cmp)
        .map_or(Next::End, Next::Wait)
}

/// One expected run, with its allowance and stacking interval.
#[derive(Clone, Debug, PartialEq)]
pub struct ExpectedRun {
    /// Index in typed order.
    pub item: usize,
    /// Console time at which the run starts.
    pub start: f64,
    /// Console time at which stacking starts, after the allowance.
    pub stacking_from: f64,
    /// Console time at which the run ends.
    pub end: f64,
    /// `share`, `set` or `dawn`; in that order of precedence on a tie. `set` says
    /// that the target's time is over: it sinks too low, or the camera's frame
    /// has turned out of a mosaic's grid.
    pub until: &'static str,
}

/// The expected night, produced by applying the same rule as the plan.
#[derive(Clone, Debug, PartialEq)]
pub struct Expected {
    /// Expected runs from now, in time order, at most 1,000.
    pub runs: Vec<ExpectedRun>,
    /// Expected total stacking seconds per item, including its existing progress.
    pub stacked_s: Vec<f64>,
    /// Whether each share remains unspent, or an until-set item never runs.
    pub short: Vec<bool>,
}

/// Project the rule from `now`, allowing 240 s before each run's stacking.
/// `exposure_s` is the imaging camera's finite, positive exposure setting.
pub fn expected(items: &[Item], now: f64, night_end: f64, exposure_s: f64) -> Expected {
    let mut items = items.to_vec();
    let mut runs = Vec::new();
    let mut time = now;
    let mut turn = items
        .iter()
        .flat_map(|item| [item.last_start, item.failed_at])
        .flatten()
        .max()
        .unwrap_or(0);
    while runs.len() < 1000 {
        let start = match next(&items, time, night_end) {
            Next::Start(start) => start,
            Next::Wait(rise) => {
                time = rise;
                continue;
            }
            Next::End => break,
        };
        let item = &mut items[start.item];
        let set = runnable_set(item, time, night_end).expect("a start has a runnable span");
        let stacking_from = time + ALLOWANCE_S;
        let share_end = stacking_from
            + match item.share {
                Share::Time(_) => start.duration_s,
                Share::Subs(_) => f64::from(start.subs.unwrap()) * exposure_s,
                Share::UntilSet => f64::INFINITY,
            };
        let end = share_end.min(set).min(night_end);
        let until = if share_end <= set && share_end <= night_end {
            "share"
        } else if set <= night_end {
            "set"
        } else {
            "dawn"
        };
        let seconds = end - stacking_from;
        item.stacked_s += seconds;
        item.stacked_subs = match (item.share, until) {
            // Spending the share completes every requested sub. Subtracting
            // large Unix timestamps can round a fractional exposure down.
            (Share::Subs(subs), "share") => u64::from(subs),
            _ => item.stacked_subs + (seconds / exposure_s).floor() as u64,
        };
        turn += 1;
        item.last_start = Some(turn);
        item.failed_at = None;
        runs.push(ExpectedRun {
            item: start.item,
            start: time,
            stacking_from,
            end,
            until,
        });
        time = end;
    }
    Expected {
        runs,
        stacked_s: items.iter().map(|item| item.stacked_s).collect(),
        short: items
            .iter()
            .map(|item| match item.share {
                Share::UntilSet => item.last_start.is_none(),
                _ => !done(item),
            })
            .collect(),
    }
}

/// Bytes needed by the expected runs: saved stacks, kept subs and the largest
/// temporary run of subs among items that keep none. Exposure must be positive.
pub fn disk_need(
    expected: &Expected,
    items: &[Item],
    exposure_s: f64,
    sub_bytes: u64,
    stack_bytes: u64,
) -> u64 {
    let mut need = 0_u64;
    let mut temporary = 0_u64;
    for run in &expected.runs {
        let subs = ((run.end - run.stacking_from) / exposure_s).ceil() as u64;
        let bytes = subs.saturating_mul(sub_bytes);
        need = need.saturating_add(stack_bytes);
        if items[run.item].keep_subs {
            need = need.saturating_add(bytes);
        } else {
            temporary = temporary.max(bytes);
        }
    }
    need.saturating_add(temporary)
}

/// Two bytes per binned pixel, flooring each dimension; binning 0 counts as 1.
pub fn sub_bytes(width: u32, height: u32, binning: u32) -> u64 {
    let binning = binning.max(1);
    2 * u64::from(width / binning) * u64::from(height / binning)
}
