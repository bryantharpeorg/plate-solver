//! 060 US4: MCP's target tools take a planet, and the README, the glossary and
//! the page say what a planet target is. Oracles: FR-011's pinned words,
//! FR-012's six sentences, FR-013's entries, and the route's JSON for exact
//! parity with the tool's structured content.

use crate::support::mcp as support;

use axum::{body::Body, http::Request};
use serde_json::json;

#[tokio::test]
async fn set_target_and_search_targets_carry_the_planets_as_the_routes_do() {
    let app = support::app(support::state(), "127.0.0.1");

    // set_target takes a planet's name as the route does.
    let response = support::send(
        &app,
        support::call("set_target", json!({"target":"saturn"})),
    )
    .await;
    assert_eq!(response.status(), 200);
    let rpc = support::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    let result = &rpc["result"];
    assert_ne!(result["isError"], true, "{rpc}");
    assert_eq!(result["structuredContent"]["target"]["id"], "Saturn");
    assert_eq!(result["structuredContent"]["target"]["body"], "saturn");

    // The session reads the planet.
    let session = support::session(&app).await;
    assert_eq!(session["target"]["id"], "Saturn");
    assert_eq!(session["target"]["body"], "saturn");

    // search_targets answers what the route answers, the planets first.
    let response = support::send(&app, support::call("search_targets", json!({"q":"sat"}))).await;
    assert_eq!(response.status(), 200);
    let rpc = support::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    let tool = &rpc["result"]["structuredContent"];
    let response = support::send(
        &app,
        Request::get("/api/targets?q=sat")
            .body(Body::empty())
            .unwrap(),
    )
    .await;
    assert_eq!(response.status(), 200);
    let route = support::body(response).await;
    let ids: Vec<&str> = route
        .as_array()
        .unwrap()
        .iter()
        .map(|target| target["id"].as_str().unwrap())
        .collect();
    assert_eq!(ids, ["Saturn", "NGC 7009"]);
    assert_eq!(tool, &json!({"targets": route}));

    // The Moon is not a target, with the route's words.
    let response = support::send(&app, support::call("set_target", json!({"target":"Moon"}))).await;
    assert_eq!(response.status(), 200);
    let rpc = support::body(response).await;
    assert!(rpc.get("error").is_none(), "{rpc}");
    assert_eq!(rpc["result"]["isError"], true, "{rpc}");
    let content = rpc["result"]["content"].as_array().unwrap();
    assert_eq!(content.len(), 1, "{rpc}");
    assert_eq!(content[0]["type"], "text");
    assert_eq!(content[0]["text"], "unknown target \"Moon\"");

    // The two descriptions are FR-011's words.
    let response = support::send(
        &app,
        support::request(json!({"jsonrpc":"2.0","id":2,"method":"tools/list"})),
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
}

#[test]
fn the_readme_and_the_glossary_say_what_a_planet_target_is() {
    let readme =
        std::fs::read_to_string(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md"))
            .unwrap();
    let api = readme.find("## API").expect("## API");
    let planets = readme.find("## Planets").expect("## Planets");
    let simulated = readme
        .find("## Simulated night and live stream")
        .expect("## Simulated night and live stream");
    assert!(api < planets, "## Planets must come after ## API");
    assert!(
        planets < simulated,
        "## Planets must come before the simulated night"
    );
    // FR-012's six sentences, with their line breaks as the README holds them.
    for sentence in [
        "The seven planets, Mercury to Neptune, are targets by name, in any case",
        "The Moon, the Sun, Pluto, comets and asteroids are not\ntargets.",
        "from Paul Schlyter's orbital elements of date",
        "A push by\nhand that Track follows moves on with the planet from the place followed.",
        "A live stack registers its subs on the stars, so a planet smears across it by its\nown motion",
        "A planet is a target by its name: `set_target` and `set_session` take `Saturn`",
    ] {
        assert!(
            readme.contains(sentence),
            "the README must hold {sentence:?}"
        );
    }

    let glossary = std::fs::read_to_string(
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../GLOSSARY.md"),
    )
    .unwrap();
    let entry = glossary
        .find("**Planet**:\n")
        .expect("the glossary must hold **Planet**:")
        + "**Planet**:\n".len();
    let words = &glossary[entry..];
    assert!(
        words.starts_with(
            "One of the seven planets, Mercury to Neptune, as a target: chosen by its name, \
             with a place the console works out at each moment, since it moves against the \
             stars.\n_Avoid_: solar-system object, body (except in code), wanderer"
        ),
        "the Planet entry must hold FR-013's words"
    );
    assert!(
        glossary.contains(
            "**Target**:\nThe one object the observer has chosen to go to next: a catalog \
             object, a planet or a sky position. Objects the console proposes are suggestions \
             until one is chosen."
        ),
        "the Target entry must hold FR-013's words"
    );
    assert!(
        glossary.contains("For a planet, that place moves on with the planet."),
        "the Followed push entry must end with FR-013's sentence"
    );
    // **Planet** follows **Target** and comes before **Site**.
    let target = glossary.find("**Target**:\n").expect("**Target**");
    let planet = glossary.find("**Planet**:\n").expect("**Planet**");
    let site = glossary.find("**Site**:\n").expect("**Site**");
    assert!(
        target < planet && planet < site,
        "the Planet entry is misplaced"
    );
}
