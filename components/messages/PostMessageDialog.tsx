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
import { createMessage, type PostMessageState } from "@/app/(public)/actions";
import { ImageListField, type ImagesBlocked } from "@/components/ImageListField";
import { PHOTOS_CATEGORY, type Category } from "@/lib/categories";
import { readMessageForm } from "@/lib/message-form";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { HONEYPOT_FIELD, LIMITS, validateMessage, type FieldErrors, type MessageField } from "@/lib/validation";
import styles from "./messages.module.css";

export interface PostMessageDialogHandle {
  open: (opener?: HTMLElement | null) => void;
}

export function PostMessageDialog({
  ref,
  category,
  title,
  photosName,
  texts,
  onPosted,
}: {
  ref: Ref<PostMessageDialogHandle>;
  /** Where the message is posted. */
  category: Pick<Category, "id" | "kind">;
  title: string;
  photosName: string;
  texts: UiTexts;
  onPosted: () => void;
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
  const [imagesBlocked, setImagesBlocked] = useState<ImagesBlocked>(null);
  const isGallery = category.kind === "gallery";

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
      onPosted();
    } else if (state.fieldErrors) {
      focusFirstError();
    }
  }, [state, onPosted]);

  function focusFirstError() {
    // Next frame: the invalid fields are marked by the render these errors cause.
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus(),
    );
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Submit manually so React doesn't auto-reset the form: on errors the visitor keeps their input.
    e.preventDefault();
    if (pending || imagesBlocked) return; // Enter in a field submits even with the button disabled
    const formData = new FormData(e.currentTarget);
    const check = validateMessage(readMessageForm(formData), texts, { requireImage: isGallery });
    if (!check.ok) {
      setClientErrors(check.fieldErrors);
      focusFirstError();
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

  type TextField = "name" | "division" | "content";
  const err = (f: TextField) => fieldErrors[f];
  const a11y = (f: TextField, hint?: boolean) => ({
    "aria-invalid": err(f) ? true : undefined,
    "aria-describedby": [hint && `msg-${f}-hint`, err(f) && `msg-${f}-error`].filter(Boolean).join(" ") || undefined,
  });
  const errorText = (f: TextField) =>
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
            {title}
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
              onInput={(e) => setContentLength(e.currentTarget.value.length)}
              {...a11y("content", true)}
            />
            <span id="msg-content-hint" className="field-hint">
              {/* `max`: customised wording saved while there was a limit may still mention it. */}
              {fmt(texts.form_content_hint, { count: contentLength, max: "∞" })}
            </span>
            {errorText("content")}
          </div>

          <ImageListField
            id="msg"
            label={isGallery ? texts.form_media_label_required : texts.form_media_label}
            hint={fmt(texts.form_media_hint, { max: LIMITS.images })}
            errors={fieldErrors}
            texts={texts}
            photosName={photosName}
            separable={category.id !== PHOTOS_CATEGORY}
            onBlockedChange={setImagesBlocked}
          />

          <input type="hidden" name="category" value={category.id} />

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
          <button type="submit" className="btn btn-primary" disabled={pending || imagesBlocked !== null}>
            {pending ? texts.form_submitting : imagesBlocked === "uploading" ? texts.upload_uploading : texts.form_submit}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
