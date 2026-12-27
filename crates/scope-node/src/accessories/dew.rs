//! What dew heaters are to the node: a reading, and a change of their heat.
use std::{future::Future, pin::Pin};

/// The kind's word on the scope link.
pub const KIND: &str = "dew_heaters";

/// What the box's air sensor reads.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Air {
    pub temperature_c: f64,
    /// Percent.
    pub humidity: f64,
    pub dew_point_c: f64,
}

/// One socket, and what hangs on it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Heater {
    pub socket: &'static str,
    pub percent: f64,
    pub amps: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Reading {
    /// Whether the box runs the heaters by itself, from its air sensor.
    pub automatic: bool,
    /// None without an air sensor.
    pub air: Option<Air>,
    /// In the order of the sockets.
    pub heaters: Vec<Heater>,
}

/// Levels for the sockets that are named; the others keep what they have.
#[derive(Clone, Debug, PartialEq)]
pub enum Change {
    Automatic,
    Percent(Vec<(String, f64)>),
}

/// Why there is no reading, each with the words the console is given.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum DewError {
    /// The change asks for what cannot be set.
    Invalid(String),
    /// The box cannot be read now.
    NotAnswering(String),
    /// The box did not take the change.
    Failed(String),
}

/// A change under way. It borrows nothing, so that the box can be let go meanwhile.
pub type Changing = Pin<Box<dyn Future<Output = Result<Reading, DewError>> + Send>>;

/// Dew heaters in use.
pub trait Dew: Send + Sync {
    fn reading(&self) -> Result<Reading, DewError>;
    /// The reading after the change, once the box itself shows it. The request is
    /// handed over before this returns, and the future holds only the receiver of
    /// the answer: letting the box go ends the change.
    fn change(&self, change: Change) -> Changing;
}
