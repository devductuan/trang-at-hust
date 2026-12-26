// Every fixed text shared by the public pages, editable from /admin/settings.
// Wording that belongs to one category's page lives in lib/category-texts.ts.
// Stored as overrides in the `ui_texts` map of the `admin:settings` item; anything
// missing or blank falls back to the defaults below. Safe for client and server.
//
// Placeholders in {braces} are filled in at render time (e.g. {name}, {max}).

export const UI_TEXT_GROUPS = [
  {
    id: "general",
    title: "Chung",
    fields: [
      { key: "skip_link", label: "Liên kết bỏ qua (trình đọc màn hình)", default: "Bỏ qua, đến nội dung chính" },
      { key: "close_label", label: "Nút đóng (✕)", default: "Đóng" },
    ],
  },
  {
    id: "home",
    title: "Trang chủ",
    fields: [
      { key: "home_hero_alt", label: "Mô tả ảnh bìa", default: "Ảnh bìa của {title}", hint: "{title} = tiêu đề của trang đang xem" },
    ],
  },
  {
    id: "board",
    title: "Bảng lời nhắn và trang ảnh",
    fields: [
      {
        key: "messages_unavailable",
        label: "Thông báo khi không tải được lời nhắn",
        default: "Lời nhắn tạm thời chưa thể hiển thị. Vui lòng thử lại sau ít phút.",
        multiline: true,
      },
    ],
  },
  {
    id: "note",
    title: "Thẻ lời nhắn",
    fields: [
      { key: "note_read_more", label: "Chữ “đọc tiếp” trên thẻ rút gọn", default: "Đọc tiếp" },
      { key: "note_open", label: "Mô tả nút mở thẻ", default: "Xem lời nhắn của {name}", hint: "{name} = tên người gửi" },
      { key: "note_image_alt", label: "Mô tả hình ảnh", default: "Hình ảnh do {name} chia sẻ", hint: "{name} = tên người gửi" },
      { key: "note_more_images", label: "Số ảnh còn lại trên thẻ", default: "+{count} ảnh", hint: "{count} = số ảnh còn lại" },
      { key: "photo_open", label: "Mô tả nút mở ảnh", default: "Xem ảnh của {name}", hint: "{name} = tên người gửi" },
    ],
  },
  {
    id: "form",
    title: "Biểu mẫu gửi lời nhắn",
    fields: [
      { key: "form_name_label", label: "Nhãn: tên", default: "Tên của bạn" },
      { key: "form_division_label", label: "Nhãn: lớp / đơn vị", default: "Lớp / Đơn vị" },
      { key: "form_division_placeholder", label: "Gợi ý: lớp / đơn vị", default: "VD: K65 · Trường CNTT&TT" },
      { key: "form_content_label", label: "Nhãn: lời nhắn", default: "Lời nhắn" },
      {
        key: "form_content_hint",
        label: "Ghi chú dưới ô lời nhắn",
        default: "Hỗ trợ Markdown · {count} / {max} ký tự",
        hint: "{count} = số ký tự đã nhập, {max} = giới hạn",
      },
      { key: "form_media_label", label: "Nhãn: hình ảnh", default: "Hình ảnh (không bắt buộc)" },
      { key: "form_media_label_required", label: "Nhãn: hình ảnh (trang ảnh)", default: "Hình ảnh (ít nhất một ảnh)" },
      { key: "form_media_placeholder", label: "Gợi ý: link hình ảnh", default: "https://…" },
      {
        key: "form_media_hint",
        label: "Ghi chú dưới phần hình ảnh",
        default: "Bạn có thể chọn nhiều ảnh cùng lúc, tối đa {max} ảnh.",
        hint: "{max} = số ảnh tối đa",
      },
      { key: "images_add", label: "Nút thêm ảnh từ máy", default: "Thêm ảnh" },
      { key: "images_add_link", label: "Nút thêm link ảnh", default: "Thêm link ảnh" },
      { key: "images_item", label: "Tên từng ảnh (cho trình đọc màn hình)", default: "Ảnh {n}", hint: "{n} = số thứ tự" },
      { key: "images_link_label", label: "Nhãn: link ảnh", default: "Link ảnh" },
      { key: "images_caption_label", label: "Nhãn: chú thích ảnh", default: "Chú thích (không bắt buộc)" },
      { key: "images_separated_label", label: "Ô chọn hiện ảnh ở trang ảnh", default: "Hiện cả ở trang “{page}”", hint: "{page} = tên trang ảnh" },
      { key: "images_waiting", label: "Trạng thái chờ tải ảnh", default: "Đang chờ tải…" },
      { key: "images_retry", label: "Nút tải lại ảnh lỗi", default: "Thử lại" },
      { key: "images_failed", label: "Nhắc xử lý ảnh lỗi", default: "Có ảnh chưa tải lên được. Hãy thử lại hoặc bỏ ảnh đó trước khi gửi." },
      { key: "images_limit", label: "Thông báo chọn quá nhiều ảnh", default: "Mỗi lời nhắn có tối đa {max} ảnh, nên một số ảnh chưa được thêm.", hint: "{max} = số ảnh tối đa" },
      { key: "upload_button", label: "Nút tải ảnh lên", default: "Tải ảnh lên" },
      { key: "upload_replace", label: "Nút đổi ảnh khác", default: "Đổi ảnh" },
      { key: "upload_uploading", label: "Trạng thái đang tải ảnh", default: "Đang tải ảnh…" },
      { key: "upload_or_link", label: "Nhãn ô dán link ảnh", default: "hoặc dán link ảnh" },
      { key: "upload_remove", label: "Nút bỏ ảnh", default: "Bỏ ảnh" },
      { key: "upload_preview_alt", label: "Mô tả ảnh xem trước (cho trình đọc màn hình)", default: "Ảnh đã chọn" },
      { key: "upload_done", label: "Thông báo tải ảnh xong (cho trình đọc màn hình)", default: "Đã tải ảnh lên." },
      { key: "form_cancel", label: "Nút huỷ", default: "Huỷ" },
      { key: "form_submit", label: "Nút gửi", default: "Gửi lời nhắn" },
      { key: "form_submitting", label: "Trạng thái đang gửi", default: "Đang gửi…" },
      { key: "form_error", label: "Lỗi khi gửi", default: "Rất tiếc, hiện chưa thể gửi lời nhắn của bạn. Vui lòng thử lại." },
    ],
  },
  {
    id: "validation",
    title: "Thông báo lỗi biểu mẫu",
    fields: [
      { key: "err_name_required", label: "Thiếu tên", default: "Vui lòng nhập tên của bạn." },
      { key: "err_name_too_long", label: "Tên quá dài", default: "Tên tối đa {max} ký tự.", hint: "{max} = giới hạn" },
      { key: "err_division_required", label: "Thiếu lớp / đơn vị", default: "Vui lòng nhập lớp / đơn vị." },
      { key: "err_division_too_long", label: "Lớp / đơn vị quá dài", default: "Lớp / đơn vị tối đa {max} ký tự.", hint: "{max} = giới hạn" },
      { key: "err_content_required", label: "Thiếu lời nhắn", default: "Vui lòng viết lời nhắn." },
      { key: "err_content_too_long", label: "Lời nhắn quá dài", default: "Lời nhắn tối đa {max} ký tự.", hint: "{max} = giới hạn" },
      { key: "err_media_too_long", label: "Link hình ảnh quá dài", default: "Link hình ảnh quá dài." },
      { key: "err_media_invalid", label: "Link hình ảnh không hợp lệ", default: "Link hình ảnh phải bắt đầu bằng http:// hoặc https://." },
      { key: "err_caption_too_long", label: "Chú thích quá dài", default: "Chú thích tối đa {max} ký tự.", hint: "{max} = giới hạn" },
      { key: "err_images_max", label: "Quá nhiều ảnh", default: "Mỗi lời nhắn có tối đa {max} ảnh.", hint: "{max} = giới hạn" },
      { key: "err_images_required", label: "Thiếu ảnh (trang ảnh)", default: "Vui lòng thêm ít nhất một ảnh." },
      { key: "err_category_missing", label: "Trang không còn tồn tại", default: "Trang này không còn nhận lời nhắn. Vui lòng tải lại trang." },
      { key: "err_upload_type", label: "Ảnh sai định dạng", default: "Chỉ hỗ trợ ảnh JPG, PNG, GIF, WebP hoặc AVIF." },
      { key: "err_upload_size", label: "Ảnh quá lớn ({max} = số MB)", default: "Ảnh quá lớn (tối đa {max} MB)." },
      { key: "err_upload_unavailable", label: "Chưa cấu hình nơi lưu ảnh", default: "Chức năng tải ảnh chưa sẵn sàng. Bạn có thể dán link ảnh thay thế." },
      { key: "err_upload_failed", label: "Tải ảnh thất bại", default: "Không thể tải ảnh lên. Vui lòng thử lại." },
      { key: "err_upload_rate", label: "Tải ảnh quá nhiều lần ({minutes} = số phút chờ)", default: "Bạn đã tải lên quá nhiều ảnh. Vui lòng thử lại sau {minutes} phút." },
    ],
  },
  {
    id: "notfound",
    title: "Trang 404",
    fields: [
      { key: "notfound_eyebrow", label: "Dòng chữ nhỏ", default: "Lỗi 404" },
      { key: "notfound_title", label: "Tiêu đề", default: "Không tìm thấy trang" },
      { key: "notfound_body", label: "Nội dung", default: "Trang bạn đang tìm không tồn tại hoặc đã được di chuyển.", multiline: true },
      { key: "notfound_cta", label: "Nút về trang chủ", default: "Về trang chủ" },
    ],
  },
] as const satisfies readonly {
  id: string;
  title: string;
  fields: readonly { key: string; label: string; default: string; hint?: string; multiline?: boolean }[];
}[];

export type UiTextKey = (typeof UI_TEXT_GROUPS)[number]["fields"][number]["key"];
export type UiTexts = Record<UiTextKey, string>;

export const UI_TEXT_KEYS = UI_TEXT_GROUPS.flatMap((g) => g.fields.map((f) => f.key)) as UiTextKey[];

export const DEFAULT_UI_TEXTS = Object.fromEntries(
  UI_TEXT_GROUPS.flatMap((g) => g.fields.map((f) => [f.key, f.default])),
) as UiTexts;

/** Max length of one customised text. */
export const UI_TEXT_MAX = 500;

const isKey = (k: string): k is UiTextKey => Object.prototype.hasOwnProperty.call(DEFAULT_UI_TEXTS, k);

/** Merges stored overrides over the defaults; ignores unknown keys, non-strings and blanks. */
export function resolveUiTexts(stored: unknown): UiTexts {
  const out: UiTexts = { ...DEFAULT_UI_TEXTS };
  if (stored && typeof stored === "object") {
    for (const [k, v] of Object.entries(stored as Record<string, unknown>)) {
      if (isKey(k) && typeof v === "string" && v.trim()) out[k] = v;
    }
  }
  return out;
}

/** Only the values that differ from the defaults (what gets stored). */
export function uiTextOverrides(texts: UiTexts): Partial<UiTexts> {
  const out: Partial<UiTexts> = {};
  for (const k of UI_TEXT_KEYS) if (texts[k] !== DEFAULT_UI_TEXTS[k]) out[k] = texts[k];
  return out;
}

/** Fills `{placeholders}`; unknown placeholders are left as written. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}
