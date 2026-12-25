// The bench: the console and the scope node as the two programs that they are on the telescope. With the simulated telescope
// they are one, so it can't show what the one does without the other.
import { expect } from "@playwright/test";
import { spawn, type ChildProcess, type ChildProcessByStdio } from "node:child_process";
import { randomBytes } from "node:crypto";
import { openSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Readable, Writable } from "node:stream";
import { answers, EVENING, FINDER, folderFor, freePort, ROOT, utc } from "./console";

/** A program of the bench. What it says is in a file of its own. */
class Program {
  child: ChildProcess | null = null;
  constructor(
    private readonly file: string,
    private readonly args: string[],
    private readonly log: string,
  ) {}

  on() {
    const log = openSync(this.log, "a");
    this.child = spawn(this.file, this.args, { cwd: ROOT, stdio: ["ignore", log, log] });
  }

  off(how: NodeJS.Signals = "SIGTERM") {
    const { child } = this;
    this.child = null;
    if (child == null || child.exitCode != null || child.signalCode != null) return Promise.resolve();
    return new Promise<void>((gone) => {
      child.once("exit", () => gone());
      child.kill(how);
    });
  }
}

/** The mount of the bench: its board, with nothing on its axes. */
class Mount {
  private readonly said: string[] = [];
  private heard = () => {};
  readonly child: ChildProcessByStdio<Writable, Readable, null>;
  /** `device`: the path that leads to it while its cable is in. */
  constructor(readonly device: string) {
    this.child = spawn(join(ROOT, "target/release/examples/emulated_mount"), [device], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    this.child.stdout.on("data", (some: Buffer) => {
      this.said.push(...some.toString().split("\n").filter(Boolean));
      this.heard();
    });
  }
  private async line(): Promise<string> {
    while (this.said.length === 0) await new Promise<void>((soon) => (this.heard = soon));
    return this.said.shift()!;
  }
  /** Till it is there. */
  async up() {
    expect(await this.line()).toBe("done");
  }
  /** Its power, its cable, or where its axes stand. */
  async tell(what: "off" | "on" | "unplug" | "loosen" | "plug" | "counts") {
    this.child.stdin.write(`${what}\n`);
    let last = "";
    for (let line = await this.line(); line !== "done"; line = await this.line()) last = line;
    return last;
  }
  /** Where its two axes stand, in degrees. It is asked itself, whichever of the programs is running. */
  async axes(): Promise<[number, number]> {
    const both = (await this.tell("counts")).split(" ").map((it) => {
      const [low, middle, high] = [1, 3, 5].map((at) => parseInt(it.slice(at, at + 2), 16)) as [number, number, number];
      return ((low + 256 * middle + 65536 * high - 0x800000) * 360) / COUNTS;
    });
    return both as [number, number];
  }
}
/** Of the board's own encoders, for a whole turn. */
const COUNTS = 1_620_000;

/**
 * The two programs as they are on the telescope, each by itself, joined by the network, with a mount's board on a serial
 * device. The finder camera's stars are drawn from where the mount says it stands, as in the check by day on the real one.
 */
export class Bench {
  private constructor(
    readonly url: string,
    readonly folder: string,
    readonly mount: Mount,
    readonly node: Program,
    readonly finder: Program,
  ) {}

  static async start(name: string) {
    const folder = folderFor(name);
    const [here, there] = [`127.0.0.1:${await freePort()}`, `127.0.0.1:${await freePort()}`];
    const mount = new Mount(join(folder, "mount"));
    await mount.up();
    const token = randomBytes(24).toString("hex");
    writeFileSync(
      join(folder, "node.toml"),
      `listen = "${there}"\ntoken = "${token}"\nadapter = "simulated"\n[mount]\ndevice = "${mount.device}"\n[imaging]\nadapter = "simulated"\n`,
    );
    const node = new Program(
      join(ROOT, "target/release/scope-node"),
      ["--config", join(folder, "node.toml")],
      join(folder, "node.txt"),
    );
    const drawn = ["--mount-sky", "--tube-alt", "45", "--mount-sky-night", utc(EVENING), "--covers-on"];
    const finder = new Program(FINDER, ["--listen", here, "--state", folder, ...drawn], join(folder, "finder.txt"));
    const it = new Bench(`http://${here}`, folder, mount, node, finder);
    node.on();
    finder.on();
    await answers(it.url, () => (finder.child?.exitCode == null ? null : "it has ended"), folder);
    const paired = await fetch(`${it.url}/api/session`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        node: { address: there, token },
        site: { lat_deg: 40, lon_deg: -75 },
        camera_settings: { exposure_ms: 200, gain: 1 },
      }),
    });
    if (!paired.ok) throw new Error(`the two don't pair: ${await paired.text()}`);
    return it;
  }

  async off() {
    await this.finder.off();
    await this.node.off();
    this.mount.child.kill();
  }
}
