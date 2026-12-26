// Pure validation shared by the browser (instant feedback) and the server (authoritative).
// No server-only imports here.
import { DEFAULT_UI_TEXTS, fmt, resolveUiTexts, UI_TEXT_KEYS, UI_TEXT_MAX, type UiTexts } from "@/lib/ui-texts";
import { isUploadPath } from "@/lib/upload-rules";

export const LIMITS = {
  name: 80,
  division: 80,
  content: 5000,
  mediaUrl: 2048,
  images: 5,
  caption: 200,
  categoryName: 60,
  introduction: 5000,
} as const;

/** Name of the hidden anti-spam field on the post-message form. */
export const HONEYPOT_FIELD = "website";

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export type ValidationResult<T, K extends string> =
  | { ok: true; data: T }
  | { ok: false; fieldErrors: FieldErrors<K> };

/** Settings fields the admin can edit. */
export interface SettingsInput {
  page_title: string;
  logo_url: string;
  hero_image_url: string;
  footer_text: string;
  /** Visible public-page texts (see lib/ui-texts.ts). */
  ui_texts: UiTexts;
}

export type SettingsField = Exclude<keyof SettingsInput, "ui_texts">;
/** Error keys for settings: a top-level field, or `ui_texts.<key>`. */
export type SettingsErrorKey = SettingsField | `ui_texts.${string}`;

export type SettingsRaw = Partial<Record<SettingsField, unknown>> & { ui_texts?: unknown };

/** One picture on a message. */
export interface MessageImage {
  /** http(s) link, or the path of an image uploaded through the site. */
  url: string;
  caption?: string;
  /** Also show this image in the photographs gallery. */
  is_separated: boolean;
}

/** Message fields a visitor can submit. */
export interface MessageInput {
  name: string;
  division: string;
  content: string;
  images: MessageImage[];
}

/** An image as submitted. `row` is the form row it came from, used to place its errors. */
export interface RawImage {
  row?: number;
  url?: unknown;
  caption?: unknown;
  is_separated?: unknown;
}

export interface RawMessage {
  name?: unknown;
  division?: unknown;
  content?: unknown;
  images?: unknown;
}

/** Error keys: a field, the image list as a whole, or one image row's link or caption. */
export type MessageField = "name" | "division" | "content" | "images" | `images.${number}.${"url" | "caption"}`;

/** Message ids are server-generated UUIDs. */
export const MESSAGE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(value: unknown): string {
  // Normalize textarea line endings (browsers submit CRLF) and trim.
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
}

/** True when `value` is an absolute http(s) URL. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** True for a picture an admin may set: an http(s) link, or a path on this site. */
export const isSiteImage = (value: string) => isHttpUrl(value) || value.startsWith("/");
export const SITE_IMAGE_ERROR = "Hãy dùng link http(s) hoặc đường dẫn bắt đầu bằng /.";

export function validateSettings(raw: SettingsRaw): ValidationResult<SettingsInput, SettingsErrorKey> {
  const fieldErrors: FieldErrors<SettingsErrorKey> = {};

  // UI texts: trim, enforce length; blanks fall back to the default.
  const rawTexts = (raw.ui_texts && typeof raw.ui_texts === "object" ? raw.ui_texts : {}) as Record<string, unknown>;
  const trimmed: Record<string, string> = {};
  for (const key of UI_TEXT_KEYS) {
    const value = str(rawTexts[key]);
    if (value.length > UI_TEXT_MAX) fieldErrors[`ui_texts.${key}`] = `Tối đa ${UI_TEXT_MAX} ký tự.`;
    trimmed[key] = value;
  }

  const data: SettingsInput = {
    page_title: str(raw.page_title),
    logo_url: str(raw.logo_url),
    hero_image_url: str(raw.hero_image_url),
    footer_text: str(raw.footer_text),
    ui_texts: resolveUiTexts(trimmed),
  };

  if (!data.page_title) fieldErrors.page_title = "Vui lòng nhập tiêu đề trang.";
  for (const key of ["logo_url", "hero_image_url"] as const) {
    if (data[key] && !isSiteImage(data[key])) fieldErrors[key] = SITE_IMAGE_ERROR;
  }

  return Object.keys(fieldErrors).length ? { ok: false, fieldErrors } : { ok: true, data };
}

export function validateMessage(
  raw: RawMessage,
  texts: UiTexts = DEFAULT_UI_TEXTS,
  { requireImage = false }: { requireImage?: boolean } = {},
): ValidationResult<MessageInput, MessageField> {
  const name = str(raw.name);
  const division = str(raw.division);
  const content = str(raw.content);

  const fieldErrors: FieldErrors<MessageField> = {};

  if (!name) fieldErrors.name = texts.err_name_required;
  else if (name.length > LIMITS.name) fieldErrors.name = fmt(texts.err_name_too_long, { max: LIMITS.name });

  if (!division) fieldErrors.division = texts.err_division_required;
  else if (division.length > LIMITS.division)
    fieldErrors.division = fmt(texts.err_division_too_long, { max: LIMITS.division });

  if (!content) fieldErrors.content = texts.err_content_required;
  else if (content.length > LIMITS.content)
    fieldErrors.content = fmt(texts.err_content_too_long, { max: LIMITS.content });

  const images: MessageImage[] = [];
  const rows = (Array.isArray(raw.images) ? raw.images : []) as (RawImage | null)[];
  rows.forEach((image, i) => {
    const url = str(image?.url);
    if (!url) return; // an empty link field
    const caption = str(image?.caption);
    const row = image?.row ?? i;
    if (url.length > LIMITS.mediaUrl) fieldErrors[`images.${row}.url`] = texts.err_media_too_long;
    // An http(s) link, or an image uploaded through /api/uploads (served at /media/uploads/...).
    else if (!isHttpUrl(url) && !isUploadPath(url)) fieldErrors[`images.${row}.url`] = texts.err_media_invalid;
    if (caption.length > LIMITS.caption)
      fieldErrors[`images.${row}.caption`] = fmt(texts.err_caption_too_long, { max: LIMITS.caption });
    images.push({ url, ...(caption ? { caption } : {}), is_separated: image?.is_separated === true });
  });
  if (images.length > LIMITS.images) fieldErrors.images = fmt(texts.err_images_max, { max: LIMITS.images });
  else if (requireImage && !images.length) fieldErrors.images = texts.err_images_required;

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  return { ok: true, data: { name, division, content, images } };
}

const nameKey = (name: string) => name.normalize("NFC").toLocaleLowerCase("vi");

/** Checks a category name against the other categories' names. Admin-only, so the texts are fixed. */
export function validateCategoryName(
  raw: unknown,
  otherNames: readonly string[],
): { ok: true; name: string } | { ok: false; error: string } {
  const name = str(raw).replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Vui lòng nhập tên danh mục." };
  if (name.length > LIMITS.categoryName) return { ok: false, error: `Tên tối đa ${LIMITS.categoryName} ký tự.` };
  if (otherNames.some((n) => nameKey(n) === nameKey(name))) return { ok: false, error: "Đã có danh mục dùng tên này." };
  return { ok: true, name };
}
