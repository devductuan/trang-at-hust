import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createSessionToken, SESSION_MAX_AGE_SECONDS, verifySessionToken } from "@/lib/session-token";

/** Hardcoded by request — scaffold/dev only. Move to an env variable for production. */
export const ADMIN_PASSWORD = "123456";

export const SESSION_COOKIE = "admin_session";

const DEV_FALLBACK_SECRET = "dev-only-insecure-session-secret-change-me";
let warned = false;

export function getSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;
  // Without a real secret anyone could forge an admin cookie: refuse to run that way in production.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_SESSION_SECRET !== "1") {
    throw new Error("SESSION_SECRET is not set. Set a long random value in the environment (e.g. Vercel project settings).");
  }
  if (!warned) {
    console.warn("[auth] SESSION_SECRET is not set; using an insecure development fallback.");
    warned = true;
  }
  return DEV_FALLBACK_SECRET;
}

export function checkPassword(input: unknown): boolean {
  if (typeof input !== "string") return false;
  const a = Buffer.from(input);
  const b = Buffer.from(ADMIN_PASSWORD);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createSession(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(getSecret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Server-side check used by the admin page and every admin write action. */
export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value, getSecret());
}
