"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { CATEGORY_KINDS, type CategoryKind } from "@/lib/categories";
import { CATEGORY_TEXT_KEYS } from "@/lib/category-texts";
import {
  createCategory as storeCategory,
  deleteCategory as removeCategory,
  getCategory,
  updateCategory,
} from "@/lib/models/categories";
import { listContent } from "@/lib/models/content";
import { deleteUploadByUrl } from "@/lib/storage";
import { UI_TEXT_MAX } from "@/lib/ui-texts";
import { isSiteImage, LIMITS, SITE_IMAGE_ERROR, validateCategoryName } from "@/lib/validation";

export type CategoryResult =
  | { ok: true; name: string }
  | { ok: false; error?: string; fieldErrors?: Partial<Record<string, string>> };

const SESSION_EXPIRED = "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
const MISSING = "Danh mục này không còn tồn tại. Vui lòng tải lại trang.";

/** Categories appear in the navigation bar of every page. */
const refresh = () => revalidatePath("/", "layout");

/** Create a category with its own public page. Admin only. */
export async function createCategory(input: { name: string; kind: string }): Promise<CategoryResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  const kind = input?.kind as CategoryKind;
  if (!CATEGORY_KINDS.includes(kind)) return { ok: false, fieldErrors: { kind: "Vui lòng chọn kiểu trang." } };
  try {
    const { categories } = await listContent({ consistent: true });
    const check = validateCategoryName(input.name, categories.map((c) => c.name));
    if (!check.ok) return { ok: false, fieldErrors: { name: check.error } };
    await storeCategory({ name: check.name, kind }, categories);
    refresh();
    return { ok: true, name: check.name };
  } catch (err) {
    console.error("[categories] creating category failed", err);
    return { ok: false, error: "Không thể tạo danh mục. Vui lòng thử lại." };
  }
}

/**
 * Rename a category and change its page's introduction, picture and wording. A blank introduction hides it;
 * other blank texts restore the default. Admin only.
 */
export async function saveCategory(
  id: string,
  input: { name: string; introduction: string; image_url: string; texts: Partial<Record<string, string>> },
): Promise<CategoryResult> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  try {
    const { categories } = await listContent({ consistent: true });
    const category = categories.find((c) => c.id === id);
    if (!category) return { ok: false, error: MISSING };

    const fieldErrors: Partial<Record<string, string>> = {};
    const check = validateCategoryName(input?.name, categories.filter((c) => c.id !== id).map((c) => c.name));
    if (!check.ok) fieldErrors.name = check.error;
    const introduction = String(input?.introduction ?? "").replace(/\r\n?/g, "\n").trim();
    if (introduction.length > LIMITS.introduction) fieldErrors.introduction = `Tối đa ${LIMITS.introduction} ký tự.`;
    const image_url = String(input?.image_url ?? "").trim();
    if (image_url.length > LIMITS.mediaUrl || (image_url && !isSiteImage(image_url))) {
      fieldErrors.image_url = SITE_IMAGE_ERROR;
    }
    const texts = Object.fromEntries(CATEGORY_TEXT_KEYS.map((key) => [key, String(input?.texts?.[key] ?? "").trim()]));
    for (const key of CATEGORY_TEXT_KEYS) {
      if (texts[key].length > UI_TEXT_MAX) fieldErrors[key] = `Tối đa ${UI_TEXT_MAX} ký tự.`;
    }
    if (!check.ok || Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

    if (!(await updateCategory(category, { name: check.name, introduction, image_url, texts }))) return { ok: false, error: MISSING };
    refresh();
    if (category.image_url !== image_url) await deleteUploadByUrl(category.image_url);
    return { ok: true, name: check.name };
  } catch (err) {
    console.error("[categories] saving category failed", err);
    return { ok: false, error: "Không thể lưu danh mục. Vui lòng thử lại." };
  }
}

/** Delete an empty category the admin created. Admin only. */
export async function deleteCategory(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await isAdmin())) return { ok: false, error: SESSION_EXPIRED };
  try {
    const category = await getCategory(String(id ?? ""));
    const res = await removeCategory(String(id ?? ""));
    if (res === "built_in") return { ok: false, error: "Không thể xoá danh mục có sẵn." };
    if (res === "not_empty") {
      return { ok: false, error: "Danh mục vẫn còn lời nhắn. Hãy chuyển hoặc xoá chúng trước." };
    }
    refresh(); // also when it was already gone
    if (res === "deleted") await deleteUploadByUrl(category?.image_url);
    return { ok: true };
  } catch (err) {
    console.error("[categories] deleting category failed", err);
    return { ok: false, error: "Không thể xoá danh mục. Vui lòng thử lại." };
  }
}
