// The Image rig (070): no App/session reads; writes leave the supplied view alone.
import { render } from "@testing-library/react";
import { createElement } from "react";
import { vi } from "vitest";
import type { ImagingView, ObservingSession } from "../api";
import { ImagingPage } from "../components/ImagingPage";

export function image(
  view: ImagingView,
  options: { views?: ImagingView[]; night?: boolean; session?: ObservingSession; onChange?: () => void } = {},
) {
  const requests: { method: string; url: string; body: RequestInit["body"] }[] = [];
  let index = 0;
  let current = view;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    requests.push({ method, url, body: init?.body });
    if (method === "GET" && url.split("?")[0] === "/api/imaging" && options.views?.length) {
      current = options.views[Math.min(index++, options.views.length - 1)]!;
    }
    return new Response(JSON.stringify(current));
  });
  return {
    ...render(
      createElement(ImagingPage, {
        night: options.night ?? false,
        onBack: () => {},
        session: options.session,
        onChange: options.onChange,
      }),
    ),
    requests,
  };
}
