//! 101 US8: the chat's tool list and the documents say what a mosaic is now. The
//! oracles are the spec's literal words.

use axum::http::StatusCode;
use serde_json::{json, Value};

use crate::support::mcp::*;

const OLD_TOOL_WORDS: &str = "spaced to meet at any frame angle";
const ANY_ANGLE: &str = "whatever angle the frame is at";

const README: &str = include_str!("../../README.md");
const GLOSSARY: &str = include_str!("../../../../GLOSSARY.md");
const PRODUCT: &str = include_str!("../../../../PRODUCT.md");
const TOUR: &str = include_str!("../../../../docs/console-tour.md");

/// The text with its line breaks and runs of spaces collapsed.
fn joined(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[tokio::test]
async fn scenario_06_the_tools_say_how_a_mosaic_is_laid() {
    let app = app(state(), "127.0.0.1");
    let response = send(
        &app,
        request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), StatusCode::OK);
    let list = body(response).await;
    let named = |name: &str| {
        list["result"]["tools"]
            .as_array()
            .unwrap()
            .iter()
            .find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("{name} is listed"))
            .clone()
    };

    let set = named("set_imaging_plan");
    let description = joined(set["description"].as_str().unwrap());
    for words in [
        "laid along the camera's frame as it will lie while the panels are photographed",
        "a panel is photographed only while its cell lies inside the frame",
        "the night is planned around its hours",
    ] {
        assert!(description.contains(words), "{words:?}: {description}");
    }
    assert!(!description.contains(OLD_TOOL_WORDS), "{description}");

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
    let described = |key: &str| {
        joined(
            mosaic["properties"][key]["description"]
                .as_str()
                .unwrap_or_else(|| panic!("{key} is not described: {schema}")),
        )
    };
    let nights = described("nights");
    assert!(nights.contains("every night takes every panel"), "{nights}");
    assert!(!described("grid").is_empty());
    let grid = followed(&mosaic["properties"]["grid"]);
    for key in ["angle_deg", "step_arcmin"] {
        assert!(grid["properties"][key].is_object(), "{key}: {schema}");
    }
    let left_out = described("leave_out");
    assert!(
        left_out.contains("leaves a hole in the joined picture"),
        "{left_out}"
    );
    assert_eq!(mosaic["required"], json!(["columns", "rows"]), "{schema}");

    let start = named("start_imaging_plan");
    let description = joined(start["description"].as_str().unwrap());
    for words in [
        "a mosaic that is set again on its own grid",
        "keeps what it has",
    ] {
        assert!(description.contains(words), "{words:?}: {description}");
    }
}

#[test]
fn scenario_07_the_readme_says_how_a_mosaic_lies() {
    let at = README
        .find("\n## An imaging plan\n")
        .expect("## An imaging plan");
    let section = &README[at + 1..];
    let section = joined(section.find("\n## ").map_or(section, |end| &section[..end]));
    for words in [
        "The panels lie along the camera's frame as it will lie while they are photographed",
        "numbered along each row from the upper left of the camera's picture",
        "A panel left out leaves a hole in the joined picture",
        "every night takes every panel",
        "at about the same hours",
        "the night is planned around its hours",
        "A mosaic that is set again on its own grid keeps what it has",
        "mosaic_waits",
        "camera_turned",
    ] {
        assert!(
            section.contains(words),
            "README § An imaging plan lacks {words:?}"
        );
    }
    assert!(
        README
            .lines()
            .any(|line| line.starts_with("| `GET /api/imaging/plan/mosaic")),
        "the README's table of routes has no row for the mosaic route"
    );
    assert_eq!(joined(README).matches(ANY_ANGLE).count(), 1);
}

#[test]
fn scenario_08_the_glossary_the_product_and_the_tour_say_it_too() {
    let entry = |heading: &str| {
        let at = GLOSSARY
            .find(&format!("\n{heading}\n"))
            .unwrap_or_else(|| panic!("the glossary has no {heading}"));
        let words = &GLOSSARY[at + heading.len() + 2..];
        joined(&words[..words.find("\n\n").expect("the entry's end")])
    };
    let panel = entry("**Panel**:");
    assert!(
        panel.contains("numbered from the upper left of the camera's picture"),
        "{panel}"
    );
    let cell = entry("**Cell**:");
    assert!(
        cell.starts_with("A panel's own piece of the mosaic's grid"),
        "{cell}"
    );
    for (name, text) in [("PRODUCT.md", PRODUCT), ("the console tour", TOUR)] {
        assert!(
            joined(text).contains("along the camera's frame"),
            "{name} lacks the camera's frame"
        );
    }
    for (name, text) in [
        ("the glossary", GLOSSARY),
        ("PRODUCT.md", PRODUCT),
        ("the console tour", TOUR),
    ] {
        assert!(
            !joined(text).contains(ANY_ANGLE),
            "{name} says {ANY_ANGLE:?}"
        );
    }
}
