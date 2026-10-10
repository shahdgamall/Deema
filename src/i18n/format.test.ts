import { describe, expect, it } from "vitest";
import { formatDigits } from "./format";
import { firstFormError } from "./validation";
import { ar } from "./ar";
import { en } from "./en";

describe("digit formatting", () => {
  it("converts Latin digits to Arabic-Indic", () => {
    expect(formatDigits("4 of 6 — 67%", "arab")).toBe("٤ of ٦ — ٦٧%");
    expect(formatDigits(123, "arab")).toBe("١٢٣");
  });

  it("leaves Latin digits untouched in latn mode", () => {
    expect(formatDigits("4 of 6 — 67%", "latn")).toBe("4 of 6 — 67%");
  });

  it("never touches non-digit characters", () => {
    expect(formatDigits("2026-10-10", "arab")).toBe("٢٠٢٦-١٠-١٠");
  });
});

describe("localized validation", () => {
  it("maps empty required fields with translated labels", () => {
    expect(
      firstFormError([{ code: "too_small", path: ["title"] }], ar, { title: "العنوان" }),
    ).toBe("العنوان: هذا الحقل مطلوب.");
    expect(
      firstFormError([{ code: "too_small", path: ["title"] }], en, { title: "Title" }),
    ).toBe("Title: This field is required.");
  });

  it("maps invalid formats and falls back gracefully", () => {
    expect(firstFormError([{ code: "invalid_format", path: [] }], ar)).toBe("قيمة غير صالحة.");
    expect(firstFormError([], en)).toBe("Please check the form.");
    expect(firstFormError([{ code: "custom", path: ["x"] }], en)).toBe("Please check the form.");
  });
});
