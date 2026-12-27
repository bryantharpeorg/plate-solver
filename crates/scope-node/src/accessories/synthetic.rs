//! The simulated box: dew heaters for the desk and for tests, with the bench's
//! currents and a way to fail in each way a real one can.
use super::{
    dew::{self, Air, Change, Changing, Dew, DewError, Heater, Reading},
    Accessory, Model, Name, State,
};
use std::{
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex, MutexGuard,
    },
    time::Duration,
};
use tokio::{
    sync::{mpsc, oneshot},
    task::JoinSet,
    time::Instant,
};

const SOCKETS: [&str; 2] = ["A", "B"];
/// What each socket draws from a level on, as read on the bench.
const AMPS: [(f64, [f64; 2]); 7] = [
    (100.0, [0.7, 0.2]),
    (80.0, [0.5, 0.2]),
    (60.0, [0.4, 0.1]),
    (50.0, [0.3, 0.1]),
    (40.0, [0.3, 0.1]),
    (30.0, [0.2, 0.0]),
    (20.0, [0.1, 0.0]),
];
/// How long a start without an answer is still a start.
const FIRST_WAIT: Duration = Duration::from_secs(25);
const SILENT: &str = "the simulated box is not answering";

/// The number of the next device plugged in, whichever box it is.
static NEXT_DEVICE: AtomicU64 = AtomicU64::new(1);

/// The box as it stands there, whether or not anybody reads it.
struct Condition {
    /// The device it is, while it is plugged in.
    device: Option<u64>,
    starts: usize,
    running: usize,
    answering: bool,
    never_answer: bool,
    without_driver: bool,
    ignore_settings: bool,
    take_after: Duration,
    air: Air,
    air_sensor: bool,
    pulled: [bool; 2],
    automatic: bool,
    automatic_percent: f64,
    by_hand: [f64; 2],
}
impl Condition {
    /// Whether a start on `device` still has the box at its other end.
    fn answers(&self, device: Option<u64>) -> bool {
        self.answering && device.is_some() && self.device == device
    }
    fn levels(&self) -> [f64; 2] {
        if self.automatic {
            [self.automatic_percent; 2]
        } else {
            self.by_hand
        }
    }
    fn reading(&self) -> Reading {
        let levels = self.levels();
        let amps = |socket: usize| {
            let line = AMPS.iter().find(|(from, _)| levels[socket] >= *from);
            line.filter(|_| !self.pulled[socket])
                .map_or(0.0, |(_, amps)| amps[socket])
        };
        let heater = |socket: usize| Heater {
            socket: SOCKETS[socket],
            percent: levels[socket],
            amps: amps(socket),
        };
        Reading {
            automatic: self.automatic,
            air: self.air_sensor.then_some(self.air),
            heaters: vec![heater(0), heater(1)],
        }
    }
    fn take(&mut self, change: Change) {
        let Change::Percent(asked) = change else {
            self.automatic = true;
            return;
        };
        self.by_hand = self.levels();
        self.automatic = false;
        for (socket, level) in SOCKETS.iter().zip(&mut self.by_hand) {
            if let Some((_, percent)) = asked.iter().find(|(named, _)| named == socket) {
                *level = *percent;
            }
        }
    }
}

/// A handle on one box; its clones are the same box. It starts unplugged, answering
/// and on automatic.
#[derive(Clone)]
pub struct SyntheticDew {
    id: Arc<str>,
    condition: Arc<Mutex<Condition>>,
}
impl SyntheticDew {
    /// A box with this serial name.
    pub fn new(id: &str) -> Self {
        Self {
            id: id.into(),
            condition: Arc::new(Mutex::new(Condition {
                device: None,
                starts: 0,
                running: 0,
                answering: true,
                never_answer: false,
                without_driver: false,
                ignore_settings: false,
                take_after: Duration::ZERO,
                air: Air {
                    temperature_c: 4.0,
                    humidity: 88.0,
                    dew_point_c: 2.2,
                },
                air_sensor: true,
                pulled: [false; 2],
                automatic: true,
                automatic_percent: 40.0,
                by_hand: [0.0; 2],
            })),
        }
    }
    fn now(&self) -> MutexGuard<'_, Condition> {
        self.condition.lock().unwrap()
    }
    /// It is another device each time.
    pub fn plug_in(&self) {
        self.now().device = Some(NEXT_DEVICE.fetch_add(1, Ordering::Relaxed));
    }
    pub fn unplug(&self) {
        self.now().device = None;
    }
    /// How often it was started.
    pub fn starts(&self) -> usize {
        self.now().starts
    }
    /// How many of its starts have not been let go.
    pub fn running(&self) -> usize {
        self.now().running
    }
    pub fn set_answering(&self, answering: bool) {
        self.now().answering = answering;
    }
    /// Whether the starts from now on stay without an answer.
    pub fn never_answer(&self, never: bool) {
        self.now().never_answer = never;
    }
    /// Whether the starts from now on find no driver.
    pub fn without_driver(&self, without: bool) {
        self.now().without_driver = without;
    }
    pub fn ignore_settings(&self, ignore: bool) {
        self.now().ignore_settings = ignore;
    }
    /// How long it takes over each setting.
    pub fn take_after(&self, wait: Duration) {
        self.now().take_after = wait;
    }
    /// Pull the heater out of socket `A` or `B`.
    pub fn pull(&self, socket: &str) {
        self.set_pulled(socket, true);
    }
    pub fn put_back(&self, socket: &str) {
        self.set_pulled(socket, false);
    }
    fn set_pulled(&self, socket: &str, pulled: bool) {
        let index = SOCKETS.iter().position(|known| *known == socket);
        self.now().pulled[index.expect("the simulated box has the sockets A and B")] = pulled;
    }
    pub fn pull_air_sensor(&self) {
        self.now().air_sensor = false;
    }
    pub fn put_back_air_sensor(&self) {
        self.now().air_sensor = true;
    }
    pub fn set_air(&self, air_c: f64, humidity: f64, dew_point_c: f64) {
        self.now().air = Air {
            temperature_c: air_c,
            humidity,
            dew_point_c,
        };
    }
    /// The level automatic holds on both sockets.
    pub fn set_automatic_percent(&self, percent: f64) {
        self.now().automatic_percent = percent;
    }
    /// Off automatic, at these levels, as if set at the box itself.
    pub fn set_by_hand(&self, a: f64, b: f64) {
        let mut now = self.now();
        now.automatic = false;
        now.by_hand = [a, b];
    }
    /// What it does, also while nobody can read it.
    pub fn reading(&self) -> Reading {
        self.now().reading()
    }
    fn start(&self) -> Start {
        let mut now = self.now();
        now.starts += 1;
        now.running += 1;
        let (settings, asked) = mpsc::unbounded_channel();
        let mut task = JoinSet::new();
        task.spawn(take_settings(self.condition.clone(), now.device, asked));
        Start {
            condition: self.condition.clone(),
            device: now.device,
            since: Instant::now(),
            never_answers: now.never_answer,
            without_driver: now.without_driver,
            settings,
            _task: task,
        }
    }
}

/// Those that are plugged in.
pub fn names(boxes: &[SyntheticDew]) -> Vec<Name> {
    boxes
        .iter()
        .filter_map(|one| Some((one.id.to_string(), one.now().device?)))
        .collect()
}

/// The table's line for the simulated boxes, whose names begin with
/// `simulated-dew-heaters`.
pub fn model(boxes: Arc<Mutex<Vec<SyntheticDew>>>) -> Model {
    Model {
        prefix: "simulated-dew-heaters",
        kind: dew::KIND,
        name: "Pegasus Pocket Powerbox Micro",
        run: Box::new(move |id| {
            let one = boxes.lock().unwrap().iter().find(|b| *b.id == *id).cloned();
            // One taken off the list since its name was read is one that is unplugged.
            Arc::new(one.unwrap_or_else(|| SyntheticDew::new(id)).start())
        }),
    }
}

type Answer = Result<Reading, DewError>;
type Asked = (Change, oneshot::Sender<Answer>);

/// One start of the box, until the node lets it go.
struct Start {
    condition: Arc<Mutex<Condition>>,
    /// The device it was started on.
    device: Option<u64>,
    since: Instant,
    never_answers: bool,
    without_driver: bool,
    settings: mpsc::UnboundedSender<Asked>,
    /// Aborted when this is dropped, also in the middle of a setting.
    _task: JoinSet<()>,
}
impl Drop for Start {
    fn drop(&mut self) {
        self.condition.lock().unwrap().running -= 1;
    }
}

/// One setting at a time, in the order asked.
async fn take_settings(
    condition: Arc<Mutex<Condition>>,
    device: Option<u64>,
    mut asked: mpsc::UnboundedReceiver<Asked>,
) {
    while let Some((change, answer)) = asked.recv().await {
        let wait = condition.lock().unwrap().take_after;
        tokio::time::sleep(wait).await;
        let mut now = condition.lock().unwrap();
        let taken = if !now.answers(device) {
            Err(DewError::NotAnswering(SILENT.into()))
        } else if now.ignore_settings {
            Err(DewError::Failed("the simulated box did not take it".into()))
        } else {
            now.take(change);
            Ok(now.reading())
        };
        let _ = answer.send(taken);
    }
}

impl Accessory for Start {
    fn state(&self) -> State {
        if self.without_driver {
            State::NoDriver
        } else if self.never_answers && self.since.elapsed() < FIRST_WAIT {
            State::Starting
        } else if self.never_answers {
            State::NotAnswering("the box has not answered yet".into())
        } else if self.condition.lock().unwrap().answers(self.device) {
            State::Ready
        } else {
            State::NotAnswering(SILENT.into())
        }
    }
    fn dew(&self) -> Option<&dyn Dew> {
        Some(self)
    }
}

impl Dew for Start {
    fn reading(&self) -> Answer {
        match self.state() {
            State::Ready => Ok(self.condition.lock().unwrap().reading()),
            State::NotAnswering(words) => Err(DewError::NotAnswering(words)),
            State::Starting | State::NoDriver => Err(DewError::NotAnswering(SILENT.into())),
        }
    }
    fn change(&self, change: Change) -> Changing {
        let (answer, answered) = oneshot::channel();
        match self.reading() {
            Ok(_) => drop(self.settings.send((change, answer))),
            Err(error) => drop(answer.send(Err(error))),
        }
        Box::pin(async move {
            // Without an answer the box was let go in the middle of the setting.
            let ended = DewError::Failed("the driver has ended".into());
            answered.await.unwrap_or(Err(ended))
        })
    }
}
