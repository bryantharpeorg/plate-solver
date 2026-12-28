//! US8 of 099: the assistant's three tools for the accessories. Oracles: the routes'
//! own answers and words, the simulated boxes, which hold what they took, and the text
//! that US8-S6 to US8-S8 name. Time is paused.
use crate::support::{
    goto::Stars,
    live::{self, request as ask, ConsoleClock, START},
    mcp::{app, body, call, request, send},
};
use axum::Router;
use finder::{link::Transport, samples::Samples, session::Session, AppState};
use scope_link::memory;
use scope_node::accessories::synthetic::SyntheticDew;
use serde_json::{json, Value};
use simulator::SimNode;
use std::{path::Path, sync::Arc, time::Duration};
use tokio::time::{sleep, Instant};

const ONE: &str = "simulated-dew-heaters";
const TWO: &str = "simulated-dew-heaters-2";

struct Rig {
    app: Router,
    boxes: Vec<SyntheticDew>,
}
impl Rig {
    /// A console at rest that reads a box for each of these ids.
    async fn new(ids: &[&str]) -> Self {
        let boxes: Vec<_> = ids.iter().map(|id| SyntheticDew::new(id)).collect();
        let sim = live::sim();
        let node = SimNode::new(sim.clone(), "test-token", Default::default())
            .unwrap()
            .with_dew_heaters(boxes.clone())
            .service();
        let transport = Transport::connector(move || {
            let node = node.clone();
            async move {
                let (client, server) = tokio::io::duplex(64 * 1024);
                tokio::spawn(memory::serve_routes_on(server, node.routes()));
                Ok::<_, std::io::Error>(client)
            }
        });
        let session = Session::default();
        let edit = json!({"node": {"address": "scope.local:1", "token": "test-token"}});
        let edit = serde_json::from_value(edit).unwrap();
        session.edit(edit, START).unwrap();
        let state = AppState::shared(live::DB.clone(), Samples::default())
            .with_session(session)
            .with_clock(Arc::new(ConsoleClock(sim.clock().clone())))
            .with_link(transport)
            .with_live_solver(Arc::new(Stars))
            .with_accessories();
        let rig = Self {
            app: app(state, "127.0.0.1"),
            boxes,
        };
        sleep(Duration::from_secs(5)).await;
        sim.stop_frames();
        for one in &rig.boxes {
            one.plug_in();
        }
        for index in 0..ids.len() {
            rig.within(30, index, "ready").await;
        }
        rig
    }
    async fn list(&self) -> Value {
        let (status, list) = ask(&self.app, "GET", "/api/accessories", Value::Null).await;
        assert_eq!(status, 200);
        list
    }
    async fn within(&self, seconds: u64, index: usize, state: &str) {
        let end = Instant::now() + Duration::from_secs(seconds);
        while self.list().await["accessories"][index]["state"] != state {
            assert!(Instant::now() < end, "not {state} in {seconds} s");
            sleep(Duration::from_millis(100)).await;
        }
    }
    async fn call(&self, tool: &str, arguments: Value) -> Value {
        let rpc = body(send(&self.app, call(tool, arguments)).await).await;
        assert!(rpc.get("error").is_none(), "{rpc}");
        rpc["result"].clone()
    }
    /// A call that is taken: it answers the list as the route has it.
    async fn taken(&self, tool: &str, arguments: Value) -> Value {
        let result = self.call(tool, arguments).await;
        assert_ne!(result["isError"], true, "{result}");
        assert_eq!(result["structuredContent"], self.list().await);
        result["structuredContent"]["accessories"].clone()
    }
    /// The words of a call that is refused, after which nothing has changed.
    async fn refused(&self, tool: &str, arguments: Value) -> String {
        let before = self.list().await;
        let result = self.call(tool, arguments.clone()).await;
        assert_eq!(result["isError"], true, "{tool} {arguments}: {result}");
        assert_eq!(self.list().await, before, "{tool} {arguments}");
        result["content"][0]["text"].as_str().unwrap().into()
    }
    /// Whether that box is automatic, and the levels it holds itself.
    fn holds(&self, index: usize) -> (bool, [f64; 2]) {
        let reading = self.boxes[index].reading();
        let levels = [0, 1].map(|socket| reading.heaters[socket].percent);
        (reading.automatic, levels)
    }
}

#[tokio::test(start_paused = true)]
async fn us8_s6_the_list_and_the_heat() {
    let rig = Rig::new(&[ONE]).await;
    let accessories = rig.taken("get_accessories", json!({})).await;
    assert_eq!(accessories[0]["dew"]["heaters"][0]["percent"], 40.0);
    let words = rig.refused("get_accessories", json!({"id": ONE})).await;
    assert_eq!(words, "get_accessories takes no arguments");

    for (arguments, holds) in [
        (json!({"percent": {"A": 50}}), (false, [50.0, 40.0])),
        (
            json!({"percent": {"A": 60, "B": 100}}),
            (false, [60.0, 100.0]),
        ),
        (json!({"auto": true}), (true, [40.0, 40.0])),
    ] {
        let accessories = rig.taken("set_dew_heaters", arguments).await;
        assert_eq!(accessories[0]["dew"]["auto"], holds.0);
        assert_eq!(rig.holds(0), holds);
    }
    let path = format!("/api/accessories/{ONE}/dew");
    for body in [
        json!({"auto": false}),
        json!({}),
        json!({"percent": {"C": 1}}),
        json!({"percent": {"A": 50.5}}),
        json!({"auto": true, "led": true}),
    ] {
        let (status, answer) = ask(&rig.app, "PUT", &path, body.clone()).await;
        assert_eq!(status, 400);
        let words = rig.refused("set_dew_heaters", body).await;
        assert_eq!(answer["error"], words);
    }
    rig.boxes[0].ignore_settings(true);
    let half = json!({"percent": {"A": 50}});
    let words = rig.refused("set_dew_heaters", half).await;
    assert_eq!(words, "It didn't take that. It is still automatic");
}

#[tokio::test(start_paused = true)]
async fn us8_s6_the_accessory() {
    let rig = Rig::new(&[ONE]).await;
    let set = "set_accessory";
    let accessories = rig.taken(set, json!({"names": {"B": "Guide scope"}})).await;
    let heaters = &accessories[0]["dew"]["heaters"];
    assert_eq!(heaters[1]["name"], "Guide scope");
    assert_eq!(heaters[0].get("name"), None);
    let accessories = rig.taken(set, json!({"use": true})).await;
    assert_eq!(accessories[0]["state"], "ready");
    let words = rig.refused(set, json!({"forget": true})).await;
    assert_eq!(words, "unplug it first");
    for arguments in [
        json!({}),
        json!({ "id": ONE }),
        json!({"names": {"B": "Eyepiece"}, "use": true}),
        json!({"names": {"B": "Eyepiece"}, "tonight": false}),
        json!({"use": true, "forget": true}),
        json!({"use": true, "tonight": false}),
        json!({"forget": true, "tonight": false}),
        // What is false, but for tonight, is nothing to do.
        json!({"use": false}),
        json!({"forget": false}),
        json!({"use": false, "tonight": false}),
        // The routes' own refusals.
        json!({"names": {"C": "Eyepiece"}}),
        json!({"names": {}}),
        json!({"seen": true}),
        json!({"tonight": 0}),
    ] {
        rig.refused(set, arguments).await;
    }
    sleep(Duration::from_secs(30)).await;
    assert_eq!(rig.boxes[0].starts(), 1);

    let accessories = rig.taken(set, json!({"tonight": false})).await;
    assert_eq!(accessories[0]["state"], "left_out");
    let words = rig.refused(set, json!({"use": true})).await;
    assert_eq!(words, "it is left out for tonight");
    let accessories = rig.taken(set, json!({"tonight": true})).await;
    assert_eq!(accessories[0]["state"], "ready");

    // One that is silent is tried again, once the telescope rests.
    rig.boxes[0].set_answering(false);
    rig.within(10, 0, "not_answering").await;
    let accessories = rig.taken(set, json!({"use": true})).await;
    assert_eq!(accessories[0]["state"], "waiting");
    rig.boxes[0].unplug();
    rig.within(10, 0, "not_plugged_in").await;
    assert_eq!(rig.taken(set, json!({"forget": true})).await, json!([]));
}

#[tokio::test(start_paused = true)]
async fn us8_s6_what_the_tools_say_of_themselves() {
    let rig = Rig::new(&[]).await;
    let list = json!({"jsonrpc": "2.0", "id": 1, "method": "tools/list"});
    let rpc = body(send(&rig.app, request(list)).await).await;
    let tools = rpc["result"]["tools"].as_array().unwrap();
    for (name, read_only, arguments, says) in [
        (
            "get_accessories",
            true,
            &[][..],
            &[
                "the box runs the heaters by itself, also while its state is waiting",
                "nothing is to be stopped for it",
                "get_status has the words for each problem",
            ][..],
        ),
        (
            "set_dew_heaters",
            false,
            &["auto", "id", "percent"],
            &[
                "Only when the observer asks",
                "auto true, or percent with whole numbers from 0 to 100 by socket",
                "a socket left out keeps its level",
                "A level set by hand stays until auto is set again",
            ],
        ),
        (
            "set_accessory",
            false,
            &["forget", "id", "names", "tonight", "use"],
            &[
                "exactly one of names, use, forget and tonight",
                "use true is what `try it again` on Status means",
                "the box is started once the telescope rests",
                "an imaging plan that waits or is paused counts as no rest, so the answer may still say waiting",
                "forget true is for one that is not plugged in",
                "tonight false leaves it out until the next day",
                "nothing is said about it and it is not connected, while the box itself goes on",
                "tonight true takes that back",
                "`Secondary mirror` and `Finder camera` are the page's own names",
                "an empty name is for a socket with nothing on it",
            ],
        ),
    ] {
        let tool = tools.iter().find(|tool| tool["name"] == name).unwrap();
        let hint = tool["annotations"]["readOnlyHint"].as_bool();
        assert_eq!(hint.unwrap_or(false), read_only, "{name}");
        assert_eq!(tool["outputSchema"], json!({"type": "object"}));
        let properties = tool["inputSchema"]["properties"].as_object();
        let known: Vec<_> = properties.into_iter().flat_map(|all| all.keys()).collect();
        assert_eq!(known, arguments, "{name}");
        // None has to be given.
        assert_eq!(tool["inputSchema"].get("required"), None, "{name}");
        let description = tool["description"].as_str().unwrap();
        for words in says {
            assert!(description.contains(words), "{name} lacks {words:?}");
        }
    }
}

#[tokio::test(start_paused = true)]
async fn us8_s7_which_one() {
    let names = |name: &str| json!({"names": {"A": name}});
    let with = |id: &str, mut arguments: Value| {
        arguments["id"] = json!(id);
        arguments
    };
    let half = || json!({"percent": {"A": 50}});
    let (automatic, by_hand) = ((true, [40.0, 40.0]), (false, [50.0, 40.0]));

    let rig = Rig::new(&[ONE, TWO]).await;
    for (tool, arguments) in [
        ("set_dew_heaters", half()),
        ("set_accessory", names("Eyepiece")),
    ] {
        let words = rig.refused(tool, arguments.clone()).await;
        for id in [ONE, TWO] {
            assert!(words.contains(&format!("{id:?}")), "{tool}: {words}");
        }
        rig.refused(tool, with("another", arguments)).await;
    }
    rig.taken("set_dew_heaters", with(TWO, half())).await;
    assert_eq!((rig.holds(0), rig.holds(1)), (automatic, by_hand));
    let named = with(ONE, names("Eyepiece"));
    let accessories = rig.taken("set_accessory", named).await;
    let name = |index: usize| accessories[index]["dew"]["heaters"][0].get("name");
    assert_eq!((name(0), name(1)), (Some(&json!("Eyepiece")), None));

    // With one, its id may be given all the same.
    let rig = Rig::new(&[ONE]).await;
    rig.taken("set_dew_heaters", with(ONE, half())).await;
    assert_eq!(rig.holds(0), by_hand);

    let rig = Rig::new(&[]).await;
    let words = rig.refused("set_dew_heaters", half()).await;
    assert_eq!(words, "no dew heaters are known here");
    let words = rig.refused("set_accessory", names("Eyepiece")).await;
    assert_eq!(words, "no accessory is known here");
    // Nor does a console that reads none know one.
    let app = app(live::state(&live::sim(), None, false), "127.0.0.1");
    let rpc = body(send(&app, call("set_dew_heaters", half())).await).await;
    let words = &rpc["result"]["content"][0]["text"];
    assert_eq!(words, "no dew heaters are known here");
}

fn page(path: &str) -> String {
    std::fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join(path)).unwrap()
}
/// What stands under this heading, up to the next one of its rank, in one line.
fn section(page: &str, name: &str) -> String {
    let (_, text) = page.split_once(&format!("\n## {name}\n")).unwrap();
    let text = text.split_once("\n## ").map_or(text, |(text, _)| text);
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[test]
fn us8_s8_the_pages_say_so() {
    let tools = ["`get_accessories`", "`set_dew_heaters`", "`set_accessory`"];
    let guide = page("../../docs/guide/console.md");
    let mut rows = guide.lines();
    let row = rows.find(|line| line.starts_with("| Accessories (3) | "));
    let row = row.expect("the guide's row");
    let readme = page("README.md");
    let clients = section(&readme, "MCP clients");
    for tool in tools {
        assert!(row.contains(tool), "{tool} is not in {row}");
        assert!(clients.contains(&format!("- {tool} ")), "{tool}");
    }
    let route = "| `PUT /api/accessories/{id}/dew` | ";
    assert!(readme.lines().any(|line| line.starts_with(route)));

    let architecture = page("../../docs/architecture.md");
    let (_, runs) = architecture
        .split_once("**On the telescope, a Raspberry Pi runs:**")
        .unwrap();
    let runs = runs.split_once("**On a laptop").unwrap().0;
    let runs = runs.split_whitespace().collect::<Vec<_>>().join(" ");
    for words in [
        "INDI driver",
        "`scope-node` starts as its own child",
        "INDI's XML",
        "over the program's own streams, with no network port",
    ] {
        assert!(runs.contains(words), "missing {words:?}");
    }
    let product = section(&page("../../PRODUCT.md"), "Capabilities and Constraints");
    assert!(product.contains("- Dew heaters (099): "));
}
