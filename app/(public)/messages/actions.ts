"use server";

import { revalidatePath } from "next/cache";
import { createMessage as storeMessage } from "@/lib/models/messages";
import { getSettings } from "@/lib/models/settings";
import { DEFAULT_UI_TEXTS, type UiTexts } from "@/lib/ui-texts";
import {
  HONEYPOT_FIELD,
  validateMessage,
  type FieldErrors,
  type MessageField,
  type MessageInput,
} from "@/lib/validation";

export type PostMessageState =
  | { status: "idle" }
  | { status: "success"; nonce: number }
  | {
      status: "error";
      fieldErrors?: FieldErrors<MessageField>;
      formError?: string;
      values: Partial<MessageInput>;
      nonce: number;
    };

/** Admin-configured texts, or the defaults if settings can't be read. */
async function loadTexts(): Promise<UiTexts> {
  try {
    return (await getSettings()).ui_texts;
  } catch {
    return DEFAULT_UI_TEXTS;
  }
}

/**
 * Public action: anyone can post a message, and it appears on the board right away.
 * Visitors can't edit or delete; admins can (see app/admin/review).
 */
export async function createMessage(_prev: PostMessageState, formData: FormData): Promise<PostMessageState> {
  const values: Partial<MessageInput> = {
    name: String(formData.get("name") ?? ""),
    division: String(formData.get("division") ?? ""),
    content: String(formData.get("content") ?? ""),
    media_url: String(formData.get("media_url") ?? ""),
  };

  // Honeypot: real visitors never see or fill this field. Pretend success, store nothing.
  const honeypot = String(formData.get(HONEYPOT_FIELD) ?? "");
  if (honeypot.trim()) {
    return { status: "success", nonce: Date.now() };
  }

  const texts = await loadTexts();
  const result = validateMessage(values, texts);
  if (!result.ok) {
    return { status: "error", fieldErrors: result.fieldErrors, values, nonce: Date.now() };
  }

  try {
    // Only validated fields are passed on; id and created_at come from the model.
    await storeMessage(result.data);
    revalidatePath("/messages"); // show the new note on the board
    return { status: "success", nonce: Date.now() };
  } catch (err) {
    console.error("[messages] storing message failed", err);
    return { status: "error", formError: texts.form_error, values, nonce: Date.now() };
  }
}
