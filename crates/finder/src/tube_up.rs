//! Which way the tube's up lies on the sky (101 FR-001): the way the middle of the picture
//! moves when the tube is tilted up on its mount.

use crate::{
    ephemeris,
    model::Model,
    session::Site,
    sky::{self, Observer},
};

/// Counts a revolution that make an axis position of the model's one degree a count.
const DEGREES: [u32; 2] = [360; 2];

/// Which way the tube's up lies at a J2000 place and a time: degrees east of north, 0 to below 360.
///
/// With a level base it is the way of the vertical there. A base that `model` has fitted to
/// lean turns the tube against the vertical, by the roll the model's axes then have; where
/// the model cannot say which axes reach the place, the base counts as level.
pub fn up_deg(ra_deg: f64, dec_deg: f64, site: Site, model: Option<&Model>, time: f64) -> f64 {
    let vertical = parallactic(ra_deg, dec_deg, site, time).to_degrees();
    let lean = model.and_then(|model| lean_deg(ra_deg, dec_deg, site, model, time));
    // The model's roll is toward increasing azimuth, clockwise as seen; an angle east of
    // north goes the other way.
    in_circle(vertical - lean.unwrap_or(0.0))
}

/// What the model's fitted base adds to the tube's roll at a place, degrees toward
/// increasing azimuth: the roll of the axes that reach it, less the finder camera's own.
fn lean_deg(ra_deg: f64, dec_deg: f64, site: Site, model: &Model, time: f64) -> Option<f64> {
    let (alt, az) = sky::alt_az(ra_deg, dec_deg, &observer(site, time));
    // The model's altitudes are apparent ones.
    let axis = model.inverse(az, ephemeris::apparent_from_true(alt), DEGREES)?;
    let roll = model.predict(axis, DEGREES)?.roll_deg;
    Some(roll - model.fixed.unwrap_or_default().camera)
}

/// An angle in degrees, 0 to below 360.
pub(crate) fn in_circle(deg: f64) -> f64 {
    let turned = deg.rem_euclid(360.0);
    // A hair under 0 comes out of `rem_euclid` as 360.
    if turned < 360.0 {
        turned
    } else {
        0.0
    }
}

/// The parallactic angle of J2000 north at a place and time, in radians: the same turn
/// as `tracking.rs`'s `axis_frame` makes.
pub(crate) fn parallactic(ra_deg: f64, dec_deg: f64, site: Site, time: f64) -> f64 {
    let observer = observer(site, time);
    let (alt, az) = sky::alt_az(ra_deg, dec_deg, &observer);
    let (north_alt, north_az) = sky::alt_az(ra_deg, dec_deg + 1e-5, &observer);
    let cross = ((north_az - az + 180.0).rem_euclid(360.0) - 180.0) * alt.to_radians().cos();
    cross.atan2(north_alt - alt)
}

fn observer(site: Site, time: f64) -> Observer {
    Observer {
        lat: site.lat_deg,
        lon: site.lon_deg,
        time,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::FixedTerms;

    const TIME: f64 = 1_768_528_800.0;
    const SITE: Site = Site {
        lat_deg: 40.0,
        lon_deg: -75.0,
    };

    /// The J2000 place at a height and direction, by the simulator's own maths.
    fn place(alt: f64, az: f64) -> (f64, f64) {
        let site = simulator::Site {
            lat_deg: SITE.lat_deg,
            lon_deg: SITE.lon_deg,
        };
        let date = simulator::sky::horizontal_to_date(alt, az, site, TIME);
        let jd = simulator::sky::julian_date(TIME);
        let (ra, dec) = simulator::sky::to_j2000(date, jd).to_radec();
        (ra.to_degrees(), dec.to_degrees())
    }

    fn up(alt: f64, az: f64, model: Option<&Model>) -> f64 {
        let (ra, dec) = place(alt, az);
        let up = up_deg(ra, dec, SITE, model, TIME);
        assert!((0.0..360.0).contains(&up), "{up}");
        up
    }

    /// `a` less `b` the nearer way around.
    fn apart(a: f64, b: f64) -> f64 {
        (a - b + 180.0).rem_euclid(360.0) - 180.0
    }

    /// A model whose fitted base leans `tilt_deg` toward `toward_deg`.
    fn leaning(tilt_deg: f64, toward_deg: f64) -> Model {
        let mut model = Model::default();
        model.load_known_terms(tilt_deg, toward_deg, [0.0; 2]);
        model
    }

    // 101 US1-S1: a level base, south, east and west. Oracle: the spec's numbers.
    #[test]
    fn a_level_base_has_its_up_along_the_vertical() {
        let level = leaning(0.0, 0.0);
        for (alt, az, expected) in [(45.0, 180.0, 0.0), (30.0, 90.0, 306.0), (30.0, 270.0, 54.0)] {
            for model in [None, Some(&Model::default()), Some(&level)] {
                let answer = up(alt, az, model);
                assert!(
                    apart(answer, expected).abs() <= 0.3,
                    "alt {alt} az {az}: {answer}, not {expected}"
                );
            }
        }
    }

    // 101 US1-S2: a base that leans east turns the up at the south by 5.65°, and one that
    // leans south not at all. The finder camera's own roll does not count.
    #[test]
    fn a_leaning_base_turns_the_up_and_the_finder_cameras_roll_does_not() {
        let level = up(45.0, 180.0, Some(&leaning(0.0, 0.0)));
        let mut east = leaning(4.0, 90.0);
        let turned = apart(up(45.0, 180.0, Some(&east)), level);
        assert!((turned - 5.65).abs() <= 0.05, "east: {turned}");

        east.fixed = Some(FixedTerms {
            camera: 30.0,
            ..FixedTerms::default()
        });
        let rolled = apart(up(45.0, 180.0, Some(&east)), level);
        assert!(
            (rolled - 5.65).abs() <= 0.05,
            "with a rolled camera: {rolled}"
        );

        let south = apart(up(45.0, 180.0, Some(&leaning(4.0, 180.0))), level);
        assert!(south.abs() <= 0.05, "south: {south}");
    }
}
