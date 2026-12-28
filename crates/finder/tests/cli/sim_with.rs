//! US5-S8 of 099: `finder --simulate --with dew-heaters`, as the built program and in
//! real time. Oracles: the scenario's 30 s, and the names its refusals must give.
use crate::support::Scratch;
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    path::Path,
    process::{Child, Command, Stdio},
    sync::mpsc,
    time::{Duration, Instant},
};

fn command(arguments: &[&str]) -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_finder"));
    command
        .current_dir(Path::new(env!("CARGO_MANIFEST_DIR")).join("../.."))
        .env("TOKIO_WORKER_THREADS", "2")
        .args(["--listen", "127.0.0.1:0"])
        .args(arguments);
    command
}

struct Console {
    child: Child,
    address: String,
    started: Instant,
    _state: Scratch,
}
impl Console {
    fn start(arguments: &[&str]) -> Self {
        let state = Scratch::new("sim-with");
        let started = Instant::now();
        let mut child = command(arguments)
            .arg("--state")
            .arg(&state.0)
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let stderr = BufReader::new(child.stderr.take().unwrap());
        let (said, address) = mpsc::channel();
        // It reads on to the end, so that the program never waits for a reader.
        std::thread::spawn(move || {
            for line in stderr.lines().map_while(Result::ok) {
                if let Some(address) = line.strip_prefix("finder console: http://") {
                    let _ = said.send(address.to_owned());
                }
            }
        });
        let address = address.recv_timeout(Duration::from_secs(30));
        let console = Self {
            child,
            address: address.clone().unwrap_or_default(),
            started,
            _state: state,
        };
        address.expect("the console did not start");
        console
    }
    fn accessories(&self) -> Value {
        let mut stream = TcpStream::connect(&self.address).unwrap();
        let wait = Some(Duration::from_secs(10));
        stream.set_read_timeout(wait).unwrap();
        let host = &self.address;
        write!(
            stream,
            "GET /api/accessories HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\n\r\n"
        )
        .unwrap();
        let mut answer = String::new();
        stream.read_to_string(&mut answer).unwrap();
        assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
        serde_json::from_str(answer.split_once("\r\n\r\n").unwrap().1).unwrap()
    }
}
impl Drop for Console {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[test]
fn us5_s8_the_desk_console_has_the_box_only_when_asked_for() {
    let with = Console::start(&["--simulate", "--with", "dew-heaters"]);
    let alone = Console::start(&["--simulate"]);
    let list = loop {
        let list = with.accessories();
        if list["accessories"][0]["state"] == "ready" {
            break list;
        }
        let late = with.started.elapsed() > Duration::from_secs(30);
        assert!(!late, "not ready in 30 s: {list}");
        std::thread::sleep(Duration::from_millis(250));
    };
    let entry = &list["accessories"][0];
    assert_eq!(entry["id"], "simulated-dew-heaters");
    assert_eq!(entry["dew"]["heaters"].as_array().unwrap().len(), 2);
    std::thread::sleep(Duration::from_secs(30).saturating_sub(alone.started.elapsed()));
    assert_eq!(alone.accessories(), json!({"accessories": []}));
}

#[test]
fn us5_s8_with_is_refused_without_simulate_and_for_an_unknown_name() {
    for (arguments, named) in [
        (vec!["--with", "dew-heaters"], "--simulate"),
        (vec!["--simulate", "--with", "toaster"], "dew-heaters"),
    ] {
        let output = command(&arguments).output().unwrap();
        assert!(!output.status.success(), "{arguments:?}");
        let words = String::from_utf8(output.stderr).unwrap();
        assert!(words.contains(named), "{arguments:?}: {words}");
        assert!(!words.contains("finder console:"), "{words}");
    }
}
