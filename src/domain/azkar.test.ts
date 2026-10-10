import { describe, expect, it } from "vitest";
import { ensureAzkarSeeded, parseAzkarPayload } from "./azkar";
import { defaultAppState } from "./types";

describe("azkar payload", () => {
  it("parses Hisn-Muslim entries with repeat counts", () => {
    const entries = parseAzkarPayload({
      "أذكار الصباح والمساء": [
        { ID: 75, ARABIC_TEXT: "نص", REPEAT: 1 },
        { ID: 76, ARABIC_TEXT: "نص آخر", REPEAT: 3 },
        { ID: 77, ARABIC_TEXT: "  ", REPEAT: 1 },
        { ID: "x", ARABIC_TEXT: "bad" },
      ],
    });
    expect(entries).toEqual([
      { id: 75, text: "نص", repeat: 1 },
      { id: 76, text: "نص آخر", repeat: 3 },
    ]);
  });

  it("returns [] for malformed payloads", () => {
    expect(parseAzkarPayload(null)).toEqual([]);
    expect(parseAzkarPayload({})).toEqual([]);
    expect(parseAzkarPayload({ cat: "nope" })).toEqual([]);
  });
});

describe("azkar seeding", () => {
  it("seeds morning and evening habits exactly once", () => {
    const once = ensureAzkarSeeded(defaultAppState(), "2026-10-10");
    expect(once.habits.map((h) => h.id)).toEqual(["seed-azkar-morning", "seed-azkar-evening"]);
    expect(once.habits.every((h) => h.requiredForStreak && h.status === "active")).toBe(true);
    expect(once.habits.map((h) => h.azkarKind)).toEqual(["morning", "evening"]);
    expect(once.seedVersion).toBe(1);
    const twice = ensureAzkarSeeded(once, "2026-10-11");
    expect(twice.habits).toHaveLength(2);
    expect(twice).toBe(once);
  });

  it("never touches existing user habits", () => {
    const base = { ...defaultAppState(), seedVersion: 5 };
    expect(ensureAzkarSeeded(base, "2026-10-10")).toBe(base);
  });
});
