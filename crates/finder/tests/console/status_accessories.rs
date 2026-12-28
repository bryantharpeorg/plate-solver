//! US6 of 099: the accessories' group on Status, and the README. Oracle: the words of
//! US6-S9 and US6-S11 in the spec, letter for letter. The rig, its times and its way to
//! each problem are those of `accessory_problems`.
use crate::accessory_problems::{no_current, off, only, seconds, Rig, PROBLEMS};
use serde_json::{json, Value};
use std::collections::BTreeMap;

const MODEL: &str = "Pegasus Pocket Powerbox Micro";
const SILENT: &str = "Plugged in, but not answering · when no photograph runs, try it again, or pull its USB cable out and put it back";

/// The group right before MCP, when that is the accessories'.
async fn group(rig: &Rig) -> Option<Value> {
    let status = rig.get("/api/status").await["status"].clone();
    let groups = status["groups"].as_array().unwrap();
    let at = |name| groups.iter().position(|group| group["name"] == name);
    let mcp = at("MCP").expect("MCP always has a group");
    let found = at("Accessories")?;
    assert_eq!(found + 1, mcp, "{status}");
    assert_eq!(groups[found - 1]["name"], "Imaging camera", "{status}");
    Some(groups[found].clone())
}
/// One row, up, with these words.
async fn up(rig: &Rig, words: &str) {
    let row = json!({"key": "dew_heaters", "name": "Dew heaters", "model": MODEL,
        "state": "up", "words": words});
    let expected = json!({"name": "Accessories", "state": "up", "rows": [row]});
    assert_eq!(group(rig).await, Some(expected));
}
/// One row, worth a look, with these words and this short one.
async fn look(rig: &Rig, words: &str, short: &str) {
    let row = json!({"key": "dew_heaters", "name": "Dew heaters", "model": MODEL,
        "state": "look", "words": words, "short": short});
    let expected = json!({"name": "Accessories", "state": "look", "short": short, "rows": [row]});
    assert_eq!(group(rig).await, Some(expected));
}

#[tokio::test(start_paused = true)]
async fn us6_s9_the_row_of_a_box_without_a_problem() {
    let rig = Rig::without_frames().await;
    assert_eq!(group(&rig).await, None);
    let busy = rig.imaging.lease("the test").unwrap();
    rig.dew.plug_in();
    rig.within(10, "waiting", Value::Null).await;
    let waits = "Plugged in · it is read once the telescope rests and no imaging plan is on";
    up(&rig, waits).await;
    drop(busy);
    rig.within(20, "ready", Value::Null).await;
    up(&rig, "Automatic · air 4.0 °C, dew forms at 2.2 °C").await;
    rig.dew.set_by_hand(60.0, 60.0);
    seconds(10).await;
    up(&rig, "By hand · air 4.0 °C, dew forms at 2.2 °C").await;
    rig.dew.pull_air_sensor();
    seconds(10).await;
    up(&rig, "By hand").await;
    rig.cut().await;
    rig.within(0, "no_link", Value::Null).await;
    assert_eq!(group(&rig).await, None);

    let rig = Rig::without_frames().await;
    rig.read().await;
    rig.dew.pull_air_sensor();
    seconds(10).await;
    up(&rig, "Automatic").await;

    // Not plugged in, and never read.
    let rig = Rig::without_frames().await;
    rig.dew.never_answer(true);
    rig.dew.plug_in();
    rig.within(20, "starting", Value::Null).await;
    up(&rig, "Plugged in").await;
    seconds(60).await;
    rig.dew.unplug();
    rig.within(10, "not_plugged_in", Value::Null).await;
    assert_eq!(group(&rig).await, None);
}

#[tokio::test(start_paused = true)]
async fn us6_s9_each_problem_in_its_words() {
    let table = [
        (
            "gone",
            "Not answering · check its 12 V and its USB cable",
            "not answering",
        ),
        ("no_answer", SILENT, "not answering"),
        (
            "held",
            "Plugged in · it is not connected by itself any more, try it again when no photograph is due",
            "not connected",
        ),
        (
            "vanished",
            "Went away while it was being connected · check its cables, and if it stays away, restart the scope node's computer",
            "went away",
        ),
        (
            "no_driver",
            "The scope node has no program for it · install indi-bin there",
            "no driver",
        ),
        (
            "no_air",
            "No air sensor · check its plug",
            "no air sensor",
        ),
        (
            "no_current",
            "Heater A gets no current · check its plug",
            "no current",
        ),
        (
            "off",
            "Heater B is off, and dew is likely · give it heat, or set the heat to automatic",
            "heater off, dew likely",
        ),
    ];
    assert_eq!(table.len(), PROBLEMS.len());
    for (kind, words, short) in table {
        let rig = Rig::without_frames().await;
        rig.bring(kind).await;
        look(&rig, words, short).await;
    }

    // Silent with its cable in, and both heaters at once.
    let rig = Rig::reading().await;
    rig.dew.set_by_hand(0.0, 0.0);
    rig.within(10, "ready", off(&["A", "B"])).await;
    let words = "Heater A and heater B are off, and dew is likely · set the heat to automatic";
    look(&rig, words, "heater off, dew likely").await;
    rig.dew.set_by_hand(60.0, 60.0);
    rig.dew.pull("A");
    rig.dew.pull("B");
    rig.within(75, "ready", no_current(&["A", "B"])).await;
    let words = "Heater A and heater B get no current · check their plugs";
    look(&rig, words, "no current").await;
    rig.dew.set_answering(false);
    rig.within(10, "not_answering", only("gone")).await;
    look(&rig, SILENT, "not answering").await;
}

/// The state of every row but the accessories', by its key.
async fn others(rig: &Rig) -> BTreeMap<String, Value> {
    let status = rig.get("/api/status").await["status"].clone();
    let groups = status["groups"].as_array().unwrap().iter();
    let rows = groups
        .filter(|group| group["name"] != "Accessories")
        .flat_map(|group| group["rows"].as_array().unwrap());
    let states = rows.map(|row| (row["key"].as_str().unwrap().into(), row["state"].clone()));
    states.collect()
}

#[tokio::test(start_paused = true)]
async fn us6_s10_a_night_starts_without_it() {
    for kind in PROBLEMS {
        let rig = Rig::new().await;
        let kind_of_session = json!({"kind": "imaging"});
        rig.ask("PUT", "/api/setup/kind", kind_of_session).await;
        let before = others(&rig).await;
        for part in ["mount", "finder_camera", "star_database", "imaging_camera"] {
            assert_eq!(before[part], "up", "{part} without a box");
        }
        let equipment = || async {
            let setup = rig.get("/api/setup").await["setup"].clone();
            let step = setup["steps"][0].clone();
            assert_eq!(step["id"], "equipment");
            step
        };
        let step = equipment().await;
        assert_eq!(step["state"], "done", "{step}");
        rig.bring(kind).await;
        assert!(group(&rig).await.is_some(), "{kind}");
        assert_eq!(equipment().await, step, "{kind}");
        assert_eq!(others(&rig).await, before, "{kind}");
    }
}

#[test]
fn us6_s11_the_readme_says_what_they_mean() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("README.md");
    let readme = std::fs::read_to_string(path).unwrap();
    let section = |name: &str| {
        let (_, text) = readme.split_once(&format!("\n## {name}\n")).unwrap();
        text.split_once("\n## ").unwrap().0
    };
    let status = section("Status");
    let line = "| Accessory | not answering, without its driver or its air sensor, a dew heater without current, or one that is off when dew is likely | never |";
    let solver = "| Imaging solver | ";
    let (before, _) = status.split_once(line).expect("the accessory's line");
    assert!(before.lines().last().unwrap().starts_with(solver));
    let accessories = section("Accessories").replace('\n', " ");
    for (text, words) in [
        (
            status.replace('\n', " "),
            "the imaging camera, the accessories, MCP, and the console",
        ),
        (
            status.replace('\n', " "),
            "An accessory has no row while the scope node is not connected, and is never `down`.",
        ),
        (accessories.clone(), "5 °C or less above the dew point"),
        (accessories.clone(), "more than 6 °C above it"),
        (accessories.clone(), "at 45 % or more"),
        (accessories.clone(), "for a minute"),
        (accessories.clone(), "under 45 % for ten minutes"),
        (accessories.clone(), "less than 8 hours ago"),
    ] {
        assert!(text.contains(words), "missing {words:?}");
    }
    for kind in PROBLEMS {
        let row = format!("| `{kind}` | ");
        assert!(accessories.contains(&row), "missing {row:?}");
    }
}
