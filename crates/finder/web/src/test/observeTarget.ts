// Oracles: US7's guidances and event times (spec.md's "The guidances" and
// "The times"), at 40° N 75° W on 2026-01-16, and US8's Track states.
import type { Guidance, SessionTrack } from "../api";
import { TRACKING } from "./observe";
import { TIME } from "./targets";

export const RISE = TIME + 27_000;
export const TRANSIT = TIME + 36_000;
export const SET = TIME + 50_400;

export const PUSH: Guidance = { class: "pointable", turn_deg: 2.71, tilt_deg: -1.43, separation_deg: 5.53 };
export const ON: Guidance = { class: "pointable", turn_deg: 0.04, tilt_deg: -0.03, separation_deg: 0.0039 };
export const BARE: Guidance = { class: "pointable" };
export const BELOW: Guidance = { class: "below_horizon", rise: RISE, transit: TRANSIT, set: SET };
export const LOW: Guidance = { class: "too_low", rise: RISE, transit: TRANSIT, set: SET };
export const NEVER: Guidance = { class: "too_low", never: true, transit: TRANSIT };
export const SUN: Guidance = { class: "sun_guard" };
export const NOSITE: Guidance = { class: "no_site" };

export const PUSHED: SessionTrack = {
  ...TRACKING,
  push: { state: "following", ra_deg: 83.9, dec_deg: -5.3, at: TIME - 2 },
};
export const SATURN: SessionTrack = {
  wanted: true,
  state: "tracking",
  target: {
    id: "Saturn",
    messier: null,
    common_names: [],
    code: "Pl",
    kind: "Planet",
    family: "planet",
    ra_deg: 350.1,
    dec_deg: -5.2,
    constellation: "Aqr",
    major_arcmin: null,
    minor_arcmin: null,
    pa_deg: null,
    mag: 1.1,
    body: "saturn",
  },
};
