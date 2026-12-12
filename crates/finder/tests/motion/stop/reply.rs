//! US3-S1–S6 oracles: the spec's literal JSON and documented meanings, compared
//! exactly (no tolerance). Scope link attempts use externally paused tokio time.
use crate::support::stop::{app, body, rpc, send, state, stop, Mode, Rig};
use serde_json::json;

#[tokio::test(start_paused = true)]
async fn answered_stop_explicitly_acknowledges_the_scope_node() {
    let rig = Rig::new().await;
    rig.gate.set(Mode::Pass);
    let response = send(&rig.app, stop()).await;
    assert_eq!(response.status(), 200);
    assert_eq!(
        body(response).await,
        json!({"stopped":true,"acknowledged":true})
    );
}

#[tokio::test(start_paused = true)]
async fn both_mcp_stops_explicitly_acknowledge_the_scope_node() {
    let rig = Rig::new().await;
    rig.gate.set(Mode::Pass);
    for name in ["stop", "stop_all"] {
        let response = send(
            &rig.app,
            rpc(json!({"jsonrpc":"2.0","id":1,"method":"tools/call",
                "params":{"name":name,"arguments":{}}})),
        )
        .await;
        assert_eq!(response.status(), 200);
        let reply = body(response).await;
        let result = &reply["result"];
        assert_ne!(result["isError"], true, "{reply}");
        assert_eq!(
            result["structuredContent"],
            json!({"stopped":true,"acknowledged":true}),
            "{name}"
        );
    }
}

#[tokio::test(start_paused = true)]
async fn no_scope_link_explicitly_acknowledges_stop() {
    let app = app(state());
    let response = send(&app, stop()).await;
    assert_eq!(response.status(), 200);
    assert_eq!(
        body(response).await,
        json!({"stopped":true,"acknowledged":true})
    );
}

#[tokio::test(start_paused = true)]
async fn unanswered_stop_explicitly_reports_no_acknowledgement() {
    let rig = Rig::new().await;
    rig.gate.set(Mode::HoldAll);
    let response = send(&rig.app, stop()).await;
    assert_eq!(response.status(), 200);
    assert_eq!(
        body(response).await,
        json!({"stopped":true,"acknowledged":false})
    );
}

#[tokio::test(start_paused = true)]
async fn mcp_descriptions_explain_both_acknowledgement_values() {
    let app = app(state());
    let response = send(
        &app,
        rpc(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let reply = body(response).await;
    let tools = reply["result"]["tools"].as_array().unwrap();
    for name in ["stop", "stop_all"] {
        let description = tools.iter().find(|tool| tool["name"] == name).unwrap()["description"]
            .as_str()
            .unwrap();
        for meaning in [
            "acknowledged: true means the scope node answered, or that there is no scope link",
            "acknowledged: false means the scope node did not answer and the mount may still be moving; call it again",
        ] {
            assert!(description.contains(meaning), "{name}: {description}");
        }
    }
}

#[test]
fn readme_gives_both_explicit_stop_replies() {
    let readme = include_str!("../../../README.md");
    assert!(readme.contains(r#"`{"stopped":true,"acknowledged":true}`"#));
    assert!(readme.contains(r#"`{"stopped":true,"acknowledged":false}`"#));
    assert!(!readme.contains(r#"`{"stopped":true}`"#));
}
