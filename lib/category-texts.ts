// Wording of each category's page, editable per category in /admin/categories.
// Only customised values are stored (in the category's `texts` map). Safe for client and server.
import { hasIntro, HOME_CATEGORY, type Category, type CategoryKind } from "@/lib/categories";

export const CATEGORY_TEXT_FIELDS = [
  { key: "intro_cta", label: "Nút cuộn xuống (dưới lời giới thiệu)" },
  { key: "heading", label: "Tiêu đề phía trên bảng" },
  { key: "eyebrow", label: "Dòng chữ nhỏ trên tiêu đề" },
  { key: "cta", label: "Nút gửi" },
  { key: "fab", label: "Nút gửi nổi (điện thoại)" },
  { key: "empty", label: "Thông báo khi chưa có nội dung", multiline: true },
  { key: "empty_cta", label: "Nút khi chưa có nội dung" },
  { key: "posted", label: "Thông báo gửi thành công" },
  { key: "form_title", label: "Tiêu đề biểu mẫu" },
] as const satisfies readonly { key: string; label: string; multiline?: boolean }[];

export type CategoryTextKey = (typeof CATEGORY_TEXT_FIELDS)[number]["key"];
export type CategoryTexts = Record<CategoryTextKey, string>;
export type CategoryTextOverrides = Partial<CategoryTexts>;

export const CATEGORY_TEXT_KEYS = CATEGORY_TEXT_FIELDS.map((f) => f.key);

const KIND_DEFAULTS: Record<CategoryKind, CategoryTexts> = {
  board: {
    intro_cta: "Xem lời nhắn",
    heading: "Lời nhắn",
    eyebrow: "Những lời yêu thương",
    cta: "Gửi lời nhắn",
    fab: "Gửi",
    empty: "Chưa có lời nhắn nào. Hãy là người đầu tiên để lại đôi lời thật dễ thương nhé.",
    empty_cta: "Gửi lời nhắn đầu tiên",
    posted: "Cảm ơn bạn! Lời nhắn đã được ghim lên bảng.",
    form_title: "Để lại lời nhắn",
  },
  gallery: {
    intro_cta: "Xem ảnh",
    heading: "Những tấm ảnh",
    eyebrow: "Những khoảnh khắc",
    cta: "Gửi ảnh",
    fab: "Gửi ảnh",
    empty: "Chưa có tấm ảnh nào. Hãy là người đầu tiên chia sẻ một khoảnh khắc nhé.",
    empty_cta: "Gửi ảnh đầu tiên",
    posted: "Cảm ơn bạn! Ảnh đã được thêm vào trang.",
    form_title: "Chia sẻ ảnh",
  },
};

type TextSource = Pick<Category, "id" | "name" | "kind">;

export function defaultCategoryTexts(c: TextSource): CategoryTexts {
  const defaults = { ...KIND_DEFAULTS[c.kind] };
  if (c.id === HOME_CATEGORY) defaults.heading = "Kỷ niệm về Trang";
  else if (!hasIntro(c.id)) defaults.heading = c.name; // the only title on the page
  return defaults;
}

/** Customised values from untrusted or stored input: known keys, non-blank, different from the default. */
export function categoryTextOverrides(c: TextSource, input: Record<string, unknown>): CategoryTextOverrides {
  const defaults = defaultCategoryTexts(c);
  const out: CategoryTextOverrides = {};
  for (const key of CATEGORY_TEXT_KEYS) {
    const value = typeof input[key] === "string" ? input[key].trim() : "";
    if (value && value !== defaults[key]) out[key] = value;
  }
  return out;
}

export function resolveCategoryTexts(c: TextSource & Pick<Category, "texts">): CategoryTexts {
  return { ...defaultCategoryTexts(c), ...categoryTextOverrides(c, c.texts) };
}
