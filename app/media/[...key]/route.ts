import { getUpload } from "@/lib/storage";

/**
 * Serves uploaded images from the (private) S3 bucket at /media/uploads/<scope>/<uuid>.<ext>.
 * Only keys the app itself creates are readable; nothing else in the bucket is exposed.
 */
export async function GET(_request: Request, ctx: RouteContext<"/media/[...key]">) {
  const { key } = await ctx.params;
  let object;
  try {
    object = await getUpload(key.join("/"));
  } catch (err) {
    console.error("[media] reading upload failed", err);
    return new Response("Bad gateway", { status: 502 });
  }
  if (!object?.Body) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "Content-Type": object.ContentType ?? "application/octet-stream",
    // Browsers keep images for a year (keys are unique). Shared caches such as Vercel's CDN keep
    // them for a day, so a deleted image stops being served from the CDN within 24 hours.
    "Cache-Control": "public, max-age=31536000, s-maxage=86400, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
  });
  if (object.ContentLength != null) headers.set("Content-Length", String(object.ContentLength));
  if (object.ETag) headers.set("ETag", object.ETag);
  return new Response(object.Body.transformToWebStream(), { headers });
}
