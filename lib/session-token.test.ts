import { describe, expect, it } from "vitest";
import { createSessionToken, SESSION_MAX_AGE_SECONDS, verifySessionToken } from "./session-token";

const SECRET = "test-secret";
const NOW = 1_800_000_000_000;

describe("session token", () => {
  it("accepts a freshly issued token", () => {
    expect(verifySessionToken(createSessionToken(SECRET, NOW), SECRET, NOW + 1000)).toBe(true);
  });

  it("rejects a tampered signature", () => {
    const token = createSessionToken(SECRET, NOW);
    const last = token.at(-1) === "A" ? "B" : "A";
    expect(verifySessionToken(token.slice(0, -1) + last, SECRET, NOW)).toBe(false);
  });

  it("rejects a tampered timestamp", () => {
    const [, sig] = createSessionToken(SECRET, NOW).split(".");
    expect(verifySessionToken(`${NOW + 1}.${sig}`, SECRET, NOW + 2)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    expect(verifySessionToken(createSessionToken("other", NOW), SECRET, NOW)).toBe(false);
  });

  it("rejects an expired token", () => {
    const token = createSessionToken(SECRET, NOW);
    expect(verifySessionToken(token, SECRET, NOW + SESSION_MAX_AGE_SECONDS * 1000 + 1)).toBe(false);
  });

  it("rejects a token issued in the future", () => {
    expect(verifySessionToken(createSessionToken(SECRET, NOW + 60_000), SECRET, NOW)).toBe(false);
  });

  it.each([undefined, null, "", "1", "abc.def", ".sig", "1", "true"])("rejects forged value %j", (value) => {
    expect(verifySessionToken(value, SECRET, NOW)).toBe(false);
  });
});
