// The console that a check is about. With the simulated telescope each file of checks starts one of its own, and may cut
// its power. The real telescope's is already running, and is only spoken to.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, mkdirSync, openSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";

/** The console on the real telescope, or on anything else that is running already. Null: the simulated ones. */
export const TELESCOPE = process.env["TELESCOPE_URL"] ?? null;
export const ROOT = resolve(import.meta.dirname, "../../../..");
export const FINDER = process.env["FINDER_BIN"] ?? join(ROOT, "target/release/finder");
/** Nine in the evening in January, with Orion well up. */
export const EVENING = Date.UTC(2026, 0, 16, 2) / 1000;

export const freePort = () =>
  new Promise<number>((found, failed) => {
    const door = createServer().once("error", failed);
    door.listen(0, "127.0.0.1", () => {
      const { port } = door.address() as { port: number };
      door.close(() => found(port));
    });
  });

export function folderFor(name: string) {
  const all = join(ROOT, "target/regression");
  mkdirSync(all, { recursive: true });
  return mkdtempSync(join(all, `${name}-`));
}

/** The hour, as the console wants to be told it. */
export const utc = (unix: number) => new Date(unix * 1000).toISOString().replace(/\.\d+Z$/, "Z");

/** Till a console that was just started can be spoken to. */
export async function answers(url: string, gone: () => string | null, folder: string) {
  for (const end = Date.now() + 60_000; ; await new Promise((soon) => setTimeout(soon, 100))) {
    const why = gone();
    if (why != null) throw new Error(`${FINDER} doesn't run: ${why}. See ${folder}`);
    if (await fetch(`${url}/api/health`).then((it) => it.ok, () => false)) return; // prettier-ignore
    if (Date.now() > end) throw new Error(`no answer from ${FINDER}. See ${folder}`);
  }
}

/** A console with a simulated telescope. What it keeps is in a new folder. */
export class Simulated {
  private child: ChildProcess | null = null;
  private readonly from = Date.now() / 1000;
  private constructor(
    readonly url: string,
    /** Everything it has kept, and `log.txt`: all that it has said. */
    readonly folder: string,
    private readonly hour: number,
  ) {}

  /** At nine in the evening, or at another hour. */
  static async start(name: string, hour = EVENING) {
    const it = new Simulated(`http://127.0.0.1:${await freePort()}`, folderFor(name), hour);
    await it.on();
    return it;
  }

  /** Switched on, at the hour that it is by now. */
  async on() {
    const hour = utc(this.hour + Date.now() / 1000 - this.from);
    const log = openSync(join(this.folder, "log.txt"), "a");
    const said = ["--simulate", "--listen", new URL(this.url).host, "--state", this.folder, "--sim-start", hour];
    this.child = spawn(FINDER, said, { cwd: ROOT, stdio: ["ignore", log, log] });
    let gone: string | null = null;
    this.child.once("error", (error) => (gone = `${error}`));
    this.child.once("exit", (code) => (gone ??= `it ended with ${code}`));
    await answers(this.url, () => gone, this.folder);
  }

  /** `SIGKILL` is a power cut: it has no time to put anything in order. */
  off(how: "SIGTERM" | "SIGKILL" = "SIGTERM") {
    const { child } = this;
    this.child = null;
    if (child == null || child.exitCode != null || child.signalCode != null) return Promise.resolve();
    return new Promise<void>((gone) => {
      child.once("exit", () => gone());
      child.kill(how);
    });
  }
}
