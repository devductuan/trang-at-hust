// Browser-only helper: shrink photos before upload and strip their metadata (e.g. GPS location).
import { UPLOAD_MAX_DIMENSION } from "@/lib/upload-rules";

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Returns an upload-ready version of `file`: scaled so its longest side is at most
 * UPLOAD_MAX_DIMENSION and re-encoded (which drops EXIF data). GIFs are kept as-is so
 * animations survive. Anything the browser can't decode is returned untouched and left
 * for the server to accept or reject.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (file.type === "image/gif" || typeof createImageBitmap !== "function") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, UPLOAD_MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    // PNG/WebP may be transparent (logos): keep the format. Everything else becomes JPEG.
    const keep = file.type === "image/png" || file.type === "image/webp";
    if (!keep) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = keep ? await toBlob(canvas, file.type, 0.9) : await toBlob(canvas, "image/jpeg", 0.86);
    return blob ?? file;
  } finally {
    bitmap.close();
  }
}
