"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { createMessage, type PostMessageState } from "@/app/(public)/messages/actions";
import { ImageField } from "@/components/ImageField";
import type { Message } from "@/lib/models/messages";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { HONEYPOT_FIELD, LIMITS, validateMessage, type FieldErrors, type MessageField } from "@/lib/validation";
import styles from "./messages.module.css";

export interface PostMessageDialogHandle {
  open: (opener?: HTMLElement | null) => void;
}

const FIELD_ORDER: MessageField[] = ["name", "division", "content", "media_url"];

export function PostMessageDialog({
  ref,
  texts,
  onPosted,
}: {
  ref: Ref<PostMessageDialogHandle>;
  texts: UiTexts;
  onPosted: (message: Message | null) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const handledNonce = useRef<number | null>(null);

  const [state, formAction, pending] = useActionState<PostMessageState, FormData>(createMessage, {
    status: "idle",
  });
  const [clientErrors, setClientErrors] = useState<FieldErrors<MessageField> | null>(null);
  const [contentLength, setContentLength] = useState(0);
  const [uploading, setUploading] = useState(false);

  const fieldErrors: FieldErrors<MessageField> =
    clientErrors ?? (state.status === "error" ? (state.fieldErrors ?? {}) : {});
  const formError = !clientErrors && state.status === "error" ? state.formError : undefined;

  useImperativeHandle(ref, () => ({
    open(opener) {
      openerRef.current = opener ?? null;
      setClientErrors(null);
      dialogRef.current?.showModal();
      // Focus the first field (showModal focuses the first focusable, which is the close button).
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>("#msg-name")?.focus());
    },
  }));

  // React to server results once per submission.
  useEffect(() => {
    if (state.status === "idle" || handledNonce.current === state.nonce) return;
    handledNonce.current = state.nonce;
    if (state.status === "success") {
      formRef.current?.reset();
      setContentLength(0);
      dialogRef.current?.close();
      onPosted(state.message);
    } else if (state.fieldErrors) {
      focusFirstError(state.fieldErrors);
    }
  }, [state, onPosted]);

  function focusFirstError(errors: FieldErrors<MessageField>) {
    const first = FIELD_ORDER.find((f) => errors[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`#msg-${first}`)?.focus();
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Submit manually so React doesn't auto-reset the form: on errors the visitor keeps their input.
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const check = validateMessage(Object.fromEntries(formData) as Record<MessageField, string>, texts);
    if (!check.ok) {
      setClientErrors(check.fieldErrors);
      focusFirstError(check.fieldErrors);
      return;
    }
    setClientErrors(null);
    startTransition(() => formAction(formData));
  }

  function onClose() {
    setClientErrors(null);
    const opener = openerRef.current;
    if (opener && document.contains(opener)) opener.focus();
  }

  function onDialogClick(e: React.MouseEvent<HTMLDialogElement>) {
    // Clicks on the ::backdrop target the <dialog> element itself.
    if (e.target === e.currentTarget) e.currentTarget.close();
  }

  const err = (f: MessageField) => fieldErrors[f];
  const a11y = (f: MessageField, hint?: boolean) => ({
    "aria-invalid": err(f) ? true : undefined,
    "aria-describedby": [hint && `msg-${f}-hint`, err(f) && `msg-${f}-error`].filter(Boolean).join(" ") || undefined,
  });
  const errorText = (f: MessageField) =>
    err(f) ? (
      <p id={`msg-${f}-error`} className="field-error">
        {err(f)}
      </p>
    ) : null;

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="post-dialog-title"
      onClose={onClose}
      onClick={onDialogClick}
    >
      <form ref={formRef} className={styles.dialogForm} onSubmit={onSubmit} noValidate>
        <header className={styles.dialogHeader}>
          <h2 id="post-dialog-title" className={styles.dialogTitle}>
            {texts.form_title}
          </h2>
          <button
            type="button"
            className={`btn btn-ghost ${styles.closeBtn}`}
            onClick={() => dialogRef.current?.close()}
            aria-label={texts.close_label}
          >
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        <div className={styles.dialogBody}>
          {formError && (
            <p className="notice notice-error" role="alert">
              {formError}
            </p>
          )}

          <div className="field">
            <label htmlFor="msg-name">{texts.form_name_label}</label>
            <input id="msg-name" name="name" required maxLength={LIMITS.name} autoComplete="name" {...a11y("name")} />
            {errorText("name")}
          </div>

          <div className="field">
            <label htmlFor="msg-division">{texts.form_division_label}</label>
            <input
              id="msg-division"
              name="division"
              required
              maxLength={LIMITS.division}
              placeholder={texts.form_division_placeholder}
              {...a11y("division")}
            />
            {errorText("division")}
          </div>

          <div className="field">
            <label htmlFor="msg-content">{texts.form_content_label}</label>
            <textarea
              id="msg-content"
              name="content"
              required
              rows={6}
              maxLength={LIMITS.content}
              onInput={(e) => setContentLength(e.currentTarget.value.length)}
              {...a11y("content", true)}
            />
            <span id="msg-content-hint" className="field-hint">
              {fmt(texts.form_content_hint, { count: contentLength, max: LIMITS.content })}
            </span>
            {errorText("content")}
          </div>

          <ImageField
            id="msg-media_url"
            name="media_url"
            scope="messages"
            label={texts.form_media_label}
            hint={texts.form_media_hint}
            error={err("media_url")}
            texts={texts}
            onBusyChange={setUploading}
          />

          {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
          <div className={styles.honeypot} aria-hidden="true">
            <label htmlFor={`msg-${HONEYPOT_FIELD}`}>Website</label>
            <input id={`msg-${HONEYPOT_FIELD}`} name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
          </div>
        </div>

        <footer className={styles.dialogFooter}>
          <button type="button" className="btn btn-secondary" onClick={() => dialogRef.current?.close()}>
            {texts.form_cancel}
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending || uploading}>
            {pending ? texts.form_submitting : uploading ? texts.upload_uploading : texts.form_submit}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
