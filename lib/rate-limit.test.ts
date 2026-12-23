import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clientIdFrom, hitRateLimit } from "./rate-limit";

const ddb = mockClient(DynamoDBDocumentClient);
const RULES = [
  { name: "short", limit: 3, windowSec: 600 },
  { name: "day", limit: 10, windowSec: 86400 },
];
const NOW = Date.UTC(2026, 11, 23, 10, 5, 0); // 10:05:00 -> 10-minute window ends 10:10:00

beforeEach(() => {
  ddb.reset();
  vi.stubEnv("DYNAMODB_TABLE", "t");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const hits = (short: number, day: number) =>
  ddb.on(UpdateCommand).callsFake((input) =>
    Promise.resolve({ Attributes: { hits: String(input.Key.pk).startsWith("ratelimit:short") ? short : day } }),
  );

describe("hitRateLimit", () => {
  it("increments one counter per rule, keyed by client and window, with a TTL", async () => {
    hits(1, 1);
    await expect(hitRateLimit("abc", RULES, NOW)).resolves.toEqual({ ok: true });
    const calls = ddb.commandCalls(UpdateCommand).map((c) => c.args[0].input);
    const nowSec = NOW / 1000;
    expect(calls.map((c) => c.Key?.pk)).toEqual([
      `ratelimit:short:abc:${Math.floor(nowSec / 600)}`,
      `ratelimit:day:abc:${Math.floor(nowSec / 86400)}`,
    ]);
    expect(calls[0].UpdateExpression).toContain("ADD hits :one");
    expect(calls[0].ExpressionAttributeValues?.[":exp"]).toBe((Math.floor(nowSec / 600) + 1) * 600 + 60);
  });

  it("allows up to the limit and blocks above it, with seconds until the window resets", async () => {
    hits(3, 3);
    await expect(hitRateLimit("abc", RULES, NOW)).resolves.toEqual({ ok: true });
    ddb.reset();
    hits(4, 4);
    await expect(hitRateLimit("abc", RULES, NOW)).resolves.toEqual({ ok: false, retryAfter: 300 });
  });

  it("reports the longest wait when several rules are exceeded", async () => {
    hits(4, 11);
    const res = await hitRateLimit("abc", RULES, NOW);
    expect(res).toEqual({ ok: false, retryAfter: 86400 - ((NOW / 1000) % 86400) });
  });

  it("fails open when DynamoDB is unavailable", async () => {
    ddb.on(UpdateCommand).rejects(new Error("down"));
    await expect(hitRateLimit("abc", RULES, NOW)).resolves.toEqual({ ok: true });
  });
});

describe("clientIdFrom", () => {
  const req = (headers: Record<string, string>) => new Request("http://x", { headers });
  it("hashes the first forwarded IP (no raw IP in the id)", () => {
    const id = clientIdFrom(req({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }));
    expect(id).toMatch(/^[\w-]{22}$/);
    expect(id).not.toContain("203");
    expect(clientIdFrom(req({ "x-forwarded-for": "203.0.113.7" }))).toBe(id);
    expect(clientIdFrom(req({ "x-real-ip": "203.0.113.7" }))).toBe(id);
    expect(clientIdFrom(req({ "x-forwarded-for": "198.51.100.1" }))).not.toBe(id);
  });
});
