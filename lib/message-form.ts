// Reads the message form (visitor dialog and admin edit form). Safe for client and server.
import type { RawImage, RawMessage } from "@/lib/validation";

const IMAGE_FIELD_RE = /^images\.(\d{1,6})\.url$/;

/** Name of an image row's input, e.g. `images.3.caption`. */
export const imageField = (row: number, field: "url" | "caption" | "is_separated") => `images.${row}.${field}` as const;

/** Image rows in the order they were added. Rows without a link are dropped. */
export function parseImages(form: FormData): (RawImage & { row: number })[] {
  const rows = [...form.keys()].flatMap((key) => {
    const match = IMAGE_FIELD_RE.exec(key);
    return match ? [Number(match[1])] : [];
  });
  return [...new Set(rows)]
    .sort((a, b) => a - b)
    .map((row) => ({
      row,
      url: String(form.get(imageField(row, "url")) ?? "").trim(),
      caption: String(form.get(imageField(row, "caption")) ?? ""),
      is_separated: form.get(imageField(row, "is_separated")) === "on",
    }))
    .filter((image) => image.url);
}

export function readMessageForm(form: FormData): RawMessage & { name: string; division: string; content: string } {
  return {
    name: String(form.get("name") ?? ""),
    division: String(form.get("division") ?? ""),
    content: String(form.get("content") ?? ""),
    images: parseImages(form),
  };
}
