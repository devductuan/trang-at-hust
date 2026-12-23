import { describe, expect, it } from "vitest";
import { excerpt, markdownToPlainText } from "./excerpt";

describe("markdownToPlainText", () => {
  it("strips markdown syntax", () => {
    expect(
      markdownToPlainText("# Tiêu đề\n\n**Đậm** và *nghiêng* với [liên kết](https://x.y) và `mã`\n\n> trích dẫn\n- mục"),
    ).toBe("Tiêu đề Đậm và nghiêng với liên kết và mã trích dẫn mục");
  });

  it("drops raw html tags", () => {
    expect(markdownToPlainText("a <script>alert(1)</script> b")).toBe("a alert(1) b");
  });
});

describe("excerpt", () => {
  it("keeps short messages whole", () => {
    expect(excerpt("Xin chào **bạn**!")).toEqual({ text: "Xin chào bạn!", truncated: false });
  });

  it("cuts long messages at a word boundary with an ellipsis", () => {
    const long = "Chúc cậu luôn bình an ".repeat(20);
    const r = excerpt(long, 50);
    expect(r.truncated).toBe(true);
    expect(r.text.endsWith("…")).toBe(true);
    expect([...r.text].length).toBeLessThanOrEqual(51);
    expect(r.text).not.toMatch(/\s…$/);
  });

  it("never splits a Vietnamese character", () => {
    const r = excerpt("ặ".repeat(30), 10);
    expect(r.text).toBe(`${"ặ".repeat(10)}…`);
  });
});
