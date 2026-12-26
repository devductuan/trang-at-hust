"use server";

import { revalidatePath } from "next/cache";
import { getCategory } from "@/lib/models/categories";
import { createMessage as storeMessage } from "@/lib/models/messages";
import { getSettings } from "@/lib/models/settings";
import { readMessageForm } from "@/lib/message-form";
import { DEFAULT_UI_TEXTS, type UiTexts } from "@/lib/ui-texts";
import {
  HONEYPOT_FIELD,
  validateMessage,
  type FieldErrors,
  type MessageField,
  type RawMessage,
} from "@/lib/validation";

export type PostMessageState =
  | { status: "idle" }
  | { status: "success"; nonce: number }
  | {
      status: "error";
      fieldErrors?: FieldErrors<MessageField>;
      formError?: string;
      values: RawMessage;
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
 * Public action: anyone can post a message to a category, and it appears on its page right away.
 * Visitors can't edit, move or delete; admins can (see app/admin/review).
 */
export async function createMessage(_prev: PostMessageState, formData: FormData): Promise<PostMessageState> {
  const values = readMessageForm(formData);

  // Honeypot: real visitors never see or fill this field. Pretend success, store nothing.
  const honeypot = String(formData.get(HONEYPOT_FIELD) ?? "");
  if (honeypot.trim()) {
    return { status: "success", nonce: Date.now() };
  }

  const texts = await loadTexts();
  try {
    const category = await getCategory(String(formData.get("category") ?? ""));
    if (!category) return { status: "error", formError: texts.err_category_missing, values, nonce: Date.now() };

    const result = validateMessage(values, texts, { requireImage: category.kind === "gallery" });
    if (!result.ok) {
      return { status: "error", fieldErrors: result.fieldErrors, values, nonce: Date.now() };
    }

    // Only validated fields are passed on; id and created_at come from the model.
    await storeMessage(result.data, category.id);
    revalidatePath("/", "layout"); // its page, and the gallery
    return { status: "success", nonce: Date.now() };
  } catch (err) {
    console.error("[messages] storing message failed", err);
    return { status: "error", formError: texts.form_error, values, nonce: Date.now() };
  }
}
