import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ isAdmin: vi.fn() }));
vi.mock("@/lib/models/categories", () => ({ createCategory: vi.fn(), updateCategory: vi.fn(), deleteCategory: vi.fn(), getCategory: vi.fn() }));
vi.mock("@/lib/storage", () => ({ deleteUploadByUrl: vi.fn() }));
vi.mock("@/lib/models/content", () => ({ listContent: vi.fn() }));

const { revalidatePath } = await import("next/cache");
const { isAdmin } = await import("@/lib/auth");
const model = await import("@/lib/models/categories");
const { deleteUploadByUrl } = await import("@/lib/storage");
const { listContent } = await import("@/lib/models/content");
const { buildCategories } = await import("@/lib/categories");
const { createCategory, deleteCategory, saveCategory } = await import("./actions");

const categories = buildCategories([{ id: "ban-be", name: "Bạn bè", kind: "board", image_url: "/cu.png", created_at: "1" }]);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isAdmin).mockResolvedValue(true);
  vi.mocked(listContent).mockResolvedValue({ messages: [], categories });
  vi.mocked(model.updateCategory).mockResolvedValue(true);
});

const nothingWritten = () => {
  for (const fn of [model.createCategory, model.updateCategory, model.deleteCategory]) expect(fn).not.toHaveBeenCalled();
};

it.each([
  ["createCategory", () => createCategory({ name: "Mới", kind: "board" })],
  ["saveCategory", () => saveCategory("children", { name: "Mới", introduction: "", image_url: "", texts: {} })],
  ["deleteCategory", () => deleteCategory("ban-be")],
])("%s refuses without an admin session", async (_n, call) => {
  vi.mocked(isAdmin).mockResolvedValue(false);
  expect((await call()).ok).toBe(false);
  nothingWritten();
});

describe("createCategory", () => {
  it("creates a category and refreshes every page", async () => {
    await expect(createCategory({ name: " Kỷ yếu ", kind: "gallery" })).resolves.toEqual({ ok: true, name: "Kỷ yếu" });
    expect(model.createCategory).toHaveBeenCalledWith({ name: "Kỷ yếu", kind: "gallery" }, categories);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses duplicates regardless of case, and unknown styles", async () => {
    expect(await createCategory({ name: "BẠN BÈ", kind: "board" })).toMatchObject({ ok: false, fieldErrors: { name: expect.any(String) } });
    expect(await createCategory({ name: "Mới", kind: "blog" })).toMatchObject({ ok: false, fieldErrors: { kind: expect.any(String) } });
    nothingWritten();
  });
});

describe("saveCategory", () => {
  it("keeps its own name available, and passes only known texts", async () => {
    await expect(saveCategory("ban-be", { name: "bạn bè", introduction: " Chào\r\nbạn ", image_url: " /moi.png ", texts: { cta: " Viết ", junk: "x" } })).resolves.toMatchObject({ ok: true });
    const [category, input] = vi.mocked(model.updateCategory).mock.calls[0];
    expect(category.id).toBe("ban-be");
    expect(input.image_url).toBe("/moi.png");
    expect(deleteUploadByUrl).toHaveBeenCalledWith("/cu.png"); // the replaced picture
    expect(input.introduction).toBe("Chào\nbạn");
    expect(input.texts).toMatchObject({ cta: "Viết", heading: "" });
    expect(input.texts).not.toHaveProperty("junk");
  });

  it("reports every invalid field, and unknown categories", async () => {
    const res = await saveCategory("ban-be", { name: "Ảnh của Trang", introduction: "a".repeat(5001), image_url: "javascript:alert(1)", texts: { cta: "a".repeat(501) } });
    expect(res).toMatchObject({ ok: false, fieldErrors: { name: expect.any(String), cta: expect.any(String), introduction: expect.any(String), image_url: expect.any(String) } });
    expect((await saveCategory("khong-co", { name: "x", introduction: "", image_url: "", texts: {} })).ok).toBe(false);
    nothingWritten();
  });
});

describe("deleteCategory", () => {
  it("removes the category's uploaded picture only once it is deleted", async () => {
    vi.mocked(model.getCategory).mockResolvedValue(categories[3]);
    vi.mocked(model.deleteCategory).mockResolvedValueOnce("not_empty").mockResolvedValueOnce("deleted");
    await deleteCategory("ban-be");
    expect(deleteUploadByUrl).not.toHaveBeenCalled();
    await deleteCategory("ban-be");
    expect(deleteUploadByUrl).toHaveBeenCalledWith("/cu.png");
  });

  it("explains why a category can't be deleted", async () => {
    vi.mocked(model.deleteCategory).mockResolvedValueOnce("built_in").mockResolvedValueOnce("not_empty").mockResolvedValueOnce("deleted");
    expect((await deleteCategory("children")).ok).toBe(false);
    expect((await deleteCategory("ban-be")).ok).toBe(false);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect((await deleteCategory("ban-be")).ok).toBe(true);
  });
});
