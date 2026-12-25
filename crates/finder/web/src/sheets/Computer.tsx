// The telescope's own computer: what it runs on, how much room it has for photos, the photographs that lie there, and what
// is the matter inside it. At the foot, small, what a chat that is to talk to the telescope has to be told.
import { useEffect, useState } from "react";
import { getMcp, type McpStatus } from "../api";
import { useNight } from "../console";
import { chatAt, inside, lineOf, plainly, silent, version } from "../gear";
import { engaged } from "../guide";
import { Mark } from "../look/icons";
import { useRuns } from "../parts/runs";
import { open, setUi } from "../ui";
import { Part, Row } from "./Part";

export function Computer() {
  const n = useNight();
  const [chat, setChat] = useState<McpStatus | null>(null);
  useEffect(() => {
    // Whoever has no chat needs to know nothing of it.
    getMcp().then(setChat, () => {});
  }, []);
  const photographs = useRuns();
  const line = lineOf(n, "computer");
  return (
    <Part part="computer" foot={<Foot at={chatAt(chat)} kit={version(n)} />}>
      {/* What the line says already needs no row. */}
      {inside(n)
        .filter((g) => g.key !== "power" || !line.includes(g.help!))
        .map((g) => (
          <div key={g.key} className="fault">
            <Mark state={g.state} />
            <b>{g.name}</b>
            <span>{g.words}</span>
            {g.help != null && <small>{g.help}</small>}
          </div>
        ))}
      {photographs.length > 0 && <Row name="Photographs" onTap={() => open("photographs")} />}
      {silent(n) && !engaged(n) && (
        <Row
          name="Its address or code has changed"
          onTap={() => {
            setUi({ home: { address: plainly(n.session?.node?.address), code: "" } });
            open("address");
          }}
        />
      )}
    </Part>
  );
}

/** A page that was opened over plain http may not write what somebody wants to paste elsewhere. */
const canCopy = () => typeof navigator !== "undefined" && navigator.clipboard?.writeText != null;

function Foot({ at, kit }: { at: string | null | undefined; kit: string | null }) {
  const [copied, setCopied] = useState(false);
  if (at === undefined && kit == null) return null;
  return (
    <div className="fine">
      {at !== undefined && (
        <p>
          For the chat (MCP):{" "}
          {at != null ? (
            <>
              <code>{at}</code>{" "}
              {canCopy() && (
                <button
                  onClick={() =>
                    void navigator.clipboard.writeText(at).then(
                      () => setCopied(true),
                      () => {},
                    )
                  }
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              )}
              <br />
              It asks for the page's code.
            </>
          ) : (
            "Only from the computer itself."
          )}
        </p>
      )}
      {kit != null && <p>{kit[0]!.toUpperCase() + kit.slice(1)}</p>}
    </div>
  );
}
