// Spec 070's here hold: 072's place and a followed push, with the console's text.
import type { ObservingSession, Target } from "../api";
import { PAIRED, TIME, UNTARGETED } from "./imageViews";

export const PLACE: Target = {
  id: "here",
  messier: null,
  common_names: [],
  code: "Place",
  kind: "Place",
  family: "star",
  ra_deg: 83.82,
  dec_deg: -5.39,
  constellation: "Ori",
  major_arcmin: null,
  minor_arcmin: null,
  pa_deg: null,
  mag: null,
};

export const HERE: ObservingSession = {
  ...UNTARGETED,
  track: {
    wanted: true,
    state: "tracking",
    target: PLACE,
    readout: PAIRED.track!.readout,
    push: { state: "following", ra_deg: 84.05, dec_deg: -3.6, at: TIME },
    here: {
      ra_deg: 84.05,
      dec_deg: -3.6,
      ra_text: "05h 36m 12s",
      dec_text: "−03° 36′ 00″",
      constellation: { abbr: "Ori", name: "Orion" },
    },
  },
};

export const HERE_M42: ObservingSession = { ...HERE, target: PAIRED.target };
