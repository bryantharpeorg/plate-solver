// What the checks have shown, for people: each with its numbers, what is still good enough, and what it was the last
// time on the same telescope. It is written beside the numbers themselves, which the next run is compared with.
import type { FullResult, Reporter, TestCase, TestError, TestResult } from "@playwright/test/reporter";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { TELESCOPE } from "./console";
import { MEASURED, type Measured } from "./measure";

interface Check {
  file: string;
  what: string;
  result: "good" | "bad" | "left out";
  seconds: number;
  measured: Measured[];
  /** Why it was bad, or why it was left out. */
  why?: string;
  notes: string[];
}
interface Run {
  on: "simulator" | "telescope";
  at: string;
  version?: string;
  checks: Check[];
}

const FOLDER = resolve(process.env["REGRESSION_RESULTS"] ?? resolve(import.meta.dirname, "../regression-results"));
const plain = (words: string) => words.replace(/\u001b\[\d+(;\d+)*m/g, "").trim(); // eslint-disable-line no-control-regex
const cell = (words: string) => words.replace(/\s+/g, " ").replaceAll("|", "\\|");
/** What never came to an end has no number, and none that a file could hold. */
const figure = (n: number | null) => (n == null || !Number.isFinite(n) ? "no end of" : `${Number(n.toPrecision(4))}`);
const wanted = ({ atLeast, atMost, unit }: Measured) =>
  [atLeast != null && `at least ${atLeast}`, atMost != null && `at most ${atMost}`].filter(Boolean).join(", ") +
  ` ${unit}`;

export default class Report implements Reporter {
  private readonly run: Run = {
    on: TELESCOPE == null ? "simulator" : "telescope",
    at: new Date().toISOString(),
    ...(process.env["TELESCOPE_VERSION"] != null && { version: process.env["TELESCOPE_VERSION"] }),
    checks: [],
  };

  private readonly wrong: string[] = [];

  onTestEnd(test: TestCase, result: TestResult) {
    const of = (type: string) => result.annotations.filter((it) => it.type === type).map((it) => it.description ?? "");
    const left = result.status === "skipped";
    const [why] = left ? of("skip") : result.errors.map((error) => plain(error.message ?? "").split("\n")[0]!);
    this.run.checks.push({
      file: basename(test.location.file, ".spec.ts"),
      what: test.title,
      result: left ? "left out" : result.status === "passed" ? "good" : "bad",
      seconds: Math.round(result.duration / 1000),
      measured: of(MEASURED).map((it) => JSON.parse(it) as Measured),
      ...(why != null && { why }),
      notes: of("note"),
    });
  }

  /** What goes wrong beside the checks, above all while the telescope is set back. */
  onError(error: TestError) {
    this.wrong.push(plain(error.message ?? "").split("\n")[0]!);
  }

  onEnd({ status }: FullResult) {
    const { on, at, checks } = this.run;
    if (checks.length === 0) return;
    mkdirSync(FOLDER, { recursive: true });
    const before = readdirSync(FOLDER).filter((name) => name.startsWith(`${on}-`) && name.endsWith(".json")).sort(); // prettier-ignore
    /** The newest time that this was measured, whether all of that run was good or not. */
    const last = new Map<string, number>();
    for (const name of before)
      for (const check of (JSON.parse(readFileSync(join(FOLDER, name), "utf8")) as Run).checks)
        for (const { what, value } of check.measured) if (value != null) last.set(`${check.what} ${what}`, value);
    const name = join(FOLDER, `${on}-${at.replace(/[:.]/g, "-")}`);
    writeFileSync(`${name}.json`, JSON.stringify(this.run, null, 1));

    const count = (what: Check["result"]) => checks.filter(({ result }) => result === what).length;
    const lines = [
      `# The checks on the ${on}, ${at.slice(0, 16).replace("T", " ")} UTC`,
      "",
      `${count("good")} good, ${count("bad")} bad, ${count("left out")} left out.${status === "interrupted" ? " It was stopped before the end." : ""}`,
      "",
      ...this.wrong.flatMap((what) => [`**${cell(what)}**`, ""]),
      "| | Check | Measured | Wanted | Last time |",
      "|-|-------|----------|--------|-----------|",
    ];
    for (const { what, result, seconds, measured, why, notes } of checks) {
      const said = [`${seconds} s`, why, ...notes].filter(Boolean).join(". ");
      lines.push(
        `| ${result === "good" ? "✓" : result === "bad" ? "**✗**" : "–"} | ${cell(what)} | ${cell(said)} | | |`,
      );
      for (const it of measured) {
        const old = last.get(`${what} ${it.what}`);
        const now = `${figure(it.value)} ${it.unit}`;
        lines.push(
          `| ${it.good ? "" : "✗"} | ${cell(it.what)} | ${it.good ? now : `**${now}**`} | ${wanted(it)} | ${old != null ? figure(old) : ""} |`,
        );
      }
    }
    writeFileSync(`${name}.md`, `${lines.join("\n")}\n`);
    console.log(`\n${name}.md`);
  }

  printsToStdio() {
    return false;
  }
}
