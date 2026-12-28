//! The Pegasus Pocket Powerbox Micro through INDI's driver (099): what the box says
//! of itself, from the moment it is connected. The box runs the heaters by itself; the
//! node only reads it.
use super::{
    dew::{Air, Change, Changing, Dew, DewError, Heater, Reading},
    program::{self, Connection, ENDED},
    Accessory, State,
};
use crate::imaging::indi::{protocol::Element, Devices, IndiConnect};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    task::JoinSet,
    time::{timeout_at, Instant},
};

/// The driver's program, of the package `indi-bin`.
pub const DRIVER: &str = "indi_pegasus_ppba";
/// What it calls every box of this family.
const DEVICE: &str = "Pegasus PPBA";

/// How long a connected box may take until it is read for the first time.
const FIRST_WAIT: Duration = Duration::from_secs(25);
/// How long the last good poll speaks for the box.
const SILENT: Duration = Duration::from_secs(30);

/// The last reading while the box is ready, else the state it is in.
type Now = Result<Reading, State>;

/// One box in use. Dropping it ends its driver.
pub struct Powerbox {
    now: Arc<Mutex<Now>>,
    _task: JoinSet<()>,
}
impl Powerbox {
    /// Start the driver that `connect` gives, for the box on this serial port.
    pub fn new(connect: IndiConnect, port: String) -> Self {
        let now = Arc::new(Mutex::new(Err(State::Starting)));
        let mut task = JoinSet::new();
        task.spawn(run(connect, port, now.clone()));
        Self { now, _task: task }
    }
}

/// One start of the driver, to its end. Nothing is tried twice: what ended it stands
/// until the box is used again.
async fn run(connect: IndiConnect, port: String, now: Arc<Mutex<Now>>) {
    let ended = match program::connect(&connect, DEVICE, &port).await {
        Ok((driver, devices)) => State::NotAnswering(read(driver, devices, &now).await.into()),
        Err(state) => state,
    };
    // The driver has been let go by now.
    *now.lock().unwrap() = Err(ended);
}

/// Read a connected box for as long as the driver holds it, then say why no longer.
async fn read(mut driver: Connection, mut devices: Devices, now: &Mutex<Now>) -> &'static str {
    // What is said when no good poll brings a reading in time. Once said, it stands
    // until one does.
    let mut unless = Some((Instant::now() + FIRST_WAIT, "the box has not answered yet"));
    loop {
        let heard = match unless {
            None => driver.next().await,
            Some((until, words)) => match timeout_at(until, driver.next()).await {
                Ok(heard) => heard,
                Err(_) => {
                    *now.lock().unwrap() = Err(State::NotAnswering(words.into()));
                    unless = None;
                    continue;
                }
            },
        };
        let Some(element) = heard else {
            return ENDED;
        };
        devices.record(&element);
        if !connected(&devices) {
            return "the driver let the box go";
        }
        if !is_good_poll(&element) {
            continue;
        }
        if let Some(reading) = reading(&devices) {
            *now.lock().unwrap() = Ok(reading);
            unless = Some((Instant::now() + SILENT, "the box has said nothing for 30 s"));
        }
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
    let automatic = device.switch_on("AUTO_DEW", "INDI_ENABLED")?;
    if !automatic && !device.switch_on("AUTO_DEW", "INDI_DISABLED")? {
        return None;
    }
    let heater = |socket, level, current| {
        Some(Heater {
            socket,
            percent: device.number_value("DEW_PWM", level)?,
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
            heater("A", "DEW_A", "SENSOR_DEWA_CURRENT")?,
            heater("B", "DEW_B", "SENSOR_DEWB_CURRENT")?,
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

impl Dew for Powerbox {
    fn reading(&self) -> Result<Reading, DewError> {
        let now = self.now.lock().unwrap().clone();
        now.map_err(|state| {
            DewError::NotAnswering(match state {
                State::NotAnswering(words) => words,
                State::NoDriver => "its driver is not on this computer".into(),
                State::Starting | State::Ready => "the box is still being started".into(),
            })
        })
    }
    fn change(&self, _: Change) -> Changing {
        let refused = DewError::Failed("the heat can't be set yet".into());
        Box::pin(std::future::ready(Err(refused)))
    }
}
