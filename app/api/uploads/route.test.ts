import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ isAdmin: vi.fn() }));
vi.mock("@/lib/storage", () => ({ getBucket: vi.fn(), putUpload: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ hitRateLimit: vi.fn(), clientIdFrom: vi.fn(() => "client") }));

const { isAdmin } = await import("@/lib/auth");
const storage = await import("@/lib/storage");
const rate = await import("@/lib/rate-limit");
const { POST } = await import("./route");

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...Array(32).fill(0)]);

function req(file: Blob | null, scope?: string) {
  const fd = new FormData();
  if (file) fd.set("file", file, "photo.jpg");
  if (scope) fd.set("scope", scope);
  return new Request("http://localhost/api/uploads", { method: "POST", body: fd });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(storage.getBucket).mockReturnValue("bucket");
  vi.mocked(storage.putUpload).mockResolvedValue({ key: "k", url: "/media/k" });
  vi.mocked(isAdmin).mockResolvedValue(false);
  vi.mocked(rate.hitRateLimit).mockResolvedValue({ ok: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/uploads", () => {
  it("stores a valid image for a message (no login needed)", async () => {
    const res = await POST(req(new Blob([JPEG], { type: "image/jpeg" })));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, url: "/media/k" });
    expect(storage.putUpload).toHaveBeenCalledWith(expect.any(Uint8Array), "image/jpeg", "messages");
  });

  it("uses the sniffed type, not the declared one", async () => {
    const res = await POST(req(new Blob(["<svg onload=alert(1)>".padEnd(40)], { type: "image/jpeg" })));
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ ok: false, error: "type" });
    expect(storage.putUpload).not.toHaveBeenCalled();
  });

  it("requires an admin session for site images", async () => {
    const res = await POST(req(new Blob([JPEG]), "site"));
    expect(res.status).toBe(401);
    vi.mocked(isAdmin).mockResolvedValue(true);
    expect((await POST(req(new Blob([JPEG]), "site"))).status).toBe(201);
    expect(storage.putUpload).toHaveBeenLastCalledWith(expect.any(Uint8Array), "image/jpeg", "site");
  });

  it("rejects unknown scopes, missing files and oversize bodies", async () => {
    expect((await POST(req(new Blob([JPEG]), "../etc"))).status).toBe(400);
    expect((await POST(req(null))).status).toBe(415);
    const big = new Request("http://localhost/api/uploads", {
      method: "POST",
      headers: { "content-length": String(50 * 1024 * 1024) },
      body: "x",
    });
    expect((await POST(big)).status).toBe(413);
  });

  it("reports when storage isn't configured or fails", async () => {
    vi.mocked(storage.getBucket).mockReturnValue(null);
    expect(await (await POST(req(new Blob([JPEG])))).json()).toEqual({ ok: false, error: "unavailable" });
    vi.mocked(storage.getBucket).mockReturnValue("bucket");
    vi.mocked(storage.putUpload).mockRejectedValue(new Error("boom"));
    expect((await POST(req(new Blob([JPEG])))).status).toBe(502);
  });

  it("rate limits visitors before reading the file (429 + Retry-After)", async () => {
    vi.mocked(rate.hitRateLimit).mockResolvedValue({ ok: false, retryAfter: 120 });
    const res = await POST(req(new Blob([JPEG])));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("120");
    expect(await res.json()).toEqual({ ok: false, error: "rate", retryAfter: 120 });
    expect(storage.putUpload).not.toHaveBeenCalled();
  });

  it("does not rate limit the admin", async () => {
    vi.mocked(isAdmin).mockResolvedValue(true);
    vi.mocked(rate.hitRateLimit).mockResolvedValue({ ok: false, retryAfter: 120 });
    expect((await POST(req(new Blob([JPEG]), "site"))).status).toBe(201);
    expect(rate.hitRateLimit).not.toHaveBeenCalled();
  });
});
