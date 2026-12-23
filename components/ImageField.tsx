"use client";

import { useEffect, useId, useRef, useState } from "react";
import { prepareImage } from "@/lib/client-image";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { UPLOAD_ACCEPT, UPLOAD_MAX_BYTES, UPLOAD_MAX_MB, type UploadErrorCode, type UploadScope } from "@/lib/upload-rules";
import styles from "./ImageField.module.css";

type Texts = Pick<
  UiTexts,
  | "upload_button"
  | "upload_replace"
  | "upload_uploading"
  | "upload_or_link"
  | "upload_remove"
  | "upload_preview_alt"
  | "upload_done"
  | "form_media_placeholder"
  | "err_upload_type"
  | "err_upload_size"
  | "err_upload_unavailable"
  | "err_upload_failed"
  | "err_upload_rate"
>;

/**
 * Image picker: upload a file (stored in S3, URL filled in automatically) or paste a link.
 * Either way the URL ends up in the text input named `name`, so the surrounding form
 * submits it like any other field.
 */
export function ImageField({
  id,
  name,
  label,
  hint,
  error,
  defaultValue = "",
  scope,
  texts,
  inputClassName,
  onBusyChange,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
  scope: UploadScope;
  texts: Texts;
  inputClassName?: string;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [url, setUrl] = useState(defaultValue);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [announce, setAnnounce] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const statusId = useId();

  // Follow form.reset() (e.g. after a message is posted) like an uncontrolled input would.
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setUrl(defaultValue);
      setUploadError(null);
      setPreviewFailed(false);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue]);

  useEffect(() => onBusyChange?.(uploading), [uploading, onBusyChange]);

  const messageFor = (code: UploadErrorCode | undefined, retryAfter = 60) =>
    code === "rate"
      ? fmt(texts.err_upload_rate, { minutes: Math.max(1, Math.ceil(retryAfter / 60)) })
      : code === "type"
      ? texts.err_upload_type
      : code === "size"
        ? fmt(texts.err_upload_size, { max: UPLOAD_MAX_MB })
        : code === "unavailable"
          ? texts.err_upload_unavailable
          : texts.err_upload_failed;

  async function upload(file: File) {
    setUploadError(null);
    setAnnounce("");
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setUploadError(texts.err_upload_type);
      return;
    }
    setUploading(true);
    try {
      const blob = await prepareImage(file);
      if (blob.size > UPLOAD_MAX_BYTES) {
        setUploadError(messageFor("size"));
        return;
      }
      const body = new FormData();
      body.set("scope", scope);
      body.set("file", blob, file.name);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        url?: string;
        error?: UploadErrorCode;
        retryAfter?: number;
      } | null;
      if (!res.ok || !data?.ok || !data.url) {
        const fallback = res.status === 413 ? "size" : res.status === 429 ? "rate" : undefined;
        setUploadError(messageFor(data?.error ?? fallback, data?.retryAfter ?? Number(res.headers.get("retry-after") || 60)));
        return;
      }
      setUrl(data.url);
      setPreviewFailed(false);
      setAnnounce(texts.upload_done);
    } catch {
      setUploadError(texts.err_upload_failed);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const shownError = uploadError ?? error;
  const describedBy = [hint && `${id}-hint`, shownError && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const showPreview = Boolean(url) && !previewFailed && (url.startsWith("/") || /^https?:\/\//i.test(url));

  return (
    <div className="field">
      <span className={styles.label} id={`${id}-label`}>
        {label}
      </span>

      <div className={styles.picker} aria-busy={uploading || undefined}>
        {showPreview ? (
          <div className={styles.preview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={texts.upload_preview_alt} referrerPolicy="no-referrer" onError={() => setPreviewFailed(true)} />
          </div>
        ) : null}
        <div className={styles.actions}>
          <button
            type="button"
            className={`btn btn-secondary ${styles.uploadBtn}`}
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-describedby={`${id}-label`}
          >
            {uploading ? (
              <>
                <span className={styles.spinner} aria-hidden="true" />
                {texts.upload_uploading}
              </>
            ) : (
              <>
                <UploadIcon />
                {url ? texts.upload_replace : texts.upload_button}
              </>
            )}
          </button>
          {url && !uploading ? (
            <button type="button" className={styles.removeBtn} onClick={() => { setUrl(""); setUploadError(null); inputRef.current?.focus(); }}>
              {texts.upload_remove}
            </button>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={UPLOAD_ACCEPT}
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) void upload(file);
          }}
        />
      </div>

      <label htmlFor={id} className={styles.orLink}>
        {texts.upload_or_link}
      </label>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder={texts.form_media_placeholder}
        value={url}
        onChange={(e) => {
          setUrl(e.currentTarget.value);
          setPreviewFailed(false);
          setUploadError(null);
        }}
        className={inputClassName}
        aria-invalid={shownError ? true : undefined}
        aria-describedby={describedBy}
      />
      {hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
      {shownError ? (
        <p id={`${id}-error`} className="field-error" role={uploadError ? "alert" : undefined}>
          {shownError}
        </p>
      ) : null}
      <span id={statusId} className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

function UploadIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 16V4M7 9l5-5 5 5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}
