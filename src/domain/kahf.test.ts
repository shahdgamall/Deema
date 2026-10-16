import { describe, expect, it } from "vitest";
import { KAHF_HABIT_ID, ensureKahfSeeded, groupVersesByPage, parseKahfPayload } from "./kahf";
import { defaultAppState } from "./types";

describe("kahf payload", () => {
  it("parses Uthmani verses in surah order with mushaf pages", () => {
    const { bismillah, verses } = parseKahfPayload({
      data: {
        ayahs: [
          { number: 2142, text: "  الثانية  ", numberInSurah: 2, page: 293 },
          { number: 2141, text: "الأولى", numberInSurah: 1, page: 293 },
          { number: 2143, text: "   ", numberInSurah: 3 },
          { number: 2144, text: 42, numberInSurah: 4 },
        ],
      },
    });
    expect(bismillah).toBeNull();
    expect(verses).toEqual([
      { number: 1, text: "الأولى", page: 293, global: 2141 },
      { number: 2, text: "الثانية", page: 293, global: 2142 },
    ]);
  });

  it("lifts the Bismillah out of verse 1 for the heading", () => {
    const { bismillah, verses } = parseKahfPayload({
      data: {
        ayahs: [
          { number: 2141, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ٱلْحَمْدُ لِلَّهِ", numberInSurah: 1, page: 293 },
          { number: 2142, text: "الثانية", numberInSurah: 2, page: 293 },
        ],
      },
    });
    expect(bismillah).toBe("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ");
    expect(verses[0]).toEqual({ number: 1, text: "ٱلْحَمْدُ لِلَّهِ", page: 293, global: 2141 });
  });

  it("groups verses into mushaf pages in order", () => {
    const groups = groupVersesByPage([
      { number: 1, text: "a", page: 293, global: 2141 },
      { number: 2, text: "b", page: 293, global: 2142 },
      { number: 3, text: "c", page: 294, global: 2143 },
    ]);
    expect(groups).toEqual([
      { page: 293, verses: [{ number: 1, text: "a", page: 293, global: 2141 }, { number: 2, text: "b", page: 293, global: 2142 }] },
      { page: 294, verses: [{ number: 3, text: "c", page: 294, global: 2143 }] },
    ]);
    expect(groupVersesByPage([])).toEqual([]);
  });

  it("returns empty for malformed payloads", () => {
    expect(parseKahfPayload(null)).toEqual({ bismillah: null, verses: [] });
    expect(parseKahfPayload({})).toEqual({ bismillah: null, verses: [] });
    expect(parseKahfPayload({ data: {} })).toEqual({ bismillah: null, verses: [] });
    expect(parseKahfPayload({ data: { ayahs: "nope" } })).toEqual({ bismillah: null, verses: [] });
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
});
