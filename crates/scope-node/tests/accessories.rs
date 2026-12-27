//! US2 of 099: the node's accessories over the scope link. Oracles are the
//! simulated box's literals (spec.md § User Scenarios, the bench's table of
//! levels and currents) and the refusals US2's scenarios name. Readings agree
//! within 0.001. Tokio's time is paused in every test but the last.
use scope_link::{
    memory,
    proto::{
        self, scope_node_accessories_client::ScopeNodeAccessoriesClient,
        scope_node_dew_client::ScopeNodeDewClient, set_dew_request::Change, AccessoryState,
    },
    BearerToken,
};
use scope_node::{
    accessories::{
        models, names_in,
        synthetic::{self, SyntheticDew},
        Accessories, Accessory, Model, State,
    },
    clock::SystemClock,
    service::NodeService,
    synthetic::SyntheticCamera,
    Settings,
};
use std::{
    fs,
    path::PathBuf,
    process::Stdio,
    sync::{
        atomic::{AtomicUsize, Ordering},
        mpsc, Arc, Mutex,
    },
    time::Duration,
};
use tokio::{
    task::JoinHandle,
    time::{sleep, Instant},
};
use tonic::{service::interceptor::InterceptedService, transport::Channel, Code, Status};

type Paired = InterceptedService<Channel, BearerToken>;

const ID: &str = "simulated-dew-heaters";
const MODEL: &str = "Pegasus Pocket Powerbox Micro";
const SILENT: &str = "the simulated box is not answering";
/// Percent and amps of socket A, then of socket B, on automatic.
const HELD: [(f64, f64); 2] = [(40.0, 0.3), (40.0, 0.1)];

/// A client's end of the link to a node, by the four calls.
struct Link {
    channel: Channel,
    server: Option<JoinHandle<()>>,
}
impl Drop for Link {
    fn drop(&mut self) {
        if let Some(server) = &self.server {
            server.abort();
        }
    }
}
impl Link {
    /// To a node with these accessories, or to one that was given none.
    async fn to(accessories: Option<Accessories>) -> Self {
        let clock = Arc::new(SystemClock);
        let camera = SyntheticCamera::new(clock.clone());
        let node = NodeService::new(camera, clock, "test-token", Settings::default()).unwrap();
        // No scenario needs a star frame, and minutes of them take a while.
        node.controls().stop_frames();
        let node = match accessories {
            Some(accessories) => node.with_accessories(accessories),
            None => node,
        };
        let (connect, io) = memory::channel_pair();
        let routes = node.routes();
        let server = tokio::spawn(async move {
            memory::serve_routes_on(io, routes).await.unwrap();
        });
        Self {
            channel: connect.await.unwrap(),
            server: Some(server),
        }
    }
    fn accessories(&self, token: &str) -> ScopeNodeAccessoriesClient<Paired> {
        let token = BearerToken::new(token).unwrap();
        ScopeNodeAccessoriesClient::with_interceptor(self.channel.clone(), token)
    }
    fn dew(&self, token: &str) -> ScopeNodeDewClient<Paired> {
        let token = BearerToken::new(token).unwrap();
        ScopeNodeDewClient::with_interceptor(self.channel.clone(), token)
    }
    async fn listed(&self, token: &str) -> Result<Vec<proto::Accessory>, Status> {
        let request = proto::ListAccessoriesRequest {};
        let reply = self.accessories(token).list_accessories(request).await?;
        Ok(reply.into_inner().accessories)
    }
    async fn list(&self) -> Vec<proto::Accessory> {
        self.listed("test-token").await.unwrap()
    }
    /// The state and the problem of the only one in the list.
    async fn only(&self) -> (AccessoryState, String) {
        let [only] = <[_; 1]>::try_from(self.list().await).unwrap();
        (only.state(), only.problem)
    }
    async fn use_one(&self, id: &str) -> Result<proto::Accessory, Status> {
        let request = proto::UseAccessoryRequest { id: id.into() };
        let mut client = self.accessories("test-token");
        Ok(client.use_accessory(request).await?.into_inner())
    }
    async fn get(&self, id: &str) -> Result<proto::DewReply, Status> {
        let request = proto::GetDewRequest { id: id.into() };
        Ok(self.dew("test-token").get_dew(request).await?.into_inner())
    }
    async fn set(&self, id: &str, change: Option<Change>) -> Result<proto::DewReply, Status> {
        let id = id.into();
        let request = proto::SetDewRequest { id, change };
        Ok(self.dew("test-token").set_dew(request).await?.into_inner())
    }
    /// The four calls' refusals, in the order of the two services.
    async fn all_four_refused(&self, token: &str) -> [Code; 4] {
        let used = proto::UseAccessoryRequest { id: ID.into() };
        let read = proto::GetDewRequest { id: ID.into() };
        let set = proto::SetDewRequest {
            id: ID.into(),
            change: automatic(),
        };
        [
            self.listed(token).await.unwrap_err().code(),
            code(self.accessories(token).use_accessory(used).await),
            code(self.dew(token).get_dew(read).await),
            code(self.dew(token).set_dew(set).await),
        ]
    }
}

fn code<T: std::fmt::Debug>(answer: Result<T, Status>) -> Code {
    answer.unwrap_err().code()
}

fn refused<T: std::fmt::Debug>(answer: Result<T, Status>) -> (Code, String) {
    let status = answer.unwrap_err();
    (status.code(), status.message().to_owned())
}

fn automatic() -> Option<Change> {
    Some(Change::Automatic(proto::DewAutomatic {}))
}

fn levels(levels: &[(&str, f64)]) -> Option<Change> {
    let level = |&(socket, percent): &(&str, f64)| proto::DewLevel {
        socket: socket.into(),
        percent,
    };
    let levels = levels.iter().map(level).collect();
    Some(Change::Levels(proto::DewLevels { levels }))
}

/// These boxes on one node, with the simulated box's line and `more` after it.
async fn node_with(boxes: &[SyntheticDew], more: Vec<Model>) -> Link {
    let boxes = Arc::new(Mutex::new(boxes.to_vec()));
    let mut table = vec![synthetic::model(boxes.clone())];
    table.extend(more);
    let names = move || synthetic::names(&boxes.lock().unwrap());
    Link::to(Some(Accessories::new(names, table))).await
}

/// A node with the simulated box plugged in, and the box itself.
async fn node() -> (Link, SyntheticDew) {
    let dew = SyntheticDew::new(ID);
    dew.plug_in();
    (node_with(std::slice::from_ref(&dew), vec![]).await, dew)
}

async fn node_with_the_box_in_use() -> (Link, SyntheticDew) {
    let (link, dew) = node().await;
    let used = link.use_one(ID).await.unwrap();
    assert_eq!(used.state(), AccessoryState::Ready);
    (link, dew)
}

#[track_caller]
fn assert_near(read: f64, expected: f64) {
    assert!((read - expected).abs() <= 0.001, "{read} is not {expected}");
}

#[track_caller]
fn assert_heat(reply: &proto::DewReply, automatic: bool, expected: [(f64, f64); 2]) {
    assert_eq!(reply.automatic, automatic, "{reply:?}");
    let sockets: Vec<_> = reply.heaters.iter().map(|h| h.socket.as_str()).collect();
    assert_eq!(sockets, ["A", "B"]);
    for (heater, (percent, amps)) in reply.heaters.iter().zip(expected) {
        assert_near(heater.percent, percent);
        assert_near(heater.amps, amps);
    }
}

struct Scratch(PathBuf);
impl Scratch {
    fn new(name: &str) -> Self {
        let name = format!("accessories-{}-{name}", std::process::id());
        let folder = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(name);
        fs::create_dir_all(&folder).unwrap();
        Self(folder)
    }
}
impl Drop for Scratch {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[tokio::test(start_paused = true)]
async fn s1_a_box_is_known_by_its_usb_name() {
    let powerbox = "usb-Pegasus_Astro_PPBMicro_revB_PPBM0000000-if00-port0";
    let scratch = Scratch::new("names");
    for name in [powerbox, "usb-FTDI_FT232R_USB_UART_A0000000-if00-port0"] {
        fs::write(scratch.0.join(name), "").unwrap();
    }
    // A link that leads nowhere is no device.
    let nowhere = scratch
        .0
        .join("usb-Pegasus_Astro_PPBMicro_revB_PPBM1111111");
    std::os::unix::fs::symlink(scratch.0.join("nothing"), nowhere).unwrap();
    for (folder, expected) in [
        (scratch.0.clone(), vec![powerbox]),
        (scratch.0.join("no-such-folder"), vec![]),
    ] {
        let names = move || names_in(&folder);
        let link = Link::to(Some(Accessories::new(names, models(None)))).await;
        let expected: Vec<_> = expected
            .into_iter()
            .map(|id| proto::Accessory {
                id: id.into(),
                kind: "dew_heaters".into(),
                model: MODEL.into(),
                state: AccessoryState::Unused as i32,
                problem: String::new(),
            })
            .collect();
        assert_eq!(link.list().await, expected);
    }
}

#[test]
fn s7_a_name_follows_its_link_to_the_device() {
    let scratch = Scratch::new("links");
    let folder = scratch.0.join("by-id");
    fs::create_dir(&folder).unwrap();
    let mut devices = Vec::new();
    for device in ["ttyUSB0", "ttyUSB1"] {
        fs::write(scratch.0.join(device), "").unwrap();
        let link = folder.join("usb-dew");
        let _ = fs::remove_file(&link);
        std::os::unix::fs::symlink(scratch.0.join(device), &link).unwrap();
        let [(name, number)] = <[_; 1]>::try_from(names_in(&folder)).unwrap();
        assert_eq!(name, "usb-dew");
        devices.push(number);
    }
    assert_ne!(devices[0], devices[1], "the same name, another device");
}

#[tokio::test(start_paused = true)]
async fn s2_listing_starts_nothing_and_using_starts_it_once() {
    let (link, dew) = node().await;
    for _ in 0..10 {
        assert_eq!(link.only().await, (AccessoryState::Unused, String::new()));
        sleep(Duration::from_secs(6)).await;
    }
    assert_eq!(dew.starts(), 0);
    for _ in 0..3 {
        let used = link.use_one(ID).await.unwrap();
        assert_eq!(
            (used.id.as_str(), used.state()),
            (ID, AccessoryState::Ready)
        );
    }
    assert_eq!((dew.starts(), dew.running()), (1, 1));
}

#[tokio::test(start_paused = true)]
async fn s3_its_readings_cross_the_link() {
    let (link, dew) = node_with_the_box_in_use().await;
    let reply = link.get(ID).await.unwrap();
    assert_heat(&reply, true, HELD);
    assert_near(reply.air_c.unwrap(), 4.0);
    assert_near(reply.humidity.unwrap(), 88.0);
    assert_near(reply.dew_point_c.unwrap(), 2.2);

    dew.pull_air_sensor();
    let reply = link.get(ID).await.unwrap();
    assert_heat(&reply, true, HELD);
    let air = (reply.air_c, reply.humidity, reply.dew_point_c);
    assert_eq!(air, (None, None, None));
}

#[tokio::test(start_paused = true)]
async fn s4_heat_is_set_for_one_socket_or_both() {
    let (link, _dew) = node_with_the_box_in_use().await;
    for (change, on_automatic, expected) in [
        (levels(&[("A", 50.0)]), false, [(50.0, 0.3), (40.0, 0.1)]),
        (
            levels(&[("A", 60.0), ("B", 100.0)]),
            false,
            [(60.0, 0.4), (100.0, 0.2)],
        ),
        (automatic(), true, HELD),
    ] {
        let reply = link.set(ID, change).await.unwrap();
        assert_heat(&reply, on_automatic, expected);
        assert_eq!(link.get(ID).await.unwrap(), reply);
    }
}

#[tokio::test(start_paused = true)]
async fn s5_a_bad_setting_changes_nothing() {
    let (link, _dew) = node_with_the_box_in_use().await;
    let good = levels(&[("A", 60.0), ("B", 100.0)]);
    link.set(ID, good).await.unwrap();
    for bad in [
        None,
        levels(&[]),
        levels(&[("C", 50.0)]),
        levels(&[("A", 50.0), ("A", 50.0)]),
        levels(&[("A", 101.0)]),
        levels(&[("A", -1.0)]),
        levels(&[("A", f64::NAN)]),
        // One good level does not carry a bad one, nor is it taken alone.
        levels(&[("A", 50.0), ("C", 50.0)]),
        levels(&[("A", 50.0), ("B", 101.0)]),
    ] {
        let answer = link.set(ID, bad.clone()).await;
        assert_eq!(code(answer), Code::InvalidArgument, "{bad:?}");
        let reply = link.get(ID).await.unwrap();
        assert_heat(&reply, false, [(60.0, 0.4), (100.0, 0.2)]);
    }
}

#[tokio::test(start_paused = true)]
async fn s6_a_silent_box_says_so_and_comes_back_by_itself() {
    let (link, dew) = node_with_the_box_in_use().await;
    let silent = (AccessoryState::NotAnswering, SILENT.to_owned());
    let unavailable = (Code::Unavailable, SILENT.to_owned());
    dew.set_answering(false);
    assert_eq!(link.only().await, silent);
    assert_eq!(refused(link.get(ID).await), unavailable);
    assert_eq!(refused(link.set(ID, automatic()).await), unavailable);

    dew.set_answering(true);
    assert_eq!(link.only().await, (AccessoryState::Ready, String::new()));
    assert_eq!(dew.starts(), 1);

    dew.set_answering(false);
    link.use_one(ID).await.unwrap();
    assert_eq!((dew.starts(), dew.running()), (2, 1));
}

#[test]
fn s6_the_earlier_start_is_let_go_before_the_next() {
    /// One start that never answers, counted while it is held.
    struct Start(Arc<AtomicUsize>);
    impl Accessory for Start {
        fn state(&self) -> State {
            State::NotAnswering("nothing".into())
        }
    }
    impl Drop for Start {
        fn drop(&mut self) {
            self.0.fetch_sub(1, Ordering::SeqCst);
        }
    }
    let held = Arc::new(AtomicUsize::new(0));
    let line = Model {
        prefix: "usb-port",
        kind: "port",
        name: "Port",
        run: Box::new(move |_| {
            assert_eq!(held.fetch_add(1, Ordering::SeqCst), 0, "one start a port");
            Arc::new(Start(held.clone()))
        }),
    };
    let accessories = Accessories::new(|| vec![("usb-port".to_owned(), 1)], vec![line]);
    for _ in 0..3 {
        accessories.use_accessory("usb-port").unwrap();
    }
}

#[tokio::test(start_paused = true)]
async fn s7_pulled_out_it_is_gone() {
    let (link, dew) = node_with_the_box_in_use().await;
    let unused = (AccessoryState::Unused, String::new());
    dew.unplug();
    assert_eq!(link.list().await, []);
    assert_eq!(dew.running(), 0);
    assert_eq!(code(link.get(ID).await), Code::NotFound);
    dew.plug_in();
    assert_eq!(link.only().await, unused);

    link.use_one(ID).await.unwrap();
    assert_eq!((dew.starts(), dew.running()), (2, 1));
    dew.unplug();
    dew.plug_in();
    assert_eq!(link.only().await, unused);
    assert_eq!((dew.starts(), dew.running()), (2, 0));
}

#[tokio::test(start_paused = true)]
async fn s7_a_box_let_go_in_the_middle_of_a_setting_ends_it() {
    let (link, dew) = node_with_the_box_in_use().await;
    dew.take_after(Duration::from_secs(5));
    let started = Instant::now();
    let pull = async {
        sleep(Duration::from_secs(1)).await;
        dew.unplug();
        assert_eq!(link.list().await, []);
        assert_eq!(dew.running(), 0);
    };
    let (answer, ()) = tokio::join!(link.set(ID, levels(&[("A", 50.0)])), pull);
    assert_eq!(code(answer), Code::Internal);
    assert!(started.elapsed() < Duration::from_secs(2));
    sleep(Duration::from_secs(10)).await;
    assert!(dew.reading().automatic, "the setting was never made");
}

#[test]
fn s7_what_takes_its_time_to_end_holds_up_no_other_call() {
    /// It says when its end begins, and ends once it is told to.
    struct Slow(mpsc::Sender<()>, Arc<Mutex<mpsc::Receiver<()>>>);
    impl Accessory for Slow {
        fn state(&self) -> State {
            State::Ready
        }
    }
    impl Drop for Slow {
        fn drop(&mut self) {
            self.0.send(()).unwrap();
            let told = self.1.lock().unwrap();
            told.recv_timeout(Duration::from_secs(10))
                .expect("the other call waited for the end");
        }
    }
    let (ending, begun) = mpsc::channel();
    let (tell, told) = mpsc::channel();
    let told = Arc::new(Mutex::new(told));
    let line = Model {
        prefix: "usb-slow",
        kind: "slow",
        name: "Slow",
        run: Box::new(move |_| Arc::new(Slow(ending.clone(), told.clone()))),
    };
    let names = Arc::new(Mutex::new(vec![("usb-slow".to_owned(), 1)]));
    let plugged_in = names.clone();
    let accessories = Accessories::new(move || names.lock().unwrap().clone(), vec![line]);
    accessories.use_accessory("usb-slow").unwrap();
    plugged_in.lock().unwrap().clear();
    std::thread::scope(|scope| {
        let first = scope.spawn(|| accessories.list());
        begun.recv_timeout(Duration::from_secs(10)).unwrap();
        assert_eq!(accessories.list(), []);
        tell.send(()).unwrap();
        assert_eq!(first.join().unwrap(), []);
    });
}

#[tokio::test(start_paused = true)]
async fn s8_calls_without_a_box_and_without_the_token() {
    let (link, dew) = node().await;
    assert_eq!(code(link.get(ID).await), Code::FailedPrecondition);
    let set = link.set(ID, automatic()).await;
    assert_eq!(code(set), Code::FailedPrecondition);

    assert_eq!(code(link.get("another").await), Code::NotFound);
    let set = link.set("another", automatic()).await;
    assert_eq!(code(set), Code::NotFound);
    assert_eq!(code(link.use_one("another").await), Code::NotFound);

    let refusals = link.all_four_refused("wrong-token").await;
    assert_eq!(refusals, [Code::Unauthenticated; 4]);
    assert_eq!(dew.starts(), 0);
}

#[tokio::test(start_paused = true)]
async fn a_node_without_accessories_answers_as_an_older_one() {
    let link = Link::to(None).await;
    let refusals = link.all_four_refused("test-token").await;
    assert_eq!(refusals, [Code::Unimplemented; 4]);
}

#[tokio::test(start_paused = true)]
async fn s8_an_accessory_of_another_kind_is_no_dew_heater() {
    struct Focuser;
    impl Accessory for Focuser {
        fn state(&self) -> State {
            State::Starting
        }
    }
    let id = "usb-Acme_Focuser_0000000-if00-port0";
    let plugged_in = SyntheticDew::new(id);
    plugged_in.plug_in();
    let line = Model {
        prefix: "usb-Acme_Focuser",
        kind: "focuser",
        name: "Acme Focuser",
        run: Box::new(|_| Arc::new(Focuser)),
    };
    let link = node_with(&[plugged_in], vec![line]).await;
    assert_eq!(link.use_one(id).await.unwrap().kind, "focuser");
    assert_eq!(code(link.get(id).await), Code::FailedPrecondition);
    let set = link.set(id, automatic()).await;
    assert_eq!(code(set), Code::FailedPrecondition);
}

#[tokio::test(start_paused = true)]
async fn s9_the_next_model_is_one_more_line() {
    let acme = "usb-Acme_DewBox_0000000-if00-port0";
    let boxes = [SyntheticDew::new(ID), SyntheticDew::new(acme)];
    boxes.iter().for_each(SyntheticDew::plug_in);
    let line = Model {
        prefix: "usb-Acme_DewBox",
        name: "Acme Dew Box",
        ..synthetic::model(Arc::new(Mutex::new(boxes.to_vec())))
    };
    let link = node_with(&boxes, vec![line]).await;
    for id in [ID, acme] {
        link.use_one(id).await.unwrap();
    }
    let full = levels(&[("A", 100.0), ("B", 100.0)]);
    link.set(acme, full).await.unwrap();
    let listed = link.list().await;
    let listed: Vec<_> = listed
        .iter()
        .map(|a| (a.id.as_str(), a.model.as_str(), a.state()))
        .collect();
    assert_eq!(
        listed,
        [
            (ID, MODEL, AccessoryState::Ready),
            (acme, "Acme Dew Box", AccessoryState::Ready)
        ]
    );
    assert_heat(&link.get(ID).await.unwrap(), true, HELD);
    let second = link.get(acme).await.unwrap();
    assert_heat(&second, false, [(100.0, 0.7), (100.0, 0.2)]);
}

/// What stands under a heading, up to the next one of `level` or above.
fn section<'a>(text: &'a str, heading: &str, level: usize) -> &'a str {
    let (_, body) = text
        .split_once(&format!("\n{heading}\n"))
        .unwrap_or_else(|| panic!("missing {heading}"));
    let end = (1..=level).filter_map(|n| body.find(&format!("\n{} ", "#".repeat(n))));
    &body[..end.min().unwrap_or(body.len())]
}

#[test]
fn s10_the_documents_say_how_it_works() {
    let readme = include_str!("../README.md");
    let sections: Vec<_> = readme.lines().filter(|l| l.starts_with("## ")).collect();
    assert!(sections.ends_with(&["## Accessories", "## The health service"]));
    let accessories = section(readme, "## Accessories", 2);
    for words in ["/dev/serial/by-id", "`UseAccessory`", "`UNIMPLEMENTED`"] {
        assert!(accessories.contains(words), "missing {words}");
    }
    let adding = section(accessories, "### Adding an accessory", 3);
    for words in ["`models`", "src/accessories/mod.rs", "`Accessory`"] {
        assert!(adding.contains(words), "missing {words}");
    }

    let glossary = include_str!("../../../GLOSSARY.md");
    let equipment = section(glossary, "### Equipment", 3);
    for (term, words) in [
        ("**Accessory**:", "besides its cameras and the mount"),
        ("**Dew heaters**:", "dew point"),
    ] {
        let mut lines = equipment.lines().skip_while(|line| *line != term);
        assert_eq!(lines.next(), Some(term));
        let definition = lines.next().unwrap();
        assert!(definition.contains(words), "{term} {definition}");
    }
}

#[tokio::test(start_paused = true)]
async fn s11_a_box_that_never_answers_and_one_without_its_driver() {
    let (link, dew) = node().await;
    dew.never_answer(true);
    let used = link.use_one(ID).await.unwrap();
    assert_eq!(used.state(), AccessoryState::Starting);
    sleep(Duration::from_secs(20)).await;
    assert_eq!(link.only().await, (AccessoryState::Starting, String::new()));
    let starting = "the box is still being started".to_owned();
    assert_eq!(refused(link.get(ID).await), (Code::Unavailable, starting));
    sleep(Duration::from_secs(10)).await;
    let problem = "the box has not answered yet".to_owned();
    assert_eq!(link.only().await, (AccessoryState::NotAnswering, problem));

    let (link, dew) = node().await;
    dew.without_driver(true);
    let used = link.use_one(ID).await.unwrap();
    assert_eq!(used.state(), AccessoryState::NoDriver);
    assert_eq!(link.only().await, (AccessoryState::NoDriver, String::new()));
    let missing = "its driver is not on this computer".to_owned();
    assert_eq!(
        refused(link.get(ID).await),
        (Code::FailedPrecondition, missing)
    );
}

#[tokio::test(start_paused = true)]
async fn s11_a_box_that_ignores_settings_and_one_that_takes_its_time() {
    let (link, dew) = node_with_the_box_in_use().await;
    let half = || levels(&[("A", 50.0)]);
    dew.ignore_settings(true);
    let words = "the simulated box did not take it".to_owned();
    assert_eq!(refused(link.set(ID, half()).await), (Code::Internal, words));
    assert_heat(&link.get(ID).await.unwrap(), true, HELD);

    dew.ignore_settings(false);
    dew.take_after(Duration::from_secs(5));
    let started = Instant::now();
    let look = async {
        sleep(Duration::from_secs(4)).await;
        assert_heat(&link.get(ID).await.unwrap(), true, HELD);
    };
    let (answer, ()) = tokio::join!(link.set(ID, half()), look);
    let took = started.elapsed().as_secs_f64();
    assert!((5.0..5.1).contains(&took), "answered after {took} s");
    assert_heat(&answer.unwrap(), false, [(50.0, 0.3), (40.0, 0.1)]);
}

#[tokio::test]
async fn s12_the_built_program_answers_a_list() {
    // Started as tests/exit_stops_the_mount.rs starts it, without a [mount].
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    drop(listener);
    let scratch = Scratch::new("program");
    let config = scratch.0.join("config.toml");
    let text = format!("listen = '{address}'\ntoken = 'test-token'\nadapter = 'simulated'\n");
    fs::write(&config, text).unwrap();
    let mut child = tokio::process::Command::new(env!("CARGO_BIN_EXE_scope-node"))
        .arg("--config")
        .arg(&config)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .kill_on_drop(true)
        .spawn()
        .unwrap();
    let endpoint = Channel::from_shared(format!("http://{address}")).unwrap();
    let deadline = Instant::now() + Duration::from_secs(10);
    let channel = loop {
        if let Ok(channel) = endpoint.connect().await {
            break channel;
        }
        assert!(child.try_wait().unwrap().is_none(), "the node has exited");
        assert!(Instant::now() < deadline, "the node must listen in 10 s");
        sleep(Duration::from_millis(10)).await;
    };
    let link = Link {
        channel,
        server: None,
    };
    // Whatever is plugged into this computer, nothing has used it.
    for accessory in link.list().await {
        assert_eq!(accessory.state(), AccessoryState::Unused);
    }
}
