//! INDI's drivers as the node's own children (099): one program for each accessory,
//! over its own streams as `indiserver` would run it, without a server or a network
//! port. `connect` is the only way to a driver of a serial device. Such a driver
//! searches every serial port when its own does not answer, the mount's too, unless
//! it was told not to.
use super::State;
use crate::imaging::indi::{
    protocol::{self, Element, Reader},
    Devices, IndiConnect, IndiStream, State as PropState,
};
use std::{ffi::OsString, io, pin::Pin, process::Stdio, sync::Arc, task, time::Duration};
use tokio::{
    io::{AsyncRead, AsyncWriteExt, ReadBuf, WriteHalf},
    process::{Child, ChildStdout, Command},
    sync::mpsc,
    task::JoinSet,
    time::timeout,
};

/// How long the driver has to say what it is.
const SETUP_WAIT: Duration = Duration::from_secs(5);
/// How long it has to take its search's end, and then its port.
const ANSWER_WAIT: Duration = Duration::from_secs(5);
/// How long it has to connect to the device.
const CONNECT_WAIT: Duration = Duration::from_secs(15);

const CONNECTION: &str = "CONNECTION";
const PORT: &str = "DEVICE_PORT";
const SEARCH: &str = "DEVICE_AUTO_SEARCH";

const STILL_SEARCHES: &str = "the driver did not turn its port search off";
/// The words for a driver whose stream is over, whenever that is.
pub(super) const ENDED: &str = "the driver has ended";

/// A connector that starts `program` anew at each call. It is looked for in `path`,
/// or without one in the node's own `PATH`. Dropping the stream ends the program.
pub fn driver(program: &'static str, path: Option<OsString>) -> IndiConnect {
    Arc::new(move || {
        let mut command = Command::new(program);
        if let Some(path) = &path {
            command.env("PATH", path);
        }
        // Without a home it finds no settings of an earlier run, and keeps none.
        command
            .env("HOME", "/nonexistent")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true);
        Box::pin(async move {
            let mut child = command.spawn()?;
            let input = child.stdin.take().expect("piped stdin");
            let output = child.stdout.take().expect("piped stdout");
            let output = Output {
                output,
                _child: child,
            };
            Ok(Box::new(tokio::io::join(output, input)) as Box<dyn IndiStream>)
        })
    })
}

/// What the program prints, and the program itself, killed when this is dropped.
struct Output {
    output: ChildStdout,
    _child: Child,
}
impl AsyncRead for Output {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut task::Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> task::Poll<io::Result<()>> {
        Pin::new(&mut self.output).poll_read(cx, buf)
    }
}

/// An open connection to a driver. Dropping it ends the driver, also a silent one.
pub(super) struct Connection {
    input: WriteHalf<Box<dyn IndiStream>>,
    elements: mpsc::Receiver<Element>,
    /// Reads the driver in a task of its own, because a read that is given up loses
    /// what it had. Aborted when this is dropped: it holds half of the stream.
    _reader: JoinSet<()>,
}
impl Connection {
    fn over(stream: Box<dyn IndiStream>) -> Self {
        let (output, input) = tokio::io::split(stream);
        let (sender, elements) = mpsc::channel(4);
        let mut reader = JoinSet::new();
        reader.spawn(async move {
            let mut output = Reader::new(output);
            // A stream that cannot be read on is over, whatever the reason.
            while let Ok(Some(element)) = output.next().await {
                if sender.send(element).await.is_err() {
                    return;
                }
            }
        });
        Self {
            input,
            elements,
            _reader: reader,
        }
    }

    /// The driver's next element, None once it has ended. Giving this up loses nothing.
    pub(super) async fn next(&mut self) -> Option<Element> {
        self.elements.recv().await
    }

    /// Send one of `protocol`'s vectors. It fails once the driver has ended.
    pub(super) async fn send(&mut self, vector: &str) -> io::Result<()> {
        self.input.write_all(vector.as_bytes()).await
    }
}

/// Start the driver of `device` and have it connect on `port`, and on no other. The
/// answer is the open connection and what the driver has defined so far, or the state
/// that the failure leaves; the driver has been let go then.
pub(super) async fn connect(
    start: &IndiConnect,
    device: &'static str,
    port: &str,
) -> Result<(Connection, Devices), State> {
    let stream = start().await.map_err(|error| match error.kind() {
        io::ErrorKind::NotFound => State::NoDriver,
        _ => State::NotAnswering("the driver could not be started".into()),
    })?;
    let mut opening = Opening {
        device,
        connection: Connection::over(stream),
        devices: Devices::default(),
    };
    match opening.steps(port).await {
        Ok(()) => Ok((opening.connection, opening.devices)),
        Err(words) => Err(State::NotAnswering(words.into())),
    }
}

/// A connection on its way. Its steps fail with the words for the observer.
struct Opening {
    device: &'static str,
    connection: Connection,
    devices: Devices,
}
impl Opening {
    async fn steps(&mut self, port: &str) -> Result<(), &'static str> {
        let device = self.device;
        let defined = async {
            self.connection
                .send(&protocol::get_properties())
                .await
                .ok()?;
            while ![CONNECTION, PORT, SEARCH]
                .iter()
                .all(|property| self.devices.defined(device, property))
            {
                self.hear().await?;
            }
            Some(())
        };
        timeout(SETUP_WAIT, defined)
            .await
            .map_err(|_| "the driver said nothing")?
            .ok_or(ENDED)?;

        if !self.searches_no_more() {
            let off = protocol::new_switch(device, SEARCH, "INDI_DISABLED");
            self.ask(&off, SEARCH, ANSWER_WAIT, STILL_SEARCHES, |now| {
                now.searches_no_more()
            })
            .await?;
        }
        let own = protocol::new_text(device, PORT, &[("PORT", port)]);
        let refused = "the driver did not take the port";
        self.ask(&own, PORT, ANSWER_WAIT, refused, |now| {
            now.port().as_deref() == Some(port)
        })
        .await?;

        // Taking a port, the driver may have said more about its search. It is never
        // told to connect while the last it said is that it searches.
        if !self.searches_no_more() {
            return Err(STILL_SEARCHES);
        }
        let on = protocol::new_switch(device, CONNECTION, "CONNECT");
        let refused = "the box did not answer";
        self.ask(&on, CONNECTION, CONNECT_WAIT, refused, |now| {
            now.switch_on(CONNECTION, "CONNECT") == Some(true)
        })
        .await
    }

    /// Send a request for `property` and wait for its answer, the `set` that holds
    /// what was asked. An `Alert` is a refusal whatever it holds; any other `set`
    /// comes from the driver by itself, and the wait goes on.
    async fn ask(
        &mut self,
        request: &str,
        property: &str,
        wait: Duration,
        refused: &'static str,
        holds: impl Fn(&Self) -> bool,
    ) -> Result<(), &'static str> {
        let device = self.device;
        let taken = async {
            self.connection.send(request).await.ok()?;
            loop {
                let element = self.hear().await?;
                if !is_set(&element, device, property) {
                    continue;
                }
                let known = self.devices.map.get(device);
                let kept = known.and_then(|device| device.props.get(property));
                if kept.is_some_and(|kept| kept.state == PropState::Alert) {
                    return Some(false);
                }
                if holds(self) {
                    return Some(true);
                }
            }
        };
        match timeout(wait, taken).await {
            Ok(Some(true)) => Ok(()),
            Ok(Some(false)) | Err(_) => Err(refused),
            Ok(None) => Err(ENDED),
        }
    }

    /// The driver's next element, kept.
    async fn hear(&mut self) -> Option<Element> {
        let element = self.connection.next().await?;
        self.devices.record(&element);
        Some(element)
    }

    fn switch_on(&self, property: &str, element: &str) -> Option<bool> {
        let device = self.devices.map.get(self.device)?;
        device.switch_on(property, element)
    }
    fn searches_no_more(&self) -> bool {
        self.switch_on(SEARCH, "INDI_DISABLED") == Some(true)
            && self.switch_on(SEARCH, "INDI_ENABLED") == Some(false)
    }
    fn port(&self) -> Option<String> {
        self.devices.map.get(self.device)?.text_value(PORT, "PORT")
    }
}

/// Whether this is a `set…Vector` of the device's property.
pub(super) fn is_set(element: &Element, device: &str, property: &str) -> bool {
    element.tag.starts_with("set")
        && element.attr("device") == Some(device)
        && element.attr("name") == Some(property)
}
