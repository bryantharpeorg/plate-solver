// US1-S10's oracle is the spec's worked answers; the other words are the table's own (FR-004).
import { describe, expect, it } from "vitest";
import { keepsWords, requestItem, shareWords, span } from "./planWords";
import { M42, M45, NGC } from "./test/planViews";

describe("span", () => {
  it("US1-S10: answers whole minutes, rounded down", () => {
    expect([0, 59, 1800, 3600, 5400, 43200].map(span)).toEqual([
      "0 min",
      "0 min",
      "30 min",
      "1 h",
      "1 h 30 min",
      "12 h",
    ]);
  });
});

describe("an item's words", () => {
  it("names its share and what it keeps", () => {
    expect([M45, M42, NGC].map(shareWords)).toEqual(["1 h", "until it sets", "200 subs"]);
    expect([M45, M42].map(keepsWords)).toEqual(["every sub", "stack only"]);
  });

  it("reads a null share key as absent", () => {
    expect(shareWords({ ...M45, until_set: null, subs: null })).toBe("1 h");
    expect(shareWords({ ...NGC, duration_s: null, until_set: null })).toBe("200 subs");
  });

  it("rebuilds the request item with its one share key, in the request's order", () => {
    expect([M45, M42, NGC].map((item) => JSON.stringify(requestItem(item)))).toEqual([
      '{"target":"M45","duration_s":3600,"keep_subs":true}',
      '{"target":"M42","until_set":true,"keep_subs":false}',
      '{"target":"NGC 752","subs":200,"keep_subs":true}',
    ]);
  });
});
