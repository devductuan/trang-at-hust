import "server-only";
import { createHmac } from "node:crypto";
import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { getSecret } from "@/lib/auth";
import { getDocClient, getTableName } from "@/lib/dynamo";

/** One fixed-window rule, e.g. at most 10 hits per 600 seconds. */
export interface RateRule {
  name: string;
  limit: number;
  windowSec: number;
}

export type RateResult = { ok: true } | { ok: false; retryAfter: number };

export const RATE_PREFIX = "ratelimit:";

/**
 * Counts one hit for `clientId` against every rule (fixed windows, stored in DynamoDB so the
 * limit holds across server instances and restarts). Counters expire through the table's
 * TTL on `expires_at`. If the store is unreachable the request is allowed (fail open) and
 * the error is logged, so a DynamoDB hiccup never blocks legitimate visitors.
 */
export async function hitRateLimit(clientId: string, rules: readonly RateRule[], now = Date.now()): Promise<RateResult> {
  const nowSec = Math.floor(now / 1000);
  try {
    const results = await Promise.all(
      rules.map(async (rule) => {
        const window = Math.floor(nowSec / rule.windowSec);
        const resetAt = (window + 1) * rule.windowSec;
        const { Attributes } = await getDocClient().send(
          new UpdateCommand({
            TableName: getTableName(),
            Key: { pk: `${RATE_PREFIX}${rule.name}:${clientId}:${window}` },
            UpdateExpression: "ADD hits :one SET expires_at = if_not_exists(expires_at, :exp)",
            ExpressionAttributeValues: { ":one": 1, ":exp": resetAt + 60 },
            ReturnValues: "UPDATED_NEW",
          }),
        );
        const hits = Number(Attributes?.hits ?? 0);
        return hits > rule.limit ? resetAt - nowSec : 0;
      }),
    );
    const retryAfter = Math.max(...results);
    return retryAfter > 0 ? { ok: false, retryAfter } : { ok: true };
  } catch (err) {
    console.error("[rate-limit] counter update failed; allowing request", err);
    return { ok: true };
  }
}

/**
 * Stable, anonymous id for the caller: an HMAC of their IP address (raw IPs are never stored).
 * Uses the first X-Forwarded-For entry, as set by Vercel / load balancers / reverse proxies.
 */
export function clientIdFrom(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
  return createHmac("sha256", getSecret()).update(`ip:${ip}`).digest("base64url").slice(0, 22);
}
