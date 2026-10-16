import { describe, expect, it } from "vitest";
import {
  DEFAULT_ZIKR,
  SALAWAT_TARGET,
  SALAWAT_TEXT,
  ZIKR_SALAWAT_ID,
  countOf,
  defaultZikrState,
  ensureZikrSeeded,
  resetZikr,
  selectZikr,
  tapZikr,
} from "./zikr";
import { defaultAppState } from "./types";

describe("zikr counter", () => {
  it("starts empty with the first zikr selected", () => {
    const s = defaultZikrState();
    expect(s.selected).toBe(DEFAULT_ZIKR[0]);
    expect(countOf(s, DEFAULT_ZIKR[0]!)).toBe(0);
  });

  it("taps accumulate per zikr without touching others", () => {
    const a = DEFAULT_ZIKR[0]!;
    const b = DEFAULT_ZIKR[1]!;
    let s = tapZikr(tapZikr(defaultZikrState(), a), a);
    expect(countOf(s, a)).toBe(2);
    expect(countOf(s, b)).toBe(0);
    s = resetZikr(s, a);
    expect(countOf(s, a)).toBe(0);
  });

  it("selecting keeps every saved counter", () => {
    const a = DEFAULT_ZIKR[0]!;
    const b = DEFAULT_ZIKR[1]!;
    const s = selectZikr(tapZikr(defaultZikrState(), a), b);
    expect(s.selected).toBe(b);
    expect(countOf(s, a)).toBe(1);
  });
});

describe("salawat seeding", () => {
  it("seeds the Friday 1000-salawat habit exactly once", () => {
    const once = ensureZikrSeeded(defaultAppState(), "2026-10-10");
    const habit = once.habits.find((h) => h.id === ZIKR_SALAWAT_ID)!;
    expect(habit).toBeDefined();
    expect(habit.name).toContain("الصلاة");
    expect(habit.activeDays).toEqual([5]);
    expect(habit.readerKind).toBe("zikr");
    expect(habit.requiredForStreak && habit.status === "active").toBe(true);
    expect(SALAWAT_TARGET).toBe(1000);
    expect(SALAWAT_TEXT.length).toBeGreaterThan(0);
    const twice = ensureZikrSeeded(once, "2026-10-17");
    expect(twice.habits.filter((h) => h.id === ZIKR_SALAWAT_ID)).toHaveLength(1);
    expect(twice).toBe(once);
  });

  it("never touches existing user habits", () => {
    const base = { ...defaultAppState(), seedVersion: 9 };
    expect(ensureZikrSeeded(base, "2026-10-10")).toBe(base);
  });
});
