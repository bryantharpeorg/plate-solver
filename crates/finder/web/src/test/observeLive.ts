// Oracles: 069's unsolved live frame and 072 FR-007's here-place wire fields.
import type { LiveReport, SessionTrack } from "../api";
import { ROOF } from "./fixtures";
import { TIME } from "./observe";

export const unsolved: LiveReport = {
  frame_id: 43,
  time: TIME,
  pointing_seq: null,
  preview_seq: null,
  stars: 12,
  report: { ...ROOF, name: null },
};

export const HERE: SessionTrack = {
  wanted: true,
  state: "tracking",
  target: {
    id: "here",
    messier: null,
    common_names: [],
    code: "Place",
    kind: "Place",
    family: "star",
    ra_deg: 84.1,
    dec_deg: -3.6,
    constellation: "Ori",
    major_arcmin: null,
    minor_arcmin: null,
    pa_deg: null,
    mag: null,
  },
  here: {
    ra_deg: 84.1,
    dec_deg: -3.6,
    ra_text: "05h 36m 24s",
    dec_text: "−03° 36′ 00″",
    constellation: { abbr: "Ori", name: "Orion" },
  },
};
