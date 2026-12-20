//! 092 US7: the imaging plan's module denies undocumented public items, and
//! the lint stays that module's alone. The committed sources are the oracles;
//! the lint gate's clippy and `cargo doc -p finder --no-deps` do the rest.

use std::{fs, path::PathBuf};

fn finder_file(relative: &str) -> String {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(relative);
    fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

/// 1-based number of the first line that is exactly `wanted` once trimmed.
fn first_line_of(source: &str, wanted: &str) -> Option<usize> {
    source
        .lines()
        .position(|line| line.trim() == wanted)
        .map(|index| index + 1)
}

/// 1-based number of the first line that starts a public module.
fn first_pub_mod(source: &str) -> Option<usize> {
    source
        .lines()
        .position(|line| line.trim_start().starts_with("pub mod "))
        .map(|index| index + 1)
}

#[test]
fn plan_module_denies_missing_docs_before_its_first_pub_mod() {
    let source = finder_file("src/imaging/plan.rs");
    let deny = first_line_of(&source, "#![deny(missing_docs)]")
        .expect("plan.rs holds the line #![deny(missing_docs)]");
    let first_mod = first_pub_mod(&source).expect("plan.rs declares a pub mod");
    assert!(
        deny < first_mod,
        "#![deny(missing_docs)] (line {deny}) comes before the first pub mod (line {first_mod})"
    );
    // An inner attribute is only valid among the module's `//!` lines, so
    // nothing but doc lines, blank lines and other inner attributes may sit
    // above it.
    for (index, line) in source.lines().take(deny - 1).enumerate() {
        let line = line.trim();
        assert!(
            line.is_empty() || line.starts_with("//!") || line.starts_with("#!["),
            "line {}: {line:?} sits above the lint, where only inner docs belong",
            index + 1
        );
    }
}

#[test]
fn the_lint_is_the_plan_modules_alone() {
    for relative in ["src/lib.rs", "Cargo.toml"] {
        let source = finder_file(relative);
        assert!(
            !source.contains("missing_docs"),
            "{relative} holds no missing_docs: the lint is the plan module's alone"
        );
    }
}
