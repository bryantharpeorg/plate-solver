// The console's JSON API (crates/finder/src/api.rs). Field names and shapes mirror the
// Rust types they come from; keep the two in step.

export type SessionKind = "visual" | "imaging";

export interface SetupStep {
  id: string;
  state: "done" | "not_done" | "skipped";
  reason: string | null;
  unavailable: string | null;
  optional?: boolean;
  note?: string;
  check?: string;
  kept?: { what: string; from: number | null };
  missing?: string[];
  checks?: string[];
  flats?: "present" | "missing";
}

export interface SetupReset {
  what: string;
  name: string;
  clears: string;
}

export interface SetupView {
  kind?: SessionKind;
  kind_set_at?: number;
  needs_kind: boolean;
  simulated: boolean;
  steps: SetupStep[];
  next: string | null;
  counts: { done: number; of: number };
  resets: SetupReset[];
  solving_at?: number;
}

export type StatusState = "up" | "look" | "down";

export interface StatusRow {
  key: string;
  name: string;
  state: StatusState;
  words: string;
  model?: string;
  short?: string;
}

export interface StatusGroup {
  name: string;
  state: StatusState;
  short?: string;
  rows: StatusRow[];
}

export interface StatusView {
  state: StatusState;
  summary: string;
  up: number;
  look: number;
  down: number;
  groups: StatusGroup[];
}

/** A kind write answers the checklist immediately, or names the running procedures (062). */
export async function putSetupKind(
  kind: SessionKind,
  stop?: boolean,
): Promise<{ setup: SetupView | null } | { running: string[] }> {
  const response = await fetch("/api/setup/kind", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, ...(stop ? { stop: true } : {}) }),
  });
  const body = (await response.json().catch(() => null)) as {
    setup?: unknown;
    running?: unknown;
    error?: string;
  } | null;
  if (response.status === 200) {
    return {
      setup:
        body?.setup != null && typeof body.setup === "object" && !Array.isArray(body.setup)
          ? (body.setup as SetupView)
          : null,
    };
  }
  if (response.status === 409 && Array.isArray(body?.running) && body.running.every((item) => typeof item === "string"))
    return { running: body.running };
  throw new ApiError(body?.error || `${response.status} ${response.statusText}`);
}

/** A step write answers the view under setup, or null; a refusal throws its error. */
export async function postSetupStep(
  id: string,
  action: "skip" | "unskip" | "keep" | "redo" | "push_to_only" | "with_mount",
): Promise<SetupView | null> {
  const response = await fetch(`/api/setup/steps/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  const body = (await response.json().catch(() => null)) as { setup?: unknown; error?: string } | null;
  if (response.status !== 200) throw new ApiError(body?.error || `${response.status} ${response.statusText}`);
  return body?.setup != null && typeof body.setup === "object" && !Array.isArray(body.setup)
    ? (body.setup as SetupView)
    : null;
}

/**
 * A setup reset answers the view under setup, or null; a refusal throws its error. One of the optics is refused while
 * something has the camera, unless it is to be stopped first.
 */
export async function postSetupReset(
  what: "setup" | "aim_point" | "optics",
  stop?: boolean,
): Promise<SetupView | null> {
  const response = await fetch("/api/setup/reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ what, ...(stop ? { stop: true } : {}) }),
  });
  const body = (await response.json().catch(() => null)) as { setup?: unknown; error?: string } | null;
  if (response.status !== 200) throw new ApiError(body?.error || `${response.status} ${response.statusText}`);
  return body?.setup != null && typeof body.setup === "object" && !Array.isArray(body.setup)
    ? (body.setup as SetupView)
    : null;
}

export async function deleteOverride(setting: string): Promise<void> {
  await json(await fetch(`/api/overrides/${encodeURIComponent(setting)}`, { method: "DELETE" }));
}

export type Family =
  | "nebula"
  | "planetary_nebula"
  | "supernova_remnant"
  | "open_cluster"
  | "globular_cluster"
  | "galaxy"
  | "star"
  | "planet"
  | "position";

export interface Constellation {
  abbr: string;
  name: string;
}

export interface DeepSkyObject {
  id: string;
  designation: string | null;
  name: string | null;
  code: string;
  kind: string;
  family: Family;
  ra_deg: number;
  dec_deg: number;
  constellation: Constellation;
  major_arcmin: number | null;
  minor_arcmin: number | null;
  pa_deg: number | null;
  mag: number | null;
}

/** From the OpenNGC catalog, which is another one than the Messier objects in a solve's report. */
export interface Target extends Omit<DeepSkyObject, "designation" | "name" | "constellation"> {
  messier: string | null;
  common_names: string[];
  constellation: string;
  /** The planet a target is (060), its place where it stands at the read's time. */
  body?: string;
}

export type TargetClass = "sun_guard" | "below_horizon" | "too_low" | "pointable" | "no_site";
export interface TargetMatch extends Target {
  class: TargetClass;
}

export type TargetPlacement =
  | { on_frame: true; x: number; y: number; axes: [number, number]; angle: number }
  | { on_frame: false; direction_deg: number; distance_deg: number };

export interface Guidance {
  class: TargetClass;
  stale?: true;
  rise?: number;
  transit?: number;
  set?: number;
  never?: boolean;
  turn_deg?: number;
  tilt_deg?: number;
  separation_deg?: number;
  placement?: TargetPlacement;
}

export interface Pointing {
  ra_deg: number;
  dec_deg: number;
  ra_text: string;
  dec_text: string;
  constellation: Constellation;
  roll_deg: number;
  north_deg: number;
  fov_deg: number;
  fov_vertical_deg: number;
  arcsec_per_px: number;
  distortion: number;
  matched: number;
  rmse_arcsec: number | null;
  p90_arcsec: number | null;
  max_arcsec: number | null;
  false_alarm: number | null;
}

export interface StarMark {
  x: number;
  y: number;
  id: string;
  name: string | null;
  mag: number;
  matched: boolean;
  /** A detected star sits where the solution puts this one (server, spec 020 US1). */
  detected?: boolean;
  /** How the page draws it, after the live hold. Page-only; never sent by the server. */
  seen?: boolean;
  error_px: number | null;
}

export interface ObjectMark extends DeepSkyObject {
  x: number;
  y: number;
  radius_px: number;
  minor_px: number;
  /** Image direction of the major axis, degrees clockwise from up. */
  angle_deg: number;
  separation_deg: number;
  inside: boolean;
}

export type Edge = "top" | "right" | "bottom" | "left";

export interface GridLine {
  kind: "ra" | "dec";
  value_deg: number;
  label: string;
  paths: [number, number][][];
  ticks: { x: number; y: number; edge: Edge }[];
}

export interface NearbyMark extends DeepSkyObject {
  separation_deg: number;
  direction_deg: number;
}

export type SolveStatus = "match_found" | "no_match" | "timeout" | "cancelled" | "too_few";

export interface SolveReport {
  pointing_seq?: number;
  name: string | null;
  status: SolveStatus;
  hint: string | null;
  width: number;
  height: number;
  timing_ms: { decode: number; detect: number; solve: number };
  detected: [number, number][];
  used: number;
  pointing: Pointing | null;
  stars: StarMark[];
  objects: ObjectMark[];
  nearby: NearbyMark[];
  grid: GridLine[];
}

export interface LiveReport {
  frame_id: number;
  /** Mid-exposure, on the console's clock, in Unix seconds. */
  time: number;
  pointing_seq: number | null;
  preview_seq: number | null;
  stars: number;
  report: SolveReport;
  guidance?: Guidance;
  up_deg?: number;
}

export interface SessionSite {
  lat_deg: number;
  lon_deg: number;
}

export interface SessionPointing {
  seq: number;
  time: number;
  ra_deg: number;
  dec_deg: number;
  alt_deg?: number;
  az_deg?: number;
  up_deg?: number;
  source?: "upload" | "live";
  frame_id?: number;
}

export interface SessionNode {
  address: string | null;
  token_set: boolean;
  connected: boolean;
  last_frame_age_s: number | null;
  offset_s: number | null;
  camera: {
    model: string;
    width: number;
    height: number;
    exposure_ms: { min: number; max: number };
    gain: { min: number; max: number };
  } | null;
  stars: number | null;
  out_of_range: { setting: "exposure_ms" | "gain"; stored: number; min: number; max: number }[];
}

/** Where a GoTo or second sync is going, in the counted pointing's terms (067). */
export interface GoToDestination {
  alt_deg: number;
  az_deg: number;
  to_go_deg?: number;
}

export interface GoToProgress {
  state: "slewing" | "solving" | "correcting" | "done" | "failed" | "halted";
  correction: number;
  error_arcsec: number | null;
  reason: string | null;
  /** Where the move under way is going, while it runs (067). */
  destination?: GoToDestination;
  /** The target this GoTo was started for; absent for a second sync (FR-030). */
  target_id?: string;
}

/** The mount's counted pointing, from the axis positions the model maps (067). */
export interface CountedPointing {
  source: "counts";
  alt_deg: number;
  az_deg: number;
  ra_deg: number;
  dec_deg: number;
  time: number;
}

export interface SessionMount {
  connected: boolean;
  board: string | null;
  firmware: string | null;
  moving: boolean;
  counted?: CountedPointing;
}

export interface ImagingCamera {
  width_mm: number;
  height_mm: number;
  pitch_um: number;
}

/** The push by hand Track holds: moving, or the place it follows. */
export type SessionTrackPush =
  { state: "moving" } | { state: "following"; ra_deg: number; dec_deg: number; at: number };

/** The place held by a here run, or the place pressed after that run ends (072). */
export interface SessionTrackHere {
  ra_deg: number;
  dec_deg: number;
  ra_text: string;
  dec_text: string;
  constellation: Constellation;
}

export interface SessionTrack {
  wanted: boolean;
  state: "off" | "armed" | "tracking" | "keyhole_wait" | "restarting";
  target?: Target;
  here?: SessionTrackHere;
  ended_reason?: string;
  /** The mount's own words for a `mount_error` ending, while it is the last ending. */
  ended_detail?: string;
  readout?: {
    rms_arcsec: number;
    field_rotation_deg_per_min: number;
    longest_exposure_s?: number | "no limit";
    /** The mean pointing offset's length over the last minute (074 FR-025). */
    distance_arcsec?: number;
    /** The RMS about that mean over the last minute (074 FR-025). */
    scatter_arcsec?: number;
    /** The finder camera's frame-to-frame noise, once measured. */
    noise_arcsec?: number;
    dead_zone_arcsec?: number;
    tracking_offset?: [number, number];
  };
  /** The push by hand Track is holding, absent unless it is moving or followed. */
  push?: SessionTrackPush;
}

export interface SessionRecording {
  on: boolean;
  folder: string;
  since: number;
  frames: number;
  solves: number;
  previews: number;
  ended_reason?: "stopped" | "limit" | "write_failed" | "node_restarted";
  raw?: { wanted: number; saved: number; error?: string };
}

// The imaging camera, as GET /api/imaging relays it (031). Field names and shapes
// mirror the Rust types they come from; keep the two in step.
export interface ImagingRange {
  min: number;
  max: number;
}

export interface ImagingCameraInfo {
  model: string;
  serial: string | null;
  width: number;
  height: number;
  pixel_um: number;
  bits: number;
  bayer: string | null;
  exposure_ms: ImagingRange;
  gain: ImagingRange | null;
  offset: ImagingRange | null;
  binnings: number[];
  cooler: boolean;
}

export interface ImagingStatus {
  temp_c: number | null;
  cooler_power: number | null;
  set_temp_c: number | null;
  exposing: boolean;
}

export interface ImagingSettings {
  exposure_ms: number;
  gain: number | null;
  offset: number | null;
  binning: number;
  roi: { x: number; y: number; width: number; height: number };
  cooler_on: boolean;
  set_temp_c: number | null;
  forward_kib_per_s: number | null;
  save_at_node: boolean;
}

export interface ImagingFrame {
  id: number;
  state: "exposing" | "receiving" | "saved" | "shown" | "failed" | "aborted";
  purpose: string;
  exposure_ms: number;
  /** When it was asked for. Its exposure begins with that, a moment before `start` is known. */
  requested_at?: number;
  start?: number;
  /** The part of the sensor this frame reads out. */
  roi?: ImagingSettings["roi"];
  /** The frame's size in its own pixels, from the header on (057): a centring's pixel is in these. */
  width?: number;
  height?: number;
  bytes?: number;
  received?: number;
  received_at?: number;
  file?: string;
  preview?: string;
  /** `/api/imaging/frames/<id>/crop.jpg`, set when a preview frame is shown (058). */
  crop?: string;
  node_file?: string;
  node_save_error?: string;
  error?: string;
}

export interface ImagingView {
  state: "off" | "no_link" | "no_service" | "no_camera" | "error" | "ready";
  error?: string;
  camera?: ImagingCameraInfo;
  status?: ImagingStatus;
  settings?: ImagingSettings;
  /** Not the console's: what of these settings this page has still to tell it (each.ts). */
  ahead?: ImagingSettingsEdit;
  frame?: ImagingFrame;
  solve?: ImagingSolve;
  relation?: ImagingRelation;
  focus?: ImagingFocus;
  calibration?: ImagingCalibration;
  stack?: StackView;
  steering?: ImagingSteering;
  run?: ImagingRun;
  /** Not the console's either: its own last run, while the page has something else in the place of that. */
  ran?: ImagingRun;
  unfinished_run?: string;
  align?: ImagingAlign;
  /** Only while the camera is ready and the console was told the aperture and the focal length. */
  collimation?: ImagingCollimation;
}

// The collimation check: the main mirror, read on a ring of light from an artificial star.
export type CollimationReading =
  | "starting"
  | "settled"
  | "settling"
  | "moving"
  | "no_star"
  | "too_small"
  | "too_large"
  | "edge"
  | "too_bright"
  | "unclear";

export interface CollimationAdvice {
  do: "through" | "centre" | "uneven" | "lock" | "turn" | "other" | "on" | "back";
  times?: number;
}

export interface CollimationRun {
  state: "running" | "ended";
  since: number;
  exposure_ms: number;
  photos: number;
  frame_id?: number;
  reading: CollimationReading;
  side: "first" | "other" | "both";
  star?: { x_mm: number; y_mm: number; across_mm: number };
  axis?: { x_mm: number; y_mm: number };
  off_mm?: number;
  good?: boolean;
  good_within_mm: number;
  advice?: CollimationAdvice;
  ended_reason?: "stopped" | "failed";
  error?: string;
  restore_error?: string;
}

export type ImagingCollimation = { state: "idle" } | CollimationRun;

export async function postImagingCollimation(): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/collimation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }),
  );
}

export async function deleteImagingCollimation(): Promise<ImagingView> {
  return json(await fetch("/api/imaging/collimation", { method: "DELETE" }));
}

// The finder alignment (050): the imaging centre in the finder camera's frame.
export interface ImagingAlignCentre {
  x: number;
  y: number;
  finder_width: number;
  finder_height: number;
  right_deg: number;
  up_deg: number;
  separation_deg: number;
  on_frame: boolean;
  middle: boolean;
}

export interface ImagingAlign {
  state: "running" | "ended";
  since: number;
  exposure_ms: number;
  frames: number;
  last?: {
    frame_id: number;
    at: number;
    outcome: "measured" | "not_solved" | "no_live_solve";
    error?: string;
    centre?: ImagingAlignCentre;
    unsolved?: number;
    aim?: string;
    done: boolean;
  };
  ended?: "stopped" | "failed";
  error?: string;
}

export async function postImagingAlign(): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/align", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }),
  );
}

export async function deleteImagingAlign(): Promise<ImagingView> {
  return json(await fetch("/api/imaging/align", { method: "DELETE" }));
}

// The console's imaging run (037 and 041), including its latest ending.
export interface ImagingRun {
  id: string;
  state:
    | "slewing"
    | "tracking"
    | "first_frame"
    | "focus_check"
    | "focus_pause"
    | "solving"
    | "centring"
    | "stacking"
    | "paused_by_tracker"
    | "going_back"
    | "ended";
  by: "page" | "mcp" | "plan";
  target: { id: string; name: string; ra_deg: number; dec_deg: number };
  started_at: number;
  elapsed_s: number;
  settings: { subs: number | null; duration_s: number; keep_subs: boolean };
  subs: { stacked: number; dropped: Record<string, number> };
  focus?: {
    verdict: "good" | "slightly_soft" | "clearly_out" | "unmeasurable" | "no_record";
    reading?: number;
    record?: number;
    unit: "arcsec" | "px";
  };
  centring?: { tries: number; offset_arcsec: number; tolerance_arcsec: number };
  stacking_since?: number;
  limit_at?: number;
  pause_ends_at?: number;
  message: string;
  warnings?: string[];
  ended?: { reason: string; at: number; message: string; saved: boolean; track_on: boolean };
  folder?: string;
  /** It is no run: a plain stack that this page has given the shape of one, and what was followed when it began. */
  bare?: { on: string | null };
  /** It is a list of one, which this page shows as a photograph, also between two of its runs (alone.ts). */
  alone?: "on" | "between" | "over";
}

export interface ImagingRunRequest {
  subs?: number;
  duration_s?: number;
  keep_subs?: boolean;
}

async function imagingRunCall(url: string, init: RequestInit): Promise<ImagingView> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("The console did not answer. The run itself is not affected; try again.");
  }
  return json(response);
}

export async function postImagingRun(request: ImagingRunRequest): Promise<ImagingView> {
  return imagingRunCall("/api/imaging/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(request.subs !== undefined ? { subs: request.subs } : {}),
      ...(request.duration_s !== undefined ? { duration_s: request.duration_s } : {}),
      ...(request.keep_subs !== undefined ? { keep_subs: request.keep_subs } : {}),
    }),
  });
}

export async function deleteImagingRun(): Promise<ImagingView> {
  return imagingRunCall("/api/imaging/run", { method: "DELETE" });
}

export async function postImagingRunContinue(anyway: boolean): Promise<ImagingView> {
  return imagingRunCall("/api/imaging/run/continue", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ anyway }),
  });
}

// The console's imaging plan (077): a list of targets imaged in turn through one night.
export type PlanState = "ready" | "waiting" | "running" | "paused" | "resting" | "ended";
export type PlanShare = { duration_s: number } | { until_set: true } | { subs: number };
export type PlanRequestItem = { target: string; mosaic?: PlanMosaicRequest; keep_subs: boolean } & PlanShare;
/** How a mosaic's panels lie: the frame's up, and arcminutes from one to the next across the frame and down it. */
export interface PlanGrid {
  angle_deg: number;
  step_arcmin: [number, number];
}
/** A grid as the console has laid it (101). `turn_deg` is how far the angle goes, where that is known. */
export interface LaidGrid extends PlanGrid {
  fixed: boolean;
  turn_deg?: number;
}
/** A request item that is a grid of panels around its target (095); the share is each panel's. */
export interface PlanMosaicRequest {
  columns: number;
  rows: number;
  /** Arcminutes between panels where someone typed it: a grid with north up. */
  step_arcmin?: number;
  grid?: PlanGrid;
  /** On how many nights each panel gets its share; 1 when left out. */
  nights?: number;
  half?: number[];
  /** Panels given a quarter of the share, mainly for their stars. */
  stars_only?: number[];
  leave_out?: number[];
}
/** A mosaic of the plan's list, whose panels are among its items. */
export interface PlanMosaic {
  name: string;
  columns: number;
  rows: number;
  /** Only where it was typed. */
  step_arcmin?: number;
  grid?: LaidGrid;
  /** The next time within a day in which a panel could be photographed, for one that is held to its hours. */
  window?: [number, number];
  /** Across the frame and down it. */
  covers_arcmin: [number, number];
  /** Each panel number's place in `items`, in turn; null for one left out. */
  panels: (number | null)[];
  /** The item that makes the same mosaic, to send back as it is. */
  request: PlanRequestItem;
}

/** How the console says a mosaic would lie, photographed between these times (101 FR-023). */
export interface MosaicAnswer {
  target: string;
  columns: number;
  rows: number;
  from: number;
  until: number;
  grid: LaidGrid;
  covers_arcmin: [number, number];
}

export interface PlanItem {
  target: string;
  name: string;
  // The item's own share key is present; the other two are absent or null.
  duration_s?: number | null;
  until_set?: boolean | null;
  subs?: number | null;
  keep_subs: boolean;
  /** The run in progress included. */
  stacked_s: number;
  /** The run in progress included. */
  stacked_subs: number;
  runs: number;
  failures: number;
  done: boolean;
  /** Stacked by the night's end, its stacking so far included. */
  expected_s: number;
  short: boolean;
  /** For a panel counted in nights: how many it has had, this one's part included. */
  nights_had?: number;
  /** Beside that: the seconds, or the photos, it still gets in this night. */
  left_s?: number;
  left_subs?: number;
  /** Runs that ended with a saved stack; absent with none. */
  saved_runs?: string[];
  /** Runs counted with no ending seen, so maybe with no saved stack; absent with none. */
  cut_runs?: string[];
  /** For a mosaic's panel: the mosaic's place in the view's `mosaics`, and the panel's number. */
  panel?: { mosaic: number; number: number };
}

export interface PlanExpectedRun {
  item: number;
  start: number;
  stacking_from: number;
  end: number;
  until: "share" | "set" | "dawn";
}

export interface PlanAlert {
  kind: string;
  at: number;
  message: string;
}

export interface PlanView {
  state: PlanState;
  /** Who started it. */
  by: "page" | "mcp" | null;
  items: PlanItem[];
  /** Absent when the list holds no mosaic. */
  mosaics?: PlanMosaic[];
  current: { item: number; target: string; run: string; stacking_since: number | null } | null;
  rest: { alt_deg: number; az_deg: number };
  rest_at_end: boolean;
  next: { at: number } | null;
  night: { end: number; sunrise: number } | null;
  expected: PlanExpectedRun[];
  disk: { need_bytes: number | null; free_bytes: number | null };
  alerts: PlanAlert[];
  message: string;
  /** `cooler_due`: the console couldn't switch the cooler off and tries again every minute. */
  ended: { reason: string; at: number; message: string; rested: boolean; cooler_due?: boolean } | null;
}

/** waiting, running, paused or resting (077 FR-030). */
export function planActive(plan: PlanView | null | undefined): boolean {
  return (
    plan?.state === "waiting" || plan?.state === "running" || plan?.state === "paused" || plan?.state === "resting"
  );
}

/**
 * undefined: the console serves no plan (404, 405, or 409 "this console runs no imaging plan");
 * null: no plan, or a 200 JSON body without an items list; else the view. Throws for anything
 * else: no answer, a body that is not JSON (an older console's page), any other status.
 */
export async function getImagingPlan(): Promise<PlanView | null | undefined> {
  const response = await fetch("/api/imaging/plan");
  if (response.status === 404 || response.status === 405) return undefined;
  if (response.status === 409) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    if (body?.error === "this console runs no imaging plan") return undefined;
    throw new ApiError(body?.error ?? "409 Conflict");
  }
  if (response.status !== 200) throw new ApiError(`${response.status} ${response.statusText}`);
  const body: unknown = await response.json();
  const view = body as PlanView | null;
  return view !== null && typeof view === "object" && Array.isArray(view.items) ? view : null;
}

async function imagingPlanCall<T>(url: string, method: "PUT" | "POST", body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("The console did not answer. Try again.");
  }
  return json(response);
}

/** null when the list sent is empty: the plan is cleared (D4). */
export async function putImagingPlan(items: PlanRequestItem[]): Promise<PlanView | null> {
  return imagingPlanCall("/api/imaging/plan", "PUT", { items });
}

export async function putImagingPlanRestAtEnd(restAtEnd: boolean): Promise<PlanView> {
  return imagingPlanCall("/api/imaging/plan/rest_at_end", "PUT", { rest_at_end: restAtEnd });
}

/** With `carryOn`, an ended plan goes on from what each target has stacked (095). */
export async function postImagingPlanStart(carryOn = false): Promise<PlanView> {
  return imagingPlanCall("/api/imaging/plan/start", "POST", carryOn ? { carry_on: true } : {});
}

/** null when no plan is set. */
export async function postImagingPlanStop(rest: boolean): Promise<PlanView | null> {
  return imagingPlanCall("/api/imaging/plan/stop", "POST", { rest });
}

// The calibration library and sets of darks or flats in the imaging view (034).
export interface CalibrationMaster {
  id: string;
  kind: "dark" | "flat";
  made_at: number;
  frames: number;
  checked: boolean;
  gain: number | null;
  offset: number | null;
  binning: number;
  set_temp_c: number | null;
  temp_c: number | null;
  exposure_ms: number;
  bad_pixels: number | null;
  label: string | null;
  imaging_angle_deg: number | null;
  /** The camera it was made with, and the part of the sensor that was read, in binned pixels. */
  model?: string;
  serial?: string | null;
  width?: number;
  height?: number;
  origin_x?: number;
  origin_y?: number;
  bits?: number;
  bayer?: string | null;
  /** Flats from before the optics changed. No photo gets them any more. */
  set_aside?: true;
}

export interface CalibrationMatch {
  frame?: number;
  dark: string | null;
  flat: string | null;
  bad_pixels: number | null;
  missing: string[];
  flat_turned_deg?: number;
}

export interface CalibrationSet {
  id: string;
  kind: "dark" | "flat";
  state: "offset" | "frames" | "search" | "needs_darks" | "flat_darks" | "done" | "failed" | "stopped";
  wanted: number;
  taken: number;
  exposure_ms: number;
  label?: string;
  offset_level?: number;
  level?: number;
  level_share?: number;
  darks_taken?: number;
  not_dark?: boolean;
  error?: string;
}

export interface ImagingCalibration {
  masters: CalibrationMaster[];
  error?: string;
  match?: CalibrationMatch;
  set?: CalibrationSet;
}

// The live stack carried by the imaging view (035).
export interface StackDropped {
  not_solved: number;
  too_few_stars: number;
  solver_failed: number;
  soft: number;
  off_field: number;
  solve_differs: number;
  settings: number;
  frame_failed: number;
  unreadable: number;
  behind: number;
  unprocessed: number;
  not_steady?: number;
}

export interface StackView {
  state: "stacking" | "ended";
  id: string;
  started_at: number;
  options: { reject: boolean; focus_gate: boolean; gains: [number, number, number]; stretch: number; subs?: number };
  taken: number;
  stacked: number;
  queued: number;
  dropped: StackDropped;
  exposure_s: number;
  /** The first sub it took, which the others are laid on. */
  reference?: {
    frame_id: number;
    width: number;
    height: number;
    ra_deg: number;
    dec_deg: number;
    up_east_of_north_deg: number;
    arcsec_per_px: number;
    exposure_ms: number;
  };
  missing?: ("dark" | "flat" | "bad_pixels")[];
  focus_median_arcsec?: number;
  preview?: string;
  /** Why no sub is taken while Track ends or restarts (073 FR-014). */
  paused?: { reason: string; words: string };
  /** The subs were shortened to keep corner stars round (074 FR-026). */
  shortened?: { asked_s: number; taken_s: number };
  ended_at?: number;
  ended_reason?: "stopped" | "camera" | "count";
  error?: string;
  files?: { fits?: string; png?: string; json: string };
  save_error?: string;
}

export interface StackStart {
  reject?: boolean;
  focus_gate?: boolean;
  gains?: [number, number, number];
  stretch?: number;
  subs?: number;
}

// Tracking steered by the subs, carried by the imaging and session views (040).
export interface ImagingSteering {
  smear_px: number;
  on: boolean;
  step_share: number;
  rate_share: number;
  source: "subs" | "tracker" | "none";
  holding: boolean;
  steady: boolean;
  waiting: boolean;
  pause?: string;
  subs: number;
  dropped_not_steady: number;
  far_arcsec?: number;
  last?: { time: number; east_arcsec: number; north_arcsec: number };
  exposure_s?: number;
  limited: boolean;
  over_limit: boolean;
  longest_exposure_s?: number | "no limit";
  would_take_s?: number;
  error_rms_arcsec?: number;
  error_rms_px?: number;
  drift_arcsec?: number;
  drift_px?: number;
}

// An imaging solve and what the console keeps between the two cameras, as
// GET /api/imaging relays them (032). Field names and shapes mirror the Rust
// types they come from; keep the two in step.
export interface ImagingSolveHint {
  source: "pointing" | "last_solve" | "target" | "none";
  ra_deg?: number;
  dec_deg?: number;
  radius_deg: number;
  fov_deg?: number;
}

export interface ImagingSolve {
  frame_id: number;
  state: "solving" | "solved" | "failed";
  requested_at: number;
  solver: string;
  hint: ImagingSolveHint;
  ra_deg?: number;
  dec_deg?: number;
  up_east_of_north_deg?: number;
  arcsec_per_px?: number;
  mirrored?: boolean;
  cd_deg?: number[][];
  stars?: number;
  warning?: string;
  took_ms?: number;
  file?: string;
  reason?: string;
  error?: string;
  detail?: string;
}

export interface ImagingRelation {
  scale?: { arcsec_per_px: number; frame_id: number; at?: number };
  focal_length_mm?: number;
  aim?: { x: number; y: number };
  angle_deg?: number;
  /** The camera's turn against the tube, once it is known (101). */
  turn_deg?: number;
  mirrored?: boolean;
  readings?: number;
  set_aside?: number;
  held?: boolean;
  last?: {
    frame_id: number;
    outcome: "measured" | "replaced" | "set_aside" | "no_live_pointing" | "moving" | "off_frame";
  };
  field?: { width_arcsec: number; height_arcsec: number };
}

// The focus reading, the focus region, the focus record and the focus aid, as
// GET /api/imaging relays them (033). Field names and shapes mirror the Rust
// types they come from; keep the two in step.
export interface ImagingFocusSized {
  value: number;
  at: number;
  // The altitude the size was read at, when known (054).
  alt_deg?: number;
  /** An earlier night's part, kept but out of use after Redo (075 FR-012). */
  set_aside?: boolean;
}

export interface ImagingFocusAid {
  state: "starting" | "finding" | "running" | "ended";
  check: boolean;
  stage?: "rough" | "fine";
  // The one-off tile this run reads, if asked for one (075 US1); the page names
  // it in place of the kept region's line (075 US6).
  tile?: { col: number; row: number };
  rough_frame?: number;
  star?: FocusStar;
  field?: boolean;
  whole?: FocusWhole;
  whole_sensor?: boolean;
  since: number;
  exposure_ms: number;
  readings: number;
  cadence_ms?: number;
  last?: {
    frame_id: number;
    at: number;
    state: "reading" | "settling" | "too_few_stars" | "far_out";
    value?: number;
    stars?: number;
    // The altitude the frame was read at, when known (054).
    alt_deg?: number;
  };
  median?: { value: number; readings: number };
  best?: number;
  trend?: "better" | "worse" | "same";
  found: boolean;
  verdict?: "good" | "slightly_soft" | "clearly_out" | "unmeasurable" | "no_record";
  // Whether the telescope follows the sky for a focus star aid (103), with what
  // keeps it `waiting`; `off` after a Stop. Absent for any other aid.
  follow?: { state: "following" | "waiting" | "off"; reason?: string };
  // The record the verdict is compared with; `carried` when it was carried to the
  // reading's altitude (054).
  reference?: {
    value: number;
    of: "tonight" | "earlier";
    carried?: { from: number; from_alt_deg: number; alt_deg: number };
  };
  history: (number | null)[];
  ended_reason?: "stopped" | "done" | "failed" | "no_region";
  error?: string;
  restore_error?: string;
}

// Unlike the focus reading, the star's sizes and places always use sensor pixels.
export interface FocusStar {
  window: ImagingSettings["roi"];
  x: number;
  y: number;
  last_px?: number;
  px?: number;
  held: number;
  best_px?: number;
  passed: boolean;
  found: boolean;
  saturated: boolean;
  lost: number;
  picks: number;
  history: (number | null)[];
  frame_id?: number;
}

export interface FocusWhole {
  px: number;
  stars: number;
}

export interface ImagingFocus {
  unit: "arcsec" | "px";
  arcsec_per_px?: number;
  region?: {
    col: number;
    row: number;
    x: number;
    y: number;
    width: number;
    height: number;
    source: "found" | "fixed" | "provisional";
  };
  record?: { tonight?: ImagingFocusSized; earlier?: ImagingFocusSized };
  aid?: ImagingFocusAid;
}

export interface ImagingFocusAsk {
  exposure_ms?: number;
  star?: boolean;
  find?: boolean;
  tile?: { col: number; row: number };
  check?: boolean;
}

export type ImagingSettingsEdit = Partial<Omit<ImagingSettings, "roi">>;

// The finder camera's focus aid (051): sizes in the finder camera's pixels.
export interface FinderFocus {
  state: "running" | "ended";
  since: number;
  readings: number;
  cadence_ms?: number;
  last?: {
    frame_id: number;
    state: "reading" | "settling" | "too_few_stars" | "far_out";
    value?: number;
    stars: number;
    detected: number;
  };
  median?: { value: number; readings: number };
  best?: number;
  trend?: "better" | "worse" | "same";
  found: boolean;
  history: (number | null)[];
  ended?: "stopped" | "failed";
  error?: string;
}

export async function postFinderFocus(): Promise<{ focus: FinderFocus | null }> {
  return json(
    await fetch("/api/finder-camera/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }),
  );
}

export async function deleteFinderFocus(): Promise<{ focus: FinderFocus | null }> {
  return json(await fetch("/api/finder-camera/focus", { method: "DELETE" }));
}

export async function getImaging(): Promise<ImagingView> {
  return json(await fetch("/api/imaging"));
}

export async function postImagingStack(body: StackStart): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/stack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

export async function deleteImagingStack(): Promise<ImagingView> {
  return json(await fetch("/api/imaging/stack", { method: "DELETE" }));
}

export async function postCalibrationDarks(count: number, anyway?: boolean): Promise<ImagingCalibration> {
  return json(
    await fetch("/api/imaging/calibration/darks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anyway ? { count, anyway: true } : { count }),
    }),
  );
}

export async function postCalibrationFlats(count: number, label: string): Promise<ImagingCalibration> {
  return json(
    await fetch("/api/imaging/calibration/flats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ count, label }),
    }),
  );
}

export async function postCalibrationFlatDarks(anyway?: boolean): Promise<ImagingCalibration> {
  return json(
    await fetch("/api/imaging/calibration/flats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(anyway ? { darks: true, anyway: true } : { darks: true }),
    }),
  );
}

export async function getCalibration(): Promise<ImagingCalibration> {
  return json(await fetch("/api/imaging/calibration"));
}

export async function deleteCalibration(id: string): Promise<ImagingCalibration> {
  return json(await fetch(`/api/imaging/calibration/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

export async function putImagingSettings(edit: ImagingSettingsEdit): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edit),
    }),
  );
}

export async function postImagingFrame(): Promise<ImagingView> {
  return json(await fetch("/api/imaging/frame", { method: "POST" }));
}

export async function postImagingSolve(): Promise<ImagingView> {
  return json(await fetch("/api/imaging/solve", { method: "POST" }));
}

export async function postImagingFocus(ask: ImagingFocusAsk): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ask),
    }),
  );
}

export async function deleteImagingFocus(): Promise<ImagingView> {
  return json(await fetch("/api/imaging/focus", { method: "DELETE" }));
}

export async function postImagingFocusPick(body: Record<string, never>): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/focus/pick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

/** The settings edit leaves `roi` out, so the whole sensor is a call of its own. */
export async function putImagingWholeSensor(): Promise<ImagingView> {
  return json(
    await fetch("/api/imaging/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roi: null }),
    }),
  );
}

export interface PointingModel {
  syncs: number;
  epoch: number;
  ia: number | null;
  ie: number | null;
  base_tilt?: { deg: number; toward_deg: number };
  fixed?: { ca: number; npae: number; tf: number; camera: number };
  rms_arcsec: number;
  needs: number;
}

export interface SessionMotion {
  by: "page" | "mcp" | "plan";
  tool: string;
  since: number;
}

/** A move the console makes on its axes, as the session reports it (055). */
export interface SessionAxisMove {
  tool: string;
  state: string;
  reason?: string;
}

export interface McpStatus {
  enabled: boolean;
  local_only: boolean;
  urls: string[];
  allowed_hosts: string[];
}

/** One heater of the box, by the letter of its socket (099). */
export interface DewHeater {
  socket: string;
  /** What it warms, once somebody has said so. Empty where nothing hangs on that socket. */
  name?: string;
  percent: number;
  amps: number;
}
/** What the box reads. Without its air sensor there is nothing of the air. */
export interface DewView {
  /** The box runs its heaters by itself. */
  auto: boolean;
  air_c?: number;
  humidity?: number;
  dew_point_c?: number;
  likely: boolean;
  heaters: DewHeater[];
}
/** The one thing that is the matter with an accessory, as the console judges it, and the sockets it is about. */
export interface Problem {
  kind: "vanished" | "no_driver" | "held" | "gone" | "no_answer" | "no_air" | "no_current" | "off";
  sockets?: string[];
}
/** What is plugged into the telescope's computer besides its cameras and the mount. */
export interface Accessory {
  id: string;
  kind: "dew_heaters";
  model: string;
  state: "left_out" | "no_link" | "not_plugged_in" | "waiting" | "starting" | "ready" | "not_answering";
  /** Somebody has looked at it. */
  seen: boolean;
  /** The console's time of the last good reading. */
  read_at?: number;
  problem?: Problem;
  /** Only while it is `ready`. */
  dew?: DewView;
}

/** Each write about an accessory answers the whole list. */
interface Accessories {
  accessories: Accessory[];
}
const accessory = (id: string) => `/api/accessories/${encodeURIComponent(id)}`;

/** `names`: what each socket warms, for those that are named. `tonight`: whether it is used, or left out until tomorrow. */
export async function putAccessory(
  id: string,
  edit: { seen: true } | { names: Record<string, string> } | { tonight: boolean },
): Promise<Accessories> {
  return json(
    await fetch(accessory(id), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edit),
    }),
  );
}

/** What the heaters are to do: what the air needs, or these levels in percent. A socket that isn't named keeps its own. */
export type Heat = { auto: true } | { percent: Record<string, number> };
/** Answered once the box itself shows it, which can take half a minute. */
export async function putAccessoryHeat(id: string, heat: Heat): Promise<Accessories> {
  return json(
    await fetch(`${accessory(id)}/dew`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(heat),
    }),
  );
}

/** Have it started once more, as soon as the telescope rests. */
export async function postAccessoryUse(id: string): Promise<Accessories> {
  return json(
    await fetch(`${accessory(id)}/use`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }),
  );
}

export async function deleteAccessory(id: string): Promise<Accessories> {
  return json(await fetch(accessory(id), { method: "DELETE" }));
}

/** A finished picture on the telescope's computer. */
export interface FinishedRun {
  /** Its folder, under `runs/`. */
  folder: string;
  /** The photograph's own id. A plain stack has none. */
  run?: string;
  /** What it is of. A plain stack has only what its folder says, with dashes for gaps, or nothing. */
  target?: string;
  target_id?: string;
  /** What the mosaic is of, where it is one of its panels. */
  mosaic?: string;
  started_at: number;
  ended_at: number;
  reason: string;
  stacked: number;
  exposure_s: number;
  keep_subs: boolean;
  /** Where that is not the usual one. */
  stretch?: number;
  picture: string;
  fits?: string;
}

/** All of them, the newest first. */
export async function getFinishedRuns(): Promise<FinishedRun[]> {
  const { runs } = await json<{ runs?: FinishedRun[] }>(await fetch("/api/imaging/runs"));
  return Array.isArray(runs) ? runs : [];
}

export async function getMcp(): Promise<McpStatus> {
  return json(await fetch("/api/mcp"));
}

export interface MountSky {
  tube_alt_deg: number;
  zero_counts: [number, number] | null;
  power_cycled?: boolean;
  night_utc?: string;
}

export interface DatabaseView {
  name: string;
  min_fov_deg: number;
  max_fov_deg: number;
}

export interface ObservingSession {
  session_kind?: SessionKind;
  motion?: SessionMotion;
  track?: SessionTrack;
  recording?: SessionRecording;
  imaging_camera?: ImagingCamera;
  backlash?: { alt_deg?: number; az_deg?: number };
  goto?: GoToProgress;
  /** The planner's refusal, omitted when an idle GoTo would be accepted. */
  goto_refusal?: string;
  model?: PointingModel;
  mount?: SessionMount;
  site: SessionSite | null;
  min_alt_deg?: number;
  /** The run's centring idle limit, omitted at its default of 4 (093). */
  centre_idle?: number;
  target?: Target | null;
  pointing?: SessionPointing | null;
  time?: number;
  guidance?: Guidance;
  node?: SessionNode;
  camera_settings?: { exposure_ms: "auto" | number; gain: "auto" | number; sigma: number };
  aim?: { x: number; y: number; source?: "measured" };
  /** The imaging camera's state with its solve and relation (032). */
  imaging?: ImagingView;
  /** The last axis move the console made: a nudge's or a guard's, and its state (055). */
  axis_move?: SessionAxisMove;
  /** How far the live views are turned, degrees counter-clockwise; omitted until set. */
  chart_rotation_deg?: number;
  field?: {
    fov_deg: number | null;
    db_min_fov_deg: number;
    db_max_fov_deg: number;
    unsolved_s: number;
    database?: DatabaseView & { reason: "only" | "first" | "solved" | "field" };
    databases?: DatabaseView[];
  };
  /** The drawn sky of `--mount-sky`, present only in that mode. */
  mount_sky?: MountSky;
}

export class ApiError extends Error {}

export async function postTrack(on: boolean, here?: boolean): Promise<ObservingSession> {
  return json(
    await fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on, here }),
    }),
  );
}

export type NudgeDirection = "up" | "right" | "down" | "left";
export type NudgeStep = "fine" | "coarse";
/** Whose view the arrows follow: the mount's, the finder camera's or the imaging camera's (055). */
export type NudgeView = "mount" | "finder_camera" | "imaging_camera";

/** The step a press made: the offset in the mount's view, and whether Track made it (055). */
export interface Nudged {
  up_arcsec: number;
  right_arcsec: number;
  moved: "axes" | "track";
}

export async function postNudge(direction: NudgeDirection, step: NudgeStep, view: NudgeView): Promise<Nudged> {
  return json(
    await fetch("/api/mount/nudge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction, step, view }),
    }),
  );
}

export async function postRecord(on: boolean): Promise<ObservingSession> {
  return json(
    await fetch("/api/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on }),
    }),
  );
}

export async function postRecordRaw(frames: number): Promise<ObservingSession> {
  return json(
    await fetch("/api/record/raw", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frames }),
    }),
  );
}

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // Not JSON: keep the status line.
    }
    throw new ApiError(message);
  }
  return (await response.json()) as T;
}

export async function setAim(frame_id: number, x: number, y: number): Promise<ObservingSession> {
  return json(
    await fetch("/api/aim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frame_id, x, y }),
    }),
  );
}

export async function getTargets(query: string, signal?: AbortSignal): Promise<TargetMatch[]> {
  return json(await fetch(`/api/targets?${new URLSearchParams({ q: query })}`, { signal }));
}

/** These two say all there is to say by their address. */
export async function postMotion(route: "/api/goto" | "/api/model/second-sync"): Promise<void> {
  await json(await fetch(route, { method: "POST" }));
}

/** Somebody has looked, and the cables are free: the console counts its turns from here. */
export async function postCableFree(): Promise<ObservingSession> {
  return json(await fetch("/api/goto/cable-free", { method: "POST" }));
}

export interface StopReply {
  stopped: boolean;
  acknowledged?: boolean;
}

/** Stop deliberately carries no bearer token. */
export async function postStop(signal?: AbortSignal): Promise<StopReply> {
  return json(await fetch("/api/stop", { method: "POST", ...(signal && { signal }) }));
}

export async function resetModel(what: "night" | "fixed"): Promise<void> {
  await json(
    await fetch("/api/model/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ what }),
    }),
  );
}
