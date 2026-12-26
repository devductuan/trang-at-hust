import { describe, expect, it } from "vitest";
import { buildCategories } from "@/lib/categories";
import { galleryItems } from "@/lib/gallery";
import { toMessage } from "@/lib/models/messages";
import { validateMessage, validateSettings } from "@/lib/validation";
import { messageItem, seedMessages, seedSettings } from "./seed-data.mjs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("seed data", () => {
  it("has valid settings including hero_image_url", () => {
    expect(validateSettings(seedSettings).ok).toBe(true);
    expect(Object.keys(seedSettings).sort()).toEqual(
      ["footer_text", "hero_image_url", "logo_url", "page_title"],
    );
  });

  it("has at least three messages with unique UUID ids", () => {
    expect(seedMessages.length).toBeGreaterThanOrEqual(3);
    const ids = seedMessages.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(UUID_RE));
  });

  it("covers every built-in category, with a separated image on a board", () => {
    expect(new Set(seedMessages.map((m) => m.category))).toEqual(new Set(buildCategories([]).map((c) => c.id)));
    const items = galleryItems(seedMessages.map((m) => toMessage(m)), "photographs");
    expect(items.some((i) => i.message.category !== "photographs")).toBe(true);
  });

  it.each(seedMessages.map((m) => [m.name, m]))("message from %s is valid and keyed message:<id>", (_, m) => {
    const item = messageItem(m);
    expect(item.pk).toBe(`message:${m.id}`);
    expect(item.id).toBe(m.id);
    expect(Date.parse(m.created_at)).not.toBeNaN();
    expect(validateMessage(m, undefined, { requireImage: m.category === "photographs" }).ok).toBe(true);
  });
});
