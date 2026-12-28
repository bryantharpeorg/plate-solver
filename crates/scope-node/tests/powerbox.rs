//! US3 of 099: the Powerbox read through INDI's driver. Oracles are the scripts,
//! written by hand from what the driver does (plan.md § The driver), the spec's
//! literals and words, and times added up from the waits it names. Readings are
//! compared exactly: each is the number the script holds. Time is paused.
mod support;

use scope_node::{
    accessories::{
        dew::{Air, Dew, Heater, Reading},
        powerbox::Powerbox,
        Accessories, Accessory, Model, State,
    },
    imaging::indi::{IndiConnect, IndiStream},
};
use std::{
    io,
    pin::Pin,
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    },
    task::{Context, Poll},
    time::Duration,
};
use support::{def_number, def_switch, def_text, set_number, set_switch, set_text, Scripts};
use tokio::{
    io::{AsyncRead, ReadBuf, ReadHalf},
    time::{sleep, sleep_until, Instant},
};

const DEVICE: &str = "Pegasus PPBA";
const PORT: &str = "/dev/serial/by-id/usb-dew";
const OLD_PORT: &str = "/dev/ttyUSB0";
/// How long the scripted driver takes over each answer, in milliseconds.
const ANSWERS: u64 = 100;
/// When the box is connected: after three answers.
const CONNECTED: u64 = 3 * ANSWERS;

const NO_SEARCH_OFF: &str = "the driver did not turn its port search off";
const NO_PORT: &str = "the driver did not take the port";
const NO_ANSWER: &str = "the box did not answer";
const UNREAD: &str = "the box has not answered yet";
const SILENT: &str = "the box has said nothing for 30 s";
const LET_GO: &str = "the driver let the box go";
const ENDED: &str = "the driver has ended";

/// The read half of one connection, which goes only when the whole stream is dropped.
struct Watched {
    read: ReadHalf<Box<dyn IndiStream>>,
    dropped: Arc<AtomicUsize>,
}
impl Drop for Watched {
    fn drop(&mut self) {
        self.dropped.fetch_add(1, Ordering::SeqCst);
    }
}
impl AsyncRead for Watched {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> Poll<io::Result<()>> {
        Pin::new(&mut self.read).poll_read(cx, buf)
    }
}

/// The scripted driver, one script a connection.
struct Driver {
    scripts: Scripts,
    dropped: Arc<AtomicUsize>,
    began: Instant,
}
impl Driver {
    fn new(scripts: Vec<String>) -> Self {
        Self {
            scripts: Scripts::new(scripts),
            dropped: Arc::default(),
            began: Instant::now(),
        }
    }
    /// The scripts' connector, each of its streams watched.
    fn connect(&self) -> IndiConnect {
        let (connect, dropped) = (self.scripts.connect(), self.dropped.clone());
        Arc::new(move || {
            let (stream, dropped) = (connect(), dropped.clone());
            Box::pin(async move {
                let (read, write) = tokio::io::split(stream.await?);
                let stream = tokio::io::join(Watched { read, dropped }, write);
                Ok(Box::new(stream) as Box<dyn IndiStream>)
            })
        })
    }
    fn powerbox(&self) -> Powerbox {
        Powerbox::new(self.connect(), PORT.into())
    }
    /// Wait until so many milliseconds after the box was first used.
    async fn at(&self, ms: u64) {
        sleep_until(self.began + Duration::from_millis(ms)).await;
    }
    /// The connections made, and those let go.
    fn streams(&self) -> (usize, usize) {
        let dropped = self.dropped.load(Ordering::SeqCst);
        (self.scripts.connections(), dropped)
    }
}

fn not_answering(words: &str) -> State {
    State::NotAnswering(words.into())
}

/// One driver on one script, and the box it runs, used now.
fn used(script: String) -> (Driver, Powerbox) {
    let driver = Driver::new(vec![script]);
    let powerbox = driver.powerbox();
    (driver, powerbox)
}

/// The driver sends these lines, so long after its last.
fn sends(after: u64, lines: &[String]) -> String {
    format!("@ send after {after}\n{}\n", lines.join("\n"))
}

/// The driver as it starts: not connected, on another port, its search on.
fn begins() -> String {
    let defined = [
        def_switch(
            DEVICE,
            "CONNECTION",
            &[("CONNECT", "Off"), ("DISCONNECT", "On")],
        ),
        def_text(DEVICE, "DEVICE_PORT", &[("PORT", OLD_PORT)]),
        def_switch(
            DEVICE,
            "DEVICE_AUTO_SEARCH",
            &[("INDI_ENABLED", "On"), ("INDI_DISABLED", "Off")],
        ),
    ];
    format!("@ device {DEVICE}\n@ expect getProperties\n") + &sends(0, &defined)
}

// The three requests. `after 0` holds only when the one before was answered first, and
// at once.
const SEARCH_OFF: &str = "@ expect after 0 newSwitchVector DEVICE_AUTO_SEARCH INDI_DISABLED=On\n";
const OWN_PORT: &str =
    "@ expect after 0 newTextVector DEVICE_PORT PORT=/dev/serial/by-id/usb-dew\n";
const CONNECT: &str = "@ expect after 0 newSwitchVector CONNECTION CONNECT=On\n";

fn on_off(on: bool) -> [&'static str; 2] {
    if on {
        ["On", "Off"]
    } else {
        ["Off", "On"]
    }
}
fn search(state: &str, on: bool) -> String {
    let [enabled, disabled] = on_off(on);
    let elements = [("INDI_ENABLED", enabled), ("INDI_DISABLED", disabled)];
    set_switch(DEVICE, "DEVICE_AUTO_SEARCH", state, None, &elements)
}
fn port(state: &str, port: &str) -> String {
    set_text(DEVICE, "DEVICE_PORT", state, None, &[("PORT", port)])
}
fn connection(state: &str, on: bool) -> String {
    let [connect, disconnect] = on_off(on);
    let elements = [("CONNECT", connect), ("DISCONNECT", disconnect)];
    set_switch(DEVICE, "CONNECTION", state, None, &elements)
}

/// The driver takes its search off.
fn searches_no_more() -> String {
    begins() + SEARCH_OFF + &sends(ANSWERS, &[search("Ok", false)])
}
/// It takes the port too, and is asked to connect.
fn is_told_to_connect() -> String {
    searches_no_more() + OWN_PORT + &sends(ANSWERS, &[port("Ok", PORT)]) + CONNECT
}
/// It connects, and defines what it has before it ever read the box.
fn connects() -> String {
    let zeros = |name: &str, elements: &[&str]| {
        let elements: Vec<_> = elements.iter().map(|e| (*e, 0.0, 0.0, 100.0)).collect();
        def_number(DEVICE, name, &elements)
    };
    let defined = [
        connection("Ok", true),
        def_switch(
            DEVICE,
            "AUTO_DEW",
            &[("INDI_ENABLED", "Off"), ("INDI_DISABLED", "Off")],
        ),
        zeros("DEW_PWM", &["DEW_A", "DEW_B"]),
        zeros(
            "POWER_SENSORS",
            &["SENSOR_DEWA_CURRENT", "SENSOR_DEWB_CURRENT"],
        ),
        zeros(
            "WEATHER_PARAMETERS",
            &[
                "WEATHER_TEMPERATURE",
                "WEATHER_HUMIDITY",
                "WEATHER_DEWPOINT",
            ],
        ),
        def_text(DEVICE, "FIRMWARE_INFO", &[("UPTIME", "NA")]),
    ];
    is_told_to_connect() + &sends(ANSWERS, &defined)
}

fn good_poll() -> String {
    set_text(DEVICE, "FIRMWARE_INFO", "Ok", None, &[("UPTIME", "0.25")])
}
/// So many good polls that bring nothing else, one a second.
fn good_polls(count: usize) -> String {
    sends(1000, &[good_poll()]).repeat(count)
}
fn weather(air_c: f64, humidity: f64, dew_point_c: f64) -> String {
    let elements = [
        ("WEATHER_TEMPERATURE", air_c),
        ("WEATHER_HUMIDITY", humidity),
        ("WEATHER_DEWPOINT", dew_point_c),
    ];
    // The driver is written in C, where it is `nan`.
    set_number(DEVICE, "WEATHER_PARAMETERS", "Ok", None, &elements).replace("NaN", "nan")
}
/// The first poll that has read the sensors, in the driver's order.
fn first_reading() -> Vec<String> {
    let currents = [("SENSOR_DEWA_CURRENT", 0.2), ("SENSOR_DEWB_CURRENT", 0.1)];
    let automatic = [("INDI_ENABLED", "On"), ("INDI_DISABLED", "Off")];
    let levels = [("DEW_A", 34.9), ("DEW_B", 40.0)];
    vec![
        set_number(DEVICE, "POWER_SENSORS", "Ok", None, &currents),
        weather(4.2, 88.0, 2.4),
        set_switch(DEVICE, "AUTO_DEW", "Ok", None, &automatic),
        set_number(DEVICE, "DEW_PWM", "Ok", None, &levels),
        good_poll(),
    ]
}
/// When [`is_ready`] has read the box.
const READY: u64 = CONNECTED + 1000;
fn is_ready() -> String {
    connects() + &sends(1000, &first_reading())
}

/// What [`first_reading`] says.
fn read() -> Reading {
    let heater = |socket, percent, amps| Heater {
        socket,
        percent,
        amps,
    };
    Reading {
        automatic: true,
        air: Some(Air {
            temperature_c: 4.2,
            humidity: 88.0,
            dew_point_c: 2.4,
        }),
        heaters: vec![heater("A", 34.9, 0.2), heater("B", 40.0, 0.1)],
    }
}

#[track_caller]
fn assert_reads(powerbox: &Powerbox, expected: &Reading) {
    assert_eq!(powerbox.state(), State::Ready);
    assert_eq!(powerbox.dew().unwrap().reading().as_ref(), Ok(expected));
}

#[tokio::test(start_paused = true)]
async fn s1_it_opens_its_own_port_and_searches_no_other() {
    let (driver, powerbox) = used(is_ready() + &good_polls(60));
    driver.at(READY + 60_500).await;
    assert_reads(&powerbox, &read());
    assert_eq!(driver.streams(), (1, 0));
    // The script fails on an element out of place and on one that it did not ask for.
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn s2_it_never_connects_while_the_search_is_on() {
    let asked_off = || begins() + SEARCH_OFF;
    let asked_port = || searches_no_more() + OWN_PORT;
    let answers = |line: String| sends(ANSWERS, &[line]);
    // An answer that holds what was not asked is none, so the 5 s run out.
    for (script, words, fails_at) in [
        (
            asked_off() + &answers(search("Ok", true)),
            NO_SEARCH_OFF,
            5000,
        ),
        (
            asked_off() + &answers(search("Alert", true)),
            NO_SEARCH_OFF,
            ANSWERS,
        ),
        (
            asked_off() + &answers(search("Alert", false)),
            NO_SEARCH_OFF,
            ANSWERS,
        ),
        (asked_off(), NO_SEARCH_OFF, 5000),
        (
            asked_port() + &answers(port("Ok", OLD_PORT)),
            NO_PORT,
            ANSWERS + 5000,
        ),
        (
            asked_port() + &answers(port("Alert", OLD_PORT)),
            NO_PORT,
            2 * ANSWERS,
        ),
        (asked_port(), NO_PORT, ANSWERS + 5000),
        // The search is on again when the port is taken.
        (
            asked_port() + &sends(ANSWERS, &[search("Ok", true), port("Ok", PORT)]),
            NO_SEARCH_OFF,
            2 * ANSWERS,
        ),
    ] {
        let (driver, powerbox) = used(script.clone());
        driver.at(fails_at - 50).await;
        assert_eq!(powerbox.state(), State::Starting, "{script}");
        driver.at(fails_at + 50).await;
        assert_eq!(powerbox.state(), not_answering(words), "{script}");
        assert_eq!(driver.streams(), (1, 1), "{script}");
        driver.at(60_000).await;
        assert_eq!(powerbox.state(), not_answering(words), "{script}");
        // Nor was a `CONNECTION` sent: no line of the script takes one.
        driver.scripts.finish().await;
    }
}

#[tokio::test(start_paused = true)]
async fn s3_it_is_ready_once_the_box_has_been_read() {
    // The sensors were read, but an uptime that is no number, or is only defined, ends
    // no poll.
    let mut unfinished = first_reading();
    unfinished.pop();
    unfinished.extend([
        good_poll().replace("0.25", "NA"),
        def_text(DEVICE, "FIRMWARE_INFO", &[("UPTIME", "0.25")]),
    ]);
    let (driver, powerbox) =
        used(connects() + &good_polls(1) + &sends(1000, &unfinished) + &good_polls(1));
    // Nothing yet; one good poll alone; the sensors without one.
    for ms in [500, 1500, 2500] {
        driver.at(CONNECTED + ms).await;
        assert_eq!(powerbox.state(), State::Starting);
        assert!(powerbox.reading().is_err());
    }
    driver.at(CONNECTED + 3500).await;
    assert_reads(&powerbox, &read());
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn s3_a_box_unread_for_25_s_is_not_answering_until_it_is_read() {
    // Whether the driver is silent or its uptime alone comes.
    for meanwhile in [sends(27_000, &[]), good_polls(27)] {
        let (driver, powerbox) = used(connects() + &meanwhile + &sends(1000, &first_reading()));
        driver.at(CONNECTED + 24_900).await;
        assert_eq!(powerbox.state(), State::Starting);
        for ms in [25_100, 27_500] {
            driver.at(CONNECTED + ms).await;
            assert_eq!(powerbox.state(), not_answering(UNREAD));
        }
        driver.at(CONNECTED + 28_500).await;
        assert_reads(&powerbox, &read());
        assert_eq!(driver.streams(), (1, 0), "the driver is kept");
        driver.scripts.finish().await;
    }
}

#[tokio::test(start_paused = true)]
async fn s4_a_missing_air_sensor_is_not_dry_air() {
    let polled = |line| sends(1000, &[line, good_poll()]);
    let pulled = polled(weather(f64::NAN, 0.0, f64::NAN));
    assert!(pulled.contains(">nan<"), "{pulled}");
    let (driver, powerbox) = used(is_ready() + &pulled + &polled(weather(3.9, 90.0, 2.4)));
    driver.at(READY + 500).await;
    assert_reads(&powerbox, &read());
    driver.at(READY + 1500).await;
    let mut expected = read();
    expected.air = None;
    assert_reads(&powerbox, &expected);
    driver.at(READY + 2500).await;
    expected.air = Some(Air {
        temperature_c: 3.9,
        humidity: 90.0,
        dew_point_c: 2.4,
    });
    assert_reads(&powerbox, &expected);
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn s5_values_that_do_not_change_are_not_stale() {
    let (driver, powerbox) = used(is_ready() + &good_polls(120));
    for second in 0..=120 {
        driver.at(READY + second * 1000 + 500).await;
        assert_reads(&powerbox, &read());
    }
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn s6_silence_for_30_s_is_a_box_that_does_not_answer() {
    // The driver sends the weather from memory, whatever the box does.
    let from_memory = sends(20_000, &[weather(4.2, 88.0, 2.4)]);
    let (driver, powerbox) = used(is_ready() + &from_memory + &sends(15_000, &[good_poll()]));
    driver.at(READY + 29_000).await;
    assert_reads(&powerbox, &read());
    driver.at(READY + 31_000).await;
    assert_eq!(powerbox.state(), not_answering(SILENT));
    assert!(powerbox.reading().is_err());
    driver.at(READY + 35_500).await;
    assert_reads(&powerbox, &read());
    assert_eq!(driver.streams(), (1, 0), "the driver is kept");
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn s7_what_fails_is_not_tried_again_by_itself() {
    let told = CONNECTED - ANSWERS;
    let refused = sends(ANSWERS, &[connection("Alert", false)]);
    for (script, words, fails_at) in [
        (is_told_to_connect() + &refused, NO_ANSWER, CONNECTED),
        (is_told_to_connect(), NO_ANSWER, told + 15_000),
        (
            is_ready() + &sends(1000, &[connection("Ok", false)]),
            LET_GO,
            READY + 1000,
        ),
        (
            is_ready() + "@ send after 1000\n@ close\n",
            ENDED,
            READY + 1000,
        ),
        (searches_no_more() + OWN_PORT + "@ close\n", ENDED, ANSWERS),
    ] {
        let driver = Driver::new(vec![script.clone(), is_ready()]);
        let connect = driver.connect();
        let model = Model {
            prefix: "usb-dew",
            kind: "dew_heaters",
            name: "a box",
            run: Box::new(move |_| Arc::new(Powerbox::new(connect.clone(), PORT.into()))),
        };
        let accessories = Accessories::new(|| vec![("usb-dew".into(), 1)], vec![model]);
        let state = || accessories.list().remove(0).state.unwrap();
        accessories.use_accessory("usb-dew").unwrap();
        driver.at(fails_at - 50).await;
        assert!(!matches!(state(), State::NotAnswering(_)), "{script}");
        for ms in [fails_at + 50, 600_000] {
            driver.at(ms).await;
            assert_eq!(state(), not_answering(words), "{script}");
            assert_eq!(driver.streams(), (1, 1), "{script}");
        }
        accessories.use_accessory("usb-dew").unwrap();
        sleep(Duration::from_millis(READY + 500)).await;
        assert_eq!(state(), State::Ready, "{script}");
        assert_eq!(driver.streams(), (2, 1), "{script}");
        // Let go, the driver goes with it, though it had nothing more to say.
        drop(accessories);
        sleep(Duration::from_millis(50)).await;
        assert_eq!(driver.streams(), (2, 2), "{script}");
        driver.scripts.finish().await;
    }
}

/// The failures before the driver has said what it is (plan.md § The Powerbox).
#[tokio::test(start_paused = true)]
async fn a_driver_that_cannot_be_started_or_says_too_little_is_named() {
    let without_a_port = begins().replace("DEVICE_PORT", "SOMETHING_ELSE");
    let (driver, powerbox) = used(without_a_port);
    driver.at(4_900).await;
    assert_eq!(powerbox.state(), State::Starting);
    driver.at(5_100).await;
    assert_eq!(powerbox.state(), not_answering("the driver said nothing"));
    assert_eq!(driver.streams(), (1, 1));

    // With no script left the connector refuses.
    let powerbox = driver.powerbox();
    sleep(Duration::from_millis(50)).await;
    let words = "the driver could not be started";
    assert_eq!(powerbox.state(), not_answering(words));
    driver.scripts.finish().await;
}
