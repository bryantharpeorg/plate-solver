//! Oracle: FR-011's contract and 072's FR-010 — the description before those
//! specs, a space, and their appended sentences, read from the tool list the
//! router itself serves.
use crate::support::mcp::{app, body, request, send, state};
use serde_json::json;

#[tokio::test]
async fn set_tracking_description_gains_the_push_sentence() {
    let app = app(state(), "127.0.0.1");
    let rpc = body(
        send(
            &app,
            request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
        )
        .await,
    )
    .await;
    let description = rpc["result"]["tools"]
        .as_array()
        .expect("a tool list")
        .iter()
        .find(|tool| tool["name"] == "set_tracking")
        .expect("set_tracking listed")["description"]
        .as_str()
        .expect("a description")
        .to_string();
    assert!(description.contains("real telescope"), "{description}");
    // FR-011 and 072's FR-010: the sentences are appended, and the description
    // is otherwise unchanged. The description before both is quoted from them.
    let before = "Move a real telescope by turning Track on for the session's target, \
or stop all motion by turning it off, as the page's Track toggle does.";
    let sentence =
        "Turning Track on while it follows a push by hand sends the telescope back to the target.";
    let here = "With here true, Track holds where the finder camera points (the J2000 place \
                of its latest live solve) at once, with no GoTo, whatever the target, and is \
                refused during an imaging run or a GoTo, with no live solve, or with one more \
                than 5 s old; with on false, here changes nothing.";
    assert_eq!(description, format!("{before} {sentence} {here}"));
}
