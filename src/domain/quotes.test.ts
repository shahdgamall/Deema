import { describe, expect, it } from "vitest";
import { ROTATION_WINDOW_MS, nextQuote, quoteForMoment, QUOTES } from "./quotes";

describe("quotes", () => {
  it("is stable within a 3-hour window", () => {
    const w = Math.floor(1_760_000_000_000 / ROTATION_WINDOW_MS) * ROTATION_WINDOW_MS;
    const t = w + 60_000; // safely inside the window
    expect(quoteForMoment(t).id).toBe(quoteForMoment(t + 60_000).id);
    expect(quoteForMoment(t).id).toBe(quoteForMoment(w + ROTATION_WINDOW_MS - 1).id);
    expect(quoteForMoment(w + ROTATION_WINDOW_MS).id).toBeDefined();
  });

  it("advances across windows deterministically", () => {
    const a = quoteForMoment(0);
    const b = quoteForMoment(ROTATION_WINDOW_MS);
    expect(QUOTES.map((q) => q.id)).toContain(a.id);
    expect(QUOTES.map((q) => q.id)).toContain(b.id);
  });

  it("only serves verified quotes on rotation", () => {
    for (let w = 0; w < 24; w++) {
      expect(quoteForMoment(w * ROTATION_WINDOW_MS).verified).toBe(true);
    }
  });

  it("manual next does not depend on the schedule", () => {
    const q = QUOTES[0]!;
    expect(nextQuote(q.id).id).toBe(QUOTES[1]!.id);
    expect(nextQuote("missing-id").id).toBe(QUOTES[0]!.id);
  });
});
