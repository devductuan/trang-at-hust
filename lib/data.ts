import "server-only";
import { cache } from "react";
import { listMessages, type Message } from "@/lib/models/messages";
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

export const loadMessages = cache(async (): Promise<{ messages: Message[]; error: boolean }> => {
  try {
    // Public pages only ever see published messages.
    return { messages: await listMessages("published"), error: false };
  } catch (err) {
    console.error("[data] loading messages failed", err);
    return { messages: [], error: true };
  }
});
