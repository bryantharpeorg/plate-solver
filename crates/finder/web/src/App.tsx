import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { postMotion } from "./api";
import { useCalm } from "./calm";
import { ActivityBanner } from "./components/ActivityBanner";
import { Chart, DEFAULT_LAYERS, type Layers } from "./components/Chart";
<<<<<<< HEAD
=======
import { ChartHeader } from "./components/ChartHeader";
import { FieldList } from "./components/FieldList";
import { observeGoTo } from "./components/GoToCard";
>>>>>>> origin/main
import { GuidanceBlock } from "./components/GuidanceBlock";
import { ImagingPage } from "./components/ImagingPage";
import { MountSkyBanner } from "./components/MountSkyBanner";
import { NextTargets } from "./components/NextTargets";
import { ObserveMore } from "./components/ObserveMore";
import { PageLink } from "./components/PageLink";
import { FieldLine, Pointing } from "./components/Pointing";
import { SetupPage } from "./components/SetupPage";
import { StartPage } from "./components/StartPage";
import { StatusPanel } from "./components/StatusPanel";
import { ToolsPage } from "./components/ToolsPage";
import { TopBar } from "./components/TopBar";
import { TargetSheet } from "./components/TargetSheet";
import { useNight, useSite } from "./settings";
import { rotatedBox, rotationOf } from "./rotation";
import { useSession } from "./useSession";
import { useSetup } from "./useSetup";
import { useStatus } from "./useStatus";
import { useLive } from "./useLive";
import { useActivity } from "./useActivity";

// A transparent pixel keeps the chart's existing image layer empty until a preview
// is available below it, without making a request for a full camera photograph.
const LIVE_IMAGE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

// Paths without a page of their own keep opening Observe once a kind is set.
const typed = (path: string) => path !== "/start" && path !== "/tools" && path !== "/settings";

// Normalize the old path before the first session read and on every navigation.
function pagePath() {
  if (window.location.pathname !== "/setup") return window.location.pathname;
  window.history.replaceState(null, "", "/start" + window.location.search + window.location.hash);
  return "/start";
}

export function App() {
  const [night, setNight] = useNight();
  const [browserSite, setBrowserSite] = useSite();
  const { session, loaded, error: sessionError, put, refresh } = useSession();
  const { setup, show, refresh: refreshSetup } = useSetup();
  const { status, readAt } = useStatus();
  const { entry: activity, close: closeActivity } = useActivity();
  const [statusOpen, setStatusOpen] = useState(false);
  const changed = () => void refresh().catch(() => {});
  const { live, previewSeq, stale, session: liveSession } = useLive(session);
  const site = useMemo(
    () => (session.site ? { lat: session.site.lat_deg, lon: session.site.lon_deg } : null),
    [session.site?.lat_deg, session.site?.lon_deg],
  );
  const adopted = useRef(false);
  useEffect(() => {
    if (!loaded || adopted.current) return;
    adopted.current = true;
    if (!browserSite) return;
    if (session.site) {
      setBrowserSite(null);
      return;
    }
    // Clear the old browser copy only after the session accepts it. The ref also
    // prevents duplicate adoption when React checks effects twice in StrictMode.
    void put({ site: { lat_deg: browserSite.lat, lon_deg: browserSite.lon } })
      .then(() => setBrowserSite(null))
      .catch(() => {});
  }, [loaded, browserSite, session.site, put, setBrowserSite]);
  const [targetSheet, setTargetSheet] = useState(false);
  const [path, setPath] = useState(pagePath);
  const [moved, setMoved] = useState(false);
  const [solvedAtLoad, setSolvedAtLoad] = useState<boolean | null>(null);
  // Only the first good checklist answer decides this load. Later polling may
  // update Start's checklist, but navigation in this tab follows the kind alone.
  if (solvedAtLoad === null && setup !== null) {
    setSolvedAtLoad(typeof setup.solving_at === "number");
  }
  const kind = session.session_kind;
  useEffect(() => {
    if (loaded && typed(path) && (!kind || (!moved && solvedAtLoad === false))) {
      window.history.replaceState(null, "", "/start" + window.location.search + window.location.hash);
      setPath("/start");
    }
  }, [loaded, kind, path, moved, solvedAtLoad]);
  const [mcp, setMcp] = useState<unknown>();
  useEffect(() => {
    let current = true;
    setMcp(undefined);
    if (path === "/settings") {
      void (async () => {
        try {
          const response = await fetch("/api/mcp");
          if (!response.ok) return;
          const status: unknown = await response.json();
          if (current) setMcp(status);
        } catch {
          // Settings remains usable if this optional read fails.
        }
      })();
    }
    return () => {
      current = false;
    };
  }, [path]);
  useEffect(() => {
    const popped = () => {
      setMoved(true);
      setPath(pagePath());
    };
    window.addEventListener("popstate", popped);
    return () => window.removeEventListener("popstate", popped);
  }, []);
  const navigate = (next: string) => {
    setMoved(true);
    window.history.pushState(null, "", next);
    setPath(pagePath());
  };
  const kindChanged = () => {
    if (typed(path)) {
      window.history.replaceState(null, "", "/start" + window.location.search + window.location.hash);
      setPath("/start");
    }
    changed();
  };
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [selected, setSelected] = useState<string | null>(null);
  const showLive = live !== null;
  // FR-024: while Observe's GoTo slews, the chart and the field line step aside.
  const slewing = observeGoTo(session)?.state === "slewing";
  const liveReport = useMemo(
    () =>
      live && {
        ...live.report,
        ...(live.pointing_seq !== null && { pointing_seq: live.pointing_seq }),
      },
    [live],
  );
  const report = useCalm(liveReport, live?.time ?? null, live !== null);
  const reference = useMemo(() => {
    const objects = report?.objects ?? [];
    return objects.find((o) => o.id === selected) ?? objects.find((o) => o.inside) ?? objects[0] ?? null;
  }, [report, selected]);

  const label = live ? `Live frame ${live.frame_id}` : "";
  const rotation = rotationOf(liveSession);
  const goToRow = async (id: string) => {
    try {
      await put({ target: id });
      await postMotion("/api/goto");
    } catch {
      // The next session read shows why nothing moved; a row has no error line.
    }
  };
  const rowAction = (row: { id: string; down: boolean }) =>
    session.mount?.connected === true && !row.down ? (
      <button type="button" className="button" onClick={() => void goToRow(row.id)}>
        GoTo {row.id}
      </button>
    ) : (
      <button type="button" className="button" onClick={() => void put({ target: row.id }).catch(() => {})}>
        Choose {row.id}
      </button>
    );

  // The frame's shape sets how wide the page is on a big screen (see .page-width); keep
  // the last one while the next frame solves. A turned frame's shape is its turned box.
  const [aspect, setAspect] = useState(4 / 3);
  useEffect(() => {
    if (report) {
      const b = rotatedBox(report.width, report.height, rotation);
      setAspect(b.width / b.height);
    }
  }, [report, rotation]);

  const showStart = path === "/start" || (typed(path) && (!kind || (!moved && solvedAtLoad !== true)));
  const shown = showStart ? "start" : typed(path) && path !== "/imaging" ? "observe" : path.slice(1);

  return (
    <div className="contents" style={{ "--chart-aspect": aspect } as CSSProperties}>
      <TopBar
        status={status}
        onStatus={() => setStatusOpen(true)}
        onChange={changed}
        mount={session.mount}
        goto={session.goto}
        track={session.track}
        motion={session.motion}
        site={site}
        night={night}
        onTarget={() => setTargetSheet(true)}
        onSite={loaded && !kind ? () => navigate("/start") : undefined}
        onSetup={() => navigate("/settings")}
        onHome={() => navigate("/start")}
        setup={path === "/settings"}
        pages={{ shown, kind, setup, paired: !!session.node, onNavigate: navigate }}
        onNight={setNight}
      />
      {session.mount_sky && <MountSkyBanner sky={session.mount_sky} />}
      <ActivityBanner entry={activity} path={path} onClose={closeActivity} onNavigate={navigate} />
      {sessionError && (
        <p role="alert" className="page-width px-4 pt-3 text-ink">
          {sessionError}
        </p>
      )}
      {showStart ? (
        <StartPage
          session={session}
          live={live}
          setup={setup}
          show={show}
          refresh={refreshSetup}
          onNavigate={navigate}
          onKind={kindChanged}
          onSession={changed}
          onStatus={() => setStatusOpen(true)}
        />
      ) : path === "/settings" ? (
        <SetupPage
          session={session}
          mcp={mcp}
          put={put}
          onBack={() => navigate("/")}
          onTools={() => navigate("/tools")}
          onChange={changed}
        />
      ) : path === "/tools" ? (
        <ToolsPage session={session} onBack={() => navigate("/")} />
      ) : path === "/imaging" ? (
        <ImagingPage night={night} onBack={() => navigate("/")} session={session} onChange={changed} />
      ) : (
        <>
          {/*
        With no target, Pointing leads. The live chart precedes the field line.
      */}
          <main
            className={`page-width grid gap-x-10 gap-y-4 px-4 pt-3 pb-16 sm:gap-y-5 sm:px-5 sm:pt-4 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] ${session.target ? "max-sm:gap-y-1 lg:grid-rows-[auto_auto_auto_1fr_auto]" : "lg:grid-rows-[auto_auto_1fr_auto]"} lg:gap-y-8 lg:px-10 lg:pt-8`}
          >
            {session.target && (
              <div className="lg:col-span-2 lg:row-start-1">
                <GuidanceBlock
                  session={liveSession}
                  stale={stale}
                  onSetup={() => navigate("/start")}
                  onChange={changed}
                  onTarget={() => setTargetSheet(true)}
                />
              </div>
            )}
            {!session.target && (
              <Pointing
                report={report}
                live={live}
                stale={stale}
                session={liveSession}
                onChange={changed}
                onNavigate={navigate}
              />
            )}

            {!showLive && session.target && (
              <div className={`space-y-3 lg:col-span-2 ${session.target ? "lg:row-start-2" : "lg:row-start-1"}`}>
                <p className="text-ink-2">Waiting for the finder camera's first live solve.</p>
                <PageLink href="/start" onNavigate={navigate}>
                  Open Start
                </PageLink>
              </div>
            )}

            {showLive && (
              <div className={`lg:col-start-2 lg:row-span-3 ${session.target ? "lg:row-start-2" : "lg:row-start-1"}`}>
                <div className="lg:sticky lg:top-[calc(var(--frame-top)+2rem)]">
<<<<<<< HEAD
                  <Chart
                    report={report}
                    live={showLive}
                    imageUrl={LIVE_IMAGE}
                    label={label}
                    busy={false}
                    layers={layers}
                    onLayers={setLayers}
                    session={liveSession}
                  />
=======
                  {slewing ? (
                    <p className="text-ink-2">The chart comes back when the mount stops.</p>
                  ) : (
                    <Chart
                      report={report}
                      live={showLive}
                      imageUrl={LIVE_IMAGE}
                      label={label}
                      busy={false}
                      layers={layers}
                      onLayers={setLayers}
                      session={liveSession}
                    />
                  )}
                  {showLive && (
                    <LivePreview
                      seq={previewSeq}
                      width={live?.report.width}
                      height={live?.report.height}
                      rotation={rotation}
                    />
                  )}
>>>>>>> origin/main
                </div>
              </div>
            )}

            {report?.pointing && (
              <div
                className={`space-y-3 pt-3 lg:col-start-1 ${session.target ? "lg:row-start-3" : "lg:row-start-2"} lg:pt-0`}
              >
<<<<<<< HEAD
                <FieldLine report={report} stars={live?.stars ?? 0} />
=======
                {!slewing && <FieldLine report={report} stars={live?.stars ?? 0} />}
                <FieldList report={report} live={showLive} selected={reference?.id ?? null} onSelect={setSelected} />
>>>>>>> origin/main
              </div>
            )}

            {report?.pointing && (
              <div
                className={`space-y-10 pt-5 lg:col-start-1 ${session.target ? "lg:row-start-4" : "lg:row-start-3"} lg:pt-0`}
              >
                <NextTargets
                  reference={reference}
                  nearby={report.nearby}
                  site={site}
                  minAlt={session.min_alt_deg}
                  rotation={rotation}
                  onSetSite={() => navigate("/start")}
                  rowAction={rowAction}
                />
              </div>
            )}

            {!session.target && (
              <div className="lg:col-start-1 lg:row-start-4">
                <button type="button" className="button" onClick={() => setTargetSheet(true)}>
                  Search every target
                </button>
              </div>
            )}
            <ObserveMore
              report={report}
              label={label}
              sigma={session.camera_settings?.sigma ?? 8}
              stale={showLive && stale}
              previewSeq={previewSeq}
              rotation={rotation}
              reference={reference}
              onSelect={setSelected}
              session={liveSession}
            />
          </main>
        </>
      )}
      {statusOpen && <StatusPanel status={status} readAt={readAt} onClose={() => setStatusOpen(false)} />}
      <TargetSheet
        keepTopBarActive={session.mount !== undefined}
        open={targetSheet}
        target={session.target ?? null}
        put={put}
        onClose={() => setTargetSheet(false)}
      />
    </div>
  );
}
