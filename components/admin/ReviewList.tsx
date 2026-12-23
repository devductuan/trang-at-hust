"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deleteSubmission, editSubmission, setStatus } from "@/app/admin/review/actions";
import { ImageField } from "@/components/ImageField";
import { Markdown } from "@/components/Markdown";
import type { Message, MessageStatus } from "@/lib/models/messages";
import type { UiTexts } from "@/lib/ui-texts";
import { LIMITS, validateMessage, type FieldErrors, type MessageField } from "@/lib/validation";
import styles from "./admin.module.css";

const dateFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" });
const when = (iso?: string) => (iso ? dateFmt.format(new Date(iso)) : "");

/**
 * Submissions for one status tab. Actions call admin-only server actions; their
 * revalidatePath refreshes this list, so a published draft leaves the "Chờ duyệt" tab.
 */
export function ReviewList({ messages, tab, texts }: { messages: Message[]; tab: MessageStatus; texts: UiTexts }) {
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

      {messages.length === 0 ? (
        <p className={`notice ${styles.reviewEmpty}`}>
          {tab === "draft" ? "Không có lời nhắn nào đang chờ duyệt. 🎉" : "Chưa có lời nhắn nào được đăng."}
        </p>
      ) : (
        <>
          <p className="field-hint">{messages.length} lời nhắn</p>
          <ul className={styles.reviewList}>
            {messages.map((m) => (
              <ReviewCard key={m.id} message={m} texts={texts} onToast={setToast} onDelete={askDelete} />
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
  texts,
  onToast,
  onDelete,
}: {
  message: Message;
  texts: UiTexts;
  onToast: (t: string) => void;
  onDelete: (m: Message, opener: HTMLElement) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<MessageField>>({});
  const [uploading, setUploading] = useState(false);
  const editBtn = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const headingId = `rv-${m.id}`;

  function changeStatus(status: MessageStatus) {
    setError(null);
    start(async () => {
      const res = await setStatus(m.id, status);
      if (res.ok) onToast(status === "published" ? `Đã đăng lời nhắn của ${m.name}.` : `Đã gỡ lời nhắn của ${m.name} khỏi bảng.`);
      else setError(res.error);
    });
  }

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<MessageField, string>;
    const check = validateMessage(data);
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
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

  useEffect(() => {
    if (!editing) return;
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("textarea")?.focus());
  }, [editing]);

  const field = (f: MessageField, label: string, input: React.ReactNode) => (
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
  const a11y = (f: MessageField) => ({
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
          <span className={m.status === "draft" ? styles.statusDraft : styles.statusPublished}>
            {m.status === "draft" ? "Chờ duyệt" : "Đã đăng"}
          </span>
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
          <ImageField
            id={`${m.id}-media_url`}
            name="media_url"
            scope="messages"
            label="Hình ảnh"
            defaultValue={m.media_url ?? ""}
            error={fieldErrors.media_url}
            texts={texts}
            onBusyChange={setUploading}
          />
          <div className={styles.reviewEditRow}>
            {field("name", "Tên", <input {...a11y("name")} maxLength={LIMITS.name} defaultValue={m.name} />)}
            {field("division", "Lớp / Đơn vị", <input {...a11y("division")} maxLength={LIMITS.division} defaultValue={m.division} />)}
          </div>
          <div className={styles.reviewActions}>
            <button type="submit" className="btn btn-primary" disabled={pending || uploading}>
              {pending ? "Đang lưu…" : uploading ? "Đang tải ảnh…" : "Lưu thay đổi"}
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
            {m.media_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.media_url} alt={`Ảnh đính kèm của ${m.name}`} className={styles.reviewImage} referrerPolicy="no-referrer" />
            ) : null}
            <Markdown className={styles.reviewContent}>{m.content}</Markdown>
          </div>
          <div className={styles.reviewActions}>
            {m.status === "draft" ? (
              <button type="button" className="btn btn-primary" onClick={() => changeStatus("published")} disabled={pending}>
                {pending ? "Đang xử lý…" : "Duyệt & đăng"}
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => changeStatus("draft")} disabled={pending}>
                {pending ? "Đang xử lý…" : "Gỡ khỏi bảng"}
              </button>
            )}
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
