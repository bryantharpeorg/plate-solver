//! US4 oracles: the emulator's wire, the shipped binary's stderr and the README.
//! Counts, command order and lines are exact. The emulator tests use paused Tokio
//! time through NodeClock; the binary test reads its real-time stderr until the
//! watchdog line or 10 s.
use scope_node::{
    clock::NodeClock,
    mount::{
        skywatcher::{
            emulator::{Emulator, EmulatorConfig, EmulatorHandle, Exchange},
            MountLink,
        },
        Axis, Mount,
    },
};
use std::{net::TcpListener, path::PathBuf, process::Stdio, sync::Arc, time::Duration};
use tokio::io::{AsyncBufReadExt, BufReader};

struct Clock(tokio::time::Instant);
impl NodeClock for Clock {
    fn now(&self) -> f64 {
        self.0.elapsed().as_secs_f64()
    }
}

async fn setup() -> (Arc<MountLink<Emulator>>, EmulatorHandle, Arc<dyn NodeClock>) {
    let clock: Arc<dyn NodeClock> = Arc::new(Clock(tokio::time::Instant::now()));
    let (_, handle) = Emulator::new(EmulatorConfig::default(), clock.clone());
    let board = handle.clone();
    let reopen_clock = clock.clone();
    let link = MountLink::start(
        Box::new(move || Ok(board.reopen(reopen_clock.clone()))),
        clock.clone(),
    );
    tokio::time::sleep(Duration::from_secs(1)).await;
    assert!(link.connected());
    assert_eq!(link.resets(), 0, "the first connect is not a reset");
    (link, handle, clock)
}

async fn poll(link: &MountLink<Emulator>) {
    for axis in [Axis::Azimuth, Axis::Altitude] {
        link.state(axis).await;
    }
}

async fn poll_seconds(link: &MountLink<Emulator>, seconds: usize) {
    for _ in 0..seconds {
        tokio::time::sleep(Duration::from_secs(1)).await;
        poll(link).await;
    }
}

fn count_command(events: &[Exchange], command: &str) -> usize {
    events.iter().filter(|e| e.command == command).count()
}

/// After the first `:W2050000\r` of `events`, the node's stop on connect sends
/// `:K1\r` then `:K2\r` before any other command reaches the wire.
fn assert_stop_after_first_w(events: &[Exchange]) {
    let w = events
        .iter()
        .position(|e| e.command == ":W2050000\r")
        .expect("the connect sends :W2050000");
    let commands: Vec<_> = events[w + 1..].iter().map(|e| e.command.as_str()).collect();
    assert!(
        commands.starts_with(&[":K1\r", ":K2\r"]),
        "the stop on connect must follow :W2050000 before any other command: {commands:?}"
    );
}

#[tokio::test(start_paused = true)]
async fn counts_jump_stops_the_drive_reconnects_once_and_counts_one_reset() {
    let (link, handle, _) = setup().await;
    poll(&link).await;
    link.rate(Axis::Azimuth, 0.1).await;
    let jumped = handle.exchanges().len();
    handle.set_position(1, 500_000);
    poll_seconds(&link, 1).await;
    poll_seconds(&link, 3).await;
    let state = link.state(Axis::Azimuth).await;
    assert_eq!(link.resets(), 1);
    assert!(link.connected());
    let events = handle.exchanges();
    let after_jump = &events[jumped..];
    assert_eq!(count_command(after_jump, ":F3\r"), 1);
    assert_stop_after_first_w(after_jump);
    assert!(!state.moving, "axis 1 must be stopped: {state:?}");
}

#[tokio::test(start_paused = true)]
async fn first_connect_stops_both_axes_and_is_no_reset() {
    let (link, handle, _) = setup().await;
    poll(&link).await;
    assert_eq!(link.resets(), 0);
    assert_stop_after_first_w(&handle.exchanges());
}

#[tokio::test(start_paused = true)]
async fn refused_stop_on_connect_fails_that_connect_and_retries() {
    let (link, handle, _) = setup().await;
    poll(&link).await;
    link.rate(Axis::Azimuth, 0.1).await;
    handle.inject_refusal(b'K', 1, 0, 1);
    handle.inject_refusal(b'L', 1, 0, 1);
    let jumped = handle.exchanges().len();
    handle.set_position(1, 500_000);
    poll_seconds(&link, 5).await;
    let state = link.state(Axis::Azimuth).await;
    let events = handle.exchanges();
    let after_jump = &events[jumped..];
    assert_eq!(count_command(after_jump, ":F3\r"), 2);
    let last_w = after_jump
        .iter()
        .rposition(|e| e.command == ":W2050000\r")
        .expect("the retried connect sends :W2050000");
    assert!(
        after_jump[last_w + 1..]
            .iter()
            .any(|e| e.command == ":K1\r"),
        "the successful connect stops after its :W2050000"
    );
    assert!(link.connected());
    assert_eq!(link.resets(), 1);
    assert!(!state.moving, "axis 1 must be stopped: {state:?}");
}

struct Scratch(PathBuf);
impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

#[tokio::test]
async fn watchdog_journals_an_unconfirmed_stop_without_a_board() {
    let address = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap();
    // The temporary listener was dropped, so the binary can bind this free port.
    let directory = Scratch(
        PathBuf::from(env!("CARGO_TARGET_TMPDIR"))
            .join(format!("mount-faults-process-{}", std::process::id())),
    );
    std::fs::create_dir_all(&directory.0).unwrap();
    let device = directory.0.join("missing-device");
    assert!(!device.exists());
    let config = directory.0.join("config.toml");
    std::fs::write(
        &config,
        format!(
            "listen = '{address}'\ntoken = 'test-token'\nadapter = 'simulated'\n[ mount ]\ndevice = '{}'\n",
            device.display()
        ),
    )
    .unwrap();
    let mut child = tokio::process::Command::new(env!("CARGO_BIN_EXE_scope-node"))
        .arg("--config")
        .arg(&config)
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .unwrap();
    let mut lines = BufReader::new(child.stderr.take().unwrap()).lines();
    let mut watchdog = Vec::new();
    let found = tokio::time::timeout(Duration::from_secs(10), async {
        while let Some(line) = lines.next_line().await.unwrap() {
            if line.starts_with("mount watchdog:") {
                watchdog.push(line);
                break;
            }
        }
    })
    .await;
    assert!(found.is_ok(), "no watchdog line within 10 s");
    tokio::time::sleep(Duration::from_secs(2)).await;
    child.kill().await.unwrap();
    while let Some(line) = lines.next_line().await.unwrap() {
        if line.starts_with("mount watchdog:") {
            watchdog.push(line);
        }
    }
    assert_eq!(
        watchdog,
        ["mount watchdog: no heartbeat for 1 s, the stop was not confirmed"]
    );
}

#[test]
fn readme_names_the_watchdog_lines_and_the_stop_on_every_connect() {
    let readme = include_str!("../README.md");
    for text in [
        "mount watchdog: no heartbeat for 1 s, both axes stopped",
        "mount watchdog: no heartbeat for 1 s, the stop was not confirmed",
        "stops both axes on every connect",
    ] {
        assert!(readme.contains(text), "README is missing {text:?}");
    }
}
