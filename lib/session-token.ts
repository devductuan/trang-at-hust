import { createHmac, timingSafeEqual } from "node:crypto";

/** Pure sign/verify helpers for the admin session cookie (no Next.js imports, easy to test). */

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function sign(issuedAt: string, secret: string): string {
  return createHmac("sha256", secret).update(`admin:${issuedAt}`).digest("base64url");
}

/** Token format: `<issuedAtMs>.<base64url HMAC-SHA256>` */
export function createSessionToken(secret: string, now: number = Date.now()): string {
  const issuedAt = String(now);
  return `${issuedAt}.${sign(issuedAt, secret)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  now: number = Date.now(),
): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;

  const issuedAt = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!/^\d{1,16}$/.test(issuedAt)) return false;

  const expected = Buffer.from(sign(issuedAt, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;

  const age = now - Number(issuedAt);
  return age >= 0 && age <= SESSION_MAX_AGE_SECONDS * 1000;
}
