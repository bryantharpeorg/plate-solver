//! US7-S8 of 099: the built program keeps what somebody said of an accessory, in real
//! time. Oracles: the scenario's names and the files that the tests write themselves.
use crate::support::Scratch;
use serde_json::{json, Value};
use std::{
    fs,
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    path::Path,
    process::{Child, Command, Stdio},
    sync::mpsc,
    time::{Duration, Instant},
};

struct Console {
    child: Child,
    address: String,
    /// What it had said on stderr by the time it listened.
    said: String,
}
impl Console {
    fn start(folder: &Scratch) -> Self {
        let mut child = Command::new(env!("CARGO_BIN_EXE_finder"))
            .current_dir(Path::new(env!("CARGO_MANIFEST_DIR")).join("../.."))
            .env("TOKIO_WORKER_THREADS", "2")
            .args(["--listen", "127.0.0.1:0", "--simulate"])
            .args(["--with", "dew-heaters", "--state"])
            .arg(&folder.0)
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let stderr = BufReader::new(child.stderr.take().unwrap());
        let (send, lines) = mpsc::channel();
        // It reads on to the end, so that the program never waits for a reader.
        std::thread::spawn(move || {
            for line in stderr.lines().map_while(Result::ok) {
                let _ = send.send(line);
            }
        });
        let mut console = Self {
            child,
            address: String::new(),
            said: String::new(),
        };
        while console.address.is_empty() {
            let line = lines.recv_timeout(Duration::from_secs(30));
            let line = line.unwrap_or_else(|_| panic!("it did not start: {}", console.said));
            if let Some(address) = line.strip_prefix("finder console: http://") {
                console.address = address.into();
            }
            console.said += &format!("{line}\n");
        }
        console
    }
    fn ask(&self, method: &str, path: &str, body: &str) -> Value {
        let mut stream = TcpStream::connect(&self.address).unwrap();
        let wait = Some(Duration::from_secs(10));
        stream.set_read_timeout(wait).unwrap();
        let (host, length) = (&self.address, body.len());
        write!(
            stream,
            "{method} {path} HTTP/1.1\r\nHost: {host}\r\nConnection: close\r\nContent-Type: application/json\r\nContent-Length: {length}\r\n\r\n{body}"
        )
        .unwrap();
        let mut answer = String::new();
        stream.read_to_string(&mut answer).unwrap();
        assert!(answer.starts_with("HTTP/1.1 200"), "{answer}");
        serde_json::from_str(answer.split_once("\r\n\r\n").unwrap().1).unwrap()
    }
    /// The names of the only box's two heaters, once it is ready.
    fn names(&self) -> [Value; 2] {
        let end = Instant::now() + Duration::from_secs(40);
        loop {
            let list = self.ask("GET", "/api/accessories", "");
            let entry = &list["accessories"][0];
            if entry["state"] == "ready" {
                assert_eq!(list["accessories"].as_array().unwrap().len(), 1);
                return [0, 1].map(|heater| entry["dew"]["heaters"][heater]["name"].clone());
            }
            assert!(Instant::now() < end, "not ready in 40 s: {list}");
            std::thread::sleep(Duration::from_millis(250));
        }
    }
}
impl Drop for Console {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[test]
fn us7_s8_the_program_keeps_the_names() {
    let folder = Scratch::new("accessory-names-cli");
    let console = Console::start(&folder);
    assert_eq!(console.names(), [Value::Null, Value::Null]);
    let names = json!({"names": {"A": "Secondary mirror", "B": "Finder camera"}});
    let path = "/api/accessories/simulated-dew-heaters";
    console.ask("PUT", path, &names.to_string());
    drop(console);
    let console = Console::start(&folder);
    assert!(!console.said.contains("accessories.json"));
    assert_eq!(console.names(), ["Secondary mirror", "Finder camera"]);
}

#[test]
fn us7_s8_a_file_that_cannot_be_read_stops_nothing() {
    let named = json!({"id": "simulated-dew-heaters", "kind": "dew_heaters", "seen": true,
        "model": "Pegasus Pocket Powerbox Micro", "starting": false, "names": {"A": "Eyepiece"}});
    let another = json!({"format": "accessories/2", "accessories": [named]}).to_string();
    // Both at once: each waits for its own box.
    let consoles = ["not json", &another].map(|text| {
        let folder = Scratch::new("accessory-names-cli");
        let file = folder.0.join("accessories.json");
        fs::write(&file, text).unwrap();
        let console = Console::start(&folder);
        let (said, path) = (&console.said, file.display().to_string());
        assert!(
            said.contains("could not read") && said.contains(&path),
            "{said}"
        );
        let bad = fs::read_to_string(folder.0.join("accessories.json.bad"));
        assert_eq!(bad.unwrap(), text);
        (console, folder)
    });
    for (console, _folder) in &consoles {
        assert_eq!(console.names(), [Value::Null, Value::Null]);
    }
}
