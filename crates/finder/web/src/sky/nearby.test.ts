import { describe, expect, it } from "vitest";
import { listName, nearby } from "./nearby";

describe("what a typed place on a night's list is called", () => {
  it("goes by the known thing nearest to it that is in its picture", () => {
    // The five of a night in December, typed in as places so that the panels lie as they should.
    const five = [
      ["05h41m25.0s -02d29m00s", "Horsehead Nebula"],
      ["05h41m25.0s -02d05m00s", "NGC 2023"],
      ["05h42m10.0s -01d50m00s", "Flame Nebula"],
      ["07h18m33.0s -13d15m00s", "Thor's Helmet"],
      ["07h29m03.0s +13d15m00s", "Medusa Nebula"],
    ] as const;
    for (const [place, name] of five) expect([nearby(place), listName(place)]).toEqual([name, name]);
  });

  it("goes by its number where that is all that people call it", () => {
    expect(nearby("05h41m38.0s -02d16m00s")).toBe("NGC 2023");
  });

  it("keeps its numbers where nothing known is in the picture", () => {
    expect(nearby("05h33m00.0s -05d03m00s")).toBeNull();
    expect(listName("05h33m00.0s -05d03m00s")).toBe("05h\u00a033m, −5°\u00a003′");
    // A quarter of a degree from its middle it can be out of the picture, and just inside of that it can't.
    expect(nearby("05h40m59.0s -02d43m00s")).toBeNull();
    expect(nearby("05h40m59.0s -02d42m00s")).toBe("Horsehead Nebula");
  });

  it("leaves whatever has a name alone", () => {
    for (const name of ["M42", "NGC 281 19' W", "Moon", "here"]) expect(nearby(name)).toBeNull();
    expect(listName("M42 6.2' W 2.1' N")).toBe("M42");
  });
});
