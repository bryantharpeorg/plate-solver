// Oracle: 069's activity definitions, from 062 FR-033's wire entries.
import type { ActivityEntry } from "../api";
import { TIME } from "./observe";

export const A1: ActivityEntry = {
  seq: 1,
  tool: "set_target",
  words: "An MCP client set the target to M42",
  target: "M42",
  at: TIME - 60,
};
export const A2: ActivityEntry = {
  seq: 2,
  tool: "goto_target",
  words: "An MCP client started a GoTo to M42",
  target: "M42",
  at: TIME + 3,
};
export const A3: ActivityEntry = {
  seq: 3,
  tool: "start_imaging_run",
  words: "An MCP client started an imaging run on M42",
  target: "M42",
  at: TIME + 8,
  watch: "/imaging",
};
export const A4: ActivityEntry = {
  seq: 2,
  tool: "set_session_kind",
  words: "An MCP client made this a visual session",
  at: TIME + 3,
};
