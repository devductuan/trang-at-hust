import { describe, expect, it } from "vitest";
import { formatViDate } from "./format-date";

describe("formatViDate", () => {
  it("formats a date in Vietnamese", () => {
    expect(formatViDate("2026-12-20T09:00:00.000Z")).toBe("20 tháng 12, 2026");
  });

  it("uses Vietnam time, not UTC", () => {
    // 18:30 UTC on the 31st is already 1 Jan in Vietnam (UTC+7).
    expect(formatViDate("2026-12-31T18:30:00.000Z")).toBe("1 tháng 1, 2027");
  });

  it("returns empty for missing or invalid input", () => {
    expect(formatViDate(undefined)).toBe("");
    expect(formatViDate("")).toBe("");
    expect(formatViDate("not a date")).toBe("");
  });
});
