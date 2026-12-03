//! 062 US11: FR-029/030 supply the exact text; the existing route result
//! supplies the first block's JSON. Simulator time is injected and paused.

use crate::{
    setup_tools::{console, Console},
    support::{mcp, Scratch},
};
use serde_json::{json, Value};
use std::time::Duration;

pub const HOST: &str = "192.0.2.5:8099";

impl Console {
    /// The shared MCP sim console's imaging camera and tonight's first sync.
    pub async fn ready(&self) {
        self.until("/api/imaging", |v| v["state"] == "ready").await;
        self.until("/api/session", |v| {
            v["model"]["syncs"].as_u64().unwrap_or(0) >= 1
        })
        .await;
    }

    /// Stop through the page, wait for rest, and pass the move limit's second.
    pub async fn stop(&self) {
        self.ok("POST", "/api/stop", Value::Null).await;
        self.until("/api/session", |v| v["mount"]["moving"] == false)
            .await;
        tokio::time::sleep(Duration::from_millis(1100)).await;
    }

    pub async fn time(&self) -> f64 {
        self.ok("GET", "/api/session", Value::Null).await["time"]
            .as_f64()
            .unwrap()
    }

    /// Take and solve an imaging frame through the page, without an MCP action.
    pub async fn solved(&self) -> Value {
        let frame = self.ok("POST", "/api/imaging/frame", Value::Null).await;
        let id = frame["frame"]["id"].clone();
        self.until("/api/imaging", |v| {
            v["frame"]["id"] == id && v["frame"]["state"] == "saved"
        })
        .await;
        self.ok("POST", "/api/imaging/solve", Value::Null).await;
        let view = self
            .until("/api/imaging", |v| {
                v["solve"]["frame_id"] == id && v["solve"]["state"] != "solving"
            })
            .await;
        assert_eq!(view["solve"]["state"], "solved", "{view}");
        view
    }

    /// Centre after 30 s of Track, retrying only the specified moved-frame
    /// refusal, on a new page frame, at most five times. Return call time bounds.
    pub async fn centre(&self) -> (Value, f64, f64) {
        if self.ok("GET", "/api/session", Value::Null).await["track"]["state"] != "tracking" {
            self.ok("POST", "/api/track", json!({"on": true})).await;
        }
        self.until("/api/session", |v| v["track"]["state"] == "tracking")
            .await;
        tokio::time::sleep(Duration::from_secs(30)).await;
        for _ in 0..5 {
            let frame = self.solved().await;
            let before = self.time().await;
            let result = self.call_at(HOST, "centre", json!({})).await;
            let after = self.time().await;
            if result["isError"] != true {
                return (result, before, after);
            }
            assert_eq!(result["content"].as_array().unwrap().len(), 1);
            assert_eq!(
                result["content"][0]["text"],
                format!(
                    "the telescope moved after imaging frame {}",
                    frame["frame"]["id"]
                )
            );
        }
        panic!("centring never accepted a steady imaging frame");
    }
}

fn watch(result: &Value, path: &str, hint: &str) {
    assert_ne!(result["isError"], true, "{result}");
    assert_eq!(result["content"].as_array().unwrap().len(), 2, "{result}");
    assert_eq!(
        result["content"][1],
        json!({"type": "text", "text": format!("Watch: http://{HOST}{path} · {hint}")})
    );
    let first: Value =
        serde_json::from_str(result["content"][0]["text"].as_str().unwrap()).unwrap();
    let structured = &result["structuredContent"];
    assert_eq!(first, structured.get("run").unwrap_or(structured).clone());
}

#[tokio::test(start_paused = true)]
async fn starts_offer_the_request_hosts_watch_link_without_changing_the_result() {
    let scratch = Scratch::new("mcp-watch-links");
    let console = console(&scratch.0).await;
    console.ready().await;
    let result = console.call_at(HOST, "goto_target", json!({})).await;
    assert_eq!(result["structuredContent"], json!({"started": true}));
    watch(&result, "/", "the GoTo on the page");
    console.stop().await;

    let nudge = console
        .call_at(
            HOST,
            "nudge",
            json!({"direction": "up", "step": "fine", "view": "mount"}),
        )
        .await;
    assert_ne!(nudge["isError"], true, "{nudge}");
    assert_eq!(nudge["content"].as_array().unwrap().len(), 1);
    console.stop().await;

    for (name, args, hint) in [
        ("start_second_sync", json!({}), "the second sync"),
        ("set_tracking", json!({"on": true}), "Track on the page"),
    ] {
        watch(&console.call_at(HOST, name, args).await, "/", hint);
        console.stop().await;
    }
    watch(
        &console.centre().await.0,
        "/imaging",
        "the centring on the imaging camera",
    );
    console.stop().await;

    for (name, args, path, hint, stop_path) in [
        (
            "set_focus_aid",
            json!({"on": true}),
            "/imaging",
            "the focus aid",
            "/api/imaging/focus",
        ),
        (
            "set_focus_aid",
            json!({"on": true, "check": true}),
            "/imaging",
            "the focus aid",
            "/api/imaging/focus",
        ),
        (
            "set_finder_alignment",
            json!({"on": true}),
            "/tools",
            "the finder alignment",
            "/api/imaging/align",
        ),
        (
            "set_finder_focus",
            json!({"on": true}),
            "/tools",
            "the finder camera's focus aid",
            "/api/finder-camera/focus",
        ),
    ] {
        watch(&console.call_at(HOST, name, args).await, path, hint);
        console.stop().await;
        if name == "set_finder_focus" {
            let off = console.call_at(HOST, name, json!({"on": false})).await;
            assert_ne!(off["isError"], true, "{off}");
            assert_eq!(off["content"].as_array().unwrap().len(), 1);
        } else {
            console.ok("DELETE", stop_path, Value::Null).await;
        }
    }
    let run = console.call_at(HOST, "start_imaging_run", json!({})).await;
    watch(&run, "/imaging", "the imaging run and its stack");
    console.ok("DELETE", "/api/imaging/run", Value::Null).await;
    console.stop().await;
}

#[tokio::test(start_paused = true)]
async fn initialize_instructs_clients_to_offer_watch_links_and_walk_setup() {
    let scratch = Scratch::new("mcp-watch-instructions");
    let console = console(&scratch.0).await;
    let response = mcp::send(
        &console.app,
        mcp::request(json!({
            "jsonrpc": "2.0", "id": 1, "method": "initialize",
            "params": {"protocolVersion": "2025-11-25", "capabilities": {},
                "clientInfo": {"name": "watch-test", "version": "1"}}
        })),
    )
    .await;
    assert_eq!(response.status(), 200);
    let rpc = mcp::body(response).await;
    assert_eq!(rpc["result"]["instructions"], [
        "Everything here can also be done on the console's page; you are optional.",
        "When a result carries a Watch link, offer it to the observer.",
        "A Watch link opens on the console's own machine and on any device paired with the console; a device that is not paired asks for the console token first, then opens it.",
        "To walk setup, call setup_next_step; when hands is true, point the observer to its page link; relay warnings and ask before passing anyway."
    ].join(" "));
}
