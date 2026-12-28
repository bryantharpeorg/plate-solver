//! What is plugged into the node's computer besides its cameras and the mount
//! (099). A device is known by the name of its serial link. The node lists it, and
//! runs it when told to; when that is due is the console's business.
pub mod dew;
pub mod powerbox;
pub mod program;
mod service;
pub mod synthetic;

use dew::Dew;
use std::{
    collections::HashMap,
    ffi::OsString,
    os::unix::fs::MetadataExt,
    path::Path,
    sync::{Arc, Mutex},
};

/// Where the serial devices are listed by their USB names.
const BY_ID: &str = "/dev/serial/by-id";

/// One model the node knows: how its serial name begins, what it is, and how one is run.
pub struct Model {
    pub prefix: &'static str,
    /// The kind's word on the scope link, such as [`dew::KIND`].
    pub kind: &'static str,
    pub name: &'static str,
    /// Starts the one with this serial name and returns at once.
    pub run: Run,
}
/// How one of a model is run, given its serial name.
pub type Run = Box<dyn Fn(&str) -> Arc<dyn Accessory> + Send + Sync>;

/// One that is in use. Dropping it ends whatever ran it.
pub trait Accessory: Send + Sync {
    fn state(&self) -> State;
    /// What it can do as dew heaters, when it is that.
    fn dew(&self) -> Option<&dyn Dew> {
        None
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum State {
    Starting,
    Ready,
    /// With the reason, in words for the observer.
    NotAnswering(String),
    /// The program that drives it is not on this computer.
    NoDriver,
}

/// One serial name, and the inode number of the device its link leads to, which is
/// new at every plug-in.
pub type Name = (String, u64);

/// The names in `folder`; none without the folder. A link that leads nowhere is left out.
pub fn names_in(folder: &Path) -> Vec<Name> {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter_map(|entry| {
            // The path's metadata is the device's; the entry's own would be the link's.
            let device = std::fs::metadata(entry.path()).ok()?.ino();
            Some((entry.file_name().into_string().ok()?, device))
        })
        .collect()
}

/// The node's own table. `path` is where the drivers are looked for in place of `PATH`.
pub fn models(path: Option<OsString>) -> Vec<Model> {
    vec![Model {
        prefix: "usb-Pegasus_Astro_PPBMicro",
        kind: dew::KIND,
        name: "Pegasus Pocket Powerbox Micro",
        run: Box::new(move |id| {
            let driver = program::driver(powerbox::DRIVER, path.clone());
            Arc::new(powerbox::Powerbox::new(driver, format!("{BY_ID}/{id}")))
        }),
    }]
}

/// One that is plugged in. No `state` is one that nobody has used.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Listed {
    pub id: String,
    pub kind: &'static str,
    pub model: &'static str,
    pub state: Option<State>,
}

/// One in use, and the device it was started on.
type InUse = (u64, Arc<dyn Accessory>);
/// Those in use by their names.
type Used = HashMap<String, InUse>;

/// The accessories of one computer.
pub struct Accessories {
    names: Box<dyn Fn() -> Vec<Name> + Send + Sync>,
    models: Vec<Model>,
    used: Mutex<Used>,
}

/// One name of a model the node knows, and the device it leads to now.
struct Plugged<'a> {
    id: String,
    device: u64,
    model: &'a Model,
}
impl Plugged<'_> {
    fn listed(self, used: &Used) -> Listed {
        Listed {
            state: used.get(&self.id).map(|(_, accessory)| accessory.state()),
            id: self.id,
            kind: self.model.kind,
            model: self.model.name,
        }
    }
}

impl Accessories {
    pub fn new(names: impl Fn() -> Vec<Name> + Send + Sync + 'static, models: Vec<Model>) -> Self {
        Self {
            names: Box::new(names),
            models,
            used: Mutex::default(),
        }
    }

    /// Those with a serial port on the computer the node runs on.
    pub fn of_this_computer() -> Self {
        Self::new(|| names_in(Path::new(BY_ID)), models(None))
    }

    /// What is plugged in, in the order of the names. It starts nothing, and lets go
    /// of what is gone or leads to another device than it was started on.
    pub fn list(&self) -> Vec<Listed> {
        let mut used = self.used.lock().unwrap();
        let (plugged, gone) = self.look(&mut used);
        let listed = plugged.into_iter().map(|p| p.listed(&used)).collect();
        // What ran them may take a while to end, and no other call waits for that.
        drop(used);
        drop(gone);
        listed
    }

    /// Start one that is not in use, or start it anew when it does not answer or has
    /// no driver. One that is starting or ready is left alone. None for an `id` that
    /// is not listed.
    pub fn use_accessory(&self, id: &str) -> Option<Listed> {
        loop {
            let mut used = self.used.lock().unwrap();
            let (plugged, mut gone) = self.look(&mut used);
            let failed = used.get(id).is_some_and(|(_, accessory)| {
                matches!(accessory.state(), State::NotAnswering(_) | State::NoDriver)
            });
            if failed {
                gone.extend(used.remove(id));
            }
            if !gone.is_empty() {
                // The old one gives its port up before the new one asks for it, and
                // the lock is not held meanwhile. Then look again.
                drop(used);
                drop(gone);
                continue;
            }
            let one = plugged.into_iter().find(|p| p.id == id)?;
            used.entry(one.id.clone())
                .or_insert_with(|| (one.device, (one.model.run)(id)));
            return Some(one.listed(&used));
        }
    }

    /// What runs a listed one, None while nobody has used it. No answer at all for an
    /// `id` that is not listed.
    fn find(&self, id: &str) -> Option<Option<Arc<dyn Accessory>>> {
        let mut used = self.used.lock().unwrap();
        let (plugged, gone) = self.look(&mut used);
        let listed = plugged.iter().any(|p| p.id == id);
        let found = listed.then(|| used.get(id).map(|(_, accessory)| accessory.clone()));
        drop(used);
        drop(gone);
        found
    }

    /// What is plugged in, in the order of the names, and what was let go for being
    /// gone or another device now. The caller drops the latter without the lock. The
    /// names are read under it, so that no call judges by older ones than another did.
    fn look(&self, used: &mut Used) -> (Vec<Plugged<'_>>, Vec<InUse>) {
        let mut names = (self.names)();
        names.sort();
        let gone = used
            .extract_if(|id, (device, _)| !names.iter().any(|(n, d)| n == id && d == device))
            .map(|(_, accessory)| accessory)
            .collect();
        let plugged = names
            .into_iter()
            .filter_map(|(id, device)| {
                let model = self.models.iter().find(|m| id.starts_with(m.prefix))?;
                Some(Plugged { id, device, model })
            })
            .collect();
        (plugged, gone)
    }
}
