import { describe, expect, it } from "vitest";
import { DEFAULT_UI_TEXTS } from "./ui-texts";
import { LIMITS, validateCategoryName, validateMessage, validateSettings } from "./validation";

describe("validateMessage", () => {
  const valid = { name: "An", division: "K65", content: "Hello!" };

  it("accepts a valid message and trims fields", () => {
    const r = validateMessage({ name: "  An ", division: " K65", content: " Hello! " });
    expect(r).toEqual({ ok: true, data: { ...valid, images: [] } });
  });

  it("requires name, division and content", () => {
    const r = validateMessage({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fieldErrors).sort()).toEqual(["content", "division", "name"]);
  });

  it("treats whitespace-only fields as empty", () => {
    const r = validateMessage({ ...valid, content: "   \n\t " });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.content).toBeDefined();
  });

  it("enforces length limits", () => {
    const r = validateMessage({
      name: "a".repeat(LIMITS.name + 1),
      division: "b".repeat(LIMITS.division + 1),
      content: "c".repeat(LIMITS.content + 1),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.fieldErrors.name).toMatch(/80/);
      expect(r.fieldErrors.division).toMatch(/80/);
      expect(r.fieldErrors.content).toMatch(/5000/);
    }
  });

  it("allows content of exactly the limit", () => {
    expect(validateMessage({ ...valid, content: "c".repeat(LIMITS.content) }).ok).toBe(true);
  });

  const upload = "/media/uploads/messages/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01.webp";

  it("accepts links and uploads, trims captions, and drops empty rows", () => {
    const r = validateMessage({
      ...valid,
      images: [{ url: "https://example.com/a.jpg", caption: " Hè ", is_separated: true }, { url: " " }, { url: upload, caption: " " }],
    });
    expect(r).toEqual({
      ok: true,
      data: { ...valid, images: [{ url: "https://example.com/a.jpg", caption: "Hè", is_separated: true }, { url: upload, is_separated: false }] },
    });
  });

  it.each(["javascript:alert(1)", "data:image/png;base64,AAAA", "ftp://x/y.png", "not a url", "/admin", "/media/uploads/messages/x.svg"])(
    "rejects image URL %s on its own row",
    (url) => {
      const r = validateMessage({ ...valid, images: [{ row: 7, url }] });
      expect(!r.ok && Object.keys(r.fieldErrors)).toEqual(["images.7.url"]);
    },
  );

  it("limits captions to 200 characters and messages to 5 images", () => {
    const image = { url: "https://x/y.png" };
    expect(validateMessage({ ...valid, images: [{ ...image, caption: "a".repeat(200) }] }).ok).toBe(true);
    const long = validateMessage({ ...valid, images: [{ ...image, caption: "a".repeat(201) }] });
    expect(!long.ok && long.fieldErrors["images.0.caption"]).toMatch(/200/);
    expect(validateMessage({ ...valid, images: Array(5).fill(image) }).ok).toBe(true);
    const many = validateMessage({ ...valid, images: Array(6).fill(image) });
    expect(!many.ok && many.fieldErrors.images).toMatch(/5/);
  });

  it("requires an image only for galleries, and survives junk input", () => {
    const r = validateMessage(valid, DEFAULT_UI_TEXTS, { requireImage: true });
    expect(!r.ok && Object.keys(r.fieldErrors)).toEqual(["images"]);
    expect(validateMessage({ ...valid, images: "x" }).ok).toBe(true);
    expect(validateMessage({ ...valid, images: [null, 3] }).ok).toBe(true);
  });
});

describe("validateCategoryName", () => {
  it("trims, limits, and refuses duplicates regardless of case", () => {
    expect(validateCategoryName("  Bạn   bè ", [])).toEqual({ ok: true, name: "Bạn bè" });
    expect(validateCategoryName(" ", []).ok).toBe(false);
    expect(validateCategoryName("a".repeat(61), []).ok).toBe(false);
    expect(validateCategoryName("bạn BÈ", ["Bạn bè"]).ok).toBe(false);
  });
});

describe("validateSettings", () => {
  it("fills optional fields with empty strings", () => {
    expect(validateSettings({ page_title: " Site " })).toEqual({
      ok: true,
      data: {
        page_title: "Site",
        logo_url: "",
        hero_image_url: "",
        footer_text: "",
        ui_texts: DEFAULT_UI_TEXTS,
      },
    });
  });

  it.each(["", "   "])("rejects empty title %j", (page_title) => {
    const r = validateSettings({ page_title });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.page_title).toBeDefined();
  });

  it("rejects non-http image URLs", () => {
    const r = validateSettings({ page_title: "x", hero_image_url: "javascript:alert(1)" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.hero_image_url).toBeDefined();
  });

  it("allows site-relative image paths", () => {
    expect(validateSettings({ page_title: "x", logo_url: "/logo.svg" }).ok).toBe(true);
  });

  it("keeps customised UI texts and rejects overly long ones", () => {
    const ok = validateSettings({ page_title: "x", ui_texts: { skip_link: " Nhà " } });
    expect(ok.ok && ok.data.ui_texts.skip_link).toBe("Nhà");
    const bad = validateSettings({ page_title: "x", ui_texts: { skip_link: "a".repeat(501) } });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.fieldErrors["ui_texts.skip_link"]).toBeDefined();
  });
});

describe("validateMessage with custom texts", () => {
  it("uses the configured error messages", () => {
    const r = validateMessage({}, { ...DEFAULT_UI_TEXTS, err_name_required: "Tên đâu rồi?" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.name).toBe("Tên đâu rồi?");
  });
});
