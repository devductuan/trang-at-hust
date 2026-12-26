import { describe, expect, it } from "vitest";
import { DEFAULT_UI_TEXTS, fmt, resolveUiTexts, UI_TEXT_KEYS, uiTextOverrides } from "./ui-texts";

describe("ui texts", () => {
  it("has unique keys with non-empty defaults", () => {
    expect(new Set(UI_TEXT_KEYS).size).toBe(UI_TEXT_KEYS.length);
    for (const k of UI_TEXT_KEYS) expect(DEFAULT_UI_TEXTS[k].trim()).not.toBe("");
  });

  it("merges stored overrides over defaults, ignoring junk", () => {
    const t = resolveUiTexts({ skip_link: "Bỏ qua", close_label: "  ", nav_messages: "x", form_submit: 42 });
    expect(t.skip_link).toBe("Bỏ qua");
    expect(t.close_label).toBe(DEFAULT_UI_TEXTS.close_label);
    expect(t.form_submit).toBe(DEFAULT_UI_TEXTS.form_submit);
    // Texts removed when the board was split must not come back from storage.
    expect(t).not.toHaveProperty("nav_messages");
  });

  it("falls back to defaults for missing storage", () => {
    expect(resolveUiTexts(undefined)).toEqual(DEFAULT_UI_TEXTS);
  });

  it("stores only overrides", () => {
    expect(uiTextOverrides({ ...DEFAULT_UI_TEXTS, skip_link: "Bỏ qua" })).toEqual({ skip_link: "Bỏ qua" });
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fmt("Xin chào {name}, tối đa {max} — {other}", { name: "An", max: 80 })).toBe("Xin chào An, tối đa 80 — {other}");
  });
});
