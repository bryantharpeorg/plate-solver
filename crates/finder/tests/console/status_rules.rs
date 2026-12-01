//! US3-S3. Oracle: the owner-approved words and boundaries in FR-005–007.
//! All state, text, model and short-word comparisons are exact (zero tolerance).

use finder::status::{judge, Facts, FinderFacts, NodeFacts, State};

// These facts gain fields in later stories; keep their defaults independent.
#[allow(clippy::needless_update)]
fn node(paired: bool, connected: bool) -> NodeFacts {
    NodeFacts {
        paired,
        connected,
        ..Default::default()
    }
}

#[test]
fn us3_s3_scope_node_connected_takes_precedence_over_pairing() {
    for (paired, connected, state, words, short) in [
        (
            false,
            false,
            State::Down,
            "Not paired · pair it in Settings",
            Some("not paired"),
        ),
        (
            true,
            false,
            State::Down,
            "Not connected · check that scope-node is running",
            Some("not connected"),
        ),
        (true, true, State::Up, "Connected", None),
        (false, true, State::Up, "Connected", None),
    ] {
        let view = judge(&Facts {
            node: node(paired, connected),
            ..Default::default()
        });
        let row = view.row("scope_node").unwrap();
        assert_eq!(row.state, state);
        assert_eq!(row.words, words);
        assert_eq!(row.short.as_deref(), short);
        assert!(view.row("mount").is_none());
    }
}

// These facts gain fields in later stories; keep their defaults independent.
#[allow(clippy::needless_update)]
#[test]
fn us3_s3_finder_camera_exposure_freshness_and_settings() {
    for (age, exposure, out_of_range, state, words, short) in [
        (Some(0.4), None, 0, State::Up, "Live · 34 stars", None),
        (Some(4.9), None, 0, State::Up, "Live · 34 stars", None),
        (
            Some(0.4),
            None,
            1,
            State::Look,
            "Live · 34 stars · a setting outside its range, sent as automatic",
            Some("setting out of range"),
        ),
        (
            Some(5.0),
            None,
            0,
            State::Down,
            "No frame for 5 s · check its cable",
            Some("no frames"),
        ),
        (Some(9.9), Some(5.0), 0, State::Up, "Live · 34 stars", None),
        (
            Some(10.0),
            Some(5.0),
            0,
            State::Down,
            "No frame for 10 s · check its cable",
            Some("no frames"),
        ),
        (
            Some(754.0),
            Some(1.0),
            0,
            State::Down,
            "No frame for 12 min · check its cable",
            Some("no frames"),
        ),
        (
            Some(11_520.9),
            Some(1.0),
            0,
            State::Down,
            "No frame for 3 h 12 min · check its cable",
            Some("no frames"),
        ),
        (
            None,
            None,
            0,
            State::Down,
            "No frame yet · check its cable",
            Some("no frames"),
        ),
        (
            Some(5.0),
            None,
            1,
            State::Down,
            "No frame for 5 s · check its cable",
            Some("no frames"),
        ),
    ] {
        let facts = Facts {
            node: node(true, true),
            // Keep the other parts healthy so the camera decides the whole status.
            site: true,
            finder_camera: FinderFacts {
                model: Some("ZWO CCD ASI120MM Mini".into()),
                frame_age_s: age,
                exposure_s: exposure,
                stars: Some(34),
                out_of_range,
                ..Default::default()
            },
            ..Default::default()
        };
        let view = judge(&facts);
        let row = view.row("finder_camera").unwrap();
        assert_eq!(row.model.as_deref(), Some("ZWO CCD ASI120MM Mini"));
        assert_eq!(row.state, state);
        assert_eq!(row.words, words);
        assert_eq!(row.short.as_deref(), short);
        assert_eq!(view.state, state);
        assert_eq!(view.groups[1].state, state);
        assert_eq!(view.groups[1].short.as_deref(), short);
        let disconnected = judge(&Facts {
            node: node(true, false),
            finder_camera: facts.finder_camera,
            ..Default::default()
        });
        let row = disconnected.row("finder_camera").unwrap();
        assert_eq!(row.state, State::Down);
        assert_eq!(row.words, "No scope node");
        assert_eq!(row.short.as_deref(), Some("no scope node"));
        assert_eq!(row.model.as_deref(), Some("ZWO CCD ASI120MM Mini"));
    }
}
