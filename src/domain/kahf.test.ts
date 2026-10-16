import { describe, expect, it } from "vitest";
import { KAHF_HABIT_ID, ensureKahfSeeded, kahfProgressKey, parseKahfPayload } from "./kahf";
import { defaultAppState } from "./types";

describe("kahf payload", () => {
  it("parses Uthmani verses in surah order", () => {
    const verses = parseKahfPayload({
      data: {
        ayahs: [
          { number: 2142, text: "  الثانية  ", numberInSurah: 2 },
          { number: 2141, text: "الأولى", numberInSurah: 1 },
          { number: 2143, text: "   ", numberInSurah: 3 },
          { number: 2144, text: 42, numberInSurah: 4 },
        ],
      },
    });
    expect(verses).toEqual([
      { number: 1, text: "الأولى" },
      { number: 2, text: "الثانية" },
    ]);
  });

  it("returns [] for malformed payloads", () => {
    expect(parseKahfPayload(null)).toEqual([]);
    expect(parseKahfPayload({})).toEqual([]);
    expect(parseKahfPayload({ data: {} })).toEqual([]);
    expect(parseKahfPayload({ data: { ayahs: "nope" } })).toEqual([]);
  });
});

describe("kahf seeding", () => {
  it("seeds the Friday habit exactly once", () => {
    const once = ensureKahfSeeded(defaultAppState(), "2026-10-10");
    expect(once.habits.map((h) => h.id)).toEqual([KAHF_HABIT_ID]);
    const [habit] = once.habits;
    expect(habit.name).toBe("سورة الكهف");
    expect(habit.activeDays).toEqual([5]);
    expect(habit.readerKind).toBe("kahf");
    expect(habit.requiredForStreak && habit.status === "active").toBe(true);
    expect(once.seedVersion).toBe(2);
    const twice = ensureKahfSeeded(once, "2026-10-17");
    expect(twice.habits).toHaveLength(1);
    expect(twice).toBe(once);
  });

  it("never touches existing user habits", () => {
    const base = { ...defaultAppState(), seedVersion: 5 };
    expect(ensureKahfSeeded(base, "2026-10-10")).toBe(base);
  });

  it("keys progress per Friday", () => {
    expect(kahfProgressKey("2026-10-16")).toBe("deema-kahf-2026-10-16");
    expect(kahfProgressKey("2026-10-16")).not.toBe(kahfProgressKey("2026-10-23"));
  });
});
