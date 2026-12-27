//! The SkyWatcher board of the scope node's tests as a serial device of its own, so that the
//! shipped programs can be tried together without a telescope. Its argument is a path that
//! leads to the device while its cable is in, as those under `/dev/serial/by-id` do: name it
//! as `[mount] device` in a scope node's configuration. One word a line on its standard input
//! does something to it, and it answers each with `done`:
//!
//! - `off`, `on`: its 12 V go, and come back. The counts are lost.
//! - `unplug`: its cable is pulled from the computer. The device is gone, and the axes go on
//!   turning.
//! - `loosen`: its cable is pulled from the mount. The device stays, and nothing gets through.
//! - `plug`: the cable is in again, whichever end it was.
//! - `counts`: prints what its two axes answer to `:j` first, on a line of its own.
//!
//! It ends when its standard input does. Unix only, as the scope node's mount is.
use rustix::{
    fd::OwnedFd,
    fs::{Mode, OFlags},
    io::Errno,
    pty::{self, OpenptFlags},
    termios::{self, OptionalActions},
};
use scope_node::{
    clock::SystemClock,
    mount::skywatcher::emulator::{Emulator, EmulatorConfig, EmulatorHandle},
};
use std::{
    io::BufRead,
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};
use tokio::{io::AsyncWriteExt, sync::mpsc};

/// A cable that is in. The path that leads to it is gone with it.
struct Cable {
    board: OwnedFd,
    /// Held open, so that the device outlives each scope node that opens it. So does the
    /// lock of one that was killed, which a real device loses with its last stream.
    device: OwnedFd,
    path: PathBuf,
}
impl Drop for Cable {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}
impl Cable {
    fn plug(path: &Path) -> std::io::Result<Self> {
        let board = pty::openpt(OpenptFlags::RDWR | OpenptFlags::NOCTTY | OpenptFlags::CLOEXEC)?;
        pty::grantpt(&board)?;
        pty::unlockpt(&board)?;
        let name = pty::ptsname(&board, Vec::new())?;
        let device = rustix::fs::open(
            &name,
            OFlags::RDWR | OFlags::NOCTTY | OFlags::CLOEXEC,
            Mode::empty(),
        )?;
        let mut settings = termios::tcgetattr(&device)?;
        settings.make_raw();
        termios::tcsetattr(&device, OptionalActions::Now, &settings)?;
        rustix::io::ioctl_fionbio(&board, true)?;
        rustix::fs::symlink(&name, path)?;
        Ok(Self {
            board,
            device,
            path: path.into(),
        })
    }

    /// What has come in since the last time, if anything.
    fn read(&self, bytes: &mut [u8]) -> std::io::Result<Option<usize>> {
        match rustix::io::read(&self.board, bytes) {
            Ok(count) => Ok(Some(count)),
            Err(Errno::AGAIN | Errno::INTR) => Ok(None),
            Err(error) => Err(error.into()),
        }
    }

    async fn write(&self, mut bytes: &[u8]) -> std::io::Result<()> {
        while !bytes.is_empty() {
            match rustix::io::write(&self.board, bytes) {
                Ok(count) => bytes = &bytes[count..],
                Err(Errno::AGAIN | Errno::INTR) => {
                    tokio::time::sleep(Duration::from_millis(1)).await;
                }
                Err(error) => return Err(error.into()),
            }
        }
        Ok(())
    }
}

#[tokio::main(flavor = "current_thread")]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let path = PathBuf::from(std::env::args_os().nth(1).ok_or("name a path for it")?);
    let (mut board, handle) = Emulator::new(EmulatorConfig::default(), Arc::new(SystemClock));
    let mut cable = Some(Cable::plug(&path)?);
    let mut loose = false;
    println!("done");

    let (asks, mut asked) = mpsc::unbounded_channel();
    std::thread::spawn(move || {
        for line in std::io::stdin().lock().lines().map_while(Result::ok) {
            if asks.send(line).is_err() {
                return;
            }
        }
    });
    let mut bytes = [0; 1024];
    loop {
        match asked.try_recv() {
            Ok(ask) => match ask.trim() {
                "unplug" => cable = None,
                "loosen" => loose = true,
                "plug" => {
                    loose = false;
                    if cable.is_none() {
                        cable = Some(Cable::plug(&path)?);
                    }
                }
                other => obey(other, &handle).await?,
            },
            Err(mpsc::error::TryRecvError::Disconnected) => return Ok(()),
            Err(mpsc::error::TryRecvError::Empty) => {
                let count = match &cable {
                    Some(cable) => cable.read(&mut bytes)?,
                    None => None,
                };
                let (Some(cable), Some(count)) = (&cable, count) else {
                    // Whoever set the lock may be dead, and the next node has to get in.
                    if let Some(cable) = &cable {
                        let _ = termios::ioctl_tiocnxcl(&cable.device);
                    }
                    tokio::time::sleep(Duration::from_millis(1)).await;
                    continue;
                };
                if loose {
                    continue;
                }
                // A board without power reads nothing and says nothing.
                let _ = board.write_all(&bytes[..count]).await;
                cable.write(&board.discard_input()).await?;
                continue;
            }
        }
        println!("done");
    }
}

async fn obey(ask: &str, board: &EmulatorHandle) -> std::io::Result<()> {
    match ask {
        "off" => board.power_off(),
        "on" => board.power_on(),
        "counts" => {
            // A stream of its own, so that it comes between no command of the scope node's.
            let mut stream = board.reopen(Arc::new(SystemClock));
            stream.write_all(b":j1\r:j2\r").await?;
            let said = String::from_utf8_lossy(&stream.discard_input()).into_owned();
            println!("{}", said.trim().replace('\r', " "));
        }
        other => println!("unknown: {other}"),
    }
    Ok(())
}
