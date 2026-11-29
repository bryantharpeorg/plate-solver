//! 060 US1: Astronomy Engine 2.1.19's astrometric J2000 places and motion,
//! and Meeus's independent worked example 33.a. All times are supplied explicitly.

use finder::{catalog::Family, planets::Body, sky, targets};
use math_core::{angular_distance, UnitVector};

const START: f64 = 1_768_528_800.0;
const VENUS_HOUR: f64 = 1_855_476_000.0;
const LATER: f64 = 1_900_000_000.0;
const J2000: f64 = 946_728_000.0;
type Places = [(f64, f64); 7];

// Oracle: spec.md's saved Astronomy Engine 2.1.19 places, outward from the Sun.
const REFERENCES: [(f64, Places); 3] = [
    (
        START,
        [
            (294.1214, -23.4541),
            (300.1215, -21.5846),
            (296.0269, -22.2733),
            (110.5762, 22.3651),
            (357.9888, -3.2832),
            (55.0111, 19.3546),
            (359.9709, -1.4523),
        ],
    ),
    (
        VENUS_HOUR,
        [
            (187.2224, -1.1117),
            (169.9427, 5.6320),
            (149.0714, 14.0897),
            (190.8625, -3.4672),
            (36.9055, 11.7423),
            (72.0799, 22.3809),
            (6.6279, 1.2293),
        ],
    ),
    (
        LATER,
        [
            (4.1942, 1.1347),
            (312.0227, -15.5765),
            (12.4824, 4.8480),
            (235.1694, -18.4028),
            (48.6772, 15.9779),
            (73.0181, 22.5678),
            (9.6427, 2.5662),
        ],
    ),
];

fn entry(body: Body) -> &'static targets::Target {
    targets::planets()
        .iter()
        .find(|target| target.body == Some(body))
        .unwrap()
}

fn separation_arcsec(a: (f64, f64), b: (f64, f64)) -> f64 {
    let vector = |(ra, dec): (f64, f64)| UnitVector::from_radec(ra.to_radians(), dec.to_radians());
    angular_distance(vector(a), vector(b)).to_degrees() * 3600.0
}

fn near(actual: f64, expected: f64, tolerance: f64) {
    assert!(
        (actual - expected).abs() <= tolerance,
        "{actual} != {expected} within {tolerance}"
    );
}

#[test]
fn planet_places_agree_with_astronomy_engine_and_meeus() {
    // US1-S1: each of the 21 saved reference places must agree within 150 arcsec.
    assert_eq!(targets::planets().len(), 7);
    for (time, references) in REFERENCES {
        for (target, expected) in targets::planets().iter().zip(references) {
            let actual = target.place(time);
            assert!((0.0..360.0).contains(&actual.0), "{} at {time}", target.id);
            let error = separation_arcsec(actual, expected);
            assert!(error < 150.0, "{} at {time}: {error} arcsec", target.id);
            // The tighter Mercury oracle detects leaving out the light-time step.
            if target.body == Some(Body::Mercury) && time == START {
                assert!(error < 20.0, "Mercury at START: {error} arcsec");
            }
        }
    }

    // Meeus, Astronomical Algorithms, example 33.a: Venus, 1992-12-20 0h TD.
    // Its apparent place of date differs from this astrometric place by <150 arcsec.
    let jd = 2_448_976.5;
    let time = (jd - 2_440_587.5) * 86_400.0;
    let (ra, dec) = entry(Body::Venus).place(time);
    let of_date = sky::precess_from_j2000(ra, dec, jd);
    let error = separation_arcsec(of_date, (316.172725, -18.888011));
    assert!(error < 150.0, "Meeus 33.a: {error} arcsec");
}

#[test]
fn planet_entries_names_and_json_obey_the_target_contract() {
    // US1-S2: exact metadata and serialization, including the unchanged catalog shape.
    let names = [
        "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune",
    ];
    let planets = targets::planets();
    assert_eq!(planets.len(), names.len());
    for ((target, body), name) in planets.iter().zip(Body::ALL).zip(names) {
        assert_eq!(target.id, name);
        assert_eq!(body.name(), name);
        assert_eq!(target.body, Some(body));
        assert_eq!(target.code, "Planet");
        assert_eq!(target.kind, "Planet");
        assert_eq!(target.family, Family::Planet);
        assert!(target.common_names.is_empty());
        assert!(target.messier.is_none());
        assert!(target.mag.is_none());
        assert!(target.major_arcmin.is_none());
        assert!(target.minor_arcmin.is_none());
        assert!(target.pa_deg.is_none());
        assert!((0.0..360.0).contains(&target.ra_deg));
        assert_eq!(target.at, J2000);
    }
    assert_eq!(Family::Planet.similar(), &[Family::Planet]);
    assert_eq!(Family::Planet.plural(), "planets");
    assert!(targets::all()
        .iter()
        .all(|target| target.body.is_none() && target.family != Family::Planet));

    let saturn = serde_json::to_value(entry(Body::Saturn)).unwrap();
    assert_eq!(saturn["body"], "saturn");
    assert_eq!(saturn["family"], "planet");
    assert!(saturn.get("at").is_none());
    let m42 = serde_json::to_value(targets::find("M42").unwrap()).unwrap();
    assert!(m42.get("body").is_none());
    assert!(m42.get("at").is_none());

    for name in ["saturn", " SATURN ", "Saturn"] {
        assert_eq!(Body::named(name), Some(Body::Saturn), "{name:?}");
    }
    for name in ["Moon", "Sun", "Pluto", ""] {
        assert_eq!(Body::named(name), None, "{name:?}");
    }
}

#[test]
fn planet_at_moves_and_updates_constellation_while_catalog_places_stay_fixed() {
    // US1-S3: Astronomy Engine's Saturn places, each within 15 arcsec; its
    // independent 290.24 arcsec daily motion must agree within 5 arcsec.
    let saturn = entry(Body::Saturn);
    let first = saturn.place(START);
    let next = saturn.place(START + 86_400.0);
    assert!(separation_arcsec(first, (357.9888, -3.2832)) < 15.0);
    assert!(separation_arcsec(next, (358.06172, -3.24860)) < 15.0);
    near(separation_arcsec(first, next), 290.24, 5.0);

    let at_start = saturn.at(START);
    near(at_start.ra_deg, first.0, 1e-9);
    near(at_start.dec_deg, first.1, 1e-9);
    assert_eq!(at_start.at, START);
    assert_eq!(at_start.constellation, "Psc");
    let reread = at_start.place(START);
    near(reread.0, first.0, 1e-9);
    near(reread.1, first.1, 1e-9);

    let m42 = targets::find("M42").unwrap();
    let json = serde_json::to_value(m42).unwrap();
    for time in [START, START + 86_400.0] {
        assert_eq!(m42.place(time), (m42.ra_deg, m42.dec_deg));
        assert_eq!(serde_json::to_value(m42.at(time)).unwrap(), json);
    }
}

#[test]
fn held_planet_keeps_the_offset_and_moves_with_venus() {
    // US1-S4: the held place is exact to 1e-9 degrees; Astronomy Engine's saved
    // half-hour motion is +0.023424 deg RA, -0.009020 deg Dec, within 1 arcsec each.
    let mut venus = entry(Body::Venus).at(VENUS_HOUR);
    let held = (venus.ra_deg + 0.1, venus.dec_deg - 0.05);
    venus.hold(held.0, held.1, VENUS_HOUR);
    let first = venus.place(VENUS_HOUR);
    near(first.0, held.0, 1e-9);
    near(first.1, held.1, 1e-9);
    let next = venus.place(VENUS_HOUR + 1800.0);
    near(next.0 - first.0, 0.023424, 1.0 / 3600.0);
    near(next.1 - first.1, -0.009020, 1.0 / 3600.0);
}
