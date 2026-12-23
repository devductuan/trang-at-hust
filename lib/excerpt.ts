// Plain-text preview of a markdown message for the truncated list view.

export const EXCERPT_LENGTH = 160;

/** Strips common markdown syntax, collapsing the message to one line of plain text. */
export function markdownToPlainText(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ") // fenced code
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images -> alt text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links -> text
    .replace(/<[^>]+>/g, " ") // raw html tags
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, "") // headings, quotes, list markers
    .replace(/(\*\*|__|\*|_|~~|`)(.*?)\1/g, "$2") // emphasis, strike, inline code
    .replace(/\s+/g, " ")
    .trim();
}

/** Returns the preview text and whether anything was cut. Cuts at a word boundary. */
export function excerpt(md: string, max: number = EXCERPT_LENGTH): { text: string; truncated: boolean } {
  const plain = markdownToPlainText(md);
  if ([...plain].length <= max) return { text: plain, truncated: false };
  const chars = [...plain].slice(0, max).join("");
  const lastSpace = chars.lastIndexOf(" ");
  const cut = lastSpace > max * 0.6 ? chars.slice(0, lastSpace) : chars;
  return { text: `${cut.replace(/[\s.,;:!?…—-]+$/u, "")}…`, truncated: true };
}
