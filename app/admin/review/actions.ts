"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import {
  deleteMessage as removeMessage,
  setMessageStatus as changeStatus,
  updateMessage as changeMessage,
  type Message,
  type MessageStatus,
} from "@/lib/models/messages";
import { deleteUploadByUrl } from "@/lib/storage";
import { validateMessage, type FieldErrors, type MessageField, type MessageInput } from "@/lib/validation";

const SESSION_EXPIRED = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
const MISSING = "Lời nhắn này không còn tồn tại.";

export type ReviewResult = { ok: true; message?: Message } | { ok: false; error: string };

function refresh() {
  revalidatePath("/messages"); // public board
  revalidatePath("/admin", "layout"); // review lists + pending badge
}

/** Publish a draft, or move a published message back to drafts. Admin only. */
export async function setStatus(id: string, status: MessageStatus): Promise<ReviewResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  try {
    const message = await changeStatus(String(id ?? ""), status);
    if (!message) return { ok: false, error: MISSING };
    refresh();
    return { ok: true, message };
  } catch (err) {
    console.error("[review] changing status failed", err);
    return { ok: false, error: "Không thể cập nhật trạng thái. Vui lòng thử lại." };
  }
}

/** Permanently delete a message (and its uploaded image). Admin only. */
export async function deleteSubmission(id: string): Promise<ReviewResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  try {
    const removed = await removeMessage(String(id ?? ""));
    refresh();
    await deleteUploadByUrl(removed?.media_url);
    return { ok: true };
  } catch (err) {
    console.error("[review] deleting message failed", err);
    return { ok: false, error: "Không thể xoá lời nhắn. Vui lòng thử lại." };
  }
}

export type EditResult =
  | { ok: true; message: Message }
  | { ok: false; fieldErrors?: FieldErrors<MessageField>; error?: string };

/** Edit a submission's content before or after publishing. Status is unchanged. Admin only. */
export async function editSubmission(id: string, input: Partial<MessageInput>): Promise<EditResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  const result = validateMessage({
    name: String(input?.name ?? ""),
    division: String(input?.division ?? ""),
    content: String(input?.content ?? ""),
    media_url: String(input?.media_url ?? ""),
  });
  if (!result.ok) return { ok: false, fieldErrors: result.fieldErrors };

  try {
    const res = await changeMessage(String(id ?? ""), result.data);
    if (!res) return { ok: false, error: MISSING };
    refresh();
    if (res.previous.media_url !== res.message.media_url) await deleteUploadByUrl(res.previous.media_url);
    return { ok: true, message: res.message };
  } catch (err) {
    console.error("[review] editing message failed", err);
    return { ok: false, error: "Không thể lưu thay đổi. Vui lòng thử lại." };
  }
}
