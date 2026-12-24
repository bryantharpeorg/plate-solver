//! 094 US2: MCP's tools, the README, the glossary and the other guides say what a
//! sky position is. Oracles: US2's pinned words, the spec's canonical ids, and the
//! route's JSON for exact parity with the tool's structured content.

use crate::support::mcp as support;

use axum::{body::Body, http::Request};
use serde_json::{json, Value};

/// The text with its line breaks and runs of spaces collapsed.
fn joined(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn assert_holds(text: &str, words: &str, place: &str) {
    assert!(text.contains(words), "{place} must hold {words:?}: {text}");
}

#[tokio::test]
async fn set_target_and_search_targets_take_a_sky_position_as_the_routes_do() {
    let app = support::app(support::state(), "127.0.0.1");
    let tool = |name: &'static str, arguments: Value| {
        let app = app.clone();
        async move {
            let response = support::send(&app, support::call(name, arguments)).await;
            assert_eq!(response.status(), 200);
            let rpc = support::body(response).await;
            assert!(rpc.get("error").is_none(), "{rpc}");
            assert_ne!(rpc["result"]["isError"], true, "{rpc}");
            rpc["result"]["structuredContent"].clone()
        }
    };

    let set = tool("set_target", json!({"target":"M42 34' W 20' N"})).await;
    assert_eq!(set["target"]["id"], "M42 34' W 20' N");

    let found = tool("search_targets", json!({"q":"05h33m -05d03m22s"})).await;
    let response = support::send(
        &app,
        Request::get("/api/targets?q=05h33m%20-05d03m22s")
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(response.status(), 200);
    let route = support::body(response).await;
    assert_eq!(found, json!({"targets": route}));
    let targets = found["targets"].as_array().unwrap();
    assert_eq!(targets.len(), 1, "{found}");
    assert_eq!(targets[0]["id"], "05h33m00.0s -05d03m22s");
}

#[tokio::test]
async fn the_tool_list_names_a_sky_position_beside_a_catalog_id_and_a_planet() {
    let app = support::app(support::state(), "127.0.0.1");
    let response = support::send(
        &app,
        support::request(json!({"jsonrpc":"2.0","id":1,"method":"tools/list"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let list = support::body(response).await;
    let tools = list["result"]["tools"].as_array().unwrap();
    let named = |name: &str| {
        tools
            .iter()
            .find(|tool| tool["name"] == name)
            .unwrap_or_else(|| panic!("missing tool {name}: {list}"))
    };
    assert_eq!(
        named("set_target")["description"],
        "Set or clear only the observing session's target: a catalog id, a planet's name such as Saturn, or a sky position: coordinates such as 05h33m -05d03m, or an offset from a catalog object such as M42 34' W 20' N."
    );
    assert_eq!(
        named("search_targets")["description"],
        "Search the target catalog by name or catalog id. The planets whose name the query begins come first, each at its place now. A query that is a sky position is answered first with that position."
    );
    let plan = named("set_imaging_plan");
    assert_holds(
        plan["description"].as_str().unwrap(),
        "each a catalog id, a planet's name or a sky position",
        "set_imaging_plan's description",
    );
    // The item's schema is inline or a reference into the input schema's definitions.
    let schema = &plan["inputSchema"];
    let mut item = &schema["properties"]["items"]["items"];
    if let Some(reference) = item["$ref"].as_str() {
        item = schema
            .pointer(reference.trim_start_matches('#'))
            .unwrap_or_else(|| panic!("no definition {reference}: {schema}"));
    }
    assert_eq!(
        item["properties"]["target"]["description"],
        "A catalog id, a planet's name or a sky position.",
        "{schema}"
    );
}

#[test]
fn the_readme_says_how_to_type_a_sky_position_and_what_it_does_not_do() {
    let readme = include_str!("../../README.md");
    let heading = |name: &str| {
        readme
            .find(&format!("\n## {name}\n"))
            .unwrap_or_else(|| panic!("## {name}"))
    };
    let planets = heading("Planets");
    let positions = heading("Sky positions");
    let checklist = heading("Setup checklist");
    assert!(
        planets < positions && positions < checklist,
        "## Sky positions must be between ## Planets and ## Setup checklist"
    );
    let section = joined(&readme[positions..checklist]);
    for words in [
        "05h33m00.0s -05d03m22s",
        "05:33:00 -05:03:22.0",
        "83.25d -5.0561d",
        "M42 34' W 20' N",
        "Bare numbers are refused, because they could be hours or degrees",
        "at most 600′ each way",
        "A sky position does not move",
        "choose a catalog object before putting an older console back",
    ] {
        assert_holds(&section, words, "## Sky positions");
    }

    // The API table's plan row and the MCP section name a sky position too.
    let row = readme
        .lines()
        .find(|line| line.starts_with("| `PUT /api/imaging/plan` |"))
        .expect("the plan's row");
    assert_holds(
        row,
        "each a catalog id, a planet's name or a sky position",
        "the plan's row",
    );
    let mcp = &readme[heading("MCP clients")..];
    let mcp = joined(&mcp[..mcp.find("### MCP under WSL2").expect("the WSL2 heading")]);
    assert_holds(&mcp, "A sky position is a target too", "## MCP clients");
}

#[test]
fn the_glossary_defines_a_sky_position_and_counts_it_a_target() {
    let glossary = include_str!("../../../../GLOSSARY.md");
    let at = |name: &str| {
        glossary
            .find(&format!("\n**{name}**:\n"))
            .unwrap_or_else(|| panic!("**{name}**:"))
    };
    let (target, planet) = (at("Target"), at("Planet"));
    let (position, site) = (at("Sky position"), at("Site"));
    assert!(
        target < planet && planet < position && position < site,
        "the order must be Target, Planet, Sky position, Site"
    );
    assert_holds(
        &glossary[target..planet],
        "a catalog object, a planet or a sky position",
        "the Target entry",
    );
    let words = &glossary[position + "\n**Sky position**:\n".len()..site];
    assert!(
        words.starts_with(
            "A place on the sky given as J2000 coordinates, or as an offset from a catalog \
             object, as a target."
        ),
        "the Sky position entry must begin with US2's words: {words}"
    );
}

#[test]
fn the_product_tour_and_guide_name_a_sky_position() {
    let product = include_str!("../../../../PRODUCT.md");
    let built = product
        .find("\n## Capabilities and Constraints\n")
        .expect("## Capabilities and Constraints");
    let out = product.find("\n- Still out:").expect("the Still out entry");
    assert_holds(
        &product[built..out],
        "\n- Sky positions (094):",
        "what PRODUCT.md lists as built",
    );
    assert!(
        !joined(product).contains("typed RA/Dec"),
        "PRODUCT.md still lists typed RA/Dec as out"
    );

    let tour = include_str!("../../../../docs/console-tour.md");
    let search = tour
        .lines()
        .find(|line| line.starts_with("- **The magnifier** finds"))
        .expect("the tour's line on the magnifier");
    assert_holds(search, "sky position", "the tour's line on the magnifier");
    let adding = &tour[tour
        .find("\n- **Adding targets.**")
        .expect("the tour's Adding targets entry")
        + 1..];
    let adding = joined(&adding[..adding.find("\n- **").expect("the next entry")]);
    assert_holds(&adding, "sky position", "the tour's Adding targets entry");

    let guide = joined(include_str!("../../../../docs/guide/console.md"));
    assert_holds(
        &guide,
        "A sky position is a target too: `set_target` takes `M42 34' W 20' N`.",
        "the console guide",
    );
}
