import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MAX_ROTATION, NOTE_TINTS, noteStyle } from "./noteStyle";

describe("noteStyle", () => {
  it("is deterministic for the same id", () => {
    const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";
    expect(noteStyle(id)).toEqual(noteStyle(id));
  });

  it("stays in range and uses every tint across many ids", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const { tint, rotation } = noteStyle(randomUUID());
      expect(NOTE_TINTS).toContain(tint);
      expect(Math.abs(rotation)).toBeLessThanOrEqual(MAX_ROTATION);
      seen.add(tint);
    }
    expect(seen.size).toBe(NOTE_TINTS.length);
  });
});
