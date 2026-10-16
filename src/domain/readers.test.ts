import { describe, expect, it } from "vitest";
import { readerHref } from "./readers";

describe("reader links", () => {
  it("routes azkar, kahf and zikr habits to their readers", () => {
    expect(readerHref({ azkarKind: "morning" })).toBe("/azkar/morning");
    expect(readerHref({ readerKind: "kahf" })).toBe("/kahf");
    expect(readerHref({ readerKind: "zikr" })).toBe("/zikr");
    expect(readerHref({})).toBeNull();
  });
});
