//! US6-S2 (096): the committed pages say that an imaging run goes back to its target by
//! itself after a push by hand. Words are exact, line breaks apart.

use std::{fs, path::Path};

/// A committed page, its line breaks read as spaces.
fn page(relative: &str) -> String {
    fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join(relative))
        .unwrap_or_else(|error| panic!("{relative} must be readable: {error}"))
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn says(relative: &str, sentences: &[&str]) {
    let text = page(relative);
    for sentence in sentences {
        assert!(text.contains(sentence), "{relative} lacks {sentence:?}");
    }
}

#[test]
fn the_safety_page_says_when_the_telescope_moves_by_itself() {
    says(
        "../../docs/safety-and-security.md",
        &[
            "During an imaging run the telescope goes back to its target by itself after a push by hand, once it has been still for 1 minute. Stop the run before you move it by hand, or work at it.",
            // The plan's ending on a push stays, now of a push the run is not back from.
            "A push by hand also ends the plan with nothing moved when the run is not back from it",
        ],
    );
}

#[test]
fn the_architecture_page_says_a_followed_push_ends_when_a_run_goes_back() {
    says(
        "../../docs/architecture.md",
        &[
            "A followed push also ends when an imaging run goes back: the run returns to its target by itself once the telescope has been still for 1 minute.",
            "Stop, or a push by hand that the run is not back from, ends the plan with nothing moved.",
        ],
    );
}

#[test]
fn the_glossary_says_a_followed_push_ends_when_a_run_goes_back() {
    says(
        "../../GLOSSARY.md",
        &["**Followed push**: A push by hand of more than the push threshold while Track is on, after which Track holds the place the telescope was left at until the observer turns Track on for the target again, or an imaging run goes back to its target by itself once the telescope has been still for 1 minute. For a planet, that place moves on with the planet."],
    );
}
