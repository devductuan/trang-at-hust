"use server";

import { revalidatePath } from "next/cache";
import { checkPassword, clearSession, createSession, isAdmin } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/models/settings";
import { deleteUploadByUrl } from "@/lib/storage";
import { UI_TEXT_KEYS } from "@/lib/ui-texts";
import {
  validateSettings,
  type FieldErrors,
  type SettingsErrorKey,
  type SettingsInput,
} from "@/lib/validation";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!checkPassword(formData.get("password"))) {
    return { error: "Mật khẩu không đúng. Vui lòng thử lại." };
  }
  await createSession();
  revalidatePath("/admin", "layout");
  return {};
}

export async function logout(): Promise<void> {
  await clearSession();
  revalidatePath("/admin", "layout");
}

export type SettingsState =
  | { status: "idle" }
  | { status: "success"; savedAt: number }
  | {
      status: "error";
      formError?: string;
      fieldErrors?: FieldErrors<SettingsErrorKey>;
      values: Partial<Omit<SettingsInput, "ui_texts">> & { ui_texts: Record<string, string> };
    };

export async function updateSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  // UI texts arrive as `ui_texts.<key>` fields; anything else under that prefix is ignored.
  const uiTexts: Record<string, string> = {};
  for (const key of UI_TEXT_KEYS) uiTexts[key] = String(formData.get(`ui_texts.${key}`) ?? "");

  const values = {
    ui_texts: uiTexts,
    page_title: String(formData.get("page_title") ?? ""),
    logo_url: String(formData.get("logo_url") ?? ""),
    hero_image_url: String(formData.get("hero_image_url") ?? ""),
    introduction: String(formData.get("introduction") ?? ""),
    footer_text: String(formData.get("footer_text") ?? ""),
  };

  // Always re-check the session server-side, whatever the page showed.
  if (!(await isAdmin())) {
    return { status: "error", formError: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", values };
  }

  const result = validateSettings(values);
  if (!result.ok) {
    return { status: "error", fieldErrors: result.fieldErrors, values };
  }

  let previous: { logo_url: string; hero_image_url: string } | null = null;
  try {
    previous = await getSettings();
  } catch {
    // Not fatal: we just can't clean up replaced uploads this time.
  }

  try {
    await saveSettings(result.data);
  } catch (err) {
    console.error("[admin] saving settings failed", err);
    return { status: "error", formError: "Không thể lưu cài đặt. Vui lòng thử lại.", values };
  }

  revalidatePath("/", "layout");
  for (const key of ["logo_url", "hero_image_url"] as const) {
    if (previous && previous[key] !== result.data[key]) await deleteUploadByUrl(previous[key]);
  }
  return { status: "success", savedAt: Date.now() };
}
