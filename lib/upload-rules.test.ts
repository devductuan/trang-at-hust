import { describe, expect, it } from "vitest";
import { isUploadPath, sniffImage, UPLOAD_KEY_RE } from "./upload-rules";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)).concat(Array(16).fill(0)));

describe("sniffImage", () => {
  it.each([
    ["image/jpeg", bytes([0xff, 0xd8, 0xff, 0xe0])],
    ["image/png", bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ["image/gif", bytes("GIF89a")],
    ["image/webp", bytes("RIFF", [1, 2, 3, 4], "WEBP")],
    ["image/avif", bytes([0, 0, 0, 0x1c], "ftypavif")],
  ])("detects %s from magic bytes", (mime, data) => {
    expect(sniffImage(data)).toBe(mime);
  });

  it.each([
    ["svg", bytes('<svg xmlns="http://www.w3.org/2000/svg">')],
    ["html", bytes("<!DOCTYPE html><script>")],
    ["heic", bytes([0, 0, 0, 0x18], "ftypheic")],
    ["tiny", new Uint8Array([0xff, 0xd8])],
  ])("rejects %s", (_n, data) => {
    expect(sniffImage(data)).toBeNull();
  });
});

describe("upload paths", () => {
  const key = "uploads/messages/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01.jpg";
  it("accepts app-generated keys only", () => {
    expect(UPLOAD_KEY_RE.test(key)).toBe(true);
    expect(UPLOAD_KEY_RE.test("uploads/site/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01.png")).toBe(true);
    for (const bad of ["secrets/.env", "uploads/messages/../x.jpg", "uploads/other/0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01.jpg", `${key}.svg`, `uploads/messages/x.jpg`]) {
      expect(UPLOAD_KEY_RE.test(bad)).toBe(false);
    }
  });
  it("recognises /media upload paths", () => {
    expect(isUploadPath(`/media/${key}`)).toBe(true);
    expect(isUploadPath(`/media/../admin`)).toBe(false);
    expect(isUploadPath(`/admin`)).toBe(false);
  });
});
