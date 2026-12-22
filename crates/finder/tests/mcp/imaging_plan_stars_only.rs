//! 098 US1: MCP's schema and the README say what a mosaic's `stars_only` is. The
//! oracles are the spec's literal words.

use axum::http::StatusCode;
use serde_json::{json, Value};

use crate::support::mcp::*;

const OLD_SCHEMA_WORDS: &str = "no number is both here and in half";
const OLD_README_WORDS: &str = "each number once across both";

/// The text with its line breaks and runs of spaces collapsed.
fn joined(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[tokio::test]
async fn scenario_09_the_tool_and_the_readme_describe_stars_only() {
    let app = app(state(), "127.0.0.1");
    let response = send(
        &app,
        request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), StatusCode::OK);
    let list = body(response).await;
    let set = list["result"]["tools"]
        .as_array()
        .unwrap()
        .iter()
        .find(|tool| tool["name"] == "set_imaging_plan")
        .expect("set_imaging_plan is listed");

    // A schema is inline or a reference into the input schema's definitions.
    let schema = &set["inputSchema"];
    let followed = |at: &Value| match at["$ref"].as_str() {
        Some(reference) => schema
            .pointer(reference.trim_start_matches('#'))
            .unwrap_or_else(|| panic!("no definition {reference}: {schema}"))
            .clone(),
        None => at.clone(),
    };
    let item = followed(&schema["properties"]["items"]["items"]);
    let mosaic = followed(&item["properties"]["mosaic"]);
    let described = joined(
        mosaic["properties"]["stars_only"]["description"]
            .as_str()
            .unwrap_or_else(|| panic!("stars_only is not described: {schema}")),
    );
    assert!(
        described.contains("a quarter of the share, at least 5 minutes"),
        "{described}"
    );
    let whole = joined(&schema.to_string().replace("\\n", " "));
    assert!(!whole.contains(OLD_SCHEMA_WORDS), "{whole}");

    let readme = include_str!("../../README.md");
    let at = readme
        .find("\n## An imaging plan\n")
        .expect("## An imaging plan");
    let section = &readme[at + 1..];
    let section = joined(section.find("\n## ").map_or(section, |end| &section[..end]));
    for words in [
        "stars_only",
        "a quarter of the share, at least 5 minutes",
        "A panel left out can leave a gap in the joined picture",
        "not done until at least half of its time has been spent",
        "or all that is left of its time share when that is less",
    ] {
        assert!(
            section.contains(words),
            "README § An imaging plan lacks {words:?}"
        );
    }
    assert!(!section.contains(OLD_README_WORDS), "{section}");
}
