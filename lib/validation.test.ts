import { describe, expect, it } from "vitest";
import { DEFAULT_UI_TEXTS } from "./ui-texts";
import { LIMITS, validateMessage, validateSettings } from "./validation";

describe("validateMessage", () => {
  const valid = { name: "An", division: "K65", content: "Hello!" };

  it("accepts a valid message and trims fields", () => {
    const r = validateMessage({ name: "  An ", division: " K65", content: " Hello! " });
    expect(r).toEqual({ ok: true, data: valid });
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
      expect(r.fieldErrors.content).toMatch(/2000/);
    }
  });

  it("allows content of exactly the limit", () => {
    expect(validateMessage({ ...valid, content: "c".repeat(LIMITS.content) }).ok).toBe(true);
  });

  it("accepts http(s) image URLs", () => {
    const r = validateMessage({ ...valid, media_url: "https://example.com/a.jpg" });
    expect(r).toEqual({ ok: true, data: { ...valid, media_url: "https://example.com/a.jpg" } });
  });

  it.each(["javascript:alert(1)", "data:image/png;base64,AAAA", "ftp://x/y.png", "not a url", "/relative.png"])(
    "rejects image URL %s",
    (media_url) => {
      const r = validateMessage({ ...valid, media_url });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.fieldErrors.media_url).toBeDefined();
    },
  );

  it("drops an empty image URL", () => {
    expect(validateMessage({ ...valid, media_url: "  " })).toEqual({ ok: true, data: valid });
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
        introduction: "",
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
    const ok = validateSettings({ page_title: "x", ui_texts: { nav_home: " Nhà " } });
    expect(ok.ok && ok.data.ui_texts.nav_home).toBe("Nhà");
    const bad = validateSettings({ page_title: "x", ui_texts: { nav_home: "a".repeat(501) } });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.fieldErrors["ui_texts.nav_home"]).toBeDefined();
  });
});

describe("validateMessage with custom texts", () => {
  it("uses the configured error messages", () => {
    const r = validateMessage({}, { ...DEFAULT_UI_TEXTS, err_name_required: "Tên đâu rồi?" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.fieldErrors.name).toBe("Tên đâu rồi?");
  });
});

describe("validateMessage media_url (uploads)", () => {
  const base = { name: "An", division: "K65", content: "Hi" };
  it("accepts an uploaded /media path and http(s) links, rejects other paths", () => {
    expect(validateMessage({ ...base, media_url: "/media/uploads/messages/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01.webp" }).ok).toBe(true);
    expect(validateMessage({ ...base, media_url: "https://example.com/a.png" }).ok).toBe(true);
    expect(validateMessage({ ...base, media_url: "/admin" }).ok).toBe(false);
    expect(validateMessage({ ...base, media_url: "/media/uploads/messages/x.svg" }).ok).toBe(false);
  });
});
