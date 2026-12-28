//! What the console keeps of each accessory, in `accessories.json` beside the observing
//! session's file and never in that one (099): it outlives the program, and a night.
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    fs::{self, File, OpenOptions},
    io,
    path::{Path, PathBuf},
};

const FORMAT: &str = "accessories/1";

/// What is kept of one accessory.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub(super) struct One {
    pub id: String,
    pub kind: String,
    pub model: String,
    /// Whether somebody has looked at it.
    pub seen: bool,
    /// Whether a start is under way: it is written before each start is sent, and taken
    /// out once that start has done no harm.
    pub starting: bool,
    /// Console Unix seconds of the last time that somebody did not want it tonight.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub left_out_at: Option<f64>,
    /// What each socket warms, by its letter; empty for one with nothing on it.
    pub names: BTreeMap<String, String>,
}

#[derive(Serialize, Deserialize)]
struct Stored {
    format: String,
    accessories: Vec<One>,
}

/// The file, or only the memory of a console that has none.
#[derive(Default)]
pub(super) struct Kept {
    path: Option<PathBuf>,
    /// What the file holds.
    written: Vec<One>,
    /// The last write failed, and that was said.
    failing: bool,
}

impl Kept {
    /// Read the file at `path`. One that cannot be read is said on stderr and put beside
    /// it with `.bad`, and nothing is remembered; it stops nothing.
    pub(super) fn open(path: &Path) -> Self {
        let written = read(path).unwrap_or_else(|error| {
            let shown = path.display();
            eprintln!("could not read accessories file {shown}: {error}; keeping it as .bad");
            if let Err(error) = fs::rename(path, path.with_added_extension("bad")) {
                eprintln!("could not keep accessories file {shown} as .bad: {error}");
            }
            Vec::new()
        });
        Self {
            path: Some(path.into()),
            written,
            failing: false,
        }
    }

    /// What the file holds.
    pub(super) fn written(&self) -> &[One] {
        &self.written
    }

    /// Have the file hold `all`. Nothing is written when it does already. A failure is
    /// said on stderr once, until a write goes well again.
    pub(super) fn write(&mut self, all: Vec<One>) -> io::Result<()> {
        if self.written == all {
            return Ok(());
        }
        let stored = Stored {
            format: FORMAT.into(),
            accessories: all,
        };
        if let Some(path) = &self.path {
            if let Err(error) = write(path, &stored) {
                if !self.failing {
                    let shown = path.display();
                    eprintln!("could not write accessories file {shown}: {error}");
                }
                self.failing = true;
                return Err(error);
            }
        }
        self.failing = false;
        self.written = stored.accessories;
        Ok(())
    }
}

fn read(path: &Path) -> io::Result<Vec<One>> {
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error),
    };
    let invalid = |words: String| io::Error::new(io::ErrorKind::InvalidData, words);
    let stored: Stored =
        serde_json::from_slice(&bytes).map_err(|error| invalid(error.to_string()))?;
    if stored.format != FORMAT {
        return Err(invalid(format!("its format is {:?}", stored.format)));
    }
    Ok(stored.accessories)
}

/// As the session's file is written: a temporary one, for its owner only, synced and
/// then renamed. The folder is synced too, because the computer may be down a second
/// later, and that is what the file has to tell.
fn write(path: &Path, stored: &Stored) -> io::Result<()> {
    let folder = path.parent().filter(|path| !path.as_os_str().is_empty());
    if let Some(folder) = folder {
        fs::create_dir_all(folder)?;
    }
    let temporary = path.with_added_extension("tmp");
    match fs::remove_file(&temporary) {
        Ok(()) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => return Err(error),
    }
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let file = options.open(&temporary)?;
    serde_json::to_writer(&file, stored).map_err(io::Error::other)?;
    file.sync_all()?;
    fs::rename(temporary, path)?;
    #[cfg(unix)]
    File::open(folder.unwrap_or(Path::new(".")))?.sync_all()?;
    Ok(())
}
