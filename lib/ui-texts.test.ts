import { describe, expect, it } from "vitest";
import { DEFAULT_UI_TEXTS, fmt, resolveUiTexts, UI_TEXT_KEYS, uiTextOverrides } from "./ui-texts";

describe("ui texts", () => {
  it("has unique keys with non-empty defaults", () => {
    expect(new Set(UI_TEXT_KEYS).size).toBe(UI_TEXT_KEYS.length);
    for (const k of UI_TEXT_KEYS) expect(DEFAULT_UI_TEXTS[k].trim()).not.toBe("");
  });

  it("merges stored overrides over defaults, ignoring junk", () => {
    const t = resolveUiTexts({ nav_home: "Nhà", nav_messages: "  ", unknown_key: "x", home_cta: 42 });
    expect(t.nav_home).toBe("Nhà");
    expect(t.nav_messages).toBe(DEFAULT_UI_TEXTS.nav_messages);
    expect(t.home_cta).toBe(DEFAULT_UI_TEXTS.home_cta);
    expect(t).not.toHaveProperty("unknown_key");
  });

  it("falls back to defaults for missing storage", () => {
    expect(resolveUiTexts(undefined)).toEqual(DEFAULT_UI_TEXTS);
  });

  it("stores only overrides", () => {
    expect(uiTextOverrides({ ...DEFAULT_UI_TEXTS, nav_home: "Nhà" })).toEqual({ nav_home: "Nhà" });
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fmt("Xin chào {name}, tối đa {max} — {other}", { name: "An", max: 80 })).toBe("Xin chào An, tối đa 80 — {other}");
  });
});
