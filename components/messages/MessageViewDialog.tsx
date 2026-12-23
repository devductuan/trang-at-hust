"use client";

import { useImperativeHandle, useRef, useState, useTransition, type CSSProperties, type Ref } from "react";
import { updateMessage } from "@/app/(public)/messages/actions";
import { ImageField } from "@/components/ImageField";
import { Markdown } from "@/components/Markdown";
import type { Message } from "@/lib/models/messages";
import { noteStyle } from "@/lib/noteStyle";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { LIMITS, validateMessage, type FieldErrors, type MessageField } from "@/lib/validation";
import styles from "./messages.module.css";

export interface MessageViewDialogHandle {
  open: (message: Message, opener?: HTMLElement | null) => void;
  close: () => void;
}

const FIELD_ORDER: MessageField[] = ["name", "division", "content", "media_url"];

/** Full message shown as a large sticky note in a modal, with inline edit and delete. */
export function MessageViewDialog({
  ref,
  texts,
  onDelete,
  onUpdated,
}: {
  ref: Ref<MessageViewDialogHandle>;
  texts: UiTexts;
  onDelete: (message: Message, opener: HTMLElement) => void;
  onUpdated: (message: Message) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<MessageField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [contentLength, setContentLength] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();

  function resetEdit() {
    setEditing(false);
    setFieldErrors({});
    setFormError(null);
  }

  useImperativeHandle(ref, () => ({
    open(m, opener) {
      openerRef.current = opener ?? null;
      setMessage(m);
      setImageFailed(false);
      resetEdit();
      dialogRef.current?.showModal();
    },
    close() {
      dialogRef.current?.close();
    },
  }));

  function startEdit() {
    if (!message) return;
    setContentLength(message.content.length);
    setEditing(true);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("#edit-content")?.focus());
  }

  function cancelEdit() {
    resetEdit();
    requestAnimationFrame(() => editBtnRef.current?.focus());
  }

  function focusFirstError(errors: FieldErrors<MessageField>) {
    const first = FIELD_ORDER.find((f) => errors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`#edit-${first}`)?.focus();
  }

  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!message) return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<MessageField, string>;
    const check = validateMessage(data, texts);
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
      focusFirstError(check.fieldErrors);
      return;
    }
    setFieldErrors({});
    setFormError(null);
    startTransition(async () => {
      const res = await updateMessage(message.id, data);
      if (res.ok) {
        setMessage(res.message);
        setImageFailed(false);
        setEditing(false);
        onUpdated(res.message);
        requestAnimationFrame(() => editBtnRef.current?.focus());
      } else {
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors);
          focusFirstError(res.fieldErrors);
        }
        if (res.error) setFormError(res.error);
      }
    });
  }

  const style = message ? noteStyle(message.id) : null;
  const err = (f: MessageField) => fieldErrors[f];
  const a11y = (f: MessageField) => ({
    "aria-invalid": err(f) ? true : undefined,
    "aria-describedby": err(f) ? `edit-${f}-error` : undefined,
  });
  const errorText = (f: MessageField) =>
    err(f) ? (
      <p id={`edit-${f}-error`} className="field-error">
        {err(f)}
      </p>
    ) : null;

  return (
    <dialog
      ref={dialogRef}
      className={styles.viewDialog}
      aria-labelledby="view-note-name"
      onCancel={(e) => {
        // Esc while editing leaves edit mode instead of closing the note.
        if (editing) {
          e.preventDefault();
          if (!pending) cancelEdit();
        }
      }}
      onClose={() => {
        resetEdit();
        const opener = openerRef.current;
        if (opener && document.contains(opener)) opener.focus();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !editing) e.currentTarget.close();
      }}
    >
      {message && style ? (
        <article
          className={`${styles.note} ${styles.noteLarge}`}
          data-tint={style.tint}
          style={{ "--note-rotation": editing ? "0deg" : `${style.rotation / 2}deg` } as CSSProperties}
        >
          <span className={styles.tape} aria-hidden="true" />
          <div className={styles.viewActions}>
            {!editing && (
              <>
                <button
                  ref={editBtnRef}
                  type="button"
                  className={styles.iconBtn}
                  onClick={startEdit}
                  aria-label={`${texts.note_edit}: ${message.name}`}
                  title={texts.note_edit}
                >
                  <PencilIcon />
                </button>
                <button
                  type="button"
                  className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                  onClick={(e) => onDelete(message, e.currentTarget)}
                  aria-label={`${texts.note_delete}: ${message.name}`}
                  title={texts.note_delete}
                >
                  <TrashIcon />
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => dialogRef.current?.close()}
              aria-label={texts.close_label}
              title={texts.close_label}
              disabled={pending}
              autoFocus
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>

          {editing ? (
            <form ref={formRef} className={styles.editForm} onSubmit={save} noValidate>
              <div className={styles.viewBody}>
                {formError && (
                  <p className="notice notice-error" role="alert">
                    {formError}
                  </p>
                )}
                <div className="field">
                  <label htmlFor="edit-content">{texts.form_content_label}</label>
                  <textarea
                    id="edit-content"
                    name="content"
                    rows={8}
                    maxLength={LIMITS.content}
                    defaultValue={message.content}
                    onInput={(e) => setContentLength(e.currentTarget.value.length)}
                    className={styles.editInput}
                    {...a11y("content")}
                  />
                  <span className="field-hint">
                    {fmt(texts.form_content_hint, { count: contentLength, max: LIMITS.content })}
                  </span>
                  {errorText("content")}
                </div>
                <ImageField
                  id="edit-media_url"
                  name="media_url"
                  scope="messages"
                  label={texts.form_media_label}
                  defaultValue={message.media_url ?? ""}
                  error={err("media_url")}
                  texts={texts}
                  inputClassName={styles.editInput}
                  onBusyChange={setUploading}
                />
                <div className={styles.editRow}>
                  <div className="field">
                    <label htmlFor="edit-name">{texts.form_name_label}</label>
                    <input
                      id="edit-name"
                      name="name"
                      maxLength={LIMITS.name}
                      defaultValue={message.name}
                      className={styles.editInput}
                      {...a11y("name")}
                    />
                    {errorText("name")}
                  </div>
                  <div className="field">
                    <label htmlFor="edit-division">{texts.form_division_label}</label>
                    <input
                      id="edit-division"
                      name="division"
                      maxLength={LIMITS.division}
                      defaultValue={message.division}
                      className={styles.editInput}
                      {...a11y("division")}
                    />
                    {errorText("division")}
                  </div>
                </div>
              </div>
              <div className={styles.editActions}>
                <button type="button" className="btn btn-secondary" onClick={cancelEdit} disabled={pending}>
                  {texts.edit_cancel}
                </button>
                <button type="submit" className="btn btn-primary" disabled={pending || uploading}>
                  {pending ? texts.edit_saving : uploading ? texts.upload_uploading : texts.edit_save}
                </button>
              </div>
            </form>
          ) : (
            <div className={styles.viewBody}>
              {message.media_url && !imageFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={message.media_url}
                  alt={fmt(texts.note_image_alt, { name: message.name })}
                  className={styles.viewImage}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                />
              ) : null}
              <Markdown className={styles.viewContent}>{message.content}</Markdown>
              <footer className={styles.noteFooter}>
                <span className={styles.rule} aria-hidden="true" />
                <h2 id="view-note-name" className={styles.noteName}>
                  {message.name}
                </h2>
                <p className={styles.noteDivision}>{message.division}</p>
              </footer>
            </div>
          )}
          {editing && (
            <h2 id="view-note-name" className="visually-hidden">
              {message.name}
            </h2>
          )}
        </article>
      ) : null}
    </dialog>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
