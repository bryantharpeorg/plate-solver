// The top bar: targets, pages, mount controls and night mode.

import type { ComponentProps } from "react";
import type { StatusView, GoToProgress, SessionMount, SessionTrack, SessionMotion } from "../api";
import { StopButton } from "./StopButton";
import { McpNote } from "./McpNote";
import { PageBar } from "./PageBar";
import { StatusBar } from "./StatusBar";
import type { Site } from "../settings";
import { Pin, Reticle, Torch } from "./Icons";

interface Props {
  status: StatusView | null;
  onStatus: () => void;
  mount?: SessionMount;
  goto?: GoToProgress;
  track?: SessionTrack;
  motion?: SessionMotion;
  site: Site | null;
  night: boolean;
  onTarget: () => void;
  onSite?: () => void;
  onNight: (on: boolean) => void;
  onSetup: () => void;
  onHome: () => void;
  setup: boolean;
  pages: ComponentProps<typeof PageBar>;
  onChange?: () => void;
}

const siteText = (site: Site) => `${Math.abs(site.lat).toFixed(1)}° ${site.lat >= 0 ? "N" : "S"}`;

export function TopBar({
  status,
  onStatus,
  mount,
  goto,
  track,
  motion,
  site,
  night,
  onTarget,
  onSite,
  onNight,
  onSetup,
  onHome,
  setup,
  pages,
  onChange,
}: Props) {
  const mcp = motion?.by === "mcp";
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper">
      <div
        className={`mx-auto flex max-w-[90rem] ${mcp ? "min-h-14 flex-wrap pt-2 sm:min-h-16" : "h-14 sm:h-16"} items-center ${mount ? "gap-1" : "gap-2"} px-3 sm:gap-3 sm:px-5 lg:px-10`}
      >
        <a
          href="/start"
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onHome();
          }}
          className="mr-auto flex items-center gap-2 font-semibold tracking-[0.02em]"
          aria-label="Finder home"
        >
          <Reticle size={22} />
          <span className="hidden text-[1.05rem] sm:inline">Finder</span>
        </a>
        <button
          type="button"
          className="chip px-2.5"
          onClick={onTarget}
          aria-label="Choose target"
          aria-haspopup="dialog"
        >
          <Reticle size={17} />
          <span className="hidden sm:inline">Target</span>
        </button>
        {onSite && (
          <button
            type="button"
            className={`chip px-2.5 ${mount ? "max-[380px]:hidden" : ""}`}
            onClick={onSite}
            aria-label={site ? `Site ${siteText(site)}` : "Set your site"}
          >
            <Pin size={17} />
            <span className="hidden sm:inline">{site ? siteText(site) : "Set site"}</span>
            {site && <span className="sm:hidden">{Math.round(site.lat)}°</span>}
          </button>
        )}
        <a
          href="/settings"
          className="chip"
          aria-current={setup ? "page" : undefined}
          onClick={(e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onSetup();
          }}
        >
          Settings
        </a>
        <PageBar {...pages} />
        <div
          className={
            mcp ? "order-last flex w-full items-center justify-between gap-3 border-t border-rule py-2" : "contents"
          }
        >
          <McpNote motion={motion} />
          <StopButton mount={mount} goto={goto} track={track} motion={motion} onChange={onChange} />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <span className="hidden sm:inline">Night</span>
          <span className="sm:hidden" aria-hidden="true">
            <Torch size={18} />
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={night}
            aria-label="Night mode: red and black"
            className="switch"
            onClick={() => onNight(!night)}
          />
        </label>
      </div>
      <StatusBar status={status} onOpen={onStatus} />
    </header>
  );
}
