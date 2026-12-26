//! The ASTAP solver adapter (032): runs ASTAP's command-line program on a
//! prepared copy of the frame in a work folder, reads the `.ini` it leaves and
//! maps its exit codes. ASTAP itself is never built or linked here.

use std::{
    fs::File,
    path::Path,
    process::{Command, Stdio},
    sync::atomic::{AtomicU64, Ordering},
    thread,
    time::{Duration, Instant},
};

use super::{
    fits::{decode, encode, FitsImage},
    solver::{
        Answer, ImagingSolve, Prepared, Region, SolveError, SolveFrame, SolveHint, SolverCheck,
        StarMeasure,
    },
};

/// For a solve whose hint has a place.
pub const SOLVE_LIMIT: Duration = Duration::from_secs(120);
/// For a solve whose hint has none: a search of the whole sky.
pub const WHOLE_SKY_LIMIT: Duration = Duration::from_secs(600);
pub const MEASURE_LIMIT: Duration = Duration::from_secs(30);
/// The signal-to-noise floor given to `-analyse`: the figure of the example on
/// ASTAP's own page (spec owner decision 24).
pub const ANALYSE_SNR: u32 = 30;
/// A prepared copy is halved while it has more rows than this.
pub const MAX_ROWS: u32 = 2500;
/// The later tries at a frame ASTAP found no solution for: the part of the
/// hint's field height each is given, and its `-z`, by which ASTAP averages the
/// copy itself. ASTAP reads only as many catalogue stars as the photo's own star
/// count suggests, so a photo of a dusty field, with some 36 stars, is compared
/// with too few of them. Told a smaller height, it reads the same number from a
/// smaller piece of sky, and so reaches the fainter ones the photo shows.
pub const LATER_TRIES: [(f64, u32); 2] = [(0.8, 2), (0.8, 1)];
/// A later try's answer counts when its own field height is within this part of
/// the hint's: as near as a stack asks of two subs (`stack::AREA_TOLERANCE`, 2%
/// of the area). The right answers measured were within 0.7%, the wrong ones
/// about 4% off.
pub const SAME_HEIGHT: f64 = 0.01;

/// The ASTAP program and where its answers land.
#[derive(Debug, Clone)]
pub struct AstapConfig {
    pub program: std::path::PathBuf,
    pub database_name: String,
    pub database_dir: Option<std::path::PathBuf>,
    /// Each call makes, and removes, one folder in here.
    pub work_dir: std::path::PathBuf,
}

/// The ASTAP adapter: the program, the three limits and a count of its calls.
pub struct AstapSolver {
    config: AstapConfig,
    solve_limit: Duration,
    whole_sky_limit: Duration,
    measure_limit: Duration,
    calls: AtomicU64,
}

impl AstapSolver {
    /// With `SOLVE_LIMIT`, `WHOLE_SKY_LIMIT` and `MEASURE_LIMIT`.
    pub fn new(config: AstapConfig) -> Self {
        Self {
            config,
            solve_limit: SOLVE_LIMIT,
            whole_sky_limit: WHOLE_SKY_LIMIT,
            measure_limit: MEASURE_LIMIT,
            calls: AtomicU64::new(0),
        }
    }

    /// Other limits, for a test that runs in real time.
    pub fn with_limits(self, solve: Duration, whole_sky: Duration, measure: Duration) -> Self {
        Self {
            solve_limit: solve,
            whole_sky_limit: whole_sky,
            measure_limit: measure,
            ..self
        }
    }
}

impl super::solver::ImagingSolver for AstapSolver {
    fn name(&self) -> &'static str {
        "astap"
    }

    fn check(&self) -> Option<SolverCheck> {
        let program = &self.config.program;
        let program_found = if program.components().count() == 1 {
            std::env::var_os("PATH").is_some_and(|path| {
                std::env::split_paths(&path).any(|dir| dir.join(program).is_file())
            })
        } else {
            program.is_file()
        };
        let prefix = format!("{}_", self.config.database_name.to_lowercase());
        let database_found = self.config.database_dir.as_ref().map(|dir| {
            std::fs::read_dir(dir).is_ok_and(|entries| {
                entries.filter_map(Result::ok).any(|entry| {
                    entry
                        .file_name()
                        .to_string_lossy()
                        .to_lowercase()
                        .starts_with(&prefix)
                        && entry.path().is_file()
                })
            })
        });
        Some(SolverCheck {
            program: "ASTAP".into(),
            program_found,
            database: self.config.database_name.clone(),
            database_found,
        })
    }

    fn solve(&self, frame: SolveFrame, hint: SolveHint) -> super::solver::SolveFuture<'_> {
        let config = self.config.clone();
        let limit = if hint.position.is_none() {
            self.whole_sky_limit
        } else {
            self.solve_limit
        };
        let calls = &self.calls;
        Box::pin(async move {
            let n = calls.fetch_add(1, Ordering::Relaxed) + 1;
            let solved = tokio::task::spawn_blocking(move || {
                let log = frame.path.with_extension("solve.log");
                if let Err(error) = std::fs::remove_file(&log) {
                    if error.kind() != std::io::ErrorKind::NotFound {
                        eprintln!("could not remove the imaging solver's log: {error}");
                    }
                }
                let (answer, output) = solve_with_tries(&config, n, &frame, &hint, limit);
                if answer.is_err() && !output.is_empty() {
                    if let Err(error) = std::fs::write(&log, output) {
                        eprintln!("could not save the imaging solver's log: {error}");
                    }
                }
                answer
            })
            .await
            .unwrap_or_else(|_| {
                Err(SolveError::Failed(
                    "the imaging solver's call did not finish".to_string(),
                ))
            });
            solved
        })
    }

    fn measure(
        &self,
        frame: SolveFrame,
        region: Option<Region>,
    ) -> super::solver::MeasureFuture<'_> {
        let config = self.config.clone();
        let limit = self.measure_limit;
        let calls = &self.calls;
        Box::pin(async move {
            let n = calls.fetch_add(1, Ordering::Relaxed) + 1;
            let measured = tokio::task::spawn_blocking(move || {
                let folder = WorkFolder::make(&config, n, &frame, region)?;
                let (ran, output) = run(&config, &folder, &analyse_args(&folder.input()), limit);
                measure_call(ran?, &output.stdout, folder.prepared)
            })
            .await
            .unwrap_or_else(|_| {
                Err(SolveError::Failed(
                    "the imaging solver's call did not finish".to_string(),
                ))
            });
            measured
        })
    }
}

/// How one run of the program ended, before it is read, and how long it took.
struct Ran {
    exit: Option<i32>,
    took_ms: f64,
}

/// The program's three outputs, read before cleanup even after a timeout.
struct Output {
    spawned: bool,
    stdout: String,
    stderr: String,
    ini: Option<String>,
}

impl Output {
    fn log(&self) -> String {
        let mut log = String::new();
        for (header, text) in [
            ("standard output:", self.stdout.as_str()),
            ("error output:", self.stderr.as_str()),
            ("frame.ini:", self.ini.as_deref().unwrap_or_default()),
        ] {
            log.push_str(header);
            log.push('\n');
            let text = if text.is_empty() { "(none)" } else { text };
            log.push_str(text);
            if !text.ends_with('\n') {
                log.push('\n');
            }
        }
        log
    }
}

/// One call's work folder with the prepared copy in it, removed with the value
/// whatever happened (plan.md § The ASTAP adapter).
struct WorkFolder {
    path: std::path::PathBuf,
    prepared: Prepared,
}

impl WorkFolder {
    /// Make the folder, read and prepare the frame, and write the copy.
    fn make(
        config: &AstapConfig,
        n: u64,
        frame: &SolveFrame,
        region: Option<Region>,
    ) -> Result<Self, SolveError> {
        let mut folder = Self {
            path: config
                .work_dir
                .join(format!("solve-{}-{n}", std::process::id())),
            prepared: Prepared {
                x0: 0,
                y0: 0,
                k: 1,
                width: 0,
                height: 0,
            },
        };
        std::fs::create_dir_all(&folder.path).map_err(unwritable)?;
        let bytes = std::fs::read(&frame.path).map_err(|error| {
            SolveError::Failed(format!("the imaging frame could not be read: {error}"))
        })?;
        let image = decode(&bytes).map_err(|error| {
            SolveError::Failed(format!("the imaging frame could not be read: {error}"))
        })?;
        let (copy, prepared) =
            prepare(&image, frame.bayer.is_some(), region).map_err(SolveError::Failed)?;
        folder.prepared = prepared;
        std::fs::write(folder.input(), encode(&copy)).map_err(unwritable)?;
        Ok(folder)
    }

    /// The prepared copy.
    fn input(&self) -> std::path::PathBuf {
        self.path.join("frame.fits")
    }

    /// The base of the names ASTAP writes.
    fn base(&self) -> std::path::PathBuf {
        self.path.join("frame")
    }
}

impl Drop for WorkFolder {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.path);
    }
}

fn unwritable(error: std::io::Error) -> SolveError {
    SolveError::Failed(format!(
        "the imaging solver's work folder could not be written: {error}"
    ))
}

/// A solve, on the blocking pool in real time: ASTAP asked as the hint says and,
/// when it finds no solution and the hint has a place and a field height, asked
/// again by `LATER_TRIES`, all within the one limit. A later try only ever adds
/// an answer: whatever else it ends with, the first try's error stands. Answers
/// with the text of the log, empty when no program started.
fn solve_with_tries(
    config: &AstapConfig,
    n: u64,
    frame: &SolveFrame,
    hint: &SolveHint,
    limit: Duration,
) -> (Result<ImagingSolve, SolveError>, String) {
    let folder = match WorkFolder::make(config, n, frame, None) {
        Ok(folder) => folder,
        Err(error) => return (Err(error), String::new()),
    };
    let started = Instant::now();
    let ask = |hint: &SolveHint, z: u32, limit: Duration| {
        let args = args_with(
            &folder.input(),
            &folder.base(),
            hint,
            z,
            &config.database_name,
            config.database_dir.as_deref(),
        );
        let (ran, output) = run(config, &folder, &args, limit);
        let answer =
            ran.and_then(|ran| read_solve(ran, frame, folder.prepared, output.ini.as_deref()));
        (answer, output)
    };
    let (first, output) = ask(hint, 1, limit);
    let mut log = if output.spawned {
        output.log()
    } else {
        String::new()
    };
    let (Err(SolveError::NotSolved { .. }), Some(_), Some(height)) =
        (&first, hint.position, hint.fov_deg)
    else {
        return (first, log);
    };
    for (part, z) in LATER_TRIES {
        let left = limit.saturating_sub(started.elapsed());
        if left.is_zero() {
            break;
        }
        let smaller = SolveHint {
            fov_deg: Some(height * part),
            ..*hint
        };
        let (answer, output) = ask(&smaller, z, left);
        if let Ok(mut solve) = answer {
            let found = solve.arcsec_per_px * f64::from(frame.height) / 3600.0;
            if (found / height - 1.0).abs() <= SAME_HEIGHT {
                solve.took_ms = started.elapsed().as_secs_f64() * 1000.0;
                // ASTAP warns that the height it was told is wrong. It was, on
                // purpose.
                solve.warning = None;
                return (Ok(solve), log);
            }
        }
        log.push_str(&format!("again with -fov {:.4} -z {z}:\n", height * part));
        log.push_str(&output.log());
    }
    (first, log)
}

/// One run of the program in the work folder: its input closed, its output to
/// files in the folder, waited for against a real-time deadline.
fn run(
    config: &AstapConfig,
    folder: &WorkFolder,
    args: &[String],
    limit: Duration,
) -> (Result<Ran, SolveError>, Output) {
    // What an earlier run left is not this one's answer.
    let _ = std::fs::remove_file(folder.path.join("frame.ini"));
    let mut spawned = false;
    let ran = start_and_wait(config, &folder.path, args, limit, &mut spawned);
    let read = |name: &str| std::fs::read_to_string(folder.path.join(name)).ok();
    let output = Output {
        spawned,
        stdout: read("stdout.txt").unwrap_or_default(),
        stderr: read("stderr.txt").unwrap_or_default(),
        ini: read("frame.ini"),
    };
    (ran, output)
}

/// Start the program and wait for it, killing and reaping it past its limit.
fn start_and_wait(
    config: &AstapConfig,
    folder: &Path,
    args: &[String],
    limit: Duration,
    spawned: &mut bool,
) -> Result<Ran, SolveError> {
    let stdout_file = File::create(folder.join("stdout.txt")).map_err(unwritable)?;
    let stderr_file = File::create(folder.join("stderr.txt")).map_err(unwritable)?;
    // The program's input is closed and its output goes to files in the folder,
    // so no pipe can fill.
    let started = Instant::now();
    let mut child = Command::new(&config.program)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::from(stdout_file))
        .stderr(Stdio::from(stderr_file))
        .spawn()
        .map_err(|error| {
            SolveError::Failed(format!("the imaging solver could not be started: {error}"))
        })?;
    *spawned = true;
    let deadline = started + limit;
    let exit = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.code(),
            Ok(None) if Instant::now() >= deadline => {
                child.kill().ok();
                child.wait().ok();
                return Err(SolveError::TimedOut {
                    seconds: (limit.as_millis().div_ceil(1000)) as u64,
                });
            }
            Ok(None) => thread::sleep(Duration::from_millis(20)),
            Err(_) => break None,
        }
    };
    let took_ms = started.elapsed().as_secs_f64() * 1000.0;
    Ok(Ran { exit, took_ms })
}

/// The solve an ended call answers, by the exit-code table of plan.md: 0 reads
/// the `.ini`, 1 is told apart by its `ERROR` line, 2 is too few stars, 16 an
/// unreadable frame, 32 and 33 a missing database, and everything else failed.
fn read_solve(
    ran: Ran,
    frame: &SolveFrame,
    prepared: Prepared,
    ini: Option<&str>,
) -> Result<ImagingSolve, SolveError> {
    let detail = || ini.and_then(read_error);
    match ran.exit {
        Some(0) => match ini {
            None => Err(SolveError::Failed(
                "the imaging solver's answer could not be read: no .ini file was written"
                    .to_string(),
            )),
            Some(ini) => match read_answer(ini) {
                Ok(answer) => {
                    let mut solve =
                        ImagingSolve::from_answer(&answer, prepared, frame.width, frame.height);
                    solve.took_ms = ran.took_ms;
                    Ok(solve)
                }
                Err(why) => Err(SolveError::Failed(format!(
                    "the imaging solver's answer could not be read: {why}"
                ))),
            },
        },
        Some(1) => {
            let detail = detail();
            match detail.as_deref() {
                Some("Not enough stars.") => Err(SolveError::TooFewStars { detail }),
                Some("No star database found.") => Err(SolveError::NoDatabase { detail }),
                other => Err(SolveError::NotSolved {
                    detail: Some(other.unwrap_or("No solution found!").to_string()),
                }),
            }
        }
        Some(2) => Err(SolveError::TooFewStars {
            detail: detail().map(|text| text.to_string()),
        }),
        Some(16) => Err(SolveError::Failed(
            "the imaging solver could not read the imaging frame".to_string(),
        )),
        Some(32 | 33) => Err(SolveError::NoDatabase {
            detail: detail().map(|text| text.to_string()),
        }),
        Some(code) => Err(SolveError::Failed(format!(
            "the imaging solver ended with exit code {code}"
        ))),
        None => Err(SolveError::Failed(
            "the imaging solver ended without an exit code".to_string(),
        )),
    }
}

/// The star measure an ended call answers: the two printed lines are read
/// whatever the exit code, the diameter in the frame's own pixels.
fn measure_call(ran: Ran, stdout: &str, prepared: Prepared) -> Result<StarMeasure, SolveError> {
    match read_measure(stdout) {
        Ok(measure) if measure.stars > 0 && measure.half_flux_px > 0.0 => Ok(StarMeasure {
            half_flux_px: measure.half_flux_px * f64::from(prepared.k),
            stars: measure.stars,
        }),
        Ok(_) => Err(SolveError::TooFewStars { detail: None }),
        Err(_) if ran.exit == Some(16) => Err(SolveError::Failed(
            "the imaging solver could not read the imaging frame".to_string(),
        )),
        Err(error) => Err(error),
    }
}

/// The arguments of a solve, in ASTAP's own order: the input and the output
/// base, the hint's place in hours and in declination plus 90°, its radius held
/// to 180°, its field height or `0` without one, `-z 1`, the database name and,
/// with one, the database folder.
pub fn solve_args(
    input: &Path,
    base: &Path,
    hint: &SolveHint,
    database_name: &str,
    database_dir: Option<&Path>,
) -> Vec<String> {
    args_with(input, base, hint, 1, database_name, database_dir)
}

/// `solve_args` with another `-z`, as the later tries need it.
fn args_with(
    input: &Path,
    base: &Path,
    hint: &SolveHint,
    z: u32,
    database_name: &str,
    database_dir: Option<&Path>,
) -> Vec<String> {
    // A hint with no place is sent as RA 0 h, Dec 0°.
    let (ra, dec) = hint.position.unwrap_or((0.0, 0.0));
    let mut args = vec![
        "-f".to_string(),
        input.display().to_string(),
        "-o".to_string(),
        base.display().to_string(),
        "-ra".to_string(),
        format!("{:.6}", ra / 15.0),
        "-spd".to_string(),
        format!("{:.5}", dec + 90.0),
        "-r".to_string(),
        format!("{:.2}", hint.radius_deg.min(180.0)),
        "-fov".to_string(),
    ];
    match hint.fov_deg {
        Some(fov_deg) => args.push(format!("{fov_deg:.4}")),
        None => args.push("0".to_string()),
    }
    for word in ["-z", &z.to_string(), "-D", database_name] {
        args.push(word.to_string());
    }
    if let Some(dir) = database_dir {
        args.push("-d".to_string());
        args.push(dir.display().to_string());
    }
    args
}

/// The arguments of a star measure.
pub fn analyse_args(input: &Path) -> Vec<String> {
    vec![
        "-f".to_string(),
        input.display().to_string(),
        "-analyse".to_string(),
        ANALYSE_SNR.to_string(),
    ]
}

/// The `KEY=value` lines of an `.ini` or of `-analyse`'s output, both sides
/// trimmed, a line with no `=` skipped.
fn lines(text: &str) -> Vec<(String, String)> {
    text.lines()
        .filter_map(|line| line.split_once('='))
        .map(|(key, value)| (key.trim().to_string(), value.trim().to_string()))
        .collect()
}

/// The value of a key, when the text holds it.
fn value<'a>(lines: &'a [(String, String)], key: &str) -> Option<&'a str> {
    lines
        .iter()
        .find(|(found, _)| found == key)
        .map(|(_, value)| value.as_str())
}

/// The solve an `.ini` holds, or why it holds none.
pub fn read_answer(ini: &str) -> Result<Answer, String> {
    let lines = lines(ini);
    if value(&lines, "PLTSOLVD") != Some("T") {
        return Err("PLTSOLVD is not T".to_string());
    }
    let number = |key: &str| {
        value(&lines, key)
            .ok_or_else(|| format!("{key} is missing"))
            .and_then(|text| {
                text.parse::<f64>()
                    .map_err(|_| format!("{key} is not a number"))
            })
    };
    let mut answer = Answer {
        crpix: [0.0; 2],
        crval: [0.0; 2],
        cd: [[0.0; 2]; 2],
        warning: None,
    };
    answer.crpix[0] = number("CRPIX1")?;
    answer.crpix[1] = number("CRPIX2")?;
    answer.crval[0] = number("CRVAL1")?;
    answer.crval[1] = number("CRVAL2")?;
    answer.cd[0][0] = number("CD1_1")?;
    answer.cd[0][1] = number("CD1_2")?;
    answer.cd[1][0] = number("CD2_1")?;
    answer.cd[1][1] = number("CD2_2")?;
    if let Some(warning) = value(&lines, "WARNING").filter(|text| !text.is_empty()) {
        answer.warning = Some(warning.to_string());
    }
    Ok(answer)
}

/// The text of an `.ini`'s `ERROR` line, trimmed, when it has one that is not
/// empty. An exit code of 1 is told apart by it.
pub fn read_error(ini: &str) -> Option<String> {
    value(&lines(ini), "ERROR")
        .filter(|text| !text.is_empty())
        .map(str::to_string)
}

/// The two lines `-analyse` prints: the median half-flux diameter and the star
/// count, in the prepared copy's pixels.
pub fn read_measure(stdout: &str) -> Result<StarMeasure, SolveError> {
    let lines = lines(stdout);
    let diameter = value(&lines, "HFD_MEDIAN").and_then(|text| text.parse::<f64>().ok());
    let stars = value(&lines, "STARS").and_then(|text| text.parse::<u32>().ok());
    match (diameter, stars) {
        (Some(half_flux_px), Some(stars)) => Ok(StarMeasure {
            half_flux_px,
            stars,
        }),
        _ => Err(SolveError::Failed(
            "the imaging solver's measure could not be read".to_string(),
        )),
    }
}

/// The samples of an image as numbers: 16-bit little-endian pairs, or 8-bit
/// bytes.
fn numbers(image: &FitsImage) -> Vec<u32> {
    match image.bits {
        16 => image
            .samples
            .as_chunks::<2>()
            .0
            .iter()
            .map(|pair| u32::from(u16::from_le_bytes([pair[0], pair[1]])))
            .collect(),
        _ => image.samples.iter().map(|byte| u32::from(*byte)).collect(),
    }
}

/// One 2 × 2 cell's mean of four numbers, rounded half up.
fn mean(a: u32, b: u32, c: u32, d: u32) -> u32 {
    (a + b + c + d + 2) / 4
}

/// Halve a grid of samples 2 × 2, dropping an odd last row or column.
fn halve(grid: &[u32], width: usize, height: usize) -> (Vec<u32>, usize, usize) {
    let (w, h) = (width / 2, height / 2);
    let mut out = Vec::with_capacity(w * h);
    for row in 0..h {
        for column in 0..w {
            let i = row * 2 * width + column * 2;
            out.push(mean(
                grid[i],
                grid[i + 1],
                grid[i + width],
                grid[i + width + 1],
            ));
        }
    }
    (out, w, h)
}

/// The prepared copy of a frame, or of a region of it (FR-004): the region cut
/// first and moved inward to whole cells for a frame with a Bayer pattern, each
/// whole cell averaged into one sample, then halved 2 × 2 while it is more than
/// `MAX_ROWS` rows high. A 16-bit picture with the frame's top row first.
pub fn prepare(
    image: &FitsImage,
    bayer: bool,
    region: Option<Region>,
) -> Result<(FitsImage, Prepared), String> {
    let (width, height) = (image.width as usize, image.height as usize);
    let (mut x0, mut y0, mut w, mut h) = match region {
        None => (0, 0, width, height),
        Some(region) => (
            region.x as usize,
            region.y as usize,
            region.width as usize,
            region.height as usize,
        ),
    };
    if w == 0 || h == 0 || x0 + w > width || y0 + h > height {
        return Err("the region is outside the imaging frame".to_string());
    }
    let mut k = 1;
    if bayer {
        // The region moves inward to whole cells: its left and top edges up to
        // the next even number, its right and bottom edges down to the previous
        // even one.
        let x1 = (x0 + w) & !1;
        let y1 = (y0 + h) & !1;
        x0 = (x0 + 1) & !1;
        y0 = (y0 + 1) & !1;
        if x1 <= x0 || y1 <= y0 {
            return Err("the region is too small".to_string());
        }
        w = x1 - x0;
        h = y1 - y0;
    }
    let all = numbers(image);
    let mut grid: Vec<u32> = Vec::with_capacity(w * h);
    for row in y0..y0 + h {
        grid.extend(&all[row * width + x0..row * width + x0 + w]);
    }
    if bayer {
        let (halved, halved_w, halved_h) = halve(&grid, w, h);
        (grid, w, h) = (halved, halved_w, halved_h);
        k = 2;
    }
    while h > MAX_ROWS as usize {
        let (halved, halved_w, halved_h) = halve(&grid, w, h);
        (grid, w, h) = (halved, halved_w, halved_h);
        k *= 2;
    }
    let mut samples = Vec::with_capacity(w * h * 2);
    for number in &grid {
        samples.extend_from_slice(&(*number as u16).to_le_bytes());
    }
    Ok((
        FitsImage {
            width: w as u32,
            height: h as u32,
            bits: 16,
            samples,
            cards: Vec::new(),
        },
        Prepared {
            x0: x0 as u32,
            y0: y0 as u32,
            k,
            width: w as u32,
            height: h as u32,
        },
    ))
}
