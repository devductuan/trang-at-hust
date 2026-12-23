import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ isAdmin: vi.fn() }));
vi.mock("@/lib/models/messages", () => ({ deleteMessage: vi.fn(), setMessageStatus: vi.fn(), updateMessage: vi.fn() }));
vi.mock("@/lib/storage", () => ({ deleteUploadByUrl: vi.fn() }));

const { revalidatePath } = await import("next/cache");
const { isAdmin } = await import("@/lib/auth");
const model = await import("@/lib/models/messages");
const storage = await import("@/lib/storage");
const { setStatus, deleteSubmission, editSubmission } = await import("./actions");

const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";
const msg = { id, name: "An", division: "K65", content: "Hi", status: "published" as const, created_at: "c" };
const valid = { name: "An", division: "K65", content: "Hi" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isAdmin).mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("admin review actions require a session", () => {
  it.each([
    ["setStatus", () => setStatus(id, "published")],
    ["deleteSubmission", () => deleteSubmission(id)],
    ["editSubmission", () => editSubmission(id, valid)],
  ])("%s refuses without an admin session and writes nothing", async (_n, call) => {
    vi.mocked(isAdmin).mockResolvedValue(false);
    const res = await call();
    expect(res.ok).toBe(false);
    expect(model.setMessageStatus).not.toHaveBeenCalled();
    expect(model.deleteMessage).not.toHaveBeenCalled();
    expect(model.updateMessage).not.toHaveBeenCalled();
  });
});

describe("setStatus", () => {
  it("publishes and refreshes the board and admin pages", async () => {
    vi.mocked(model.setMessageStatus).mockResolvedValue(msg);
    await expect(setStatus(id, "published")).resolves.toEqual({ ok: true, message: msg });
    expect(model.setMessageStatus).toHaveBeenCalledWith(id, "published");
    expect(revalidatePath).toHaveBeenCalledWith("/messages");
    expect(revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  });

  it("reports a missing message", async () => {
    vi.mocked(model.setMessageStatus).mockResolvedValue(null);
    expect((await setStatus(id, "draft")).ok).toBe(false);
  });
});

describe("deleteSubmission", () => {
  it("deletes the message and its uploaded image", async () => {
    vi.mocked(model.deleteMessage).mockResolvedValue({ ...msg, media_url: "/media/uploads/messages/a.jpg" });
    await expect(deleteSubmission(id)).resolves.toEqual({ ok: true });
    expect(storage.deleteUploadByUrl).toHaveBeenCalledWith("/media/uploads/messages/a.jpg");
  });

  it("reports failures", async () => {
    vi.mocked(model.deleteMessage).mockRejectedValue(new Error("down"));
    expect((await deleteSubmission(id)).ok).toBe(false);
  });
});

describe("editSubmission", () => {
  it("validates, saves only editable fields, and cleans up a replaced image", async () => {
    vi.mocked(model.updateMessage).mockResolvedValue({ message: msg, previous: { ...msg, media_url: "/media/uploads/messages/old.jpg" } });
    await expect(editSubmission(id, { ...valid, status: "published", id: "x" } as never)).resolves.toEqual({ ok: true, message: msg });
    expect(model.updateMessage).toHaveBeenCalledWith(id, valid);
    expect(storage.deleteUploadByUrl).toHaveBeenCalledWith("/media/uploads/messages/old.jpg");
  });

  it("returns field errors without writing", async () => {
    const res = await editSubmission(id, { name: "", division: "K", content: "x" });
    expect(res).toMatchObject({ ok: false, fieldErrors: { name: expect.any(String) } });
    expect(model.updateMessage).not.toHaveBeenCalled();
  });
});
