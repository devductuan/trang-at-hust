import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ isAdmin: vi.fn() }));
vi.mock("@/lib/models/messages", () => ({ deleteMessage: vi.fn(), updateMessage: vi.fn(), moveMessage: vi.fn() }));
vi.mock("@/lib/models/categories", () => ({ getCategory: vi.fn() }));
vi.mock("@/lib/models/content", () => ({ listContent: vi.fn() }));
vi.mock("@/lib/storage", () => ({ deleteUploadByUrl: vi.fn() }));

const { revalidatePath } = await import("next/cache");
const { isAdmin } = await import("@/lib/auth");
const model = await import("@/lib/models/messages");
const { getCategory } = await import("@/lib/models/categories");
const { listContent } = await import("@/lib/models/content");
const { buildCategories } = await import("@/lib/categories");
const storage = await import("@/lib/storage");
const actions = await import("./actions");
const { deleteSubmission, editSubmission, moveSubmission } = actions;

const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";
const img = (name: string) => ({ url: `/media/uploads/messages/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a0${name}.jpg`, is_separated: false });
const valid = { name: "An", division: "K65", content: "Hi", images: [img("1")] };
const msg = { id, category: "children", ...valid, created_at: "c" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isAdmin).mockResolvedValue(true);
  vi.mocked(getCategory).mockImplementation(async (c) => buildCategories([]).find((x) => x.id === c) ?? null);
  vi.mocked(listContent).mockResolvedValue({ messages: [], categories: buildCategories([]) });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("admin review actions require a session", () => {
  it.each([
    ["deleteSubmission", () => deleteSubmission(id)],
    ["editSubmission", () => editSubmission(id, valid)],
    ["moveSubmission", () => moveSubmission(id, "memories")],
  ])("%s refuses without an admin session and writes nothing", async (_n, call) => {
    vi.mocked(isAdmin).mockResolvedValue(false);
    const res = await call();
    expect(res.ok).toBe(false);
    expect(model.deleteMessage).not.toHaveBeenCalled();
    expect(model.updateMessage).not.toHaveBeenCalled();
    expect(model.moveMessage).not.toHaveBeenCalled();
  });
});

describe("admin actions", () => {
  it("offer only edit, move and delete (no publishing)", () => {
    expect(Object.keys(actions).sort()).toEqual(["deleteSubmission", "editSubmission", "moveSubmission"]);
  });
});

describe("deleteSubmission", () => {
  it("deletes the message and all its uploaded images", async () => {
    vi.mocked(model.deleteMessage).mockResolvedValue({ ...msg, images: [img("1"), img("2")] });
    await expect(deleteSubmission(id)).resolves.toEqual({ ok: true });
    expect(vi.mocked(storage.deleteUploadByUrl).mock.calls.flat()).toEqual([img("1").url, img("2").url]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("reports failures", async () => {
    vi.mocked(model.deleteMessage).mockRejectedValue(new Error("down"));
    expect((await deleteSubmission(id)).ok).toBe(false);
  });
});

describe("editSubmission", () => {
  it("saves only editable fields and cleans up only the dropped images", async () => {
    vi.mocked(model.updateMessage).mockResolvedValue({ message: msg, previous: { ...msg, images: [img("1"), img("2")] } });
    await expect(editSubmission(id, { ...valid, status: "published", id: "x" } as never)).resolves.toEqual({ ok: true, message: msg });
    expect(model.updateMessage).toHaveBeenCalledWith(id, valid, []);
    expect(vi.mocked(storage.deleteUploadByUrl).mock.calls.flat()).toEqual([img("2").url]);
  });

  it("does not let a gallery message lose its last image", async () => {
    vi.mocked(model.updateMessage).mockResolvedValue("needs_image");
    const res = await editSubmission(id, { ...valid, images: [] });
    expect(res).toMatchObject({ ok: false, fieldErrors: { images: expect.any(String) } });
    expect(model.updateMessage).toHaveBeenCalledWith(id, { ...valid, images: [] }, ["photographs"]);
    expect(storage.deleteUploadByUrl).not.toHaveBeenCalled();
  });

  it("returns field errors without writing", async () => {
    const res = await editSubmission(id, { name: "", division: "K", content: "x" });
    expect(res).toMatchObject({ ok: false, fieldErrors: { name: expect.any(String) } });
    expect(model.updateMessage).not.toHaveBeenCalled();
  });
});

describe("moveSubmission", () => {
  it("moves to an existing category and refreshes every page", async () => {
    vi.mocked(model.moveMessage).mockResolvedValue({ message: { ...msg, category: "photographs" }, previous: msg });
    await expect(moveSubmission(id, "photographs")).resolves.toMatchObject({ ok: true, message: { category: "photographs" } });
    expect(model.moveMessage).toHaveBeenCalledWith(id, "photographs", { requireImage: true });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses an unknown category, a message without images, and a missing message", async () => {
    expect((await moveSubmission(id, "khong-co")).ok).toBe(false);
    expect(model.moveMessage).not.toHaveBeenCalled();
    vi.mocked(model.moveMessage).mockResolvedValueOnce("needs_image").mockResolvedValueOnce("missing");
    expect(await moveSubmission(id, "photographs")).toMatchObject({ ok: false, error: expect.stringMatching(/chưa có ảnh/) });
    expect(await moveSubmission(id, "memories")).toMatchObject({ ok: false, error: expect.stringMatching(/không còn tồn tại/) });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
