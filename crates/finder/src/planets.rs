//! The planets' places (060): Paul Schlyter's orbital elements of date, with the
//! perturbations of Jupiter, Saturn and Uranus ("How to compute planetary positions"),
//! one light-time step, and the general precession in longitude taken back to J2000.
//!
//! A place is geocentric and astrometric: J2000 right ascension and declination, as the
//! star catalogs and a solved frame give them, with no aberration or nutation, which the
//! console leaves out of every fixed object's place too. Time is the console's Unix
//! seconds, read as dynamical time: the 69 s between them moves a planet under 7″.

use serde::Serialize;

/// Julian date of Schlyter's epoch, 2000 January 0.0.
const EPOCH_JD: f64 = 2_451_543.5;
/// The speed of light in astronomical units a day.
const AU_PER_DAY: f64 = 173.144_632_7;
/// The obliquity of the ecliptic at J2000, in degrees.
const OBLIQUITY_J2000: f64 = 23.439_28;
/// The general precession in longitude, in degrees a day.
const PRECESSION_PER_DAY: f64 = 3.823_94e-5;

/// A planet a target can follow (060).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Body {
    /// Mercury.
    Mercury,
    /// Venus.
    Venus,
    /// Mars.
    Mars,
    /// Jupiter.
    Jupiter,
    /// Saturn.
    Saturn,
    /// Uranus.
    Uranus,
    /// Neptune.
    Neptune,
}

impl Body {
    /// The seven, outward from the Sun.
    pub const ALL: [Body; 7] = [
        Self::Mercury,
        Self::Venus,
        Self::Mars,
        Self::Jupiter,
        Self::Saturn,
        Self::Uranus,
        Self::Neptune,
    ];

    /// Its name, as `"Saturn"`.
    pub fn name(self) -> &'static str {
        match self {
            Self::Mercury => "Mercury",
            Self::Venus => "Venus",
            Self::Mars => "Mars",
            Self::Jupiter => "Jupiter",
            Self::Saturn => "Saturn",
            Self::Uranus => "Uranus",
            Self::Neptune => "Neptune",
        }
    }

    /// The planet of this name, whatever its case and surrounding spaces.
    pub fn named(name: &str) -> Option<Body> {
        let name = name.trim();
        Self::ALL
            .into_iter()
            .find(|body| body.name().eq_ignore_ascii_case(name))
    }

    /// Its geocentric astrometric J2000 right ascension, in `[0, 360)`, and
    /// declination, in degrees, at the console's Unix time `time`.
    pub fn place(self, time: f64) -> (f64, f64) {
        let d = crate::sky::julian_date(time) - EPOCH_JD;
        // The Sun's geocentric vector is the negative of the Earth's heliocentric
        // vector. Hold the Earth at observation time during the light-time step.
        let sun = orbit(7, d);
        let planet = heliocentric(self, d);
        let distance = (planet[0] + sun[0])
            .hypot(planet[1] + sun[1])
            .hypot(planet[2] + sun[2]);
        let planet = heliocentric(self, d - distance / AU_PER_DAY);
        let [x, y, z] = std::array::from_fn(|i| planet[i] + sun[i]);

        // Elements and perturbations are of date. Rotate the ecliptic longitude
        // back to J2000.0 (d = 1.5), then rotate to the J2000 equator.
        let (sin_p, cos_p) = (-PRECESSION_PER_DAY * (d - 1.5)).to_radians().sin_cos();
        let (x, y) = (x * cos_p - y * sin_p, x * sin_p + y * cos_p);
        let (sin_e, cos_e) = OBLIQUITY_J2000.to_radians().sin_cos();
        let (y, z) = (y * cos_e - z * sin_e, y * sin_e + z * cos_e);
        (
            y.atan2(x).to_degrees().rem_euclid(360.0),
            z.atan2(x.hypot(y)).to_degrees(),
        )
    }
}

// Schlyter's elements of date: N, N', i, i', w, w', a, a', e, e', M, M'.
// Angles are degrees, distances AU, rates per day. Body order, then the Sun.
#[rustfmt::skip]
const ELEMENTS: [[f64; 12]; 8] = [
    [48.3313, 3.24587e-5, 7.0047, 5.00e-8, 29.1241, 1.01444e-5, 0.387098, 0.0, 0.205635, 5.59e-10, 168.6562, 4.0923344368],
    [76.6799, 2.46590e-5, 3.3946, 2.75e-8, 54.8910, 1.38374e-5, 0.723330, 0.0, 0.006773, -1.302e-9, 48.0052, 1.6021302244],
    [49.5574, 2.11081e-5, 1.8497, -1.78e-8, 286.5016, 2.92961e-5, 1.523688, 0.0, 0.093405, 2.516e-9, 18.6021, 0.5240207766],
    [100.4542, 2.76854e-5, 1.3030, -1.557e-7, 273.8777, 1.64505e-5, 5.20256, 0.0, 0.048498, 4.469e-9, 19.8950, 0.0830853001],
    [113.6634, 2.38980e-5, 2.4886, -1.081e-7, 339.3939, 2.97661e-5, 9.55475, 0.0, 0.055546, -9.499e-9, 316.9670, 0.0334442282],
    [74.0005, 1.3978e-5, 0.7733, 1.9e-8, 96.6612, 3.0565e-5, 19.18171, -1.55e-8, 0.047318, 7.45e-9, 142.5905, 0.011725806],
    [131.7806, 3.0173e-5, 1.7700, -2.55e-7, 272.8461, -6.027e-6, 30.05826, 3.313e-8, 0.008606, 2.15e-9, 260.2471, 0.005995147],
    [0.0, 0.0, 0.0, 0.0, 282.9404, 4.70935e-5, 1.0, 0.0, 0.016709, -1.151e-9, 356.0470, 0.9856002585],
];

/// The mean anomaly in degrees at Schlyter day `d`.
fn mean_anomaly(index: usize, d: f64) -> f64 {
    (ELEMENTS[index][10] + ELEMENTS[index][11] * d).rem_euclid(360.0)
}

/// An unperturbed ecliptic vector of date, heliocentric except for the Sun's row.
fn orbit(index: usize, d: f64) -> [f64; 3] {
    let row = ELEMENTS[index];
    let element = |i: usize| row[i] + row[i + 1] * d;
    let (node, inclination, perihelion) = (
        element(0).to_radians(),
        element(2).to_radians(),
        element(4).to_radians(),
    );
    let (a, e) = (element(6), element(8));
    let m = mean_anomaly(index, d).to_radians();
    let mut eccentric_anomaly = m + e * m.sin();
    for _ in 0..10 {
        eccentric_anomaly -= (eccentric_anomaly - e * eccentric_anomaly.sin() - m)
            / (1.0 - e * eccentric_anomaly.cos());
    }
    let x = a * (eccentric_anomaly.cos() - e);
    let y = a * (1.0 - e * e).sqrt() * eccentric_anomaly.sin();
    let radius = x.hypot(y);
    let (sin_vw, cos_vw) = (y.atan2(x) + perihelion).sin_cos();
    let (sin_n, cos_n) = node.sin_cos();
    let (sin_i, cos_i) = inclination.sin_cos();
    [
        radius * (cos_n * cos_vw - sin_n * sin_vw * cos_i),
        radius * (sin_n * cos_vw + cos_n * sin_vw * cos_i),
        radius * sin_vw * sin_i,
    ]
}

/// The heliocentric ecliptic vector of date, including the outer planets' terms.
fn heliocentric(body: Body, d: f64) -> [f64; 3] {
    let [x, y, z] = orbit(body as usize, d);
    if !matches!(body, Body::Jupiter | Body::Saturn | Body::Uranus) {
        return [x, y, z];
    }
    let mj = mean_anomaly(Body::Jupiter as usize, d);
    let ms = mean_anomaly(Body::Saturn as usize, d);
    let mu = mean_anomaly(Body::Uranus as usize, d);
    let sin = |degrees: f64| degrees.to_radians().sin();
    let cos = |degrees: f64| degrees.to_radians().cos();
    let (longitude, latitude) = match body {
        Body::Jupiter => (
            -0.332 * sin(2.0 * mj - 5.0 * ms - 67.6) - 0.056 * sin(2.0 * mj - 2.0 * ms + 21.0)
                + 0.042 * sin(3.0 * mj - 5.0 * ms + 21.0)
                - 0.036 * sin(mj - 2.0 * ms)
                + 0.022 * cos(mj - ms)
                + 0.023 * sin(2.0 * mj - 3.0 * ms + 52.0)
                - 0.016 * sin(mj - 5.0 * ms - 69.0),
            0.0,
        ),
        Body::Saturn => (
            0.812 * sin(2.0 * mj - 5.0 * ms - 67.6) - 0.229 * cos(2.0 * mj - 4.0 * ms - 2.0)
                + 0.119 * sin(mj - 2.0 * ms - 3.0)
                + 0.046 * sin(2.0 * mj - 6.0 * ms - 69.0)
                + 0.014 * sin(mj - 3.0 * ms + 32.0),
            -0.020 * cos(2.0 * mj - 4.0 * ms - 2.0) + 0.018 * sin(2.0 * mj - 6.0 * ms - 49.0),
        ),
        Body::Uranus => (
            0.040 * sin(ms - 2.0 * mu + 6.0) + 0.035 * sin(ms - 3.0 * mu + 33.0)
                - 0.015 * sin(mj - mu + 20.0),
            0.0,
        ),
        _ => unreachable!("only the three perturbed planets reach this match"),
    };
    let radius = x.hypot(y).hypot(z);
    let (sin_lon, cos_lon) = (y.atan2(x) + longitude.to_radians()).sin_cos();
    let (sin_lat, cos_lat) = (z.atan2(x.hypot(y)) + latitude.to_radians()).sin_cos();
    [
        radius * cos_lon * cos_lat,
        radius * sin_lon * cos_lat,
        radius * sin_lat,
    ]
}
