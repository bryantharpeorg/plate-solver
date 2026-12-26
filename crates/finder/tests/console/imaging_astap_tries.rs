//! The later tries of the ASTAP adapter (032 FR-003, as amended 2026-12-25): a
//! frame ASTAP finds no solution for is asked about twice more with a smaller
//! field height. Oracles: a stub program that gives each call its own reply and
//! keeps each call's arguments, a worked answer whose height is hand-made, and
//! the numbers of the requirement (0.8 of the height, 1%, one limit).

use crate::support::Scratch;
use finder::imaging::{
    astap::{AstapConfig, AstapSolver},
    solver::{HintSource, ImagingSolver, Region, SolveError, SolveFrame, SolveHint},
};
use std::{
    os::unix::fs::PermissionsExt,
    path::Path,
    time::{Duration, Instant},
};

/// Call N writes its arguments to `args-N` and answers with `reply-N.ini`,
/// `reply-N.stdout` and `code-N`; with `sleep-N` it sleeps instead.
const STUB: &str = r#"#!/bin/sh
dir=$(dirname "$0")
n=$(($(cat "$dir/calls") + 1))
echo "$n" > "$dir/calls"
echo $$ > "$dir/pid"
: > "$dir/args-$n"
base=
while [ $# -gt 0 ]; do
  printf '%s\n' "$1" >> "$dir/args-$n"
  [ "$1" = "-o" ] && base=$2
  shift
done
[ -f "$dir/sleep-$n" ] && exec sleep 30
[ -f "$dir/reply-$n.ini" ] && cp "$dir/reply-$n.ini" "$base.ini"
[ -f "$dir/reply-$n.stdout" ] && cat "$dir/reply-$n.stdout"
exit "$(cat "$dir/code-$n")"
"#;

/// The frame is 64 × 48 mono, so with this scale it is 48 × 36″ = 0.48° high.
const HEIGHT_DEG: f64 = 0.48;
const NONE: &str = "PLTSOLVD=F\n";
const WARNING: &str = "Warning scale was inaccurate! Set FOV=0.48d, scale=36.0\"";

/// A solved `.ini` at RA `ra`, north up, whose pixels are `scale` × 36″.
fn solved(ra: f64, scale: f64) -> String {
    let cd = 0.01 * scale;
    format!(
        "PLTSOLVD=T\nCRPIX1=32.5\nCRPIX2=24.5\nCRVAL1={ra}\nCRVAL2=20\n\
         CD1_1=-{cd}\nCD1_2=0\nCD2_1=0\nCD2_2={cd}\nWARNING={WARNING}\n"
    )
}

/// The stub adapter whose calls answer, in turn, with these exit codes and
/// `.ini` files.
fn stub(scratch: &Path, replies: &[(&str, Option<String>)]) -> AstapSolver {
    let program = scratch.join("stub");
    std::fs::write(&program, STUB).unwrap();
    std::fs::set_permissions(&program, std::fs::Permissions::from_mode(0o700)).unwrap();
    std::fs::write(scratch.join("calls"), "0").unwrap();
    for (n, (code, ini)) in (1..).zip(replies) {
        std::fs::write(scratch.join(format!("code-{n}")), code).unwrap();
        std::fs::write(
            scratch.join(format!("reply-{n}.stdout")),
            format!("call {n}\n"),
        )
        .unwrap();
        if let Some(ini) = ini {
            std::fs::write(scratch.join(format!("reply-{n}.ini")), ini).unwrap();
        }
    }
    AstapSolver::new(AstapConfig {
        program,
        database_name: "d50".to_string(),
        database_dir: Some("/opt/astap".into()),
        work_dir: scratch.join("work"),
    })
}

/// A 16-bit mono FITS file of 64 × 48 equal samples, and its `SolveFrame`.
fn frame(scratch: &Path) -> SolveFrame {
    let mut bytes = Vec::new();
    for (keyword, value) in [
        ("SIMPLE", "T"),
        ("BITPIX", "16"),
        ("NAXIS", "2"),
        ("NAXIS1", "64"),
        ("NAXIS2", "48"),
        ("BZERO", "32768"),
        ("BSCALE", "1"),
    ] {
        bytes.extend(format!("{:<80}", format!("{keyword:<8}= {value:>20}")).into_bytes());
    }
    bytes.extend(format!("{:<80}", "END").into_bytes());
    bytes.resize(2880, b' ');
    bytes.resize(2880 + (64_usize * 48 * 2).next_multiple_of(2880), 0);
    std::fs::write(scratch.join("frame.fits"), bytes).unwrap();
    SolveFrame {
        path: scratch.join("frame.fits"),
        width: 64,
        height: 48,
        bits: 16,
        bayer: None,
        binning: 1,
        roi: Region {
            x: 0,
            y: 0,
            width: 64,
            height: 48,
        },
        start: 0.0,
        exposure_s: 1.0,
    }
}

/// A hint at RA 10°, Dec 20°, with the frame's own field height.
fn hint() -> SolveHint {
    SolveHint {
        source: HintSource::Pointing,
        position: Some((10.0, 20.0)),
        radius_deg: 0.9,
        fov_deg: Some(HEIGHT_DEG),
    }
}

fn calls(scratch: &Path) -> usize {
    let text = std::fs::read_to_string(scratch.join("calls")).unwrap();
    text.trim().parse().unwrap()
}

/// Call N's `-fov` and `-z`, and all its other arguments.
fn args(scratch: &Path, n: usize) -> (String, String, Vec<String>) {
    let text = std::fs::read_to_string(scratch.join(format!("args-{n}"))).unwrap();
    let mut args: Vec<String> = text.lines().map(str::to_string).collect();
    let mut take = |key: &str| {
        let at = args.iter().position(|arg| arg == key).unwrap();
        args.drain(at..at + 2).nth(1).unwrap()
    };
    (take("-fov"), take("-z"), args)
}

fn no_solution() -> SolveError {
    SolveError::NotSolved {
        detail: Some("No solution found!".to_string()),
    }
}

fn assert_work_empty(scratch: &Path) {
    assert_eq!(std::fs::read_dir(scratch.join("work")).unwrap().count(), 0);
}

/// A frame that solves as asked is asked about once, and keeps its warning.
#[tokio::test]
async fn a_frame_that_solves_is_asked_about_once() {
    let scratch = Scratch::new("astap-tries-once");
    let solver = stub(&scratch.0, &[("0", Some(solved(10.0, 1.0)))]);
    let solve = solver.solve(frame(&scratch.0), hint()).await.unwrap();
    assert_eq!(solve.warning.as_deref(), Some(WARNING));
    assert_eq!(calls(&scratch.0), 1);
}

/// No solution, then one with 0.8 of the height and ASTAP's own 2 × 2 averaging:
/// that one is the answer, without the warning that its height was wrong, and
/// nothing is left behind.
#[tokio::test]
async fn the_second_try_answers() {
    let scratch = Scratch::new("astap-tries-second");
    let solver = stub(
        &scratch.0,
        &[("1", Some(NONE.into())), ("0", Some(solved(10.1, 1.0)))],
    );
    let solve = solver.solve(frame(&scratch.0), hint()).await.unwrap();
    assert!((solve.ra_deg - 10.1).abs() < 1e-9);
    assert!((solve.arcsec_per_px - 36.0).abs() < 1e-9);
    assert_eq!((solve.width, solve.height), (64, 48));
    assert_eq!(solve.warning, None);
    assert_eq!(calls(&scratch.0), 2);
    let (first, second) = (args(&scratch.0, 1), args(&scratch.0, 2));
    assert_eq!((first.0.as_str(), first.1.as_str()), ("0.4800", "1"));
    assert_eq!((second.0.as_str(), second.1.as_str()), ("0.3840", "2"));
    assert_eq!(first.2, second.2, "every other argument is the same");
    assert!(!scratch.0.join("frame.solve.log").exists());
    assert_work_empty(&scratch.0);
}

/// The third try is the second without the averaging.
#[tokio::test]
async fn the_third_try_answers() {
    let scratch = Scratch::new("astap-tries-third");
    let solver = stub(
        &scratch.0,
        &[
            ("1", Some(NONE.into())),
            ("1", Some(NONE.into())),
            ("0", Some(solved(10.2, 1.0))),
        ],
    );
    let solve = solver.solve(frame(&scratch.0), hint()).await.unwrap();
    assert!((solve.ra_deg - 10.2).abs() < 1e-9);
    assert_eq!(calls(&scratch.0), 3);
    let third = args(&scratch.0, 3);
    assert_eq!((third.0.as_str(), third.1.as_str()), ("0.3840", "1"));
    assert_eq!(third.2, args(&scratch.0, 1).2);
}

/// An answer whose own field height is more than 1% from the hint's is a wrong
/// one and does not count, either way; within 1% it does.
#[tokio::test]
async fn a_later_answer_of_another_height_does_not_count() {
    for scale in [0.954, 0.989, 1.011] {
        let scratch = Scratch::new("astap-tries-height");
        let solver = stub(
            &scratch.0,
            &[
                ("1", Some(NONE.into())),
                ("0", Some(solved(10.1, scale))),
                ("0", Some(solved(10.2, 1.009))),
            ],
        );
        let solve = solver.solve(frame(&scratch.0), hint()).await.unwrap();
        assert!((solve.ra_deg - 10.2).abs() < 1e-9, "scale {scale}");
        assert_eq!(calls(&scratch.0), 3);
    }
}

/// The height is the frame's own, not the prepared copy's: with a Bayer pattern
/// the copy is 32 × 24, and an `.ini` of twice the pixel size is the same field.
#[tokio::test]
async fn a_colour_frames_height_is_the_frames_own() {
    let scratch = Scratch::new("astap-tries-bayer");
    let solver = stub(
        &scratch.0,
        &[
            ("1", Some(NONE.into())),
            ("0", Some(solved(10.1, 1.0))),
            ("0", Some(solved(10.2, 2.0))),
        ],
    );
    let frame = SolveFrame {
        bayer: Some("RGGB".to_string()),
        ..frame(&scratch.0)
    };
    let solve = solver.solve(frame, hint()).await.unwrap();
    assert!((solve.arcsec_per_px - 36.0).abs() < 1e-9);
    assert_eq!((solve.width, solve.height), (64, 48));
    assert_eq!(calls(&scratch.0), 3);
}

/// With no answer in three tries the error is the first try's, and the log holds
/// all three, the later ones under the height and averaging they were given.
#[tokio::test]
async fn three_misses_answer_the_first_and_log_all() {
    let scratch = Scratch::new("astap-tries-none");
    let solver = stub(
        &scratch.0,
        &[
            ("1", Some("PLTSOLVD=F\nERROR=First.\n".into())),
            ("0", Some(solved(10.1, 0.954))),
            ("1", None),
        ],
    );
    let error = solver.solve(frame(&scratch.0), hint()).await.unwrap_err();
    assert_eq!(
        error,
        SolveError::NotSolved {
            detail: Some("First.".to_string())
        }
    );
    assert_eq!(calls(&scratch.0), 3);
    let wrong = solved(10.1, 0.954);
    assert_eq!(
        std::fs::read_to_string(scratch.0.join("frame.solve.log")).unwrap(),
        format!(
            "standard output:\ncall 1\nerror output:\n(none)\nframe.ini:\nPLTSOLVD=F\nERROR=First.\n\
             again with -fov 0.3840 -z 2:\n\
             standard output:\ncall 2\nerror output:\n(none)\nframe.ini:\n{wrong}\
             again with -fov 0.3840 -z 1:\n\
             standard output:\ncall 3\nerror output:\n(none)\nframe.ini:\n(none)\n"
        )
    );
    assert_work_empty(&scratch.0);
}

/// Whatever else a later try ends with, the first try's error stands: too few
/// stars, a crash, or an exit of 0 that wrote no answer of its own.
#[tokio::test]
async fn a_later_failure_of_another_kind_changes_nothing() {
    let scratch = Scratch::new("astap-tries-other");
    let solver = stub(
        &scratch.0,
        &[
            ("1", Some(NONE.into())),
            ("1", Some("PLTSOLVD=F\nERROR=Not enough stars.\n".into())),
            ("0", None),
        ],
    );
    let error = solver.solve(frame(&scratch.0), hint()).await.unwrap_err();
    assert_eq!(error, no_solution());
    assert_eq!(calls(&scratch.0), 3);
    let scratch = Scratch::new("astap-tries-crash");
    let solver = stub(
        &scratch.0,
        &[("1", Some(NONE.into())), ("34", None), ("33", None)],
    );
    let error = solver.solve(frame(&scratch.0), hint()).await.unwrap_err();
    assert_eq!(error, no_solution());
    assert_eq!(calls(&scratch.0), 3);
}

/// Only a miss is asked about again, and only with a place and a height to give:
/// every other failure, and a hint without one of them, ends after one call.
#[tokio::test]
async fn only_a_miss_with_a_place_and_a_height_is_asked_again() {
    for (code, ini) in [
        ("1", Some("PLTSOLVD=F\nERROR=Not enough stars.\n")),
        ("1", Some("PLTSOLVD=F\nERROR=No star database found.\n")),
        ("2", None),
        ("16", None),
        ("33", None),
        ("34", None),
        ("0", None),
    ] {
        let scratch = Scratch::new("astap-tries-kinds");
        let solver = stub(&scratch.0, &[(code, ini.map(str::to_string))]);
        let error = solver.solve(frame(&scratch.0), hint()).await.unwrap_err();
        assert_ne!(error, no_solution(), "code {code}");
        assert_eq!(calls(&scratch.0), 1, "code {code}");
    }
    let no_height = SolveHint {
        fov_deg: None,
        ..hint()
    };
    let no_place = SolveHint {
        fov_deg: Some(HEIGHT_DEG),
        ..SolveHint::whole_sky()
    };
    for hint in [no_height, no_place] {
        let scratch = Scratch::new("astap-tries-hints");
        let solver = stub(&scratch.0, &[("1", Some(NONE.into()))]);
        let error = solver.solve(frame(&scratch.0), hint).await.unwrap_err();
        assert_eq!(error, no_solution());
        assert_eq!(calls(&scratch.0), 1);
    }
}

/// The three tries share one limit: a second that hangs is stopped at it, there
/// is no third, and the answer is the first try's.
#[tokio::test]
async fn the_tries_share_one_limit() {
    assert!(Path::new("/proc/self").exists(), "/proc is mounted");
    let scratch = Scratch::new("astap-tries-limit");
    let limit = Duration::from_secs(4);
    let solver = stub(&scratch.0, &[("1", Some(NONE.into()))]).with_limits(limit, limit, limit);
    std::fs::write(scratch.0.join("sleep-2"), "").unwrap();
    let frame = frame(&scratch.0);
    let started = Instant::now();
    let error = solver.solve(frame, hint()).await.unwrap_err();
    let took = started.elapsed();
    assert_eq!(error, no_solution());
    assert!(took >= Duration::from_millis(3900), "took {took:?}");
    assert!(took < Duration::from_secs(15), "took {took:?}");
    assert_eq!(calls(&scratch.0), 2);
    let pid = std::fs::read_to_string(scratch.0.join("pid")).unwrap();
    assert!(!Path::new(&format!("/proc/{}", pid.trim())).exists());
    assert_work_empty(&scratch.0);
}
