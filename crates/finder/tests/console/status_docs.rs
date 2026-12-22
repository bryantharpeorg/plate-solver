//! US9-S1 and US9-S2 use 071's plan, Interfaces, as their wording oracle.
//! Sections, lines and table rows are exact; no numerical tolerance applies.
//! MCP tool counts are deliberately not read.

use std::{fs, path::Path};

fn read(path: &str) -> String {
    fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join(path))
        .unwrap_or_else(|error| panic!("cannot read committed {path}: {error}"))
}

fn section<'a>(text: &'a str, heading: &str) -> &'a str {
    let (_, body) = text
        .split_once(&format!("{heading}\n"))
        .unwrap_or_else(|| panic!("missing heading {heading}"));
    body.split_once("\n## ").map_or(body, |(body, _)| body)
}

fn contains_all(text: &str, expected: &[&str]) {
    for words in expected {
        assert!(text.contains(words), "missing {words:?}");
    }
}

#[test]
fn readmes_and_glossary_say_what_the_status_reads() {
    let finder = read("README.md");
    let status = section(&finder, "## Status");
    assert!(finder.find("## Status").unwrap() < finder.find("## Night mode").unwrap());
    contains_all(
        status,
        &[
            "`GET /api/status`, and the MCP tool `get_status`, read every part of the rig at\n",
            "One rule decides every row:",
            "| Row | Look | Down |",
            "| Power | a low voltage, a capped speed, throttling or the soft temperature limit now, or since the computer started unless seen at boot | never |",
            "| Power source | on battery | never |",
            "| Storage | under an hour of the imaging camera's frames at the exposure in force | no room for one frame |",
            "| Clock | the scope node's clock not synchronised | never |",
            "| INDI server | a named device not answering | the server not answering |",
            "| Mount | reset since the scope node started | not answering |",
            "| Finder camera | a setting outside its range | no star frame for its exposure and 5 s |",
            "| Star database | no solve for 30 s, or a field outside 5 % of the database in use's range | never |",
            "| Imaging camera | its cooler on, and its reading no nearer for 3 minutes while more than 3 °C above the set point, or that far below it with the cooler drawing power | not answering |",
            "| Imaging solver | none set up | its program or its database not found |",
            "| MCP | its latest request refused | never |",
            "| This device | a round trip of 500 ms or more | never |",
            "| Site | not set | never |",
            "`round_trip_ms`, the round trip of its previous read, and `device_time`, its own\n",
            "No row names a network, an address or a\nhost, and a camera's error text is never repeated.",
        ],
    );
    assert_eq!(
        status.lines().filter(|line| line.starts_with("| ")).count(),
        14
    );

    let api = section(&finder, "## API");
    let status_route = "| `GET /api/status` | `{\"status\": ...}`: every part of the rig at once";
    assert!(api.lines().any(|line| line.starts_with(status_route)));
    assert!(api.find(status_route).unwrap() < api.find("| `GET /api/imaging` |").unwrap());
    let mcp = section(&finder, "## MCP clients");
    contains_all(
        mcp,
        &[
            "The imaging camera has sixteen tools of its own",
            "The status has one tool:\n\n- `get_status` takes no arguments and reads `{\"status\": ...}`, as\n",
        ],
    );
    assert!(
        mcp.find("The status has one tool:").unwrap()
            < mcp.find("A planet is a target by its name").unwrap()
    );

    let node = read("../scope-node/README.md");
    let health = section(&node, "## The health service");
    contains_all(
        health,
        &[
            "`vcgencmd get_throttled`",
            "`/sys/class/thermal/thermal_zone0/temp`",
            "`timedatectl show --property=NTPSynchronized --value`",
            "`pinctrl get 6`",
            "`i2cget -y 1 0x36 0x04 w`",
            "`vcgencmd`\nand `pinctrl` are the Raspberry Pi's utilities (BSD-3-Clause)",
            "`timedatectl` is\nsystemd's (LGPL-2.1-or-later)",
            "`i2cget` is i2c-tools' (GPL-2.0-or-later)",
            "A node built before 071 answers `UNIMPLEMENTED`",
        ],
    );
    assert!(
        node.ends_with(health),
        "the health service closes the README"
    );

    let glossary = read("../../GLOSSARY.md");
    contains_all(
        &glossary,
        &[
            "**Status**:\nEvery part of the rig read at once, each a row with its state, up, look or down",
            "**Node health**:\nWhat the scope node reads of the computer it runs on, through the scope link's health service",
        ],
    );
    let solving = glossary.find("### Solving").unwrap();
    assert!(glossary.find("**Status**:").unwrap() < solving);
    assert!(glossary.find("**Node health**:").unwrap() < solving);
}

#[test]
fn public_console_guide_lists_get_status() {
    let guide = read("../../docs/guide/console.md");
    assert!(
        guide
            .lines()
            .any(|line| line.starts_with("| ") && line.contains("`get_status`")),
        "the public tool table must list get_status"
    );
}
