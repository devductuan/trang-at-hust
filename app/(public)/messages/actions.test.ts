import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/models/messages", () => ({ createMessage: vi.fn() }));
vi.mock("@/lib/models/settings", () => ({ getSettings: vi.fn() }));

const { revalidatePath } = await import("next/cache");
const model = await import("@/lib/models/messages");
const settingsModel = await import("@/lib/models/settings");
const { DEFAULT_UI_TEXTS } = await import("@/lib/ui-texts");
const actions = await import("./actions");
const { createMessage } = actions;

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
  it("stores a valid message as a submission without touching the public board", async () => {
    store.mockResolvedValue({ id: "u1", ...valid, status: "draft", created_at: "2026-01-01T00:00:00.000Z" });
    const res = await createMessage(idle, form(valid));
    expect(res).toEqual({ status: "success", nonce: expect.any(Number) });
    expect(store).toHaveBeenCalledWith(valid);
    // Drafts aren't public, so there's nothing to revalidate (and no draft is sent back to the browser).
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("exposes no public edit, delete or publish actions", () => {
    expect(Object.keys(actions).sort()).toEqual(["createMessage"]);
  });

  it("silently skips the write when the honeypot is filled", async () => {
    const res = await createMessage(idle, form({ ...valid, website: "http://spam.example" }));
    expect(res).toMatchObject({ status: "success" });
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
    store.mockResolvedValue({ id: "server", ...valid, status: "draft", created_at: "x" });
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
