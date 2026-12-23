import { isAdmin } from "@/lib/auth";
import { clientIdFrom, hitRateLimit } from "@/lib/rate-limit";
import { getBucket, putUpload } from "@/lib/storage";
import {
  sniffImage,
  UPLOAD_MAX_BYTES,
  UPLOAD_RATE_RULES,
  UPLOAD_SCOPES,
  type UploadErrorCode,
  type UploadScope,
} from "@/lib/upload-rules";

// Multipart overhead allowance on top of the file itself.
const MAX_BODY = UPLOAD_MAX_BYTES + 64 * 1024;

function fail(code: UploadErrorCode, status: number) {
  return Response.json({ ok: false, error: code }, { status });
}

/**
 * POST multipart/form-data { file, scope } -> { ok: true, url }.
 * scope "messages": anyone (visitors attach a picture to a note).
 * scope "site": admin only (logo, hero image).
 * Visitors are rate limited per IP (UPLOAD_RATE_RULES); admins are not.
 */
export async function POST(request: Request) {
  // Rate limit visitors before reading the body. Every attempt counts, valid or not.
  const admin = await isAdmin();
  if (!admin) {
    const limited = await hitRateLimit(clientIdFrom(request), UPLOAD_RATE_RULES);
    if (!limited.ok) {
      return Response.json(
        { ok: false, error: "rate" satisfies UploadErrorCode, retryAfter: limited.retryAfter },
        { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
      );
    }
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY) return fail("size", 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("failed", 400);
  }

  const scope = String(form.get("scope") ?? "messages") as UploadScope;
  if (!UPLOAD_SCOPES.includes(scope)) return fail("failed", 400);
  if (scope === "site" && !admin) return fail("auth", 401);

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("type", 415);
  if (file.size > UPLOAD_MAX_BYTES) return fail("size", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) return fail("type", 415);

  if (!getBucket()) return fail("unavailable", 503);
  try {
    const { url } = await putUpload(bytes, mime, scope);
    return Response.json({ ok: true, url }, { status: 201 });
  } catch (err) {
    console.error("[uploads] storing upload failed", err);
    return fail("failed", 502);
  }
}
