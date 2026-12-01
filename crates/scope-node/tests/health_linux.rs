//! US2: oracles are captured command output, literal configs and the stand-in
//! servers' wire records. Degrees/charge tolerate 1e-9; the wall-clock bounds
//! are the scenario's 2 s for success and 3 s with a hung command.
use scope_node::{
    config::Config,
    health::{
        parse_charge, parse_level, parse_millidegrees, parse_synced, parse_throttled, Host,
        IndiReading, IndiServer, LinuxHost,
    },
};
use std::{
    net::SocketAddr,
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    time::{Duration, Instant},
};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    net::TcpListener,
    sync::mpsc,
    task::{JoinHandle, JoinSet},
    time::{sleep, timeout},
};

const COLOUR: &str = "ZWO CCD ASI071MC Pro";
const MONO: &str = "ZWO CCD ASI120MM Mini";

fn close(actual: Option<f64>, expected: f64) {
    assert!((actual.unwrap() - expected).abs() < 1e-9);
}

#[test]
fn captured_outputs_are_read_with_the_gauges_bytes_swapped() {
    assert_eq!(parse_throttled("throttled=0x50000\n"), Some(0x50000));
    assert_eq!(parse_throttled("throttled=0x0\n"), Some(0));
    assert_eq!(
        parse_throttled("error=1 error_msg=\"Command not registered\"\n"),
        None
    );
    close(parse_millidegrees("48312\n"), 48.312);
    assert_eq!(parse_millidegrees("\n"), None);
    assert_eq!(parse_synced("yes\n"), Some(true));
    assert_eq!(parse_synced("no\n"), Some(false));
    assert_eq!(parse_synced(""), None);
    assert_eq!(
        parse_level(" 6: ip    pu | hi // GPIO6 = input\n"),
        Some(true)
    );
    assert_eq!(
        parse_level(" 6: ip    pu | lo // GPIO6 = input\n"),
        Some(false)
    );
    assert_eq!(parse_level(""), None);
    close(parse_charge("0x8057\n"), 87.5);
    close(parse_charge("0x0064\n"), 100.0);
    assert_eq!(parse_charge("Error: Read failed\n"), None);
}

#[test]
fn config_names_servers_once_in_camera_order_and_uses_the_data_folder() {
    let host = LinuxHost::for_config(&Config::parse("token = 'test-token'").unwrap());
    assert!(host.indi.is_empty());
    assert_eq!(host.data, Path::new("/"));

    let host = LinuxHost::for_config(
        &Config::parse(
            "token = 'test-token'\nadapter = 'indi'\n\
             [indi]\naddress = '127.0.0.1:7625'\ndevice = 'ZWO CCD ASI120MM Mini'\n\
             [imaging]\nadapter = 'indi'\naddress = '127.0.0.1:7625'\n\
             device = 'ZWO CCD ASI071MC Pro'\nsave_dir = '/srv/frames'",
        )
        .unwrap(),
    );
    assert_eq!(
        host.indi,
        vec![IndiServer {
            address: "127.0.0.1:7625".parse().unwrap(),
            devices: vec![MONO.into(), COLOUR.into()],
        }]
    );
    assert_eq!(host.data, Path::new("/srv/frames"));

    let host = LinuxHost::for_config(
        &Config::parse(
            "token = 'test-token'\nadapter = 'indi'\n\
             [imaging]\nadapter = 'indi'\naddress = '127.0.0.1:7625'",
        )
        .unwrap(),
    );
    assert_eq!(
        host.indi,
        vec![
            IndiServer {
                address: "127.0.0.1:7624".parse().unwrap(),
                devices: vec![],
            },
            IndiServer {
                address: "127.0.0.1:7625".parse().unwrap(),
                devices: vec![],
            },
        ]
    );
    assert_eq!(host.data, Path::new("/"));

    let host = LinuxHost::for_config(
        &Config::parse(
            "token = 'test-token'\n[imaging]\nadapter = 'simulated'\nsave_dir = '/srv/frames'",
        )
        .unwrap(),
    );
    assert!(host.indi.is_empty());
    assert_eq!(host.data, Path::new("/srv/frames"));
}

struct Scratch(PathBuf);
impl Scratch {
    fn new() -> Self {
        let path = PathBuf::from(env!("CARGO_TARGET_TMPDIR"))
            .join(format!("health-linux-{}", std::process::id()));
        std::fs::create_dir_all(&path).unwrap();
        Self(path)
    }

    fn program(&self, name: &str, args: &str, output: &str, status: u8) -> PathBuf {
        let path = self.0.join(name);
        std::fs::write(
            &path,
            format!(
                "#!/bin/sh\n[ \"$*\" = '{args}' ] || exit 2\nprintf '%s\\n' '{output}'\nexit {status}\n"
            ),
        )
        .unwrap();
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o700)).unwrap();
        path
    }

    fn host(&self, indi: impl IntoIterator<Item = (SocketAddr, Option<String>)>) -> LinuxHost {
        let mut host = LinuxHost::new(indi);
        host.vcgencmd = self.program("vcgencmd", "get_throttled", "throttled=0x50005", 0);
        host.timedatectl = self.program(
            "timedatectl",
            "show --property=NTPSynchronized --value",
            "no",
            0,
        );
        host.pinctrl = self.program("pinctrl", "get 6", " 6: ip    pu | lo // GPIO6 = input", 0);
        host.i2cget = self.program("i2cget", "-y 1 0x36 0x04 w", "0x8057", 0);
        host.thermal = self.0.join("temperature");
        std::fs::write(&host.thermal, "48312\n").unwrap();
        host.data = self.0.clone();
        host
    }
}
impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

struct Server {
    address: SocketAddr,
    requests: mpsc::UnboundedReceiver<Vec<String>>,
    task: JoinHandle<()>,
}
impl Server {
    async fn new(devices: &[&str]) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let response = devices
            .iter()
            .map(|device| {
                format!(
                    "<defSwitchVector device=\"{device}\" name=\"CONNECTION\" state=\"Ok\">\
                     <defSwitch name=\"CONNECT\">On</defSwitch></defSwitchVector>\n"
                )
            })
            .collect::<String>();
        let (sender, requests) = mpsc::unbounded_channel();
        let task = tokio::spawn(async move {
            let mut connections = JoinSet::new();
            loop {
                let (stream, _) = listener.accept().await.unwrap();
                let response = response.clone();
                let sender = sender.clone();
                connections.spawn(async move {
                    let (read, mut write) = stream.into_split();
                    let capture = async {
                        let mut lines = BufReader::new(read).lines();
                        let mut requests = Vec::new();
                        while let Ok(Some(line)) = lines.next_line().await {
                            requests.push(line);
                        }
                        sender.send(requests).unwrap();
                    };
                    let answer = async {
                        sleep(Duration::from_millis(1200)).await;
                        let _ = write.write_all(response.as_bytes()).await;
                    };
                    tokio::join!(capture, answer);
                });
            }
        });
        Self {
            address,
            requests,
            task,
        }
    }

    async fn asked(&mut self) -> Vec<String> {
        timeout(Duration::from_secs(1), self.requests.recv())
            .await
            .unwrap()
            .unwrap()
    }
}
impl Drop for Server {
    fn drop(&mut self) {
        self.task.abort();
    }
}

#[tokio::test]
async fn readings_run_together_and_failures_are_absent_within_the_bound() {
    let scratch = Scratch::new();
    let mut first = Server::new(&[COLOUR, MONO]).await;
    let mut second = Server::new(&[COLOUR]).await;
    let closed = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let closed_address = closed.local_addr().unwrap();
    drop(closed);
    let host = scratch.host([
        (first.address, Some(COLOUR.into())),
        (first.address, Some(MONO.into())),
        (second.address, Some(COLOUR.into())),
    ]);
    let start = Instant::now();
    let reading = host.read().await;
    assert!(start.elapsed() < Duration::from_secs(2));
    assert_eq!(reading.throttled, Some(0x50005));
    close(reading.temp_c, 48.312);
    assert_eq!(reading.clock_synced, Some(false));
    assert_eq!(reading.on_mains, Some(false));
    close(reading.cell_pct, 87.5);
    assert!(reading.boot_s.unwrap() > 0.0);
    assert!(reading.free_bytes.unwrap() > 0);
    assert_eq!(
        reading.indi,
        Some(IndiReading {
            reachable: true,
            devices: 3,
            named: 3
        })
    );
    assert_eq!(
        first.asked().await,
        [
            "<getProperties version=\"1.7\" device=\"ZWO CCD ASI071MC Pro\" name=\"CONNECTION\"/>",
            "<getProperties version=\"1.7\" device=\"ZWO CCD ASI120MM Mini\" name=\"CONNECTION\"/>",
        ]
    );
    assert_eq!(
        second.asked().await,
        ["<getProperties version=\"1.7\" device=\"ZWO CCD ASI071MC Pro\" name=\"CONNECTION\"/>",]
    );

    let mut failed = scratch.host([
        (first.address, Some("ZWO CCD A&B".into())),
        (closed_address, Some(COLOUR.into())),
    ]);
    failed.vcgencmd = scratch.program("sleeper", "get_throttled", "", 0);
    // exec keeps the sleeping program's PID, so the test can check its death.
    let pid_file = scratch.0.join("sleep.pid");
    std::fs::write(
        &failed.vcgencmd,
        format!(
            "#!/bin/sh\necho $$ > '{}'\nexec sleep 10\n",
            pid_file.display()
        ),
    )
    .unwrap();
    failed.thermal = scratch.0.join("missing-temperature");
    failed.timedatectl = scratch.0.join("missing-timedatectl");
    failed.pinctrl = scratch.program(
        "failed-pinctrl",
        "get 6",
        " 6: ip    pu | lo // GPIO6 = input",
        1,
    );
    failed.i2cget = scratch.program("failed-i2cget", "-y 1 0x36 0x04 w", "0x8057", 1);
    failed.data = scratch.0.join("missing-data");
    let start = Instant::now();
    let reading = failed.read().await;
    assert!(start.elapsed() < Duration::from_secs(3));
    assert_eq!(reading.throttled, None);
    assert_eq!(reading.temp_c, None);
    assert_eq!(reading.clock_synced, None);
    assert_eq!(reading.on_mains, None);
    assert_eq!(reading.cell_pct, None);
    assert_eq!(reading.free_bytes, None);
    assert_eq!(
        reading.indi,
        Some(IndiReading {
            reachable: false,
            devices: 0,
            named: 2
        })
    );
    assert_eq!(
        first.asked().await,
        ["<getProperties version=\"1.7\" device=\"ZWO CCD A&amp;B\" name=\"CONNECTION\"/>",]
    );
    let pid = std::fs::read_to_string(pid_file).unwrap();
    timeout(Duration::from_secs(1), async {
        while Path::new("/proc").join(pid.trim()).exists() {
            sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .expect("the timed-out program was killed and reaped");

    let unnamed = scratch.host([(first.address, None)]);
    assert_eq!(
        unnamed.read().await.indi,
        Some(IndiReading {
            reachable: true,
            devices: 0,
            named: 0
        })
    );
    assert!(
        first.asked().await.is_empty(),
        "an unnamed server is sent nothing"
    );
    assert_eq!(scratch.host([]).read().await.indi, None);
}
