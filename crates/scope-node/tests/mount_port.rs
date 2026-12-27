//! 099 US1: the scope node keeps the mount's serial device to itself.
//! Oracles are the system's own answer to a second open, bytes the test writes, and
//! the spec's literal 10 s. A pseudo-terminal isn't on tokio's clock, so this is real time.
//! The lock doesn't keep root out: these tests need an ordinary user.
use rustix::{
    fd::OwnedFd,
    fs::{Mode, OFlags},
    io::Errno,
    pty::{self, OpenptFlags},
    termios::{self, OptionalActions},
};
use scope_link::{
    proto::{
        self, scope_node_client::ScopeNodeClient, scope_node_mount_client::ScopeNodeMountClient,
    },
    BearerToken,
};
use scope_node::{
    clock::SystemClock,
    mount::{
        skywatcher::{
            emulator::{Emulator, EmulatorConfig, EmulatorHandle},
            serial::Port,
            transport::BaudStream,
            MountLink,
        },
        Axis, Mount,
    },
};
use std::{
    future::Future,
    io::ErrorKind,
    net::TcpListener,
    path::{Path, PathBuf},
    process::Stdio,
    sync::Arc,
    time::Duration,
};
use tokio::{io::AsyncWriteExt, process::Command, task::JoinHandle};
use tonic::transport::Endpoint;

/// The spec's bound for a mount that comes back, in seconds.
const BACK: u64 = 10;
/// Only ends a test that is stuck: what the spec gives no time for.
const STUCK: u64 = 30;

/// What another program does.
fn open(device: &Path) -> Result<OwnedFd, Errno> {
    let flags = OFlags::RDWR | OFlags::NOCTTY | OFlags::CLOEXEC;
    rustix::fs::open(device, flags, Mode::empty())
}

fn assert_kept(device: &Path) {
    assert_eq!(open(device).err(), Some(Errno::BUSY));
}

/// A pseudo-terminal: the end the mount would be at, and the path of the serial device.
fn terminal() -> (OwnedFd, PathBuf) {
    let board =
        pty::openpt(OpenptFlags::RDWR | OpenptFlags::NOCTTY | OpenptFlags::CLOEXEC).unwrap();
    pty::grantpt(&board).unwrap();
    pty::unlockpt(&board).unwrap();
    let name = pty::ptsname(&board, Vec::new()).unwrap();
    let device = PathBuf::from(name.to_str().unwrap());
    drop(open(&device).expect("nobody has it yet"));
    (board, device)
}

struct Task(JoinHandle<()>);
impl Drop for Task {
    fn drop(&mut self) {
        self.0.abort();
    }
}

/// The motor-board emulator at the other end of a pseudo-terminal.
struct Board {
    device: PathBuf,
    handle: EmulatorHandle,
    // Held open, so that the relay outlives each stream that the node drops.
    _device: OwnedFd,
    _relay: Task,
}
impl Board {
    fn new() -> Self {
        let (board, device) = terminal();
        let held = open(&device).unwrap();
        let mut settings = termios::tcgetattr(&held).unwrap();
        settings.make_raw();
        termios::tcsetattr(&held, OptionalActions::Now, &settings).unwrap();
        rustix::io::ioctl_fionbio(&board, true).unwrap();
        let (mut emulator, handle) =
            Emulator::new(EmulatorConfig::default(), Arc::new(SystemClock));
        let relay = Task(tokio::spawn(async move {
            let mut bytes = [0; 1024];
            loop {
                match rustix::io::read(&board, &mut bytes) {
                    Ok(count) => {
                        emulator.write_all(&bytes[..count]).await.unwrap();
                        // A reply is a few bytes, which a terminal takes at once.
                        let reply = emulator.discard_input();
                        assert_eq!(rustix::io::write(&board, &reply), Ok(reply.len()));
                    }
                    Err(Errno::AGAIN | Errno::INTR) => {
                        tokio::time::sleep(Duration::from_millis(1)).await;
                    }
                    Err(error) => panic!("reading terminal command: {error}"),
                }
            }
        }));
        Self {
            device,
            handle,
            _device: held,
            _relay: relay,
        }
    }
}

async fn within<F: Future<Output = bool>>(seconds: u64, what: &str, mut holds: impl FnMut() -> F) {
    let polled = async {
        while !holds().await {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    };
    tokio::time::timeout(Duration::from_secs(seconds), polled)
        .await
        .unwrap_or_else(|_| panic!("not within {seconds} s: {what}"));
}

#[tokio::test]
async fn s1_another_program_is_refused() {
    let (board, device) = terminal();
    let mut serial = Port::new(&device).open().unwrap();
    assert_kept(&device);
    assert_eq!(rustix::io::write(&board, b"="), Ok(1));
    let read = tokio::time::timeout(Duration::from_secs(STUCK), serial.read_byte()).await;
    assert_eq!(read.expect("the byte must arrive").unwrap(), b'=');
}

#[test]
fn s2_the_node_can_open_its_own_port_again() {
    let (_board, device) = terminal();
    let port = Port::new(&device);
    let _first = port.open().unwrap();
    assert_kept(&device);
    let _second = port.open().expect("the first stream is still held");
    assert_kept(&device);
}

#[tokio::test]
async fn s3_a_lost_mount_comes_back() {
    let board = Board::new();
    let port = Port::new(&board.device);
    let link = MountLink::start(Box::new(move || port.open()), Arc::new(SystemClock));
    within(STUCK, "the first connect", || async { link.connected() }).await;
    assert_eq!(link.resets(), 0);
    assert_kept(&board.device);

    board.handle.power_off();
    within(STUCK, "the link is lost", || async {
        link.state(Axis::Azimuth).await;
        !link.connected()
    })
    .await;
    board.handle.power_on();
    within(BACK, "the mount is back", || async { link.connected() }).await;
    assert_eq!(link.resets(), 1);
    assert_kept(&board.device);
}

#[test]
fn s4_a_port_that_has_gone_is_let_go() {
    let (_board, device) = terminal();
    let folder = Scratch::new("gone");
    let link = folder.0.join("mount");
    std::os::unix::fs::symlink(&device, &link).unwrap();
    let port = Port::new(&link);
    drop(port.open().unwrap());
    assert_kept(&device);
    std::fs::remove_file(&link).unwrap();
    assert_eq!(port.open().err().unwrap().kind(), ErrorKind::NotFound);
    open(&device).expect("the port must have let the device go");
}

#[test]
fn s5_the_readme_says_so() {
    let readme = include_str!("../README.md");
    let (_, section) = readme.split_once("\n## The mount link\n").unwrap();
    let section = section.split("\n## ").next().unwrap();
    let section = section.split_whitespace().collect::<Vec<_>>().join(" ");
    for text in [
        "Another program that opens the mount's serial device while the node runs gets \
         \"Device or resource busy\"",
        "That includes `scope-node --probe-mount`",
        "A program run as root is not kept out",
    ] {
        assert!(section.contains(text), "README is missing {text:?}");
    }
}

struct Scratch(PathBuf);
impl Scratch {
    fn new(name: &str) -> Self {
        let folder = format!("mount-port-{}-{name}", std::process::id());
        let folder = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(folder);
        std::fs::create_dir_all(&folder).unwrap();
        Self(folder)
    }
}
impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

#[tokio::test]
async fn s6_the_program_does_it_too() {
    let board = Board::new();
    let folder = Scratch::new("program");
    let config = folder.0.join("config.toml");
    let address = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap();
    let text = format!(
        "listen = '{address}'\ntoken = 'test-token'\nadapter = 'simulated'\n\
         [mount]\ndevice = '{}'\n",
        board.device.display()
    );
    std::fs::write(&config, text).unwrap();
    let _node = Command::new(env!("CARGO_BIN_EXE_scope-node"))
        .arg("--config")
        .arg(&config)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .kill_on_drop(true)
        .spawn()
        .unwrap();
    let endpoint = Endpoint::from_shared(format!("http://{address}")).unwrap();
    within(STUCK, "the node listens", || async {
        endpoint.connect().await.is_ok()
    })
    .await;
    let channel = endpoint.connect().await.unwrap();
    let token = BearerToken::new("test-token").unwrap();
    let mut beats = ScopeNodeClient::with_interceptor(channel.clone(), token.clone());
    // Without a console's heartbeats the watchdog's own stop would come between the reads.
    let _heartbeat = Task(tokio::spawn(async move {
        let beat = proto::HeartbeatRequest { t0: 0.0 };
        while beats.heartbeat(beat).await.is_ok() {
            tokio::time::sleep(Duration::from_millis(250)).await;
        }
    }));
    let client = ScopeNodeMountClient::with_interceptor(channel, token);
    let axes = || async {
        let request = proto::DescribeMountRequest {};
        let description = client.clone().describe_mount(request).await.unwrap();
        description.into_inner().axes.len()
    };
    within(STUCK, "the first connect", || async { axes().await == 2 }).await;
    assert_kept(&board.device);
    // The README's word for the node's own probe, with the system's text for EBUSY.
    let probe = Command::new(env!("CARGO_BIN_EXE_scope-node"))
        .arg("--probe-mount")
        .arg(&board.device)
        .output()
        .await
        .unwrap();
    assert!(!probe.status.success());
    let said = String::from_utf8(probe.stderr).unwrap();
    assert!(said.contains("Device or resource busy"), "{said}");

    board.handle.power_off();
    within(STUCK, "the link is lost", || async {
        let axis = proto::Axis::Azimuth as i32;
        // Refused once the link is lost, which the description then shows.
        let _ = client
            .clone()
            .axis_state(proto::AxisStateRequest { axis })
            .await;
        axes().await == 0
    })
    .await;
    board.handle.power_on();
    within(BACK, "the mount is back", || async { axes().await == 2 }).await;
    assert_kept(&board.device);
}
