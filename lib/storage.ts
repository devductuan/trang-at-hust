import "server-only";
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { IMAGE_TYPES, MEDIA_PATH_PREFIX, UPLOAD_KEY_RE, type ImageMime, type UploadScope } from "@/lib/upload-rules";

/** Bucket for uploaded images, or null when uploads aren't configured. */
export function getBucket(): string | null {
  return process.env.S3_BUCKET?.trim() || null;
}

let s3: S3Client | undefined;

/**
 * Process-wide S3 client. Uses the normal AWS credential chain, unless S3_ACCESS_KEY_ID /
 * S3_SECRET_ACCESS_KEY are set (e.g. separate keys just for S3).
 */
export function getS3(): S3Client {
  if (!s3) {
    const endpoint = process.env.S3_ENDPOINT?.trim() || undefined;
    const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
    s3 = new S3Client({
      region: process.env.S3_REGION?.trim() || process.env.AWS_REGION?.trim() || "ap-southeast-1",
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
    });
  }
  return s3;
}

/** Public URL for an object: S3_PUBLIC_BASE_URL (e.g. CloudFront) if set, else the app's /media proxy. */
export function urlForKey(key: string): string {
  const base = process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  return base ? `${base}/${key}` : `${MEDIA_PATH_PREFIX}${key}`;
}

/** The object key behind a URL this app produced, or null for any other URL. */
export function keyFromUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const base = process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  let key: string | null = null;
  if (url.startsWith(MEDIA_PATH_PREFIX)) key = url.slice(MEDIA_PATH_PREFIX.length);
  else if (base && url.startsWith(`${base}/`)) key = url.slice(base.length + 1);
  return key && UPLOAD_KEY_RE.test(key) ? key : null;
}

/** Stores an already-validated image and returns its key and URL. */
export async function putUpload(bytes: Uint8Array, mime: ImageMime, scope: UploadScope) {
  const bucket = getBucket();
  if (!bucket) throw new Error("S3_BUCKET is not set");
  const key = `uploads/${scope}/${randomUUID()}.${IMAGE_TYPES[mime]}`;
  await getS3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: bytes,
      ContentType: mime,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return { key, url: urlForKey(key) };
}

/** Reads an uploaded object for the /media proxy. Only keys matching UPLOAD_KEY_RE are served. */
export async function getUpload(key: string) {
  const bucket = getBucket();
  if (!bucket || !UPLOAD_KEY_RE.test(key)) return null;
  try {
    return await getS3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "NoSuchKey" || name === "NotFound") return null;
    throw err;
  }
}

/**
 * Best-effort removal of an image this app uploaded (no-op for external links).
 * Failures are logged, never thrown: a leftover file must not fail the user's action.
 */
export async function deleteUploadByUrl(url: string | undefined | null): Promise<void> {
  const key = keyFromUrl(url);
  const bucket = getBucket();
  if (!key || !bucket) return;
  try {
    await getS3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err) {
    console.error("[storage] deleting upload failed", key, err);
  }
}
