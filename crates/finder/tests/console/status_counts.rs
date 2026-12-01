//! US4-S1/S2. Oracle: FR-008's exact rows, groups, counts and whole-second
//! durations; all comparisons have zero tolerance. The route uses paused time.

use finder::{
    samples::Samples,
    status::{judge, Facts, FinderFacts, McpFacts, NodeFacts, State},
    AppState,
};
use serde_json::{json, Value};

use crate::support::live;

// Node facts grow in later stories; keep their defaults independent.
#[allow(clippy::needless_update)]
fn node() -> NodeFacts {
    NodeFacts {
        paired: true,
        connected: true,
        ..Default::default()
    }
}

#[tokio::test(start_paused = true)]
async fn us4_s1_bare_console_counts_and_exact_status() {
    let app = finder::router(AppState::shared(live::DB.clone(), Samples::default()));
    let (code, body) = live::request(&app, "GET", "/api/status", Value::Null).await;
    assert_eq!(code, 200);
    assert_eq!(
        body["status"],
        json!({
            "state": "down", "summary": "2 up · 1 to look at · 2 down",
            "up": 2, "look": 1, "down": 2,
            "groups": [
                {"name": "Scope node", "state": "down", "short": "not paired",
                    "rows": [{"key": "scope_node", "name": "Scope node", "state": "down",
                        "words": "Not paired · pair it in Settings", "short": "not paired"}]},
                {"name": "Finder camera", "state": "down", "short": "no scope node",
                    "rows": [{"key": "finder_camera", "name": "Finder camera", "state": "down",
                        "words": "No scope node", "short": "no scope node"}]},
                {"name": "MCP", "state": "up",
                    "rows": [{"key": "mcp", "name": "MCP", "state": "up",
                        "words": "On · no call yet"}]},
                {"name": "Console", "state": "look", "short": "site not set",
                    "rows": [
                        {"key": "site", "name": "Site", "state": "look",
                            "words": "Not set · set it on Start", "short": "site not set"},
                        {"key": "console", "name": "Console", "state": "up",
                            "words": format!("Up 0 s · version {}", env!("CARGO_PKG_VERSION"))}
                    ]}
            ]
        })
    );
}

#[test]
fn us4_s2_site_mcp_and_console_words() {
    for (site, state, words, short) in [
        (
            false,
            State::Look,
            "Not set · set it on Start",
            Some("site not set"),
        ),
        (true, State::Up, "Set", None),
    ] {
        let view = judge(&Facts {
            node: node(),
            site,
            console_uptime_s: 720.0,
            build: "kit c46e735d".into(),
            ..Default::default()
        });
        let row = view.row("site").unwrap();
        assert_eq!(
            (row.state, row.words.as_str(), row.short.as_deref()),
            (state, words, short)
        );
        let row = view.row("console").unwrap();
        assert_eq!(row.state, State::Up);
        assert_eq!(row.words, "Up 12 min · kit c46e735d");
        assert!(row.short.is_none());
    }

    for (enabled, last_call_s, last_refusal_s, state, words, short) in [
        (false, None, None, State::Up, "Off", None),
        (false, Some(3.0), Some(1.0), State::Up, "Off", None),
        (true, None, None, State::Up, "On · no call yet", None),
        (
            true,
            Some(40.9),
            None,
            State::Up,
            "On · last call 40 s ago",
            None,
        ),
        (
            true,
            Some(11_520.0),
            None,
            State::Up,
            "On · last call 3 h 12 min ago",
            None,
        ),
        (
            true,
            Some(40.9),
            Some(3.0),
            State::Look,
            "On · refused a request 3 s ago",
            Some("refused"),
        ),
        (
            true,
            Some(2.0),
            Some(40.0),
            State::Up,
            "On · last call 2 s ago",
            None,
        ),
        (
            true,
            None,
            Some(75.0),
            State::Look,
            "On · refused a request 1 min ago",
            Some("refused"),
        ),
        (
            true,
            Some(3.0),
            Some(3.0),
            State::Up,
            "On · last call 3 s ago",
            None,
        ),
    ] {
        let view = judge(&Facts {
            node: node(),
            mcp: McpFacts {
                enabled,
                last_call_s,
                last_refusal_s,
            },
            ..Default::default()
        });
        let row = view.row("mcp").unwrap();
        assert_eq!(
            (row.state, row.words.as_str(), row.short.as_deref()),
            (state, words, short)
        );
    }
}

#[test]
fn us4_s2_counts_are_of_rows_and_groups_keep_their_order() {
    let mut facts = Facts {
        node: node(),
        site: true,
        mcp: McpFacts {
            enabled: true,
            ..Default::default()
        },
        ..Default::default()
    };
    let view = judge(&facts);
    assert_eq!(view.state, State::Down);
    assert_eq!((view.up, view.look, view.down), (4, 0, 1));
    assert_eq!(view.summary, "4 up · nothing to look at · 1 down");

    facts.finder_camera = FinderFacts {
        frame_age_s: Some(0.1),
        ..Default::default()
    };
    facts.site = false;
    let view = judge(&facts);
    assert_eq!(view.state, State::Look);
    assert_eq!((view.up, view.look, view.down), (4, 1, 0));
    assert_eq!(view.summary, "4 up · 1 to look at · nothing down");
    assert_eq!(
        view.groups
            .iter()
            .map(|group| (group.name, group.state, group.short.as_deref()))
            .collect::<Vec<_>>(),
        vec![
            ("Scope node", State::Up, None),
            ("Finder camera", State::Up, None),
            ("MCP", State::Up, None),
            ("Console", State::Look, Some("site not set")),
        ]
    );
    assert!(view.row("mount").is_none());

    facts.site = true;
    let view = judge(&facts);
    assert_eq!(view.state, State::Up);
    assert_eq!((view.up, view.look, view.down), (5, 0, 0));
    assert_eq!(view.summary, "5 up · nothing to look at · nothing down");
}
