import { describe, expect, it } from "vitest";
import { parseImages, readMessageForm } from "./message-form";

function form(entries: [string, string][]) {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}

describe("parseImages", () => {
  it("orders rows numerically, allows gaps, and drops rows without a link", () => {
    const fd = form([
      ["images.10.url", "https://x/10.png"],
      ["images.2.url", " https://x/2.png "],
      ["images.2.caption", "Hai"],
      ["images.2.is_separated", "on"],
      ["images.4.url", "  "],
      ["images.4.caption", "không có ảnh"],
      ["images.x.url", "https://x/bad.png"],
    ]);
    expect(parseImages(fd)).toEqual([
      { row: 2, url: "https://x/2.png", caption: "Hai", is_separated: true },
      { row: 10, url: "https://x/10.png", caption: "", is_separated: false },
    ]);
  });

  it("returns an empty list for a form without images", () => {
    expect(readMessageForm(form([["name", "An"]]))).toEqual({ name: "An", division: "", content: "", images: [] });
  });
});
