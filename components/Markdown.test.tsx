import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "./Markdown";

const render = (md: string) => renderToStaticMarkup(<Markdown>{md}</Markdown>);

describe("Markdown", () => {
  it("renders bold text", () => {
    expect(render("**hello**")).toContain("<strong>hello</strong>");
  });

  it("shows raw <script> tags as inert, escaped text", () => {
    const html = render('before <script>alert("x")</script> after');
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("&lt;script&gt;");
  });

  it("does not create elements from inline HTML", () => {
    const html = render('<img src="x" onerror="alert(1)">');
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain("&lt;img");
  });

  it("hardens links", () => {
    expect(render("[x](https://example.com)")).toContain('rel="noopener noreferrer nofollow"');
  });

  it("drops javascript: links", () => {
    expect(render("[x](javascript:alert(1))")).not.toMatch(/javascript:/i);
  });
});
