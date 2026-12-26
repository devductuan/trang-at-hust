import "server-only";
import { cache } from "react";
import { buildCategories } from "@/lib/categories";
import { listContent, type Content } from "@/lib/models/content";
import { DEFAULT_SETTINGS, getSettings, type Settings } from "@/lib/models/settings";

/**
 * Request-scoped loaders for public pages. `cache` dedupes calls within one render
 * (layout + page + generateMetadata), and failures fall back instead of crashing the page.
 */
export const loadSettings = cache(async (): Promise<{ settings: Settings; error: boolean }> => {
  try {
    return { settings: await getSettings(), error: false };
  } catch (err) {
    console.error("[data] loading settings failed", err);
    return { settings: { ...DEFAULT_SETTINGS }, error: true };
  }
});

/** Messages and categories. On failure only the built-in categories are returned, with `error` set. */
export const loadContent = cache(async (): Promise<Content & { error: boolean }> => {
  try {
    return { ...(await listContent()), error: false };
  } catch (err) {
    console.error("[data] loading messages and categories failed", err);
    return { messages: [], categories: buildCategories([]), error: true };
  }
});
