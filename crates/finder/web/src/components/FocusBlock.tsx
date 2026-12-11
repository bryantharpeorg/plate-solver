// The Focus block (033 US6): the focus reading as one large number, the focus aid's
// controls, and its verdicts against this camera's own focus record, never a fixed
// number. Existing ink tokens and currentColor only, so it is red at night with
// everything else.
import { useState } from "react";
import {
  deleteImagingFocus,
  postImagingFocus,
  postImagingFocusPick,
  putImagingWholeSensor,
  type FocusStar,
  type ImagingCameraInfo,
  type ImagingFocusAid,
  type ImagingFocusSized,
  type ImagingView,
} from "../api";

const STANDING =
  "A focus reading is the size of the stars in the focus region: smaller is sharper. The console judges it " +
  "against this camera's own focus record and never against a fixed number, because seeing, collimation and a " +
  "warm mirror enlarge stars too. Use a field of stars away from any bright nebula.";
const PX_NOTE =
  "No imaging scale is known yet, so sizes are in sensor pixels. Solve an imaging frame, or start the console with --focal-length-mm.";
const SPARSE = "Try a longer Focus frame time, or a field with more stars.";
const TURNING =
  "Turn the focuser one way until the reading has passed its lowest and risen again, then come back to the lowest.";
const PASSED = "Passed through focus and came back to the best so far.";
const NONE = "—";

const TREND_WORDS: Record<NonNullable<ImagingFocusAid["trend"]>, string> = {
  better: "Sharper than before the last change",
  worse: "Softer than before the last change",
  same: "About the same as before the last change",
};

const tileName = (col: number, row: number) =>
  [
    ["top left", "top centre", "top right"],
    ["middle left", "centre", "middle right"],
    ["bottom left", "bottom centre", "bottom right"],
  ][row]?.[col] ?? "";

// The status line of the reading block, by what the last imaging frame was.
function lastStatus(aid: ImagingFocusAid, size: (v: number) => string): string {
  const last = aid.last;
  if (last == null) return "Waiting for the first imaging frame";
  const stars = last.stars != null ? ` · ${last.stars} stars` : "";
  switch (last.state) {
    case "reading":
      return aid.median?.readings === 3
        ? `Median of the last 3 imaging frames${stars}`
        : `${aid.median?.readings ?? 0} of 3 imaging frames since the last change${stars}`;
    case "settling":
      return "Settling after a change";
    case "too_few_stars":
      return `Not measurable: ${last.stars ?? 0} stars in the focus region, and 5 are needed`;
    case "far_out":
      return last.value != null ? `Far out of focus: stars about ${size(last.value)} across` : "Far out of focus";
  }
}

// The verdict against the record, in its own words: no line says focus is good
// without naming the record it is compared with (033 FR-032).
function verdictWords(aid: ImagingFocusAid, size: (v: number) => string): string | null {
  const verdict = aid.verdict;
  if (verdict == null) return null;
  if (verdict === "no_record")
    return "No focus record for this camera yet. Run the focus aid through focus to make one.";
  if (verdict === "unmeasurable")
    return aid.last?.state === "too_few_stars"
      ? "Not measurable: too few stars in the focus region."
      : "Not measurable: the reading did not settle.";
  const reference = aid.reference;
  if (reference != null && aid.median != null) {
    const where = reference.of === "tonight" ? " tonight" : " from earlier nights";
    // The record, named with its altitude and, when carried, as it reads at the reading's (054).
    const carried = reference.carried;
    const record =
      carried != null
        ? `${size(carried.from)} at ${carried.from_alt_deg.toFixed(0)}°${where}, as it reads at ${carried.alt_deg.toFixed(0)}°: ${size(reference.value)}`
        : `${size(reference.value)}${where}`;
    const pct = Math.round((aid.median.value / reference.value - 1) * 100);
    if (verdict === "good") return `Within 10% of the focus record of ${record}.`;
    if (verdict === "slightly_soft") return `Slightly soft: ${pct}% larger than the focus record of ${record}.`;
    return `Clearly out: ${pct}% larger than the focus record of ${record}.`;
  }
  if (verdict === "clearly_out") return "Clearly out: the stars are too large to measure.";
  return null;
}

// The history as ink bars: one currentColor bar a measured frame, 36 units tall at
// the largest value shown, and an empty place for an unmeasurable one (033 US6-S5).
function History({ values, star = false }: { values: (number | null)[]; star?: boolean }) {
  const shown = values.slice(-60);
  const numbers = shown.filter((v): v is number => v != null);
  const max = numbers.length > 0 ? Math.max(...numbers) : null;
  return (
    <svg
      data-focus-history
      role="img"
      aria-label={
        star
          ? `Sizes of the focus star over the last ${shown.length} frames`
          : `Focus readings of the last ${shown.length} imaging frames`
      }
      viewBox={`0 0 ${shown.length * 4} 40`}
      width="100%"
      height="40"
      preserveAspectRatio="none"
    >
      {shown.map((v, i) => {
        if (v == null || max == null || max <= 0) return null;
        const h = (36 * v) / max;
        return <rect key={i} x={i * 4} width="3" height={h.toFixed(1)} y={(40 - h).toFixed(1)} fill="currentColor" />;
      })}
    </svg>
  );
}

// The star's history as a line (075 FR-031): 4-unit slots, 40 units tall, the
// smallest and largest measured sizes shown, one polyline a run of frames, a
// short line for a lone frame and a tick at the first smallest size.
function StarHistory({ values }: { values: (number | null)[] }) {
  const shown = values.slice(-60);
  const numbers = shown.filter((v): v is number => v != null);
  const lo = numbers.length > 0 ? Math.min(...numbers) : null;
  const hi = numbers.length > 0 ? Math.max(...numbers) : null;
  const span = lo != null && hi != null ? Math.max(hi - lo, hi / 10) : null;
  const x = (i: number) => 4 * i + 2;
  const y = (v: number) => (lo != null && span != null && span > 0 ? 36 - (32 * (v - lo)) / span : 36);
  const point = (i: number, v: number) => `${x(i)},${y(v).toFixed(1)}`;
  const runs: { start: number; values: number[] }[] = [];
  shown.forEach((v, i) => {
    if (v == null) return;
    const last = runs[runs.length - 1];
    if (last != null && last.start + last.values.length === i) last.values.push(v);
    else runs.push({ start: i, values: [v] });
  });
  const firstSmallest = lo != null ? shown.findIndex((v) => v === lo) : -1;
  return (
    <>
      <svg
        data-focus-history
        role="img"
        aria-label={`Sizes of the focus star over the last ${shown.length} frames`}
        viewBox={`0 0 ${shown.length * 4} 40`}
        width="100%"
        height="40"
        preserveAspectRatio="none"
      >
        {runs.map((run) => {
          if (run.values.length === 1) {
            const only = run.values[0]!;
            return (
              <line
                key={run.start}
                x1={x(run.start) - 1}
                y1={y(only).toFixed(1)}
                x2={x(run.start) + 1}
                y2={y(only).toFixed(1)}
                stroke="currentColor"
                vectorEffect="non-scaling-stroke"
              />
            );
          }
          return (
            <polyline
              key={run.start}
              points={run.values.map((v, j) => point(run.start + j, v)).join(" ")}
              stroke="currentColor"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        {lo != null && firstSmallest >= 0 && (
          <line
            x1={x(firstSmallest)}
            y1={y(lo) - 4}
            x2={x(firstSmallest)}
            y2={y(lo) + 4}
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {lo != null && hi != null && (
        <p className="quiet">{`Smallest ${lo.toFixed(2)} px · largest ${hi.toFixed(2)} px`}</p>
      )}
    </>
  );
}

// The focus star's close-up (075 FR-030): the frame's preview cropped to the
// square of S sensor pixels centred on the measured star, shown at a whole-number
// zoom so its pixels stay crisp. A bayer pattern's 2 × 2 cell is kept whole.
function StarCloseUp({ star, camera }: { star: FocusStar; camera?: ImagingCameraInfo }) {
  const cell = camera?.bayer ? 2 : 1;
  const unit = 2 * cell;
  const shorter = Math.min(star.window.width, star.window.height);
  const S = star.px != null ? Math.floor(Math.min(Math.max(6 * star.px, 48), shorter) / unit) * unit : 48;
  const side = Math.max(1, Math.floor(240 / (S / cell))) * (S / cell);
  return (
    <svg
      role="img"
      aria-label={`The focus star close up, imaging frame ${star.frame_id}`}
      width={side}
      height={side}
      viewBox={`${star.x - S / 2} ${star.y - S / 2} ${S} ${S}`}
      className="photo block border border-ink bg-photo [image-rendering:pixelated]"
    >
      <image
        href={`/api/imaging/frames/${star.frame_id}/preview.jpg`}
        x={star.window.x}
        y={star.window.y}
        width={star.window.width}
        height={star.window.height}
        preserveAspectRatio="none"
      />
    </svg>
  );
}

function StarPart({ star, scale, camera }: { star: FocusStar; scale?: number; camera?: ImagingCameraInfo }) {
  const held = star.held < 5 ? `${star.held} of 5` : "5";
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-3">
        <p className="text-[2.35rem] font-[680] tracking-[-0.02em] sm:text-[2.75rem]">
          {star.px != null ? `${star.px.toFixed(2)} px` : NONE}
        </p>
        {star.px != null && scale != null && <p className="quiet">{(star.px * scale).toFixed(2)}″</p>}
      </div>
      {star.frame_id != null && <StarCloseUp star={star} camera={camera} />}
      <p role="status">{`The focus star · middle of the last ${held} frames`}</p>
      {star.best_px != null && <p>{`Best so far ${star.best_px.toFixed(2)} px`}</p>}
      {star.found ? (
        <p>{PASSED}</p>
      ) : star.passed && star.best_px != null ? (
        <p>{`Rising again: you have passed the lowest. Come back to ${star.best_px.toFixed(2)} px.`}</p>
      ) : (
        <p>{TURNING}</p>
      )}
      {star.saturated && (
        <p>The focus star is saturated: lower the gain or the Focus frame time, or pick another star.</p>
      )}
      {star.lost > 0 && (
        <p>{`The focus star is lost: ${star.lost} frames without it. After 3 Focus goes back to rough focus.`}</p>
      )}
      <StarHistory values={star.history} />
    </>
  );
}

function RoughPart({ frame }: { frame?: number }) {
  return (
    <>
      <p role="status">
        {frame != null
          ? "Rough focus: no star is small enough to measure yet."
          : "Picking the focus star on a whole imaging frame"}
      </p>
      {frame != null && (
        <>
          <img
            src={`/api/imaging/frames/${frame}/preview.jpg`}
            alt={`The whole imaging frame ${frame}, binned`}
            className="photo block h-auto w-full border border-ink bg-photo"
          />
          <div className="overflow-auto border border-ink bg-photo">
            <img
              src={`/api/imaging/frames/${frame}/crop.jpg`}
              alt={`The brightest spot of imaging frame ${frame}, close up`}
              className="photo block h-auto max-w-none"
            />
          </div>
          <p className="quiet">
            Rough-focus on a bright star first: turn the focuser until the brightest spot is as small as you can make
            it. Focus moves on to the focus star's size by itself.
          </p>
        </>
      )}
    </>
  );
}

export function FocusBlock({ view, refresh }: { view: ImagingView; refresh: () => Promise<void> | void }) {
  // The observer's frame time survives the one-second reads.
  const [time, setTime] = useState("1000");
  const [refusal, setRefusal] = useState<string | null>(null);
  const focus = view.focus;
  if (focus == null) return null;
  const aid = focus.aid;
  const running = aid != null && aid.state !== "ended";
  const unit = focus.unit === "arcsec" ? "″" : " px";
  const size = (v: number) => `${v.toFixed(2)}${unit}`;

  const send = async (request: () => Promise<unknown>) => {
    setRefusal(null);
    try {
      await request();
    } catch (e) {
      setRefusal(e instanceof Error ? e.message : "The focus aid could not be reached.");
      return;
    }
    await refresh();
  };

  let regionLine: string | null = null;
  const kept = focus.region;
  if (running && aid?.tile != null) {
    const read = tileName(aid.tile.col, aid.tile.row);
    regionLine =
      kept != null
        ? `Reading the ${read} tile once; the focus region stays the ${tileName(kept.col, kept.row)} tile.`
        : `Reading the ${read} tile once.`;
  } else if (kept != null) {
    const name = tileName(kept.col, kept.row);
    regionLine =
      kept.source === "provisional"
        ? `Focus region: the ${name} tile for now. The sharpest tile is found once the stars are small enough to measure.`
        : `Focus region: the ${name} tile, ${kept.source === "found" ? "found from an imaging frame" : "set by hand"}.`;
  }

  // A record part with its altitude as `at N°`; without one, `with no altitude` while the
  // latest reading has an altitude to compare it with (054).
  const sized = (part: ImagingFocusSized) => {
    if (part.alt_deg != null) return `${size(part.value)} at ${part.alt_deg.toFixed(0)}°`;
    return aid?.last?.alt_deg != null ? `${size(part.value)} with no altitude` : size(part.value);
  };
  let recordLine: string | null = null;
  const record = focus.record;
  if (record?.tonight != null && record.earlier != null)
    recordLine = `Focus record: ${sized(record.tonight)} tonight · ${sized(record.earlier)} on earlier nights.`;
  else if (record?.tonight != null) recordLine = `Focus record: ${sized(record.tonight)} tonight.`;
  else if (record?.earlier != null) recordLine = `Focus record: ${sized(record.earlier)} on earlier nights.`;

  const ended = aid?.state === "ended";
  const stopped = ended && aid.ended_reason === "stopped";
  const done = ended && aid.ended_reason === "done";
  const startedStatus =
    aid?.state === "starting"
      ? "Starting the focus aid"
      : aid?.state === "finding"
        ? "Finding the focus region on a full imaging frame"
        : null;
  const endedStatus = stopped
    ? "Focus aid stopped."
    : done
      ? aid.field
        ? "Focusing ended: the field was read once."
        : "Focus check done."
      : null;
  const endedAlert =
    ended && aid.ended_reason != null && !stopped && !done ? `Focus aid stopped: ${aid.error ?? ""}.` : null;
  const restoreAlert =
    aid?.restore_error != null ? `The camera's settings were not put back: ${aid.restore_error}.` : null;
  // While the aid looks for its region again, the readings it has kept still show (054).
  const showReading =
    aid != null &&
    aid.stage == null &&
    aid.whole == null &&
    (aid.state === "running" || (aid.state === "finding" && aid.readings > 0) || done);
  const verdict = aid != null ? verdictWords(aid, size) : null;
  const roi = view.settings?.roi;
  const camera = view.camera;
  const wholeSensor =
    roi != null &&
    camera != null &&
    roi.x === 0 &&
    roi.y === 0 &&
    roi.width === camera.width &&
    roi.height === camera.height;
  const partialSensor = !running && roi != null && camera != null && !wholeSensor;

  return (
    <section aria-labelledby="focus-title" className="space-y-3">
      <h2 id="focus-title" className="section-title">
        Focus
      </h2>
      <div className="space-y-3 border-y border-rule py-4">
        <p className="quiet">{STANDING}</p>
        {focus.unit === "px" && <p className="quiet">{PX_NOTE}</p>}
        {!done && regionLine != null && <p className="quiet">{regionLine}</p>}
        {!done && recordLine != null && <p className="quiet">{recordLine}</p>}
        {running ? (
          <div className="flex flex-wrap gap-3">
            {aid.stage === "fine" && (
              <button type="button" className="button" onClick={() => void send(() => postImagingFocusPick({}))}>
                Pick another star
              </button>
            )}
            <button type="button" className="button" onClick={() => void send(() => deleteImagingFocus())}>
              Stop focus aid
            </button>
          </div>
        ) : (
          <>
            <label className="block space-y-1">
              <span className="text-sm font-semibold text-ink-2">Focus frame time</span>
              <span className="flex items-center border border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
                <input
                  aria-label="Focus frame time"
                  inputMode="decimal"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="h-11 w-full min-w-0 bg-transparent px-3 text-base outline-none"
                />
                <span aria-hidden="true" className="pr-3 text-sm whitespace-nowrap text-ink-2">
                  ms
                </span>
              </span>
            </label>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void send(() => postImagingFocus({ exposure_ms: Number(time), star: true }))}
            >
              Focus
            </button>
            {partialSensor && (
              <>
                <p className="quiet">The camera is reading a region of its sensor.</p>
                <button type="button" className="button" onClick={() => void send(() => putImagingWholeSensor())}>
                  Use the whole sensor
                </button>
              </>
            )}
          </>
        )}
        {aid?.stage == null && startedStatus != null && <p role="status">{startedStatus}</p>}
        {endedStatus != null && <p role="status">{endedStatus}</p>}
        {done && regionLine != null && <p className="quiet">{regionLine}</p>}
        {done && recordLine != null && <p className="quiet">{recordLine}</p>}
        {done && aid.whole != null && (
          <p>
            {`Whole frame: ${aid.whole.px.toFixed(2)} px over ${aid.whole.stars} stars. No ninth of the field had five stars, so no focus region or record was kept.`}
          </p>
        )}
        {endedAlert != null && <p role="alert">{endedAlert}</p>}
        {restoreAlert != null && <p role="alert">{restoreAlert}</p>}
        {aid?.ended_reason === "no_region" && <p className="quiet">{SPARSE}</p>}
        {running && aid.stage === "rough" && <RoughPart frame={aid.rough_frame} />}
        {running && aid.stage === "fine" && aid.star != null && (
          <StarPart star={aid.star} scale={focus.arcsec_per_px} camera={camera} />
        )}
        {running && aid.field && <p className="quiet">Reading the field: the focus region and the focus record</p>}
        {showReading && aid != null && (
          <>
            <p className="group-title">Focus reading</p>
            <p className="text-[2.35rem] font-[680] tracking-[-0.02em] sm:text-[2.75rem]">
              {aid.median != null ? size(aid.median.value) : NONE}
            </p>
            <p role="status">{lastStatus(aid, size)}</p>
            {aid.last?.state === "too_few_stars" && <p className="quiet">{SPARSE}</p>}
            {aid.best != null && <p>{`Best so far ${size(aid.best)}`}</p>}
            {aid.trend != null && <p>{TREND_WORDS[aid.trend]}</p>}
            {aid.found ? <p>{PASSED}</p> : running ? <p>{TURNING}</p> : null}
            {verdict != null && <p>{verdict}</p>}
            <History values={aid.history} />
          </>
        )}
        {refusal != null && <p role="alert">{refusal}</p>}
      </div>
    </section>
  );
}
