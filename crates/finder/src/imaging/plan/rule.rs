//! The imaging plan's rule, shared by its next start and its expected night.
//! All times are console Unix seconds supplied by the caller; nothing moves here.

use std::{collections::BTreeMap, iter};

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
/// What is kept for a mosaic's panel beside its own stacking: a start's allowance,
/// and a minute for what a stop and a start take.
const KEPT_S: f64 = ALLOWANCE_S + 60.0;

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

/// What the rule has to know of an item that is a panel of a mosaic without a
/// typed step (101 FR-015).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Panel {
    /// The mosaic's place among the list's mosaics.
    pub mosaic: usize,
    /// Its grid is fixed, so that the mosaic has hours.
    pub hours: bool,
    /// Fewer than two of the mosaic's runs in a row have failed.
    pub retries: bool,
    /// The nights it had before this one.
    pub nights: f64,
}

/// The panels among the items, as the order takes them (101 FR-020).
#[derive(Clone, Copy)]
pub(super) struct Order<'a> {
    /// Item by item, what the rule knows of a panel.
    pub panels: &'a [Option<Panel>],
    /// Item by item, what a whole night of it comes to, in seconds or subs, by
    /// which this night's part is counted. Where none is given the item's share
    /// is a whole night, and of an infinite one no part is counted.
    pub whole: &'a [f64],
}

impl<'a> Order<'a> {
    fn of(panels: &'a [Option<Panel>]) -> Self {
        Self { panels, whole: &[] }
    }

    /// The nights the panel at `index` has had, this one's part included, in
    /// hundredths, as the view says them.
    fn had(&self, items: &[Item], index: usize) -> f64 {
        let panel = self.panels.get(index).copied().flatten();
        let item = &items[index];
        let (brought, share) = match item.share {
            Share::Time(seconds) => (item.stacked_s, seconds),
            Share::Subs(subs) => (item.stacked_subs as f64, f64::from(subs)),
            Share::UntilSet => (0.0, 1.0),
        };
        let part = brought / self.whole.get(index).copied().unwrap_or(share);
        ((panel.map_or(0.0, |panel| panel.nights) + part) * 100.0).round()
    }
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

/// The ends of the spans that `time` lies in: while the item is high enough.
fn sets(item: &Item, time: f64) -> impl Iterator<Item = f64> + '_ {
    item.spans
        .iter()
        .filter(move |&&(rise, set)| rise <= time && time < set)
        .map(|&(_, set)| set)
}

/// The end of the span at `time` from which a run could be started, one that
/// also has to be over by `until`.
fn runnable_set(item: &Item, time: f64, night_end: f64, until: f64) -> Option<f64> {
    sets(item, time)
        .filter(|&set| has_stretch(item, time, set.min(until), night_end))
        .min_by(f64::total_cmp)
}

/// The mosaic of the item at `index`, for one the rule knows as a panel.
fn mosaic_of(panels: &[Option<Panel>], index: usize) -> Option<usize> {
    panels
        .get(index)
        .copied()
        .flatten()
        .map(|panel| panel.mosaic)
}

/// `next_among` for a list without a mosaic's panels.
pub fn next(items: &[Item], now: f64, night_end: f64) -> Next {
    next_among(items, &[], now, night_end, f64::MAX)
}

/// Of the items up now, start the one that sets soonest; ties keep typed order,
/// but of a mosaic's panels the one that has had the fewest nights goes first.
/// A failed item waits behind runnable items not started since that failure.
/// With none runnable, wait for the earliest usable rise, or end.
///
/// `panels` says, item by item, which are panels of a mosaic. A mosaic's panels
/// end together, when the first of those that can be started does, and a failed
/// one waits for the others of its mosaic only, while the mosaic `retries`. An
/// item that is no panel has to be over before what is `kept` begins, which is
/// no end of its time in the order.
pub fn next_among(
    items: &[Item],
    panels: &[Option<Panel>],
    now: f64,
    night_end: f64,
    exposure_s: f64,
) -> Next {
    next_in(items, Order::of(panels), now, night_end, exposure_s)
}

/// `next_among` with what a whole night of each panel comes to.
pub(super) fn next_in(
    items: &[Item],
    order: Order,
    now: f64,
    night_end: f64,
    exposure_s: f64,
) -> Next {
    choose(items, order, now, night_end, exposure_s, None)
}

/// `next_among`, where the item `under_way` needs only to be high enough.
fn choose(
    items: &[Item],
    order: Order,
    now: f64,
    night_end: f64,
    exposure_s: f64,
    under_way: Option<usize>,
) -> Next {
    let panels = order.panels;
    let kept = kept(items, panels, now, night_end, exposure_s);
    // Until when the item at `index` may run from `time`.
    let until = |index: usize, time: f64| match panels.get(index).copied().flatten() {
        Some(_) => f64::INFINITY,
        None => free_until(&kept, time),
    };
    let runnable: Vec<_> = items
        .iter()
        .enumerate()
        .filter_map(|(index, item)| {
            let set = if under_way == Some(index) {
                sets(item, now).min_by(f64::total_cmp)
            } else {
                runnable_set(item, now, night_end, until(index, now))
            };
            set.map(|set| (index, set.min(night_end)))
        })
        .collect();
    let held = |index: usize| {
        items[index].failed_at.is_some_and(|failed| {
            let own = panels.get(index).copied().flatten();
            let alone = own.filter(|panel| panel.retries).map(|panel| panel.mosaic);
            runnable.iter().any(|&(other, _)| {
                other != index
                    && alone.is_none_or(|mosaic| mosaic_of(panels, other) == Some(mosaic))
                    && items[other].last_start.is_none_or(|turn| turn <= failed)
            })
        })
    };
    let end = |index: usize, set: f64| {
        mosaic_of(panels, index).map_or(set, |mosaic| {
            runnable
                .iter()
                .filter(|&&(other, _)| mosaic_of(panels, other) == Some(mosaic))
                .map(|&(_, set)| set)
                .fold(set, f64::min)
        })
    };
    // A mosaic's panels take one place among the others, that of its first.
    let place = |index: usize| {
        let mosaic = mosaic_of(panels, index);
        let first = runnable
            .iter()
            .find(|&&(other, _)| mosaic.is_some() && mosaic_of(panels, other) == mosaic);
        first.map_or(index, |&(first, _)| first)
    };
    if let Some(&(index, _)) = runnable.iter().min_by(|&&(a, a_set), &&(b, b_set)| {
        held(a)
            .cmp(&held(b))
            .then_with(|| end(a, a_set).total_cmp(&end(b, b_set)))
            .then_with(|| place(a).cmp(&place(b)))
            .then_with(|| order.had(items, a).total_cmp(&order.had(items, b)))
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
    let ends = || kept.iter().map(|&(_, _, to)| to);
    items
        .iter()
        .enumerate()
        .flat_map(|(index, item)| {
            item.spans.iter().flat_map(move |&(rise, set)| {
                // At its rise, or where something kept ends.
                iter::once(rise)
                    .chain(ends().filter(move |&end| rise < end))
                    .filter(move |&at| {
                        at > now && has_stretch(item, at, set.min(until(index, at)), night_end)
                    })
            })
        })
        .min_by(f64::total_cmp)
        .map_or(Next::End, Next::Wait)
}

/// These times, those that touch or overlap taken together, in time order.
pub(super) fn joined(mut times: Vec<(f64, f64)>) -> Vec<(f64, f64)> {
    times.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut joined: Vec<(f64, f64)> = Vec::new();
    for (from, to) in times {
        match joined.last_mut() {
            Some(last) if from <= last.1 => last.1 = last.1.max(to),
            _ => joined.push((from, to)),
        }
    }
    joined
}

/// What is kept for each mosaic that is not done: (mosaic, from, to). Of the
/// times until the night's end in which any of its panels can be photographed it
/// is the last part, which may lie in pieces, as long as 300 s and what is left
/// for each panel. The mosaic whose times end first takes first, and one without
/// `retries` has nothing kept (101 FR-016).
pub fn kept(
    items: &[Item],
    panels: &[Option<Panel>],
    now: f64,
    night_end: f64,
    exposure_s: f64,
) -> Vec<(usize, f64, f64)> {
    // By mosaic: what its panels need, the least time a start of one takes, and
    // the times of them all.
    let mut mosaics = BTreeMap::new();
    for (item, panel) in items.iter().zip(panels) {
        let Some(panel) = panel.filter(|panel| panel.retries && !done(item)) else {
            continue;
        };
        // A count of photos needs 300 s of a start, however few are left of it.
        let left = match item.share {
            Share::Subs(subs) => {
                ((u64::from(subs) - item.stacked_subs) as f64 * exposure_s).max(STRETCH_S)
            }
            _ => time_left(item),
        };
        let (need, least, times) =
            mosaics
                .entry(panel.mosaic)
                .or_insert((0.0, f64::INFINITY, Vec::new()));
        *need += KEPT_S + left;
        *least = least.min(ALLOWANCE_S + STRETCH_S.min(time_left(item)));
        // Time in which it could not be started any more is not kept.
        let spans = item.spans.iter();
        times.extend(
            spans
                .map(|&(rise, set)| (rise.max(now), set.min(night_end)))
                .filter(|&(from, to)| usable(item, from, to)),
        );
    }
    let mut mosaics: Vec<_> = mosaics
        .into_iter()
        .map(|(mosaic, (need, least, times))| (mosaic, need, least, joined(times)))
        .collect();
    let end = |times: &[(f64, f64)]| times.last().map_or(f64::INFINITY, |time| time.1);
    // Stable: of two that end together the first on the list takes first.
    mosaics.sort_by(|a, b| end(&a.3).total_cmp(&end(&b.3)));
    let mut kept: Vec<(usize, f64, f64)> = Vec::new();
    for (mosaic, mut need, least, times) in mosaics {
        let free = kept.iter().fold(times, |free, &(_, a, b)| {
            free.into_iter()
                .flat_map(|(from, to)| [(from, to.min(a)), (from.max(b), to)])
                .filter(|(from, to)| from < to)
                .collect()
        });
        for (from, to) in free.into_iter().rev() {
            if need < 1.0 {
                break;
            }
            // A piece in which no panel could be started would be of no use.
            let from = from.max(to - need.max(least));
            need -= to - from;
            kept.push((mosaic, from, to));
        }
    }
    kept
}

/// Until when a target that is no panel may run from `time`: to where the next of
/// what is kept begins, and not at all where `time` lies in it.
fn free_until(kept: &[(usize, f64, f64)], time: f64) -> f64 {
    kept.iter()
        .filter(|&&(_, _, to)| time < to)
        .map(|&(_, from, _)| from.max(time))
        .fold(f64::INFINITY, f64::min)
}

/// Where what is kept from `now` on first begins, for the item at `item` if that
/// is no panel.
pub(super) fn kept_begin(
    items: &[Item],
    panels: &[Option<Panel>],
    item: usize,
    now: f64,
    night_end: f64,
    exposure_s: f64,
) -> Option<f64> {
    if panels.get(item).copied().flatten().is_some() {
        return None;
    }
    kept(items, panels, now, night_end, exposure_s)
        .into_iter()
        .map(|(_, from, _)| from)
        .min_by(f64::total_cmp)
}

/// The spans in which a panel that is not done, of a mosaic with hours that
/// `item` is no panel of, could be started.
pub(super) fn others_hours<'a>(
    items: &'a [Item],
    panels: &'a [Option<Panel>],
    item: usize,
) -> impl Iterator<Item = (f64, f64)> + 'a {
    let own = mosaic_of(panels, item);
    items
        .iter()
        .zip(panels)
        .filter(move |(_, panel)| {
            panel.is_some_and(|panel| panel.hours && Some(panel.mosaic) != own)
        })
        .flat_map(|(other, _)| {
            let spans = other.spans.iter().copied();
            spans.filter(|&(rise, set)| usable(other, rise, set))
        })
}

/// The item the order has in place of `item`, which is under way, when it is
/// asked at `now`. `item` takes part as long as it is high enough, and is still
/// having its turn, so what has failed waits behind it. `None` once it has had
/// its share, and where the answer is `item` or a panel of its own mosaic.
pub(super) fn takes_over(
    items: &[Item],
    order: Order,
    item: usize,
    now: f64,
    night_end: f64,
    exposure_s: f64,
) -> Option<usize> {
    if done(&items[item]) {
        return None;
    }
    let mut items = items.to_vec();
    (items[item].last_start, items[item].failed_at) = (None, None);
    let own = mosaic_of(order.panels, item);
    match choose(&items, order, now, night_end, exposure_s, Some(item)) {
        Next::Start(start) => Some(start.item)
            .filter(|&other| other != item)
            .filter(|&other| own.is_none() || mosaic_of(order.panels, other) != own),
        _ => None,
    }
}

/// When a run of `item` that stacks from `stacking_from` has to make room: the
/// next time after `now` at which the hours of another mosaic begin and the
/// order, asked then, has another item (101 FR-015) or, for a target that is no
/// panel, at which something kept begins (FR-016). `None` when there is none
/// before the night's end.
pub fn makes_room(
    items: &[Item],
    panels: &[Option<Panel>],
    item: usize,
    now: f64,
    stacking_from: f64,
    night_end: f64,
    exposure_s: f64,
) -> Option<f64> {
    let order = Order::of(panels);
    makes_room_in(
        items,
        order,
        item,
        now,
        stacking_from,
        night_end,
        exposure_s,
    )
}

/// `makes_room` with what a whole night of each panel comes to.
pub(super) fn makes_room_in(
    items: &[Item],
    order: Order,
    item: usize,
    now: f64,
    stacking_from: f64,
    night_end: f64,
    exposure_s: f64,
) -> Option<f64> {
    let panels = order.panels;
    let mut begins: Vec<_> = others_hours(items, panels, item)
        .map(|(rise, _)| rise)
        .filter(|&rise| rise > now && rise < night_end)
        .collect();
    begins.sort_by(f64::total_cmp);
    let hours = begins.into_iter().find(|&at| {
        let mut items = items.to_vec();
        let seconds = (at - stacking_from).max(0.0);
        items[item].stacked_s += seconds;
        items[item].stacked_subs += (seconds / exposure_s).floor() as u64;
        takes_over(&items, order, item, at, night_end, exposure_s).is_some()
    });
    // What is kept ends such a run even in its last minutes.
    let kept = kept_begin(items, panels, item, now, night_end, exposure_s);
    hours.into_iter().chain(kept).min_by(f64::total_cmp)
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
    /// that the target's time is over: it sinks too low, the camera's frame has
    /// turned out of a mosaic's grid, another mosaic's hours have begun, or the
    /// time kept for a mosaic has.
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

/// `expected_among` for a list without a mosaic's panels.
pub fn expected(items: &[Item], now: f64, night_end: f64, exposure_s: f64) -> Expected {
    expected_among(items, &[], now, night_end, exposure_s)
}

/// The start that the order among the panels of `mosaic` alone has at `time`.
fn next_of(
    items: &[Item],
    order: Order,
    mosaic: usize,
    time: f64,
    night_end: f64,
    exposure_s: f64,
) -> Option<Start> {
    let mut own = items.to_vec();
    for (index, item) in own.iter_mut().enumerate() {
        if mosaic_of(order.panels, index) != Some(mosaic) {
            item.spans.clear();
        }
    }
    match next_in(&own, order, time, night_end, exposure_s) {
        Next::Start(start) => Some(start),
        _ => None,
    }
}

/// Project the rule from `now`, allowing 240 s before each run's stacking. A
/// run ends where it has to make room, which may be before its stacking.
/// `exposure_s` is the imaging camera's finite, positive exposure setting.
pub fn expected_among(
    items: &[Item],
    panels: &[Option<Panel>],
    now: f64,
    night_end: f64,
    exposure_s: f64,
) -> Expected {
    let order = Order::of(panels);
    expected_after(items, order, now, night_end, exposure_s, None)
}

/// `expected_among` where `then` is the mosaic, not fixed yet, of a panel's run
/// that ends at `now` and was not broken off: its next panel goes next, for the
/// first photo will fix the grid for just that (101 FR-016).
pub(super) fn expected_after(
    items: &[Item],
    order: Order,
    now: f64,
    night_end: f64,
    exposure_s: f64,
    mut then: Option<usize>,
) -> Expected {
    let mut items = items.to_vec();
    let mut panels = order.panels.to_vec();
    let whole = order.whole;
    let mut runs = Vec::new();
    let mut time = now;
    let mut turn = items
        .iter()
        .flat_map(|item| [item.last_start, item.failed_at])
        .flatten()
        .max()
        .unwrap_or(0);
    while runs.len() < 1000 {
        let order = Order {
            panels: &panels,
            whole,
        };
        let own = then
            .take()
            .and_then(|mosaic| next_of(&items, order, mosaic, time, night_end, exposure_s));
        let next = own.map_or_else(
            || next_in(&items, order, time, night_end, exposure_s),
            Next::Start,
        );
        let start = match next {
            Next::Start(start) => start,
            Next::Wait(rise) => {
                time = rise;
                continue;
            }
            Next::End => break,
        };
        let stacking_from = time + ALLOWANCE_S;
        let room = makes_room_in(
            &items,
            order,
            start.item,
            time,
            stacking_from,
            night_end,
            exposure_s,
        );
        let item = &mut items[start.item];
        let set = runnable_set(item, time, night_end, f64::INFINITY)
            .expect("a start has a runnable span");
        let set = room.map_or(set, |at| at.min(set));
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
        // A run broken off before its stacking adds nothing.
        let seconds = (end - stacking_from).max(0.0);
        // One broken off with no photo is no turn of its item's (101 FR-017).
        let void = room == Some(end) && seconds < exposure_s;
        item.stacked_s += seconds;
        item.stacked_subs = match (item.share, until) {
            // Spending the share completes every requested sub. Subtracting
            // large Unix timestamps can round a fractional exposure down.
            (Share::Subs(subs), "share") => u64::from(subs),
            _ => item.stacked_subs + (seconds / exposure_s).floor() as u64,
        };
        if !void {
            turn += 1;
            item.last_start = Some(turn);
            item.failed_at = None;
            // A run of a panel's that does not fail ends its mosaic's failures.
            if let Some(mosaic) = mosaic_of(&panels, start.item) {
                retry(&mut panels, mosaic);
            }
        }
        runs.push(ExpectedRun {
            item: start.item,
            start: time,
            stacking_from,
            end,
            until,
        });
        // After a run that was broken off to make room the order decides, or a
        // fixed mosaic would never come between.
        if room != Some(end) {
            let panel = panels.get(start.item).copied().flatten();
            then = panel.filter(|panel| !panel.hours).map(|panel| panel.mosaic);
        }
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

/// The mosaic `mosaic` has no two failed runs in a row any more.
pub(super) fn retry(panels: &mut [Option<Panel>], mosaic: usize) {
    for panel in panels.iter_mut().flatten() {
        panel.retries |= panel.mosaic == mosaic;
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
