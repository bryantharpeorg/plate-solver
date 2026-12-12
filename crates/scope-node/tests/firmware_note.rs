//! Motor firmware 2.09 draws a note, not the 3.39 warning; every other firmware
//! keeps its warning. Oracles: the emulator's firmware bytes, the spec's words,
//! the scope node README and docs/hardware.md.
use scope_node::{
    clock::NodeClock,
    mount::skywatcher::{
        emulator::{Emulator, EmulatorConfig},
        SkyWatcher,
    },
};
use std::sync::Arc;

struct Clock(tokio::time::Instant);
impl NodeClock for Clock {
    fn now(&self) -> f64 {
        self.0.elapsed().as_secs_f64()
    }
}

async fn connect(firmware: [u8; 3]) -> SkyWatcher<Emulator> {
    let clock: Arc<dyn NodeClock> = Arc::new(Clock(tokio::time::Instant::now()));
    let (stream, _handle) = Emulator::new(
        EmulatorConfig {
            firmware,
            ..Default::default()
        },
        clock.clone(),
    );
    SkyWatcher::connect(stream, clock).await.unwrap()
}

const NOTE: &str =
    "motor firmware 2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards";
const WARNING: &str = "motor firmware below 3.39: smooth variable-rate tracking may not work";

#[tokio::test(start_paused = true)]
async fn firmware_2_09_gets_the_note() {
    let mount = connect([2, 9, 0x99]).await;
    let report = mount.report();
    assert_eq!(report.firmware.to_string(), "2.09 (board 0x99)");
    assert!(report.warnings.is_empty());
    assert_eq!(report.notes, vec![NOTE.to_string()]);
    assert_eq!(report.journal(), vec![format!("mount info: {NOTE}")]);
}

#[tokio::test(start_paused = true)]
async fn firmware_3_38_keeps_the_warning() {
    let mount = connect([3, 38, 0x90]).await;
    let report = mount.report();
    assert_eq!(report.warnings, vec![WARNING.to_string()]);
    assert!(report.notes.is_empty());
    assert_eq!(report.journal(), vec![format!("mount warning: {WARNING}")]);
}

#[tokio::test(start_paused = true)]
async fn firmware_2_08_keeps_the_warning() {
    let mount = connect([2, 8, 0x99]).await;
    let report = mount.report();
    assert_eq!(report.warnings, vec![WARNING.to_string()]);
    assert!(report.notes.is_empty());
}

#[tokio::test(start_paused = true)]
async fn default_firmware_has_nothing() {
    let mount = connect([3, 40, 0x90]).await;
    let report = mount.report();
    assert!(report.warnings.is_empty());
    assert!(report.notes.is_empty());
    assert!(report.journal().is_empty());
}

#[test]
fn readme_and_hardware_name_the_note() {
    let readme = include_str!("../README.md");
    assert!(readme.contains("mount info: <text>"));
    assert!(readme.contains(concat!(
        "mount info: motor firmware 2.09 is the newest firmware Sky-Watcher lists ",
        "for Skyliner GoTo Dobsonian boards"
    )));
    let hardware = include_str!("../../../docs/hardware.md");
    assert!(hardware.contains(
        "2.09 is the newest firmware Sky-Watcher lists for Skyliner GoTo Dobsonian boards"
    ));
}
