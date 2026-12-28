//! The Pegasus Pocket Powerbox Micro through INDI's driver (099): what the box says
//! of itself, from the moment it is connected, and its heat when somebody sets it. The
//! box runs the heaters by itself. What the driver answers to a setting is never taken
//! for what the box did: it says `Ok` to what the box ignored, and `Alert` to what it
//! took. Only what the box reports afterwards counts.
use super::{
    dew::{Air, Change, Changing, Dew, DewError, Heater, Reading},
    program::{self, Connection, ENDED},
    Accessory, State,
};
use crate::imaging::indi::{
    protocol::{self, Element},
    Devices, IndiConnect,
};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    select,
    sync::{mpsc, oneshot},
    task::JoinSet,
    time::{timeout_at, Instant},
};

/// The driver's program, of the package `indi-bin`.
pub const DRIVER: &str = "indi_pegasus_ppba";
/// What it calls every box of this family.
const DEVICE: &str = "Pegasus PPBA";
/// Automatic, as a pair of switches.
const AUTO_DEW: &str = "AUTO_DEW";
/// The levels, always both: one alone is refused and set all the same.
const DEW_PWM: &str = "DEW_PWM";
const LEVELS: [&str; 2] = ["DEW_A", "DEW_B"];

/// How long a connected box may take until it is read for the first time.
const FIRST_WAIT: Duration = Duration::from_secs(25);
/// How long the last good poll speaks for the box.
const SILENT: Duration = Duration::from_secs(30);
/// How long each request of a setting has until the box itself shows it.
const STEP_WAIT: Duration = Duration::from_secs(10);
/// How far from what was asked the box may stand: it keeps 256 steps.
const NEAR: f64 = 0.5;

/// The last reading while the box is ready, else the state it is in.
type Now = Result<Reading, State>;
/// What a setting comes to.
type Outcome = Result<Reading, DewError>;
/// Where a setting's outcome goes.
type Reply = oneshot::Sender<Outcome>;
/// The settings that wait for their turn.
type Asked = mpsc::UnboundedReceiver<(Change, Reply)>;
/// The words for a driver that holds the box no longer.
type Over = &'static str;

/// One box in use. Dropping it ends its driver.
pub struct Powerbox {
    now: Arc<Mutex<Now>>,
    settings: mpsc::UnboundedSender<(Change, Reply)>,
    _task: JoinSet<()>,
}
impl Powerbox {
    /// Start the driver that `connect` gives, for the box on this serial port.
    pub fn new(connect: IndiConnect, port: String) -> Self {
        let now = Arc::new(Mutex::new(Err(State::Starting)));
        let (settings, asked) = mpsc::unbounded_channel();
        let mut task = JoinSet::new();
        task.spawn(run(connect, port, now.clone(), asked));
        Self {
            now,
            settings,
            _task: task,
        }
    }
}

/// One start of the driver, to its end. Nothing is tried twice: what ended it stands
/// until the box is used again.
async fn run(connect: IndiConnect, port: String, now: Arc<Mutex<Now>>, mut asked: Asked) {
    // Dropped only after the end stands in `now`, so that whoever hears of the end by
    // it finds the box in that state.
    let mut waiting = None;
    let ended = match program::connect(&connect, DEVICE, &port).await {
        Ok((driver, devices)) => {
            let held = Held {
                driver,
                devices,
                now: &now,
                unless: Some((Instant::now() + FIRST_WAIT, "the box has not answered yet")),
                owed: Vec::new(),
            };
            State::NotAnswering(held.serve(&mut asked, &mut waiting).await.into())
        }
        Err(state) => state,
    };
    // The driver has been let go by now.
    *now.lock().unwrap() = Err(ended);
}

/// One request of a setting, as the driver is sent it.
#[derive(Clone, Copy)]
enum Request {
    Automatic(bool),
    /// Percent, for A and for B.
    Levels([f64; 2]),
}
impl Request {
    fn vector(self) -> String {
        match self {
            Self::Automatic(on) => protocol::new_switch(DEVICE, AUTO_DEW, switch(on)),
            Self::Levels([a, b]) => {
                let levels = [(LEVELS[0], a), (LEVELS[1], b)];
                protocol::new_number(DEVICE, DEW_PWM, &levels)
            }
        }
    }

    /// Whether this can be the driver's answer to it: a `set` of its property that
    /// holds what was asked, or an `Alert` whatever it holds.
    fn is_answered_by(self, element: &Element) -> bool {
        let value = |name| {
            let mut children = element.children.iter();
            let child = children.find(|child| child.attr("name") == Some(name))?;
            Some(child.text.trim())
        };
        let (property, holds) = match self {
            Self::Automatic(on) => (AUTO_DEW, value(switch(on)) == Some("On")),
            Self::Levels(levels) => {
                let holds = LEVELS.iter().zip(levels).all(|(name, level)| {
                    let set = value(name).and_then(|text| text.parse::<f64>().ok());
                    // The driver gives the number back as it read it.
                    set.is_some_and(|set| (set - level).abs() < 0.001)
                });
                (DEW_PWM, holds)
            }
        };
        program::is_set(element, DEVICE, property)
            && (holds || element.attr("state") == Some("Alert"))
    }

    /// Whether the box does what was asked.
    fn stands(self, reading: &Reading) -> bool {
        match self {
            Self::Automatic(on) => reading.automatic == on,
            Self::Levels(levels) => {
                let mut heaters = reading.heaters.iter().zip(levels);
                heaters.all(|(heater, level)| (heater.percent - level).abs() <= NEAR)
            }
        }
    }
}

/// The switch of `AUTO_DEW` that is on then.
fn switch(automatic: bool) -> &'static str {
    if automatic {
        "INDI_ENABLED"
    } else {
        "INDI_DISABLED"
    }
}

/// The level to send for one that is to stay: rounded up to a hundredth, because the
/// driver cuts down to the box's next lower step.
fn unchanged(percent: f64) -> f64 {
    (percent * 100.0).ceil() / 100.0
}

/// A connected box, for as long as the driver holds it.
struct Held<'a> {
    driver: Connection,
    /// What the box last reported, never what the driver answered to a request.
    devices: Devices,
    now: &'a Mutex<Now>,
    /// What is said when no good poll brings a reading in time. Once said, it stands
    /// until one does.
    unless: Option<(Instant, &'static str)>,
    /// The requests the driver has not answered, oldest first, also those that nobody
    /// waits for any more.
    owed: Vec<Request>,
}
impl Held<'_> {
    /// Read the box and make its settings, one at a time in the order asked, until the
    /// driver holds it no longer, and say why.
    async fn serve(mut self, asked: &mut Asked, waiting: &mut Option<Reply>) -> Over {
        loop {
            let over = select! {
                biased;
                heard = self.hear() => heard.err(),
                Some((change, reply)) = asked.recv() => {
                    *waiting = Some(reply);
                    match self.set(change).await {
                        Ok(outcome) => {
                            if let Some(reply) = waiting.take() {
                                // Whoever asked may have given up.
                                let _ = reply.send(outcome);
                            }
                            None
                        }
                        Err(over) => Some(over),
                    }
                }
            };
            if let Some(words) = over {
                return words;
            }
        }
    }

    /// Take in the driver's next element, and say whether it ends a good poll. Giving
    /// this up loses nothing.
    async fn hear(&mut self) -> Result<bool, Over> {
        let element = loop {
            let next = self.driver.next();
            let Some((until, words)) = self.unless else {
                break next.await;
            };
            match timeout_at(until, next).await {
                Ok(element) => break element,
                Err(_) => {
                    *self.now.lock().unwrap() = Err(State::NotAnswering(words.into()));
                    self.unless = None;
                }
            }
        };
        let element = element.ok_or(ENDED)?;
        if self.is_answer(&element) {
            return Ok(false);
        }
        self.devices.record(&element);
        if !connected(&self.devices) {
            return Err("the driver let the box go");
        }
        if !is_good_poll(&element) {
            return Ok(false);
        }
        if let Some(reading) = reading(&self.devices) {
            *self.now.lock().unwrap() = Ok(reading);
            self.unless = Some((Instant::now() + SILENT, "the box has said nothing for 30 s"));
        }
        Ok(true)
    }

    /// Whether this answers a request, which is owed nothing more then. The driver
    /// answers in the order asked, so it is the oldest that it fits, and those before
    /// that one will not be answered any more. Any other `set` is the box's own word.
    fn is_answer(&mut self, element: &Element) -> bool {
        let mut owed = self.owed.iter();
        let oldest = owed.position(|request| request.is_answered_by(element));
        if let Some(at) = oldest {
            self.owed.drain(..=at);
        }
        oldest.is_some()
    }

    /// Make one change, unless the box is not ready when its turn comes.
    async fn set(&mut self, change: Change) -> Result<Outcome, Over> {
        // With automatic off the box may report 0 for both, so what stands now is what
        // a socket that is not named keeps.
        let before = match self.now.lock().unwrap().clone() {
            Ok(reading) => reading,
            Err(state) => return Ok(Err(not_ready(state))),
        };
        let failed = match change {
            Change::Automatic => {
                let on = Request::Automatic(true);
                self.step(on, "the box stayed by hand").await?
            }
            Change::Percent(named) => {
                let level = |heater: &Heater| {
                    let named = named.iter().find(|(socket, _)| socket == heater.socket);
                    named.map_or(unchanged(heater.percent), |(_, percent)| *percent)
                };
                let levels = [&before.heaters[0], &before.heaters[1]].map(level);
                self.set_levels(levels, before.automatic).await?
            }
        };
        Ok(match failed {
            Some(words) => Err(DewError::Failed(words.into())),
            None => self.now.lock().unwrap().clone().map_err(not_ready),
        })
    }

    /// Set both levels. When that fails, a box that was on automatic is put back on it
    /// first, so that the words are not said before that stands.
    async fn set_levels(
        &mut self,
        levels: [f64; 2],
        was_automatic: bool,
    ) -> Result<Option<&'static str>, Over> {
        let off = Request::Automatic(false);
        let mut failed = self.step(off, "the box stayed on automatic").await?;
        if failed.is_none() {
            let levels = Request::Levels(levels);
            failed = self.step(levels, "the box did not take the levels").await?;
        }
        if failed.is_some() && was_automatic {
            // Whatever comes of this, the words stay those of what failed. How the box
            // stands then is in its next reading.
            let on = Request::Automatic(true);
            self.step(on, "the box stayed by hand").await?;
        }
        Ok(failed)
    }

    /// Send one request and wait until a good poll after its answer shows that the box
    /// did it. Otherwise the words for what went wrong, `ignored` when the box went on
    /// as it was.
    async fn step(
        &mut self,
        request: Request,
        ignored: &'static str,
    ) -> Result<Option<&'static str>, Over> {
        let until = Instant::now() + STEP_WAIT;
        let sent = self.driver.send(&request.vector()).await;
        sent.map_err(|_| ENDED)?;
        self.owed.push(request);
        let mut words = "the box did not answer";
        while let Ok(heard) = timeout_at(until, self.hear()).await {
            // This one is the newest, so nothing is owed once it is answered.
            if heard? && self.owed.is_empty() {
                let now = self.now.lock().unwrap();
                if now.as_ref().is_ok_and(|reading| request.stands(reading)) {
                    return Ok(None);
                }
                words = ignored;
            }
        }
        Ok(Some(words))
    }
}

fn connected(devices: &Devices) -> bool {
    let device = devices.map.get(DEVICE);
    device.and_then(|device| device.switch_on("CONNECTION", "CONNECT")) == Some(true)
}

/// Whether this ends a poll that the box answered. Its uptime alone shows that: the
/// driver sends the weather from memory too, and defines an uptime before any poll.
fn is_good_poll(element: &Element) -> bool {
    program::is_set(element, DEVICE, "FIRMWARE_INFO")
        && element.children.iter().any(|child| {
            let uptime = child.text.trim().parse::<f64>();
            child.attr("name") == Some("UPTIME") && uptime.is_ok_and(f64::is_finite)
        })
}

/// What the box last reported. None until its sensors have been read, which is what
/// turns one of the two switches on: before that the driver's numbers are 0.
fn reading(devices: &Devices) -> Option<Reading> {
    let device = devices.map.get(DEVICE)?;
    let automatic = device.switch_on(AUTO_DEW, switch(true))?;
    if !automatic && !device.switch_on(AUTO_DEW, switch(false))? {
        return None;
    }
    let heater = |socket, level, current| {
        Some(Heater {
            socket,
            percent: device.number_value(DEW_PWM, level)?,
            amps: device.number_value("POWER_SENSORS", current)?,
        })
    };
    // Without the air sensor two of the three are no numbers and the humidity is 0, so
    // they count together or not at all.
    let weather = |element| {
        let value = device.number_value("WEATHER_PARAMETERS", element)?;
        value.is_finite().then_some(value)
    };
    let air = || {
        Some(Air {
            temperature_c: weather("WEATHER_TEMPERATURE")?,
            humidity: weather("WEATHER_HUMIDITY")?,
            dew_point_c: weather("WEATHER_DEWPOINT")?,
        })
    };
    Some(Reading {
        automatic,
        air: air(),
        heaters: vec![
            heater("A", LEVELS[0], "SENSOR_DEWA_CURRENT")?,
            heater("B", LEVELS[1], "SENSOR_DEWB_CURRENT")?,
        ],
    })
}

impl Accessory for Powerbox {
    fn state(&self) -> State {
        match &*self.now.lock().unwrap() {
            Ok(_) => State::Ready,
            Err(state) => state.clone(),
        }
    }
    fn dew(&self) -> Option<&dyn Dew> {
        Some(self)
    }
}

/// Why a box in this state can be neither read nor set.
fn not_ready(state: State) -> DewError {
    DewError::NotAnswering(match state {
        State::NotAnswering(words) => words,
        State::NoDriver => "its driver is not on this computer".into(),
        State::Starting | State::Ready => "the box is still being started".into(),
    })
}

impl Dew for Powerbox {
    fn reading(&self) -> Result<Reading, DewError> {
        self.now.lock().unwrap().clone().map_err(not_ready)
    }
    fn change(&self, change: Change) -> Changing {
        if let Err(refused) = self.reading() {
            return Box::pin(std::future::ready(Err(refused)));
        }
        let (reply, outcome) = oneshot::channel();
        // A task that has ended drops it, which is an answer too.
        let _ = self.settings.send((change, reply));
        Box::pin(async move {
            let ended = |_| Err(DewError::Failed(ENDED.into()));
            outcome.await.unwrap_or_else(ended)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The box keeps 0 to 255 and reports it in percent; the driver cuts the percent
    /// it is sent down to one of these (plan.md § The driver).
    #[test]
    fn every_level_the_box_can_hold_stays_when_it_is_sent_back() {
        for held in 0..=255u8 {
            let sent = unchanged(f64::from(held) / 255.0 * 100.0);
            assert!(sent <= 100.0, "{held} goes out as {sent}");
            assert_eq!((sent / 100.0 * 255.0) as u8, held, "sent as {sent}");
        }
    }
}
