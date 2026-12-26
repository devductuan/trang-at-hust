"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { getCategory } from "@/lib/models/categories";
import { listContent } from "@/lib/models/content";
import {
  deleteMessage as removeMessage,
  moveMessage,
  updateMessage as changeMessage,
  type Message,
} from "@/lib/models/messages";
import { deleteUploadByUrl } from "@/lib/storage";
import { validateMessage, type FieldErrors, type MessageField, type RawMessage } from "@/lib/validation";

const SESSION_EXPIRED = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
const MISSING = "Lời nhắn này không còn tồn tại.";

/** A message can show on several public pages, so refresh them all, and the admin lists. */
const refresh = () => revalidatePath("/", "layout");

const deleteUploads = (urls: Iterable<string>) => Promise.all([...new Set(urls)].map((url) => deleteUploadByUrl(url)));

export type ReviewResult = { ok: true; message?: Message } | { ok: false; error: string };

/** Permanently delete a message (and its uploaded images). Admin only. */
export async function deleteSubmission(id: string): Promise<ReviewResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  try {
    const removed = await removeMessage(String(id ?? ""));
    refresh();
    await deleteUploads(removed?.images.map((i) => i.url) ?? []);
    return { ok: true };
  } catch (err) {
    console.error("[review] deleting message failed", err);
    return { ok: false, error: "Không thể xoá lời nhắn. Vui lòng thử lại." };
  }
}

export type EditResult =
  | { ok: true; message: Message }
  | { ok: false; fieldErrors?: FieldErrors<MessageField>; error?: string };

/** Edit a message's content and images. Admin only. */
export async function editSubmission(id: string, input: RawMessage): Promise<EditResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  const result = validateMessage(input ?? {});
  if (!result.ok) return { ok: false, fieldErrors: result.fieldErrors };

  try {
    // Only a message without images can break the "galleries need an image" rule.
    const galleryIds = result.data.images.length
      ? []
      : (await listContent()).categories.filter((c) => c.kind === "gallery").map((c) => c.id);
    const res = await changeMessage(String(id ?? ""), result.data, galleryIds);
    if (res === "missing") return { ok: false, error: MISSING };
    if (res === "needs_image") {
      return { ok: false, fieldErrors: { images: "Lời nhắn trong trang ảnh cần ít nhất một ảnh." } };
    }
    refresh();
    const kept = new Set(res.message.images.map((i) => i.url));
    await deleteUploads(res.previous.images.map((i) => i.url).filter((url) => !kept.has(url)));
    return { ok: true, message: res.message };
  } catch (err) {
    console.error("[review] editing message failed", err);
    return { ok: false, error: "Không thể lưu thay đổi. Vui lòng thử lại." };
  }
}

/** Move a message to another category. Admin only. */
export async function moveSubmission(id: string, categoryId: string): Promise<ReviewResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  try {
    const category = await getCategory(String(categoryId ?? ""));
    if (!category) return { ok: false, error: "Danh mục này không còn tồn tại. Vui lòng tải lại trang." };
    const res = await moveMessage(String(id ?? ""), category.id, { requireImage: category.kind === "gallery" });
    if (res === "missing") return { ok: false, error: MISSING };
    if (res === "needs_image") {
      return { ok: false, error: "Không thể chuyển: lời nhắn chưa có ảnh nên sẽ không hiển thị ở trang ảnh. Hãy thêm ảnh trước." };
    }
    refresh();
    return { ok: true, message: res.message };
  } catch (err) {
    console.error("[review] moving message failed", err);
    return { ok: false, error: "Không thể chuyển lời nhắn. Vui lòng thử lại." };
  }
}
