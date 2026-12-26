import { describe, expect, it } from "vitest";
import { buildCategories, categoryPath, freeId, resolveCategory, slugify } from "./categories";
import { categoryTextOverrides, resolveCategoryTexts } from "./category-texts";

describe("buildCategories", () => {
  it("provides the built-in categories with nothing stored", () => {
    expect(buildCategories([]).map((c) => [c.id, c.kind, c.built_in])).toEqual([
      ["memories", "board", true],
      ["children", "board", true],
      ["photographs", "gallery", true],
    ]);
  });

  it("applies stored names and texts to built-ins but never their kind", () => {
    const children = buildCategories([{ id: "children", name: "Gửi hai con", kind: "gallery", texts: { cta: "Viết" } }])[1];
    expect(children).toMatchObject({ id: "children", name: "Gửi hai con", kind: "board", texts: { cta: "Viết" } });
  });

  it("adds created categories oldest first and skips malformed ids", () => {
    const list = buildCategories([
      { id: "moi", name: "Mới", kind: "gallery", created_at: "2026-02-01" },
      { id: "cu", name: "Cũ", kind: "board", created_at: "2026-01-01" },
      { id: "../x", name: "Xấu" },
    ]);
    expect(list.slice(3).map((c) => [c.id, c.kind])).toEqual([["cu", "board"], ["moi", "gallery"]]);
  });
});

describe("introductions", () => {
  const intros = (...args: Parameters<typeof buildCategories>) => buildCategories(...args).map((c) => c.introduction);

  it("moves the old shared introduction to the children page only", () => {
    const [home, children] = intros([], "Lời cũ");
    expect(children).toBe("Lời cũ");
    expect(home).toBeTruthy();
    expect(home).not.toBe("Lời cũ");
  });

  it("prefers each category's own text, even when blank, and has a default for new ones", () => {
    const items = [{ id: "children", introduction: "" }, { id: "moi", introduction: "Riêng" }, { id: "moi-2", kind: "gallery" }];
    const list = intros(items, "Lời cũ");
    expect(list[1]).toBe("");
    expect(list[3]).toBe("Riêng");
    expect(list[4]).toBeTruthy();
  });
});

describe("resolveCategory", () => {
  it("falls back to children for a category that does not exist", () => {
    const list = buildCategories([]);
    expect(resolveCategory("memories", list)).toBe("memories");
    expect(resolveCategory("da-xoa", list)).toBe("children");
  });
});

describe("ids", () => {
  it.each([
    ["Bạn bè", "ban-be"],
    ["Đồng nghiệp & Thầy cô", "dong-nghiep-thay-co"],
    ["  Ướt  Mưa!! ", "uot-mua"],
    ["🌸", "danh-muc"],
  ])("slugify(%j) = %s", (name, slug) => expect(slugify(name)).toBe(slug));

  it("avoids reserved and taken ids", () => {
    expect(freeId("Admin", new Set())).toBe("admin-2");
    expect(freeId("Messages", new Set())).toBe("messages-2");
    expect(freeId("Children", new Set(["children-2"]))).toBe("children-3");
    expect(freeId("Bạn bè", new Set(["ban-be"]))).toBe("ban-be-2");
  });

  it("puts memories on the homepage", () => {
    expect(categoryPath("memories")).toBe("/");
    expect(categoryPath("ban-be")).toBe("/ban-be");
  });
});

describe("category texts", () => {
  const board = { id: "ban-be", name: "Bạn bè", kind: "board" as const };

  it("defaults the wording to the kind", () => {
    expect(resolveCategoryTexts({ ...board, texts: {} })).toMatchObject({ heading: "Lời nhắn", cta: "Gửi lời nhắn" });
    expect(resolveCategoryTexts({ ...board, kind: "gallery", texts: {} }).cta).toBe("Gửi ảnh");
  });

  it("titles Ảnh của Trang, which has no introduction, with its name", () => {
    expect(resolveCategoryTexts({ id: "photographs", name: "Ảnh", kind: "gallery", texts: {} }).heading).toBe("Ảnh");
  });

  it("keeps only real customisations", () => {
    expect(categoryTextOverrides(board, { heading: " Lời nhắn ", cta: " Viết ", empty: "  ", junk: "x", fab: 3 })).toEqual({ cta: "Viết" });
  });
});
