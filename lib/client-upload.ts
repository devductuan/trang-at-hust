// Browser-only: uploads one image through /api/uploads and turns failures into display texts.
import { prepareImage } from "@/lib/client-image";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_MB, type UploadErrorCode, type UploadScope } from "@/lib/upload-rules";

export type UploadErrorTexts = Pick<
  UiTexts,
  "err_upload_type" | "err_upload_size" | "err_upload_unavailable" | "err_upload_failed" | "err_upload_rate"
>;

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

function errorText(texts: UploadErrorTexts, code: UploadErrorCode | undefined, retryAfter = 60): string {
  switch (code) {
    case "rate":
      return fmt(texts.err_upload_rate, { minutes: Math.max(1, Math.ceil(retryAfter / 60)) });
    case "type":
      return texts.err_upload_type;
    case "size":
      return fmt(texts.err_upload_size, { max: UPLOAD_MAX_MB });
    case "unavailable":
      return texts.err_upload_unavailable;
    default:
      return texts.err_upload_failed;
  }
}

/** Shrinks and uploads `file`. Never throws. */
export async function uploadImage(file: File, scope: UploadScope, texts: UploadErrorTexts): Promise<UploadResult> {
  const fail = (code?: UploadErrorCode, retryAfter?: number): UploadResult => ({
    ok: false,
    error: errorText(texts, code, retryAfter),
  });
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return fail("type");
  try {
    const blob = await prepareImage(file);
    if (blob.size > UPLOAD_MAX_BYTES) return fail("size");
    const body = new FormData();
    body.set("scope", scope);
    body.set("file", blob, file.name);
    const res = await fetch("/api/uploads", { method: "POST", body });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      url?: string;
      error?: UploadErrorCode;
      retryAfter?: number;
    } | null;
    if (res.ok && data?.ok && data.url) return { ok: true, url: data.url };
    const fallback = res.status === 413 ? "size" : res.status === 429 ? "rate" : undefined;
    return fail(data?.error ?? fallback, data?.retryAfter ?? Number(res.headers.get("retry-after") || 60));
  } catch {
    return fail();
  }
}
