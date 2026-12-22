//! The watch over the imaging camera's cooler (096 FR-020): whether its reading
//! still comes nearer the set point, from one status read to the next.

use std::time::Duration;

use tokio::time::Instant;

/// A reading further than this from its set point, in °C, is off it.
const OFF_C: f64 = 3.0;
/// How long an off reading may come no nearer before Status says so.
const HELD_FOR: Duration = Duration::from_secs(180);
/// A longer silence than this between reads starts the time again.
const READ_GAP: Duration = Duration::from_secs(30);

/// A reading off its set point, since it last came nearer.
#[derive(Debug)]
struct Off {
    set_c: f64,
    nearest_c: f64,
    since: Instant,
    last: Instant,
}

/// Kept across a dropped link and a new connection, so that one failed read
/// does not start the time again.
#[derive(Debug, Default)]
pub(crate) struct Watch(Option<Off>);

impl Watch {
    /// Take one status read. Below the set point a reading is off only while
    /// the cooler draws power: with none, the night is colder than asked.
    pub(crate) fn note(
        &mut self,
        now: Instant,
        cooler_on: bool,
        power: Option<f64>,
        temp_c: Option<f64>,
        set_temp_c: Option<f64>,
    ) {
        let off = temp_c.zip(set_temp_c).filter(|(temp, set)| {
            cooler_on
                && (temp - set > OFF_C
                    || set - temp > OFF_C && power.is_some_and(|power| power > 0.0))
        });
        let Some((temp, set_c)) = off else {
            self.0 = None;
            return;
        };
        let distance = (temp - set_c).abs();
        match &mut self.0 {
            Some(off)
                if off.set_c == set_c
                    && distance >= off.nearest_c
                    && now - off.last <= READ_GAP =>
            {
                off.last = now;
            }
            _ => {
                self.0 = Some(Off {
                    set_c,
                    nearest_c: distance,
                    since: now,
                    last: now,
                });
            }
        }
    }

    /// Whether the cooler is not holding its set point. A watch whose reads
    /// stopped says nothing.
    pub(crate) fn not_holding(&self, now: Instant) -> bool {
        self.0
            .as_ref()
            .is_some_and(|off| now - off.since >= HELD_FOR && now - off.last <= READ_GAP)
    }
}
