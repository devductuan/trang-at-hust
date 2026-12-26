// Upload rules shared by the browser (pre-checks, resizing) and the server (authoritative).
// Pure module: no server-only imports.

/**
 * Largest file the upload endpoint accepts (after any client-side resizing).
 * Kept under Vercel Functions' 4.5 MB request-body limit (multipart overhead included).
 */
export const UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
export const UPLOAD_MAX_MB = UPLOAD_MAX_BYTES / (1024 * 1024);

/** Longest side, in pixels, that photos are scaled down to in the browser before upload. */
export const UPLOAD_MAX_DIMENSION = 2048;

/** Where an upload is used; decides the key prefix and who may upload. */
export type UploadScope = "messages" | "site";
export const UPLOAD_SCOPES: readonly UploadScope[] = ["messages", "site"];

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
} as const;
export type ImageMime = keyof typeof IMAGE_TYPES;

/** `accept` attribute for file inputs. SVG is deliberately excluded (it can carry scripts). */
export const UPLOAD_ACCEPT = Object.keys(IMAGE_TYPES).join(",");

/** Object keys the app creates and is willing to serve: uploads/<scope>/<uuid>.<ext> */
export const UPLOAD_KEY_RE =
  /^uploads\/(messages|site)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif|webp|avif)$/;

/** App path that serves an uploaded object (see app/media/[...key]/route.ts). */
export const MEDIA_PATH_PREFIX = "/media/";

/** True for a `/media/uploads/...` path produced by this app's upload endpoint. */
export function isUploadPath(value: string): boolean {
  return value.startsWith(MEDIA_PATH_PREFIX) && UPLOAD_KEY_RE.test(value.slice(MEDIA_PATH_PREFIX.length));
}

/**
 * Detects the image type from the file's first bytes (never trust the declared type or name).
 * Returns null for anything that isn't one of the supported raster formats.
 */
export function sniffImage(bytes: Uint8Array): ImageMime | null {
  const at = (i: number, ...sig: number[]) => sig.every((b, j) => bytes[i + j] === b);
  const ascii = (i: number, s: string) => at(i, ...[...s].map((c) => c.charCodeAt(0)));
  if (bytes.length < 12) return null;
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, "GIF87a") || ascii(0, "GIF89a")) return "image/gif";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(4, "ftyp") && (ascii(8, "avif") || ascii(8, "avis"))) return "image/avif";
  return null;
}

/**
 * Visitor upload limits per client (IP), checked before the file is read.
 * Admin uploads (logo, hero) are not limited.
 */
export const UPLOAD_RATE_RULES = [
  { name: "upload-10m", limit: 30, windowSec: 10 * 60 },
  { name: "upload-day", limit: 150, windowSec: 24 * 60 * 60 },
] as const;

/** Error codes returned by POST /api/uploads (mapped to configurable texts in the UI). */
export type UploadErrorCode = "type" | "size" | "auth" | "unavailable" | "failed" | "rate";
