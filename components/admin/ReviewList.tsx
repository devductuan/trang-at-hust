"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteSubmission, editSubmission, moveSubmission } from "@/app/admin/review/actions";
import { ImageListField, type ImagesBlocked } from "@/components/ImageListField";
import { Markdown } from "@/components/Markdown";
import { PHOTOS_CATEGORY, type Category } from "@/lib/categories";
import { readMessageForm } from "@/lib/message-form";
import type { Message } from "@/lib/models/messages";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { LIMITS, validateMessage, type FieldErrors, type MessageField } from "@/lib/validation";
import styles from "./admin.module.css";

const dateFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const when = (iso?: string) => (iso ? dateFmt.format(new Date(iso)) : "");

/**
 * All messages, for editing, moving to another category, or deleting. Actions call admin-only server actions; their
 * revalidatePath refreshes this list and the public pages.
 */
export function ReviewList({
  messages,
  categories,
  texts,
}: {
  messages: Message[];
  categories: Category[];
  texts: UiTexts;
}) {
  const [filter, setFilter] = useState("");
  // A filtered category may have been deleted meanwhile: then show everything again.
  const active = categories.some((c) => c.id === filter) ? filter : "";
  const shown = active ? messages.filter((m) => m.category === active) : messages;
  const count = (id: string) => messages.filter((m) => m.category === id).length;
  const [toast, setToast] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Message | null>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const deleteOpener = useRef<HTMLElement | null>(null);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  function askDelete(m: Message, opener: HTMLElement) {
    deleteOpener.current = opener;
    setToDelete(m);
    setDeleteError(null);
    confirmRef.current?.showModal();
  }

  function confirmDelete() {
    if (!toDelete) return;
    startDelete(async () => {
      const res = await deleteSubmission(toDelete.id);
      if (res.ok) {
        deleteOpener.current = null; // its card is gone
        confirmRef.current?.close();
        setToast(`Đã xoá lời nhắn của ${toDelete.name}.`);
        document.getElementById("review-title")?.focus();
      } else {
        setDeleteError(res.error);
      }
    });
  }

  return (
    <>
      <p className={styles.reviewToast} role="status" aria-live="polite">
        {toast ?? ""}
      </p>

      <div className={styles.filterRow}>
        <div className="field">
          <label htmlFor="review-filter">Danh mục</label>
          <select id="review-filter" value={active} onChange={(e) => setFilter(e.currentTarget.value)}>
            <option value="">Tất cả ({messages.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({count(c.id)})
              </option>
            ))}
          </select>
        </div>
        <Link href="/admin/categories" className="btn btn-secondary">
          Tạo hoặc sửa danh mục
        </Link>
      </div>

      {shown.length === 0 ? (
        <p className={`notice ${styles.reviewEmpty}`}>
          {active ? "Chưa có lời nhắn nào trong danh mục này." : "Chưa có lời nhắn nào."}
        </p>
      ) : (
        <>
          <p className="field-hint">{shown.length} lời nhắn</p>
          <ul className={styles.reviewList}>
            {shown.map((m) => (
              <ReviewCard key={m.id} message={m} categories={categories} texts={texts} onToast={setToast} onDelete={askDelete} />
            ))}
          </ul>
        </>
      )}

      <dialog
        ref={confirmRef}
        className={styles.confirm}
        role="alertdialog"
        aria-labelledby="del-title"
        aria-describedby="del-body"
        onCancel={(e) => deleting && e.preventDefault()}
        onClose={() => {
          const o = deleteOpener.current;
          if (o && document.contains(o)) o.focus();
        }}
      >
        <h2 id="del-title" className={styles.confirmTitle}>
          Xoá lời nhắn này?
        </h2>
        <p id="del-body" className="field-hint">
          Lời nhắn của {toDelete?.name} sẽ bị xoá vĩnh viễn (kể cả ảnh đã tải lên) và không thể khôi phục.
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
            {deleting ? "Đang xoá…" : "Xoá vĩnh viễn"}
          </button>
        </div>
      </dialog>
    </>
  );
}

function ReviewCard({
  message: m,
  categories,
  texts,
  onToast,
  onDelete,
}: {
  message: Message;
  categories: Category[];
  texts: UiTexts;
  onToast: (t: string) => void;
  onDelete: (m: Message, opener: HTMLElement) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<MessageField>>({});
  const [imagesBlocked, setImagesBlocked] = useState<ImagesBlocked>(null);
  const [target, setTarget] = useState(m.category);
  const category = categories.find((c) => c.id === m.category);
  const photosName = categories.find((c) => c.id === PHOTOS_CATEGORY)?.name ?? "";
  const editBtn = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingId = `rv-${m.id}`;

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || imagesBlocked) return;
    const data = readMessageForm(new FormData(e.currentTarget));
    const check = validateMessage(data, undefined, { requireImage: category?.kind === "gallery" });
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus(),
      );
      return;
    }
    setFieldErrors({});
    setError(null);
    start(async () => {
      const res = await editSubmission(m.id, data);
      if (res.ok) {
        setEditing(false);
        onToast(`Đã lưu thay đổi cho lời nhắn của ${res.message.name}.`);
        requestAnimationFrame(() => editBtn.current?.focus());
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) setError(res.error);
      }
    });
  }

  function move() {
    const to = categories.find((c) => c.id === target);
    if (!to) return;
    setError(null);
    start(async () => {
      const res = await moveSubmission(m.id, target);
      if (res.ok) {
        onToast(`Đã chuyển lời nhắn của ${m.name} sang “${to.name}”.`);
        // The card may leave the filtered list, so move focus somewhere that stays.
        document.getElementById("review-title")?.focus({ preventScroll: true });
      } else {
        setError(res.error);
      }
    });
  }

  useEffect(() => {
    if (!editing) return;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("textarea")?.focus());
  }, [editing]);

  type TextField = "name" | "division" | "content";
  const field = (f: TextField, label: string, input: React.ReactNode) => (
    <div className="field">
      <label htmlFor={`${m.id}-${f}`}>{label}</label>
      {input}
      {fieldErrors[f] && (
        <p id={`${m.id}-${f}-error`} className="field-error">
          {fieldErrors[f]}
        </p>
      )}
    </div>
  );
  const a11y = (f: TextField) => ({
    id: `${m.id}-${f}`,
    name: f,
    "aria-invalid": fieldErrors[f] ? true : undefined,
    "aria-describedby": fieldErrors[f] ? `${m.id}-${f}-error` : undefined,
  });

  return (
    <li className={styles.reviewCard} aria-labelledby={headingId} aria-busy={pending || undefined}>
      <header className={styles.reviewMeta}>
        <div>
          <h2 id={headingId} className={styles.reviewName}>
            {m.name}
          </h2>
          <p className={styles.reviewDivision}>{m.division}</p>
        </div>
        <div className={styles.reviewInfo}>
          <span className={styles.categoryTag}>{category?.name}</span>
          <time dateTime={m.created_at}>Gửi lúc {when(m.created_at)}</time>
          {m.updated_at && m.updated_at !== m.created_at ? <span>Cập nhật {when(m.updated_at)}</span> : null}
        </div>
      </header>

      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      {editing ? (
        <form ref={formRef} onSubmit={save} noValidate className={styles.reviewEdit}>
          {field(
            "content",
            "Lời nhắn",
            <textarea {...a11y("content")} rows={8} maxLength={LIMITS.content} defaultValue={m.content} />,
          )}
          <ImageListField
            id={m.id}
            label="Hình ảnh"
            hint={fmt(texts.form_media_hint, { max: LIMITS.images })}
            initial={m.images}
            errors={fieldErrors}
            texts={texts}
            photosName={photosName}
            separable={m.category !== PHOTOS_CATEGORY}
            onBlockedChange={setImagesBlocked}
          />
          <div className={styles.reviewEditRow}>
            {field("name", "Tên", <input {...a11y("name")} maxLength={LIMITS.name} defaultValue={m.name} />)}
            {field("division", "Lớp / Đơn vị", <input {...a11y("division")} maxLength={LIMITS.division} defaultValue={m.division} />)}
          </div>
          <div className={styles.reviewActions}>
            <button type="submit" className="btn btn-primary" disabled={pending || imagesBlocked !== null}>
              {pending ? "Đang lưu…" : imagesBlocked === "uploading" ? "Đang tải ảnh…" : "Lưu thay đổi"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={pending}
              onClick={() => {
                setEditing(false);
                setFieldErrors({});
                requestAnimationFrame(() => editBtn.current?.focus());
              }}
            >
              Huỷ
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className={styles.reviewBody}>
            {m.images.length ? (
              <ul className={styles.reviewImages}>
                {m.images.map((image, i) => (
                  <li key={`${i}-${image.url}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.url}
                      alt={image.caption || `Ảnh ${i + 1} của ${m.name}`}
                      className={styles.reviewImage}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                    />
                    {image.caption ? <span>{image.caption}</span> : null}
                    {image.is_separated && m.category !== PHOTOS_CATEGORY ? (
                      <span className="field-hint">Cũng hiện ở “{photosName}”</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            <Markdown className={styles.reviewContent}>{m.content}</Markdown>
          </div>
          <div className={styles.moveRow}>
            <div className="field">
              <label htmlFor={`${m.id}-category`}>Chuyển sang danh mục</label>
              <select id={`${m.id}-category`} value={target} onChange={(e) => setTarget(e.currentTarget.value)} disabled={pending}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn-secondary" onClick={move} disabled={pending || target === m.category}>
              Chuyển
            </button>
          </div>
          <div className={styles.reviewActions}>
            <button ref={editBtn} type="button" className="btn btn-secondary" onClick={() => setEditing(true)} disabled={pending}>
              Sửa
            </button>
            <button
              type="button"
              className={`btn ${styles.btnDangerOutline}`}
              onClick={(e) => onDelete(m, e.currentTarget)}
              disabled={pending}
            >
              Xoá
            </button>
          </div>
        </>
      )}
    </li>
  );
}
