import { describe, expect, it } from "vitest";
import { ar } from "./ar";
import { en } from "./en";

function keysOf(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "object" && v !== null && !Array.isArray(v)
      ? keysOf(v as object, `${prefix}${k}.`)
      : [`${prefix}${k}`],
  );
}

function getAt(obj: object, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, k) => {
    if (typeof acc === "object" && acc !== null && k in acc) {
      return (acc as Record<string, unknown>)[k];
    }
    return undefined;
  }, obj);
}

describe("i18n dictionaries", () => {
  it("ar has exactly the same keys as en", () => {
    expect(keysOf(ar).sort()).toEqual(keysOf(en).sort());
  });

  it("has no empty strings (except intentional)", () => {
    for (const key of keysOf(en)) {
      const a = getAt(ar, key);
      const e = getAt(en, key);
      if (typeof e === "string") {
        expect(typeof a).toBe("string");
        expect((a as string).trim().length, key).toBeGreaterThan(0);
      }
      if (Array.isArray(e)) {
        expect(a, key).toEqual(e.map(() => expect.any(String)));
        expect((a as string[]).length, key).toBe((e as string[]).length);
      }
    }
  });

  it("weekday labels cover all 7 days in both locales", () => {
    expect(ar.habits.weekdaysShort).toHaveLength(7);
    expect(en.habits.weekdaysShort).toHaveLength(7);
  });
});
