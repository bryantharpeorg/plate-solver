//! Camera port, adapters and cedar star detection for the scope node.
#![forbid(unsafe_code)]

pub mod accessories;
pub mod camera;
pub mod capture;
pub mod clock;
pub mod config;
pub mod detect;
pub mod exposure;
pub mod health;
pub mod imaging;
pub mod indi_finder;
pub mod mount;
pub mod preview;
pub mod rpicam;
pub mod service;
pub mod shutdown;
pub mod synthetic;

pub use camera::{Camera, CameraError, CameraInfo, GrayFrame, RangeError, Settings};
