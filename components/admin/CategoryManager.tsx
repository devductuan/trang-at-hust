"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { createCategory, deleteCategory, saveCategory } from "@/app/admin/categories/actions";
import { ImageField } from "@/components/ImageField";
import { categoryPath, hasIntro, HOME_CATEGORY, type Category, type CategoryKind } from "@/lib/categories";
import { CATEGORY_TEXT_FIELDS, categoryTextOverrides, defaultCategoryTexts } from "@/lib/category-texts";
import { UI_TEXT_MAX, type UiTexts } from "@/lib/ui-texts";
import { LIMITS } from "@/lib/validation";
import styles from "./admin.module.css";

type Item = Category & { count: number };
type Errors = Partial<Record<string, string>>;

const KIND_LABELS: Record<CategoryKind, string> = {
  board: "Bảng lời nhắn (giấy ghi chú)",
  gallery: "Trang ảnh",
};

/** Create categories, and rename, reword or delete existing ones. */
export function CategoryManager({ categories, texts }: { categories: Item[]; texts: UiTexts }) {
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Item | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const confirmRef = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  function confirmDelete() {
    if (!toDelete) return;
    startDelete(async () => {
      const res = await deleteCategory(toDelete.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      opener.current = null; // its card is gone
      confirmRef.current?.close();
      setToast(`Đã xoá danh mục “${toDelete.name}”.`);
      document.getElementById("categories-title")?.focus();
    });
  }

  return (
    <>
      <p className={styles.reviewToast} role="status" aria-live="polite">
        {toast ?? ""}
      </p>

      <CreateForm onToast={setToast} />

      <ul className={styles.reviewList}>
        {categories.map((c) => (
          <CategoryCard
            key={c.id}
            category={c}
            uiTexts={texts}
            onToast={setToast}
            onDelete={(from) => {
              opener.current = from;
              setToDelete(c);
              setDeleteError(null);
              confirmRef.current?.showModal();
            }}
          />
        ))}
      </ul>

      <dialog
        ref={confirmRef}
        className={styles.confirm}
        role="alertdialog"
        aria-labelledby="del-cat-title"
        aria-describedby="del-cat-body"
        onCancel={(e) => deleting && e.preventDefault()}
        onClose={() => {
          if (opener.current && document.contains(opener.current)) opener.current.focus();
        }}
      >
        <h2 id="del-cat-title" className={styles.confirmTitle}>
          Xoá danh mục này?
        </h2>
        <p id="del-cat-body" className="field-hint">
          Trang “{toDelete?.name}” và liên kết của nó trên menu sẽ biến mất. Không thể khôi phục.
        </p>
        {deleteError && (
          <p className="notice notice-error" role="alert">
            {deleteError}
          </p>
        )}
        <div className={styles.confirmActions}>
          <button type="button" className="btn btn-secondary" onClick={() => confirmRef.current?.close()} disabled={deleting} autoFocus>
            Giữ lại
          </button>
          <button type="button" className={`btn ${styles.btnDanger}`} onClick={confirmDelete} disabled={deleting}>
            {deleting ? "Đang xoá…" : "Xoá danh mục"}
          </button>
        </div>
      </dialog>
    </>
  );
}

function ErrorText({ id, children }: { id: string; children?: string }) {
  return children ? (
    <p id={id} className="field-error">
      {children}
    </p>
  ) : null;
}

const invalid = (id: string, error?: string) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

function focusInvalid(form: HTMLFormElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}

function CreateForm({ onToast }: { onToast: (t: string) => void }) {
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    start(async () => {
      const res = await createCategory({ name: String(data.get("name") ?? ""), kind: String(data.get("kind") ?? "") });
      setErrors(res.ok ? {} : (res.fieldErrors ?? {}));
      setError(res.ok ? null : (res.error ?? null));
      if (res.ok) {
        form.reset();
        onToast(`Đã tạo danh mục “${res.name}”.`);
      } else {
        focusInvalid(form);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className={styles.reviewCard} aria-labelledby="new-cat-title">
      <h2 id="new-cat-title" className={styles.confirmTitle}>
        Tạo danh mục mới
      </h2>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <div className="field">
        <label htmlFor="new-cat-name">Tên</label>
        <input id="new-cat-name" name="name" maxLength={LIMITS.categoryName} autoComplete="off" {...invalid("new-cat-name", errors.name)} />
        <span className="field-hint">Địa chỉ trang được tạo từ tên này và không đổi về sau. VD: “Bạn bè” → /ban-be</span>
        <ErrorText id="new-cat-name-error">{errors.name}</ErrorText>
      </div>
      <fieldset className={styles.kinds}>
        <legend>Kiểu trang (không đổi được sau khi tạo)</legend>
        {(Object.keys(KIND_LABELS) as CategoryKind[]).map((kind, i) => (
          <label key={kind}>
            <input type="radio" name="kind" value={kind} defaultChecked={i === 0} />
            {KIND_LABELS[kind]}
          </label>
        ))}
        <ErrorText id="new-cat-kind-error">{errors.kind}</ErrorText>
      </fieldset>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Đang tạo…" : "Tạo danh mục"}
      </button>
    </form>
  );
}

function CategoryCard({
  category: c,
  uiTexts,
  onToast,
  onDelete,
}: {
  category: Item;
  uiTexts: UiTexts;
  onToast: (t: string) => void;
  onDelete: (opener: HTMLElement) => void;
}) {
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const id = (field: string) => `cat-${c.id}-${field}`;
  const path = categoryPath(c.id);
  const defaults = defaultCategoryTexts(c);
  const custom = categoryTextOverrides(c, c.texts);
  const intro = hasIntro(c.id);
  const fields = CATEGORY_TEXT_FIELDS.filter((f) => intro || f.key !== "intro_cta");
  const noDelete = c.built_in
    ? "Danh mục có sẵn, không thể xoá."
    : c.count > 0
      ? "Chỉ xoá được khi không còn lời nhắn."
      : null;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || uploading) return;
    const data = new FormData(e.currentTarget);
    const texts = Object.fromEntries(CATEGORY_TEXT_FIELDS.map((f) => [f.key, String(data.get(f.key) ?? custom[f.key] ?? "")]));
    // Fields this category has no input for keep their value.
    start(async () => {
      const res = await saveCategory(c.id, {
        name: String(data.get("name") ?? ""),
        introduction: String(data.get("introduction") ?? c.introduction),
        image_url: String(data.get("image_url") ?? c.image_url),
        texts,
      });
      const fieldErrors = res.ok ? {} : (res.fieldErrors ?? {});
      setErrors(fieldErrors);
      setError(res.ok ? null : (res.error ?? null));
      if (res.ok) {
        onToast(`Đã lưu danh mục “${res.name}”.`);
      } else {
        if (CATEGORY_TEXT_FIELDS.some((f) => fieldErrors[f.key])) setOpen(true);
        focusInvalid(formRef.current);
      }
    });
  }

  return (
    <li className={styles.reviewCard} aria-labelledby={id("title")} aria-busy={pending || undefined}>
      <header className={styles.reviewMeta}>
        <div>
          <h2 id={id("title")} className={styles.reviewName}>
            {c.name}
          </h2>
          <Link href={path}>{path}</Link>
        </div>
        <div className={styles.reviewInfo}>
          <span>{KIND_LABELS[c.kind]}</span>
          <span>{c.count} lời nhắn</span>
        </div>
      </header>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={id("name")}>Tên</label>
          <input id={id("name")} name="name" maxLength={LIMITS.categoryName} defaultValue={c.name} autoComplete="off" {...invalid(id("name"), errors.name)} />
          {c.id === HOME_CATEGORY ? (
            <span className="field-hint">Danh mục này nằm ở trang chủ nên tên chỉ hiện trong trang quản trị.</span>
          ) : null}
          <ErrorText id={id("name-error")}>{errors.name}</ErrorText>
        </div>

        {intro ? (
          <div className="field">
            <label htmlFor={id("introduction")}>Lời giới thiệu</label>
            <textarea
              id={id("introduction")}
              name="introduction"
              rows={6}
              maxLength={LIMITS.introduction}
              defaultValue={c.introduction}
              {...invalid(id("introduction"), errors.introduction)}
            />
            <span className="field-hint">Hiển thị ở đầu trang. Hỗ trợ Markdown. Để trống để ẩn.</span>
            <ErrorText id={id("introduction-error")}>{errors.introduction}</ErrorText>
          </div>
        ) : null}

        {c.id === HOME_CATEGORY ? (
          <p className="field-hint">
            Ảnh cạnh lời giới thiệu của trang chủ là “Ảnh bìa” trong <Link href="/admin/settings">Cài đặt trang</Link>.
          </p>
        ) : intro ? (
          <ImageField
            id={id("image_url")}
            name="image_url"
            scope="site"
            label="Ảnh cạnh lời giới thiệu"
            hint="Để trống để dùng ảnh bìa của trang chủ."
            defaultValue={c.image_url}
            error={errors.image_url}
            texts={uiTexts}
            onBusyChange={setUploading}
          />
        ) : null}

        <details className={styles.group} open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary className={styles.groupSummary}>Chữ hiển thị trên trang này</summary>
          <div className={styles.groupBody}>
            <p className="field-hint">Để trống một ô để dùng chữ mặc định.</p>
            {fields.map((f) => {
              const props = {
                id: id(f.key),
                name: f.key,
                maxLength: UI_TEXT_MAX,
                placeholder: defaults[f.key],
                defaultValue: custom[f.key] ?? "",
                ...invalid(id(f.key), errors[f.key]),
              };
              return (
                <div key={f.key} className="field">
                  <label htmlFor={id(f.key)}>{f.label}</label>
                  {"multiline" in f ? <textarea {...props} rows={3} /> : <input {...props} type="text" />}
                  <ErrorText id={`${id(f.key)}-error`}>{errors[f.key]}</ErrorText>
                </div>
              );
            })}
          </div>
        </details>

        <div className={styles.cardActions}>
          <button type="submit" className="btn btn-primary" disabled={pending || uploading}>
            {pending ? "Đang lưu…" : uploading ? "Đang tải ảnh…" : "Lưu"}
          </button>
          <button
            type="button"
            className={`btn ${styles.btnDangerOutline}`}
            disabled={pending || noDelete !== null}
            aria-describedby={noDelete ? id("no-delete") : undefined}
            onClick={(e) => onDelete(e.currentTarget)}
          >
            Xoá
          </button>
          {noDelete ? (
            <span id={id("no-delete")} className="field-hint">
              {noDelete}
            </span>
          ) : null}
        </div>
      </form>
    </li>
  );
}
