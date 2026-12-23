import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/models/messages", () => ({ createMessage: vi.fn(), deleteMessage: vi.fn(), updateMessage: vi.fn() }));
vi.mock("@/lib/models/settings", () => ({ getSettings: vi.fn() }));
vi.mock("@/lib/storage", () => ({ deleteUploadByUrl: vi.fn() }));

const { revalidatePath } = await import("next/cache");
const model = await import("@/lib/models/messages");
const settingsModel = await import("@/lib/models/settings");
const storage = await import("@/lib/storage");
const { DEFAULT_UI_TEXTS } = await import("@/lib/ui-texts");
const { createMessage, deleteMessage, updateMessage } = await import("./actions");

const store = vi.mocked(model.createMessage);
const idle = { status: "idle" } as const;

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const valid = { name: "An", division: "K65", content: "Hello!" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(settingsModel.getSettings).mockResolvedValue({
    page_title: "T", logo_url: "", hero_image_url: "", introduction: "", footer_text: "",
    ui_texts: { ...DEFAULT_UI_TEXTS, err_content_required: "Viết gì đó đi!" },
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createMessage action", () => {
  it("stores a valid message and revalidates the board", async () => {
    const saved = { id: "u1", ...valid, created_at: "2026-01-01T00:00:00.000Z" };
    store.mockResolvedValue(saved);
    const res = await createMessage(idle, form(valid));
    expect(res).toMatchObject({ status: "success", message: saved });
    expect(store).toHaveBeenCalledWith(valid);
    expect(revalidatePath).toHaveBeenCalledWith("/messages");
  });

  it("silently skips the write when the honeypot is filled", async () => {
    const res = await createMessage(idle, form({ ...valid, website: "http://spam.example" }));
    expect(res).toMatchObject({ status: "success", message: null });
    expect(store).not.toHaveBeenCalled();
  });

  it("returns field errors and the submitted values for invalid input", async () => {
    const res = await createMessage(idle, form({ name: "An", division: "", content: "", media_url: "javascript:alert(1)" }));
    expect(res.status).toBe("error");
    if (res.status === "error") {
      expect(Object.keys(res.fieldErrors ?? {}).sort()).toEqual(["content", "division", "media_url"]);
      expect(res.values.name).toBe("An");
    }
    expect(store).not.toHaveBeenCalled();
  });

  it("never forwards client-supplied id or pk to the model", async () => {
    store.mockResolvedValue({ id: "server", ...valid, created_at: "x" });
    await createMessage(idle, form({ ...valid, id: "evil", pk: "admin:settings" }));
    expect(store).toHaveBeenCalledWith(valid);
  });

  it("returns a retryable form error when the write fails", async () => {
    store.mockRejectedValue(new Error("boom"));
    const res = await createMessage(idle, form(valid));
    expect(res.status).toBe("error");
    if (res.status === "error") {
      expect(res.formError).toMatch(/thử lại/i);
      expect(res.values).toMatchObject(valid);
    }
  });
});

describe("createMessage uses configured texts", () => {
  it("returns admin-configured validation messages", async () => {
    const res = await createMessage(idle, form({ name: "An", division: "K", content: "" }));
    expect(res.status === "error" && res.fieldErrors?.content).toBe("Viết gì đó đi!");
  });

  it("falls back to default texts when settings can't be read", async () => {
    vi.mocked(settingsModel.getSettings).mockRejectedValue(new Error("down"));
    const res = await createMessage(idle, form({ name: "An", division: "K", content: "" }));
    expect(res.status === "error" && res.fieldErrors?.content).toBe(DEFAULT_UI_TEXTS.err_content_required);
  });
});

describe("deleteMessage action", () => {
  const remove = vi.mocked(model.deleteMessage);

  it("deletes and revalidates", async () => {
    remove.mockResolvedValue({ id: "x", ...valid, created_at: "c", media_url: "/media/uploads/a" });
    await expect(deleteMessage("0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01")).resolves.toEqual({ ok: true });
    expect(storage.deleteUploadByUrl).toHaveBeenCalledWith("/media/uploads/a");
    expect(remove).toHaveBeenCalledWith("0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01");
    expect(revalidatePath).toHaveBeenCalledWith("/messages");
  });

  it("treats an already-deleted message as success", async () => {
    remove.mockResolvedValue(null);
    await expect(deleteMessage("x")).resolves.toEqual({ ok: true });
  });

  it("returns the configured error when the delete fails", async () => {
    remove.mockRejectedValue(new Error("boom"));
    await expect(deleteMessage("x")).resolves.toEqual({ ok: false, error: DEFAULT_UI_TEXTS.delete_error });
  });
});

describe("updateMessage action", () => {
  const change = vi.mocked(model.updateMessage);
  const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";

  it("validates, updates and revalidates", async () => {
    const updated = { id, ...valid, created_at: "c", updated_at: "u" };
    change.mockResolvedValue({ message: updated, previous: { ...updated, media_url: "/media/uploads/old" } });
    await expect(updateMessage(id, { ...valid, media_url: "" })).resolves.toEqual({ ok: true, message: updated });
    expect(change).toHaveBeenCalledWith(id, valid);
    expect(revalidatePath).toHaveBeenCalledWith("/messages");
    expect(storage.deleteUploadByUrl).toHaveBeenCalledWith("/media/uploads/old");
  });

  it("returns field errors (with configured texts) and does not write", async () => {
    const res = await updateMessage(id, { name: "An", division: "K", content: " " });
    expect(res).toEqual({ ok: false, fieldErrors: { content: "Viết gì đó đi!" } });
    expect(change).not.toHaveBeenCalled();
  });

  it("never forwards extra fields such as id or created_at", async () => {
    change.mockResolvedValue({ message: { id, ...valid, created_at: "c" }, previous: { id, ...valid, created_at: "c" } });
    await updateMessage(id, { ...valid, id: "evil", created_at: "1999" } as never);
    expect(change).toHaveBeenCalledWith(id, valid);
  });

  it("reports a missing message", async () => {
    change.mockResolvedValue(null);
    await expect(updateMessage(id, valid)).resolves.toEqual({ ok: false, error: DEFAULT_UI_TEXTS.edit_missing });
  });

  it("reports a failed write", async () => {
    change.mockRejectedValue(new Error("boom"));
    await expect(updateMessage(id, valid)).resolves.toEqual({ ok: false, error: DEFAULT_UI_TEXTS.edit_error });
  });
});
