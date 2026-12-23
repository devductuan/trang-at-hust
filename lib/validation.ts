// Pure validation shared by the browser (instant feedback) and the server (authoritative).
// No server-only imports here.
import { DEFAULT_UI_TEXTS, fmt, resolveUiTexts, UI_TEXT_KEYS, UI_TEXT_MAX, type UiTexts } from "@/lib/ui-texts";
import { isUploadPath } from "@/lib/upload-rules";

export const LIMITS = {
  name: 80,
  division: 80,
  content: 2000,
  mediaUrl: 2048,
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
  introduction: string;
  footer_text: string;
  /** Visible public-page texts (see lib/ui-texts.ts). */
  ui_texts: UiTexts;
}

export type SettingsField = Exclude<keyof SettingsInput, "ui_texts">;
/** Error keys for settings: a top-level field, or `ui_texts.<key>`. */
export type SettingsErrorKey = SettingsField | `ui_texts.${string}`;

export type SettingsRaw = Partial<Record<SettingsField, unknown>> & { ui_texts?: unknown };

/** Message fields a visitor can submit. */
export interface MessageInput {
  name: string;
  division: string;
  content: string;
  media_url?: string;
}

export type MessageField = keyof MessageInput;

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
    introduction: str(raw.introduction),
    footer_text: str(raw.footer_text),
    ui_texts: resolveUiTexts(trimmed),
  };

  if (!data.page_title) fieldErrors.page_title = "Vui lòng nhập tiêu đề trang.";
  for (const key of ["logo_url", "hero_image_url"] as const) {
    if (data[key] && !isHttpUrl(data[key]) && !data[key].startsWith("/")) {
      fieldErrors[key] = "Hãy dùng link http(s) hoặc đường dẫn bắt đầu bằng /.";
    }
  }

  return Object.keys(fieldErrors).length ? { ok: false, fieldErrors } : { ok: true, data };
}

export function validateMessage(
  raw: Partial<Record<MessageField, unknown>>,
  texts: UiTexts = DEFAULT_UI_TEXTS,
): ValidationResult<MessageInput, MessageField> {
  const name = str(raw.name);
  const division = str(raw.division);
  const content = str(raw.content);
  const mediaUrl = str(raw.media_url);

  const fieldErrors: FieldErrors<MessageField> = {};

  if (!name) fieldErrors.name = texts.err_name_required;
  else if (name.length > LIMITS.name) fieldErrors.name = fmt(texts.err_name_too_long, { max: LIMITS.name });

  if (!division) fieldErrors.division = texts.err_division_required;
  else if (division.length > LIMITS.division)
    fieldErrors.division = fmt(texts.err_division_too_long, { max: LIMITS.division });

  if (!content) fieldErrors.content = texts.err_content_required;
  else if (content.length > LIMITS.content)
    fieldErrors.content = fmt(texts.err_content_too_long, { max: LIMITS.content });

  if (mediaUrl) {
    if (mediaUrl.length > LIMITS.mediaUrl) fieldErrors.media_url = texts.err_media_too_long;
    // An http(s) link, or an image uploaded through /api/uploads (served at /media/uploads/...).
    else if (!isHttpUrl(mediaUrl) && !isUploadPath(mediaUrl)) fieldErrors.media_url = texts.err_media_invalid;
  }

  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: { name, division, content, ...(mediaUrl ? { media_url: mediaUrl } : {}) },
  };
}
