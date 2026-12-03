//! 062 US15: process-level flag contracts. Night's Sun uses an independent
//! low-precision solar orbit (Meeus ch. 25), 0.1° tolerance; real rate within 2 s.

use crate::support::Scratch;
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::{SocketAddr, TcpStream},
    path::Path,
    process::{Child, Command, Stdio},
    sync::mpsc,
    time::{Duration, Instant},
};

fn command() -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_finder"));
    cmd.current_dir(Path::new(env!("CARGO_MANIFEST_DIR")).join("../.."))
        .env("TOKIO_WORKER_THREADS", "2");
    cmd
}

struct Server(Child, SocketAddr, Option<std::thread::JoinHandle<()>>);
impl Server {
    fn start(folder: &Path, flag: &str) -> Self {
        let mut child = command()
            .args(["--simulate", flag, "--listen", "127.0.0.1:0", "--state"])
            .arg(folder)
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        let stderr = child.stderr.take().unwrap();
        let (tx, rx) = mpsc::channel();
        let reader = std::thread::spawn(move || {
            for line in BufReader::new(stderr).lines() {
                let line = line.unwrap();
                if let Some(address) = line.strip_prefix("finder console: http://") {
                    let _ = tx.send(address.parse().unwrap());
                }
            }
        });
        let address = rx
            .recv_timeout(Duration::from_secs(30))
            .unwrap_or_else(|error| {
                let _ = child.kill();
                let _ = child.wait();
                panic!("{flag} console did not start: {error}");
            });
        Self(child, address, Some(reader))
    }

    fn get(&self, path: &str) -> Value {
        let mut stream = TcpStream::connect(self.1).unwrap();
        stream
            .set_read_timeout(Some(Duration::from_secs(10)))
            .unwrap();
        write!(
            stream,
            "GET {path} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n\r\n",
            self.1
        )
        .unwrap();
        let mut response = String::new();
        stream.read_to_string(&mut response).unwrap();
        assert!(response.starts_with("HTTP/1.1 200"), "{response}");
        serde_json::from_str(response.split_once("\r\n\r\n").unwrap().1).unwrap()
    }
}
impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.0.kill();
        self.0.wait().unwrap();
        self.2.take().unwrap().join().unwrap();
    }
}

#[test]
fn visual_start_has_no_imaging_camera_even_with_the_imaging_kind() {
    let folder = Scratch::new("sim-visual-flag");
    std::fs::write(
        folder.0.join("session.json"),
        json!({
            "site": {"lat_deg": 40, "lon_deg": -75}, "min_alt_deg": 15,
            "setup": {"kind": "imaging"}
        })
        .to_string(),
    )
    .unwrap();
    let server = Server::start(&folder.0, "--sim-visual");
    let deadline = Instant::now() + Duration::from_secs(15);
    loop {
        let imaging = server.get("/api/imaging");
        if imaging["state"] == "no_camera" {
            break;
        }
        assert!(Instant::now() < deadline, "{imaging}");
        std::thread::sleep(Duration::from_millis(50));
    }
    let setup = server.get("/api/setup");
    assert_eq!(setup["setup"]["kind"], "imaging");
    let equipment = &setup["setup"]["steps"][0];
    assert_eq!(equipment["state"], "not_done");
    assert!(equipment["missing"]
        .as_array()
        .unwrap()
        .contains(&json!("imaging_camera")));
    let status = server.get("/api/status");
    assert!(!status["status"]["groups"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|group| group["rows"].as_array().unwrap())
        .any(|row| row["key"] == "imaging_camera"));
    assert_eq!(server.get("/api/session")["session_kind"], "imaging");
}

// A short solar orbit, independent of finder::ephemeris and finder::sky.
fn sun_altitude(time: f64, lat: f64, lon: f64) -> f64 {
    let days = time / 86400.0 + 2440587.5 - 2451545.0;
    let mean = (357.529 + 0.98560028 * days).to_radians();
    let longitude = (280.459 + 0.98564736 * days + 1.915 * mean.sin() + 0.020 * (2.0 * mean).sin())
        .to_radians();
    let obliquity = (23.439 - 0.00000036 * days).to_radians();
    let ra = (obliquity.cos() * longitude.sin()).atan2(longitude.cos());
    let dec = (obliquity.sin() * longitude.sin()).asin();
    let hour = (280.46061837 + 360.98564736629 * days + lon).to_radians() - ra;
    let lat = lat.to_radians();
    (lat.sin() * dec.sin() + lat.cos() * dec.cos() * hour.cos())
        .asin()
        .to_degrees()
}

#[test]
fn night_choice_keeps_dark_time_or_uses_the_next_setting_or_polar_lower_transit() {
    use finder::simulate::{night_start, parse_start};
    let dark = parse_start("2026-01-16T02:00:00Z").unwrap();
    assert_eq!(night_start(None, dark), dark);
    assert_eq!(night_start(Some((40.0, -75.0)), dark), dark);
    // Noon, morning twilight, a southern summer and a crossing on the next UTC date.
    for (utc, lat, lon) in [
        ("2026-01-15T17:00:00Z", 40.0, -75.0),
        ("2026-01-16T12:00:00Z", 40.0, -75.0),
        ("2026-01-16T02:00:00Z", -33.9, 151.2),
        ("2026-01-15T23:00:00Z", 40.0, -170.0),
    ] {
        let now = parse_start(utc).unwrap();
        assert!(sun_altitude(now, lat, lon) > -18.0);
        let start = night_start(Some((lat, lon)), now);
        assert!(start > now && start < now + 86400.0, "{utc}: {start}");
        assert!(
            (sun_altitude(start, lat, lon) + 18.0).abs() < 0.1,
            "{utc}: {start}"
        );
        assert!(sun_altitude(start - 120.0, lat, lon) > -18.0);
        assert!(sun_altitude(start + 120.0, lat, lon) < -18.0);
        if lat == 40.0 && lon == -75.0 {
            assert_eq!(night_start(None, now), start);
        }
    }
    for utc in ["2026-06-21T01:00:00Z", "2026-06-21T12:00:00Z"] {
        let now = parse_start(utc).unwrap();
        let start = night_start(Some((80.0, 0.0)), now);
        assert!(start > now && start <= now + 86460.0);
        let altitude = sun_altitude(start, 80.0, 0.0);
        assert!(altitude > -18.0);
        // Lower transit is the next minimum, within 0.1° of a sampled minimum.
        let minimum = (0..=1440)
            .map(|minute| sun_altitude(now + f64::from(minute) * 60.0, 80.0, 0.0))
            .fold(f64::INFINITY, f64::min);
        assert!((altitude - minimum).abs() < 0.1);
        assert!(altitude < sun_altitude(start - 600.0, 80.0, 0.0));
        assert!(altitude < sun_altitude(start + 600.0, 80.0, 0.0));
    }
}

#[test]
fn night_start_uses_the_saved_site_and_runs_at_real_rate() {
    let folder = Scratch::new("sim-night-flag");
    // A southern site catches using the default site when the saved site exists.
    std::fs::write(
        folder.0.join("session.json"),
        json!({
            "site": {"lat_deg": -33.9, "lon_deg": 151.2}, "min_alt_deg": 15
        })
        .to_string(),
    )
    .unwrap();
    let server = Server::start(&folder.0, "--sim-night");
    let first = server.get("/api/session");
    let time = first["time"].as_f64().unwrap();
    let altitude = sun_altitude(time, -33.9, 151.2);
    assert!(altitude <= -18.0 + 0.1, "Sun at {altitude}°: {first}");
    let at = Instant::now();
    std::thread::sleep(Duration::from_secs(2));
    let second = server.get("/api/session")["time"].as_f64().unwrap();
    assert!((second - time - at.elapsed().as_secs_f64()).abs() < 2.0);
    assert!(second > time + 1.0);
}

#[test]
fn new_flags_require_simulation_and_night_conflicts_with_an_explicit_start() {
    for args in [
        vec!["--sim-visual"],
        vec!["--sim-night"],
        vec![
            "--simulate",
            "--sim-night",
            "--sim-start",
            "2026-01-16T02:00:00Z",
        ],
    ] {
        let folder = Scratch::new("sim-flags-refused");
        let output = command()
            .args(&args)
            .arg("--state")
            .arg(&folder.0)
            .output()
            .unwrap();
        assert!(!output.status.success());
        let stderr = String::from_utf8(output.stderr).unwrap();
        assert!(!stderr.contains("finder console:"), "{stderr}");
        assert!(
            stderr.contains(if args.len() == 1 {
                "--simulate"
            } else {
                "cannot be used"
            }),
            "{stderr}"
        );
        assert!(!folder.0.join("session.json").exists());
    }
}
