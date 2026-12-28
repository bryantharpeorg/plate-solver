//! US3 and US4 of 099: the Powerbox read and set through INDI's driver. Oracles are the scripts,
//! written by hand from what the driver does (plan.md § The driver), the spec's
//! literals and words, and times added up from the waits it names. Readings are
//! compared exactly: each is the number the script holds. Time is paused.
mod support;

use scope_link::proto::{
    scope_node_dew_server::ScopeNodeDew, set_dew_request, DewAutomatic, SetDewRequest,
};
use scope_node::{
    accessories::{
        dew::{Air, Change, Dew, DewError, Heater, Reading},
        powerbox::Powerbox,
        Accessories, Accessory, Model, State,
    },
    clock::SystemClock,
    imaging::indi::{IndiConnect, IndiStream},
    service::NodeService,
    synthetic::SyntheticCamera,
    Settings,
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

// US4: the heat is set.

const STAYED_BY_HAND: &str = "the box stayed by hand";
const STAYED_AUTOMATIC: &str = "the box stayed on automatic";
const NOT_TAKEN: &str = "the box did not take the levels";

fn auto_dew(state: &str, on: bool) -> String {
    let [enabled, disabled] = on_off(on);
    let elements = [("INDI_ENABLED", enabled), ("INDI_DISABLED", disabled)];
    set_switch(DEVICE, "AUTO_DEW", state, None, &elements)
}
fn dew_pwm(state: &str, [a, b]: [f64; 2]) -> String {
    set_number(
        DEVICE,
        "DEW_PWM",
        state,
        None,
        &[("DEW_A", a), ("DEW_B", b)],
    )
}
/// The box is ready, on automatic or by hand, at these levels.
fn ready_at(automatic: bool, levels: [f64; 2]) -> String {
    let mut first = first_reading();
    first[2] = auto_dew("Ok", automatic);
    first[3] = dew_pwm("Ok", levels);
    connects() + &sends(1000, &first)
}
/// The node sends this one, so long after what came before it in the script.
fn asks(after: u64, request: &str) -> String {
    format!("@ expect after {after} {request}\n")
}
/// The first request of a setting, whenever it is asked for.
fn begins_with(request: &str) -> String {
    format!("@ expect {request}\n")
}
const AUTOMATIC_OFF: &str = "newSwitchVector AUTO_DEW INDI_DISABLED=On";
const AUTOMATIC_ON: &str = "newSwitchVector AUTO_DEW INDI_ENABLED=On";
const BOTH_AT_50: &str = "newNumberVector DEW_PWM DEW_A=50 DEW_B=50";

/// One poll that brings this before its uptime.
fn polled(line: String) -> String {
    sends(1000, &[line, good_poll()])
}
fn answered(after: u64, line: String) -> String {
    sends(after, &[line])
}

fn percent(levels: &[(&str, f64)]) -> Change {
    let level = |&(socket, percent): &(&str, f64)| (socket.to_string(), percent);
    Change::Percent(levels.iter().map(level).collect())
}
fn both_at_50() -> Change {
    percent(&[("A", 50.0), ("B", 50.0)])
}
/// [`read`], but for the heat.
fn at(automatic: bool, levels: [f64; 2]) -> Reading {
    let mut reading = read();
    reading.automatic = automatic;
    for (heater, level) in reading.heaters.iter_mut().zip(levels) {
        heater.percent = level;
    }
    reading
}
fn failed(words: &str) -> Result<Reading, DewError> {
    Err(DewError::Failed(words.into()))
}

/// Ask for this once the box is ready: the answer, and how many milliseconds it took.
/// Then nothing more is sent, or the script fails.
async fn setting(script: String, change: Change) -> (Result<Reading, DewError>, u128) {
    let (driver, powerbox) = used(script);
    driver.at(READY + 500).await;
    let asked = Instant::now();
    let answer = powerbox.change(change).await;
    let took = asked.elapsed().as_millis();
    if let Ok(reading) = &answer {
        assert_reads(&powerbox, reading);
    }
    sleep(Duration::from_secs(60)).await;
    driver.scripts.finish().await;
    (answer, took)
}

#[tokio::test(start_paused = true)]
async fn us4_s1_levels_go_to_both_sockets_and_the_next_word_of_the_box_counts() {
    let forty = [40.0, 40.0];
    let off = auto_dew("Idle", false);
    // What the first poll with automatic off brings, and the driver's levels then.
    for (automatic, brings, old) in [
        (true, vec![off.clone()], forty),
        (true, vec![off, dew_pwm("Ok", [0.0, 0.0])], [0.0, 0.0]),
        (false, vec![], forty),
    ] {
        let mut script = ready_at(automatic, forty)
            + &begins_with(AUTOMATIC_OFF)
            // A poll that overtakes the answer shows nothing.
            + &good_polls(1)
            + &answered(100, auto_dew("Ok", false));
        if automatic {
            script += &good_polls(1);
        }
        script += &sends(1000, &[brings, vec![good_poll()]].concat());
        script += &asks(0, "newNumberVector DEW_PWM DEW_A=50 DEW_B=40");
        script += &answered(200, dew_pwm("Alert", old));
        script += &good_polls(1);
        script += &polled(dew_pwm("Alert", [49.80, 40.0]));
        let (answer, took) = setting(script, percent(&[("A", 50.0)])).await;
        assert_eq!(answer, Ok(at(false, [49.80, 40.0])));
        assert_eq!(took, if automatic { 5300 } else { 4300 });
    }
}

#[tokio::test(start_paused = true)]
async fn us4_s1_a_level_that_is_kept_is_not_cut_down() {
    let script = ready_at(false, [20.0, 49.8039])
        + &begins_with(AUTOMATIC_OFF)
        + &answered(100, auto_dew("Ok", false))
        + &good_polls(1)
        + &asks(0, "newNumberVector DEW_PWM DEW_A=100 DEW_B=49.81")
        + &answered(200, dew_pwm("Ok", [100.0, 49.81]))
        + &polled(dew_pwm("Ok", [100.0, 49.8039]));
    let (answer, _) = setting(script, percent(&[("A", 100.0)])).await;
    assert_eq!(answer, Ok(at(false, [100.0, 49.8039])));
}

#[tokio::test(start_paused = true)]
async fn us4_s2_automatic_is_one_switch() {
    let asked = ready_at(false, [60.0, 30.0]) + &begins_with(AUTOMATIC_ON);
    let answer = answered(100, auto_dew("Ok", true));
    let script = asked.clone() + &answer + &good_polls(1) + &polled(auto_dew("Ok", true));
    let expected = Ok(at(true, [60.0, 30.0]));
    assert_eq!(
        setting(script, Change::Automatic).await,
        (expected, 100 + 2000)
    );

    let script = asked + &answer + &good_polls(12);
    assert_eq!(
        setting(script, Change::Automatic).await,
        (failed(STAYED_BY_HAND), 10_000)
    );
}

#[tokio::test(start_paused = true)]
async fn us4_s3_a_setting_that_fails_puts_automatic_back() {
    let off_asked = ready_at(true, [40.0, 40.0]) + &begins_with(AUTOMATIC_OFF);
    let off = || auto_dew("Ok", false);
    // Automatic is off 1.1 s after it was asked, and the levels go out then.
    let levels_asked = off_asked.clone()
        + &answered(100, off())
        + &polled(auto_dew("Idle", false))
        + &asks(0, BOTH_AT_50);
    let taken = || dew_pwm("Ok", [50.0, 50.0]);
    // Each script, how long after its last line 10 s are over since the element that
    // failed was sent, whether the box is by hand by then, and the words.
    for (script, rest, by_hand, words) in [
        (
            levels_asked.clone() + &answered(100, taken()) + &good_polls(9),
            900,
            true,
            NOT_TAKEN,
        ),
        (
            off_asked.clone() + &answered(100, off()) + &good_polls(9),
            900,
            false,
            STAYED_AUTOMATIC,
        ),
        (off_asked.clone() + &good_polls(9), 1000, false, NO_ANSWER),
        (
            off_asked.clone() + &answered(6000, off()),
            4000,
            false,
            NO_ANSWER,
        ),
        (levels_asked.clone() + &good_polls(9), 1000, true, NO_ANSWER),
        (
            levels_asked + &answered(6000, taken()),
            4000,
            true,
            NO_ANSWER,
        ),
    ] {
        let put_back = script + &asks(rest, AUTOMATIC_ON);
        let sent_after = if by_hand { 11_100 } else { 10_000 };
        let on = || auto_dew("Ok", true);
        // It is over at the first good poll after the answer that has automatic on. A
        // box that never said that it was off has nothing to say then.
        let shown = put_back.clone()
            + &good_polls(1)
            + &answered(100, on())
            + &good_polls(1)
            + &polled(on());
        let until = 2100 + if by_hand { 1000 } else { 0 };
        assert_eq!(
            setting(shown, both_at_50()).await,
            (failed(words), sent_after + until),
            "{put_back}"
        );
        // Or after 10 s, answered or not.
        for unshown in [good_polls(12), String::new()] {
            assert_eq!(
                setting(put_back.clone() + &unshown, both_at_50()).await,
                (failed(words), sent_after + 10_000),
                "{put_back}"
            );
        }
    }
}

#[tokio::test(start_paused = true)]
async fn us4_s3_a_late_answer_counts_for_what_it_answers() {
    let answers = [auto_dew("Ok", false), auto_dew("Ok", true)];
    let script = ready_at(true, [40.0, 40.0])
        + &begins_with(AUTOMATIC_OFF)
        + &asks(10_000, AUTOMATIC_ON)
        + &sends(2000, &answers)
        + &good_polls(3);
    let (driver, powerbox) = used(script);
    driver.at(READY + 500).await;
    let asked = Instant::now();
    assert_eq!(powerbox.change(both_at_50()).await, failed(NO_ANSWER));
    assert_eq!(asked.elapsed().as_millis(), 13_000);
    for _ in 0..2 {
        assert_reads(&powerbox, &at(true, [40.0, 40.0]));
        sleep(Duration::from_millis(2500)).await;
    }
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn us4_s3_a_late_answer_counts_for_no_later_setting() {
    let on = || auto_dew("Ok", true);
    let script = ready_at(false, [60.0, 30.0])
        + &begins_with(AUTOMATIC_ON)
        + &asks(10_000, AUTOMATIC_ON)
        // The first one's answer, and the box takes it. The second has none yet.
        + &answered(1000, on())
        + &polled(on())
        + &good_polls(2)
        + &answered(100, on())
        + &good_polls(1);
    let (driver, powerbox) = used(script);
    driver.at(READY + 500).await;
    let first = powerbox.change(Change::Automatic).await;
    assert_eq!(first, failed(NO_ANSWER));
    let asked = Instant::now();
    let second = powerbox.change(Change::Automatic).await;
    assert_eq!(second, Ok(at(true, [60.0, 30.0])));
    assert_eq!(asked.elapsed().as_millis(), 5100);
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn us4_s4_by_hand_there_is_nothing_to_put_back() {
    let by_hand = [60.0, 30.0];
    let off_asked = ready_at(false, by_hand) + &begins_with(AUTOMATIC_OFF);
    let not_taken = off_asked.clone()
        + &answered(100, auto_dew("Ok", false))
        + &good_polls(1)
        + &asks(0, BOTH_AT_50)
        + &answered(100, dew_pwm("Alert", by_hand))
        + &good_polls(12);
    for (script, words, took) in [
        (not_taken, NOT_TAKEN, 11_100),
        (off_asked, NO_ANSWER, 10_000),
    ] {
        let answer = setting(script, both_at_50()).await;
        assert_eq!(answer, (failed(words), took));
    }
}

#[tokio::test(start_paused = true)]
async fn us4_s5_nothing_is_sent_to_a_box_that_is_not_ready() {
    // Starting, and then not answering, as the console hears it over the link.
    let driver = Driver::new(vec![connects() + &good_polls(30)]);
    let connect = driver.connect();
    let model = Model {
        prefix: "usb-dew",
        kind: "dew_heaters",
        name: "a box",
        run: Box::new(move |_| Arc::new(Powerbox::new(connect.clone(), PORT.into()))),
    };
    let accessories = Accessories::new(|| vec![("usb-dew".into(), 1)], vec![model]);
    accessories.use_accessory("usb-dew").unwrap();
    let clock = Arc::new(SystemClock);
    let camera = SyntheticCamera::new(clock.clone());
    let node = NodeService::new(camera, clock, "test-token", Settings::default()).unwrap();
    node.controls().stop_frames();
    let node = node.with_accessories(accessories);
    for (ms, words) in [
        (CONNECTED + 1000, "the box is still being started"),
        (CONNECTED + 26_000, UNREAD),
    ] {
        driver.at(ms).await;
        let automatic = set_dew_request::Change::Automatic(DewAutomatic {});
        let request = SetDewRequest {
            id: "usb-dew".into(),
            change: Some(automatic),
        };
        let refused = node.set_dew(tonic::Request::new(request)).await;
        let refused = refused.unwrap_err();
        assert_eq!(refused.code(), tonic::Code::Unavailable);
        assert_eq!(refused.message(), words);
    }
    driver.at(CONNECTED + 40_000).await;
    driver.scripts.finish().await;

    // Nor when its turn comes only after the box fell silent.
    let asked = ready_at(false, [60.0, 30.0]) + &begins_with(AUTOMATIC_ON);
    let (driver, powerbox) = used(asked + &asks(10_000, AUTOMATIC_ON).repeat(2));
    driver.at(READY + 500).await;
    let four = [(); 4].map(|()| powerbox.change(Change::Automatic));
    let mut answers = Vec::new();
    for change in four {
        answers.push(change.await);
    }
    let not_ready = Err(DewError::NotAnswering(SILENT.into()));
    assert_eq!(answers.pop(), Some(not_ready.clone()));
    assert_eq!(answers, vec![failed(NO_ANSWER); 3]);
    assert_eq!(powerbox.change(both_at_50()).await, not_ready);
    sleep(Duration::from_secs(20)).await;
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn us4_s5_a_setting_ends_with_its_driver_and_is_not_sent_again() {
    let in_flight = ready_at(true, [40.0, 40.0]) + &begins_with(AUTOMATIC_OFF);
    let ends = in_flight.clone() + "@ send after 3000\n@ close\n";
    let driver = Driver::new(vec![ends, is_ready() + &good_polls(40), in_flight]);
    let powerbox = driver.powerbox();
    driver.at(READY + 500).await;
    let asked = Instant::now();
    // One that waits for its turn ends with it.
    let (first, second) = (powerbox.change(both_at_50()), powerbox.change(both_at_50()));
    assert_eq!(first.await, failed(ENDED));
    assert_eq!(second.await, failed(ENDED));
    assert_eq!(asked.elapsed().as_millis(), 3000);
    assert_eq!(powerbox.state(), not_answering(ENDED));
    drop(powerbox);

    // Used again, it is read and nothing else.
    let powerbox = driver.powerbox();
    sleep(Duration::from_millis(READY + 40_500)).await;
    assert_reads(&powerbox, &read());
    drop(powerbox);

    // Let go in the middle of a setting.
    let powerbox = driver.powerbox();
    sleep(Duration::from_millis(READY + 500)).await;
    let change = powerbox.change(both_at_50());
    sleep(Duration::from_millis(500)).await;
    assert_eq!(driver.streams(), (3, 2));
    let let_go = Instant::now();
    drop(powerbox);
    assert_eq!(change.await, failed(ENDED));
    assert_eq!(let_go.elapsed(), Duration::ZERO);
    assert_eq!(driver.streams(), (3, 3));
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn us4_s5_letting_go_sends_nothing() {
    let (driver, powerbox) = used(ready_at(false, [60.0, 30.0]) + &good_polls(2));
    driver.at(READY + 2500).await;
    assert_reads(&powerbox, &at(false, [60.0, 30.0]));
    drop(powerbox);
    sleep(Duration::from_millis(50)).await;
    assert_eq!(driver.streams(), (1, 1));
    driver.scripts.finish().await;
}

#[tokio::test(start_paused = true)]
async fn us4_s5_two_settings_go_one_after_the_other() {
    // `after 0` holds only for one that was not sent before the poll that ended the first.
    let script = ready_at(true, [40.0, 40.0])
        + &begins_with(AUTOMATIC_OFF)
        + &answered(100, auto_dew("Ok", false))
        + &polled(auto_dew("Idle", false))
        + &asks(0, BOTH_AT_50)
        + &answered(100, dew_pwm("Ok", [50.0, 50.0]))
        + &polled(dew_pwm("Ok", [49.80, 49.80]))
        + &asks(0, AUTOMATIC_ON)
        + &answered(100, auto_dew("Ok", true))
        + &polled(auto_dew("Ok", true));
    let (driver, powerbox) = used(script);
    driver.at(READY + 500).await;
    let first = powerbox.change(both_at_50());
    let second = powerbox.change(Change::Automatic);
    assert_eq!(first.await, Ok(at(false, [49.80, 49.80])));
    assert_eq!(second.await, Ok(at(true, [49.80, 49.80])));
    driver.scripts.finish().await;
}

/// A document's words, however its lines are broken.
fn joined(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[test]
fn us4_s6_the_guides_name_it() {
    let guide = joined(include_str!("../../../docs/guide/scope-node.md"));
    let hardware = joined(include_str!("../../../docs/hardware.md"));
    let parts = include_str!("../../../docs/parts-list.md");
    let safety = joined(include_str!("../../../docs/safety-and-security.md"));
    let adr = joined(include_str!(
        "../../../docs/adr/0004-accessory-drivers-run-as-the-nodes-children.md"
    ));
    let index = joined(include_str!("../../../docs/README.md"));

    let box_and_heaters = [
        "Pegasus Astro Pocket Powerbox Micro",
        "Kendrick 2029-L",
        "AstroZap AZ-701",
        "one of the Raspberry Pi's own USB ports, without a hub",
        "on a bench on 25 December 2026, and not yet at the telescope",
    ];
    for (name, text, expected) in [
        (
            "the guide",
            &guide,
            &[
                "An accessory needs the package `indi-bin`, and the node's user the group `dialout`, which the unit in step 4 already gives it. It needs nothing else",
                "SupplementaryGroups=video dialout",
                "**If it is not found**",
                "ls -l /dev/serial/by-id/",
                "usb-Pegasus_Astro_PPBMicro",
            ][..],
        ),
        ("the hardware", &hardware, &box_and_heaters),
        (
            "the hardware",
            &hardware,
            &["Connecting the dew heaters' box once cost the Raspberry Pi 5 two of its USB ports until it was restarted"],
        ),
        ("the parts list", &joined(parts), &box_and_heaters),
        (
            "the safety page",
            &safety,
            &[
                "An accessory's driver has no network port",
                "No call of the console switches the box's 12 V outputs",
            ],
        ),
        (
            "the ADR",
            &adr,
            &[
                "the scope node runs INDI's driver for it as its own child program",
                "Cameras stay on INDI's server",
                "The mount never goes over INDI",
            ],
        ),
        ("the list of ADRs", &index, &["0004: accessories"]),
    ] {
        for words in expected {
            assert!(text.contains(words), "{name} misses {words}");
        }
    }

    // No price was looked up, so the totals of the two builds are what they were.
    for part in ["Pegasus Astro", "Kendrick 2029-L"] {
        let mut rows = parts
            .lines()
            .filter(|l| l.starts_with("| ") && l.contains(part));
        let row = rows.next().unwrap_or_else(|| panic!("no row for {part}"));
        assert_eq!(row.split('|').nth(3), Some(" — "), "{row}");
        assert_eq!(rows.next(), None);
    }
    for total in [
        "| $255–320 |",
        "| $1,770–2,060, about half of it the imaging camera |",
    ] {
        assert!(parts.contains(total), "missing {total}");
    }
}
