//! US3-S8 of 099: INDI's driver as the node's child, in real time, with a shell script
//! in the driver's place. Oracles are what the script writes down about itself, the
//! kernel's list of processes and the spec's words; each wait is the spec's 5 s.
use scope_node::accessories::{dew::KIND, models, Accessories, Listed, State};
use std::{
    fs,
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    time::Duration,
};
use tokio::time::{sleep, Instant};

const ID: &str = "usb-Pegasus_Astro_PPBMicro_revB_PPBM0000000-if00-port0";

/// The driver's part in the way INDI prints it, up to the answer to `CONNECT`. The
/// search path holds nothing else, so all of it is the shell's own.
const BEGINS: &str = r#"#!/bin/sh
here=${0%/*}
echo "$HOME" > "$here/home"
echo "$$" > "$here/pid"
# say TAG PROPERTY STATE CHILD [ELEMENT VALUE]...
say() {
    tag=$1 child=$4
    echo "<$tag device='Pegasus PPBA' name='$2' state='$3'>"
    shift 4
    while [ $# -gt 0 ]; do
        printf "    <$child name='%s'>\n%s\n    </$child>\n" "$1" "$2"
        shift 2
    done
    echo "</$tag>"
}
while read -r line; do
    case $line in
    *getProperties*)
        say defSwitchVector CONNECTION Idle defSwitch CONNECT Off DISCONNECT On
        say defTextVector DEVICE_PORT Idle defText PORT /dev/ttyUSB0
        say defSwitchVector DEVICE_AUTO_SEARCH Idle defSwitch INDI_ENABLED On INDI_DISABLED Off
        ;;
    *DEVICE_AUTO_SEARCH*INDI_DISABLED*)
        say setSwitchVector DEVICE_AUTO_SEARCH Ok oneSwitch INDI_ENABLED Off INDI_DISABLED On
        ;;
    *DEVICE_PORT*)
        port=${line#*'name="PORT">'}
        port=${port%%'<'*}
        echo "$port" > "$here/port"
        say setTextVector DEVICE_PORT Ok oneText PORT "$port"
        ;;
"#;

/// It connects, and has read the box.
const CONNECTS: &str = r#"
    *CONNECTION*)
        say setSwitchVector CONNECTION Ok oneSwitch CONNECT On DISCONNECT Off
        say defSwitchVector AUTO_DEW Ok defSwitch INDI_ENABLED On INDI_DISABLED Off
        say defNumberVector DEW_PWM Ok defNumber DEW_A 40 DEW_B 40
        say defNumberVector POWER_SENSORS Ok defNumber SENSOR_DEWA_CURRENT 0.3 SENSOR_DEWB_CURRENT 0.1
        say defTextVector FIRMWARE_INFO Ok defText UPTIME NA
        say setTextVector FIRMWARE_INFO Ok oneText UPTIME 0.25
        ;;
    esac
done
"#;

/// It does not, says nothing after that, and does not care that nobody listens.
const REFUSES: &str = r#"
    *CONNECTION*)
        say setSwitchVector CONNECTION Alert oneSwitch CONNECT Off DISCONNECT On
        PATH=/usr/bin:/bin
        exec sleep 60
        ;;
    esac
done
"#;

/// A folder that alone is the search path, and the node's own table over it.
struct Rig {
    folder: PathBuf,
    plugged_in: Arc<AtomicBool>,
    accessories: Accessories,
}
impl Drop for Rig {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.folder);
    }
}
impl Rig {
    /// With a stand-in that answers `CONNECT` so, or with an empty folder.
    fn new(name: &str, answers: Option<&str>) -> Self {
        let name = format!("powerbox-{}-{name}", std::process::id());
        let folder = Path::new(env!("CARGO_TARGET_TMPDIR")).join(name);
        fs::create_dir_all(&folder).unwrap();
        if let Some(answers) = answers {
            let program = folder.join("indi_pegasus_ppba");
            fs::write(&program, BEGINS.to_owned() + answers).unwrap();
            fs::set_permissions(&program, fs::Permissions::from_mode(0o755)).unwrap();
        }
        let plugged_in = Arc::new(AtomicBool::new(true));
        let there = plugged_in.clone();
        let names = move || {
            let there = there.load(Ordering::SeqCst);
            there.then(|| (ID.to_owned(), 1)).into_iter().collect()
        };
        Self {
            accessories: Accessories::new(names, models(Some(folder.clone().into()))),
            folder,
            plugged_in,
        }
    }
    /// What the stand-in wrote down about itself.
    fn wrote(&self, file: &str) -> String {
        let text = fs::read_to_string(self.folder.join(file)).unwrap();
        text.trim_end().to_owned()
    }
    /// The stand-in's process, which is there now.
    fn process(&self) -> PathBuf {
        let process = Path::new("/proc").join(self.wrote("pid"));
        assert!(process.exists());
        process
    }
    fn state(&self) -> Option<State> {
        self.accessories.list().remove(0).state
    }
    async fn uses_it_until(&self, state: State) {
        let used = self.accessories.use_accessory(ID).unwrap();
        assert_eq!((used.id.as_str(), used.kind), (ID, KIND));
        within_5_s(|| self.state() == Some(state.clone())).await;
    }
}

#[track_caller]
fn within_5_s(there: impl Fn() -> bool) -> impl std::future::Future<Output = ()> {
    let caller = std::panic::Location::caller();
    async move {
        let until = Instant::now() + Duration::from_secs(5);
        while !there() {
            assert!(Instant::now() < until, "not within 5 s: {caller}");
            sleep(Duration::from_millis(20)).await;
        }
    }
}

#[tokio::test]
async fn s8_the_driver_is_the_nodes_child_and_goes_with_the_box() {
    let rig = Rig::new("connects", Some(CONNECTS));
    rig.uses_it_until(State::Ready).await;
    assert_eq!(rig.wrote("home"), "/nonexistent");
    assert_eq!(rig.wrote("port"), format!("/dev/serial/by-id/{ID}"));

    let process = rig.process();
    rig.plugged_in.store(false, Ordering::SeqCst);
    assert_eq!(rig.accessories.list(), Vec::<Listed>::new());
    within_5_s(|| !process.exists()).await;
}

#[tokio::test]
async fn s8_a_silent_driver_is_gone_when_the_box_did_not_answer() {
    let rig = Rig::new("refuses", Some(REFUSES));
    let words = "the box did not answer";
    rig.uses_it_until(State::NotAnswering(words.into())).await;
    let process = Path::new("/proc").join(rig.wrote("pid"));
    within_5_s(|| !process.exists()).await;
}

#[tokio::test]
async fn s8_a_driver_that_is_not_there_is_said_to_be_missing() {
    let rig = Rig::new("missing", None);
    rig.uses_it_until(State::NoDriver).await;
}
