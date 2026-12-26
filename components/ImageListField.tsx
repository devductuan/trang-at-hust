"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UploadIcon } from "@/components/ImageField";
import { uploadImage } from "@/lib/client-upload";
import { imageField } from "@/lib/message-form";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import { UPLOAD_ACCEPT } from "@/lib/upload-rules";
import { LIMITS, type FieldErrors, type MessageField, type MessageImage } from "@/lib/validation";
import fieldStyles from "./ImageField.module.css";
import styles from "./ImageListField.module.css";

/** What keeps the form from being sent, if anything. */
export type ImagesBlocked = "uploading" | "failed" | null;

interface Row {
  /** Stable id, also the row number in the input names and error keys. */
  key: number;
  status: "ready" | "waiting" | "uploading" | "failed";
  /** Shows a link input; uploads keep their address in a hidden input instead. */
  isLink: boolean;
  url: string;
  /** Local preview of a chosen file. */
  preview?: string;
  error?: string;
  initial?: MessageImage;
}

const isWebUrl = (url: string) => /^https?:\/\//i.test(url);

/**
 * Up to LIMITS.images pictures on a message. Files (several at once) upload one after another,
 * in the order chosen; links can be pasted instead. Each picture has a caption and, unless
 * `separable` is false, a checkbox to also show it in the photographs gallery.
 * Submits `images.<row>.url|caption|is_separated`; see lib/message-form.ts.
 */
export function ImageListField({
  id,
  label,
  hint,
  initial = [],
  errors,
  texts,
  photosName,
  separable = true,
  onBlockedChange,
}: {
  id: string;
  label: string;
  hint?: string;
  initial?: readonly MessageImage[];
  errors: FieldErrors<MessageField>;
  texts: UiTexts;
  /** Name of the photographs category, for the checkbox label. */
  photosName: string;
  /** False in the photographs category, where every image is shown anyway. */
  separable?: boolean;
  onBlockedChange: (blocked: ImagesBlocked) => void;
}) {
  const initialRows = (): Row[] =>
    initial.map((image, key) => ({ key, status: "ready", isLink: isWebUrl(image.url), url: image.url, initial: image }));
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [overLimit, setOverLimit] = useState(false);
  const [announce, setAnnounce] = useState("");

  const rootRef = useRef<HTMLFieldSetElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const nextKey = useRef(initial.length);
  // Files not uploaded yet (or failed), by row. A row missing here was removed meanwhile.
  const files = useRef(new Map<number, File>());
  const queue = useRef<number[]>([]);
  const running = useRef(false);
  const previews = useRef(new Map<number, string>());

  const patch = (key: number, change: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const forget = useCallback((key: number) => {
    files.current.delete(key);
    queue.current = queue.current.filter((k) => k !== key);
    const preview = previews.current.get(key);
    if (preview) URL.revokeObjectURL(preview);
    previews.current.delete(key);
  }, []);
  const forgetAll = useCallback(() => {
    for (const key of [...files.current.keys(), ...previews.current.keys()]) forget(key);
  }, [forget]);
  useEffect(() => forgetAll, [forgetAll]);

  // Follow form.reset() (after a message is posted).
  const reset = useRef(() => {});
  reset.current = () => {
    forgetAll();
    // New keys, so an upload still running can't write into the fresh rows.
    setRows(initialRows().map((r) => ({ ...r, key: nextKey.current++ })));
    setOverLimit(false);
  };
  useEffect(() => {
    const form = rootRef.current?.form;
    const onReset = () => reset.current();
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, []);

  const blocked: ImagesBlocked = rows.some((r) => r.status === "waiting" || r.status === "uploading")
    ? "uploading"
    : rows.some((r) => r.status === "failed")
      ? "failed"
      : null;
  useEffect(() => onBlockedChange(blocked), [blocked, onBlockedChange]);

  /** Uploads queued files one at a time: resizing several photos at once can exhaust a phone's memory. */
  async function runQueue() {
    if (running.current) return;
    running.current = true;
    for (let key = queue.current.shift(); key !== undefined; key = queue.current.shift()) {
      const file = files.current.get(key);
      if (!file) continue;
      patch(key, { status: "uploading", error: undefined });
      const res = await uploadImage(file, "messages", texts);
      if (!files.current.has(key)) continue; // removed while uploading
      if (res.ok) {
        files.current.delete(key);
        patch(key, { status: "ready", url: res.url });
        setAnnounce(texts.upload_done);
      } else {
        patch(key, { status: "failed", error: res.error });
      }
    }
    running.current = false;
  }

  function enqueue(key: number) {
    queue.current.push(key);
    void runQueue();
  }

  function addFiles(chosen: File[]) {
    const room = Math.max(0, LIMITS.images - rows.length);
    const accepted = chosen.slice(0, room).map((file): Row => {
      const key = nextKey.current++;
      const preview = URL.createObjectURL(file);
      files.current.set(key, file);
      previews.current.set(key, preview);
      return { key, status: "waiting", isLink: false, url: "", preview };
    });
    setOverLimit(chosen.length > room);
    setAnnounce("");
    setRows((prev) => [...prev, ...accepted]);
    accepted.forEach((r) => enqueue(r.key));
  }

  function addLink() {
    const key = nextKey.current++;
    setRows((prev) => [...prev, { key, status: "ready", isLink: true, url: "" }]);
    requestAnimationFrame(() => document.getElementById(`${id}-${imageField(key, "url")}`)?.focus());
  }

  function remove(key: number) {
    forget(key);
    setRows((prev) => prev.filter((r) => r.key !== key));
    setOverLimit(false);
    requestAnimationFrame(() => addRef.current?.focus());
  }

  const full = rows.length >= LIMITS.images;
  const listError = errors.images;

  return (
    <fieldset ref={rootRef} className={`field ${styles.list}`} aria-describedby={hint ? `${id}-hint` : undefined}>
      <legend className={fieldStyles.label}>{label}</legend>
      {hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}

      {rows.map((row, i) => {
        const inputId = (field: "url" | "caption" | "is_separated") => `${id}-${imageField(row.key, field)}`;
        const urlError = row.error ?? errors[`images.${row.key}.url`];
        const captionError = errors[`images.${row.key}.caption`];
        const src = row.preview ?? (row.url.startsWith("/") || isWebUrl(row.url) ? row.url : "");
        return (
          <div key={row.key} className={styles.row} role="group" aria-label={fmt(texts.images_item, { n: i + 1 })}>
            <div className={styles.thumb}>
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt={texts.upload_preview_alt}
                  referrerPolicy="no-referrer"
                  onError={(e) => (e.currentTarget.style.visibility = "hidden")}
                />
              ) : null}
              {row.status === "uploading" ? <span className={fieldStyles.spinner} aria-hidden="true" /> : null}
            </div>

            <div className={styles.fields}>
              {row.isLink ? (
                <>
                  <label htmlFor={inputId("url")}>{texts.images_link_label}</label>
                  <input
                    id={inputId("url")}
                    name={imageField(row.key, "url")}
                    type="text"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={texts.form_media_placeholder}
                    value={row.url}
                    onChange={(e) => patch(row.key, { url: e.currentTarget.value.trim() })}
                    aria-invalid={urlError ? true : undefined}
                    aria-describedby={urlError ? `${inputId("url")}-error` : undefined}
                  />
                </>
              ) : (
                <input type="hidden" name={imageField(row.key, "url")} value={row.url} />
              )}
              {row.status === "waiting" || row.status === "uploading" ? (
                <span className="field-hint">
                  {row.status === "waiting" ? texts.images_waiting : texts.upload_uploading}
                </span>
              ) : null}
              {urlError ? (
                <p id={`${inputId("url")}-error`} className="field-error" role={row.error ? "alert" : undefined}>
                  {urlError}
                </p>
              ) : null}

              <label htmlFor={inputId("caption")}>{texts.images_caption_label}</label>
              <input
                id={inputId("caption")}
                name={imageField(row.key, "caption")}
                type="text"
                maxLength={LIMITS.caption}
                defaultValue={row.initial?.caption ?? ""}
                aria-invalid={captionError ? true : undefined}
                aria-describedby={captionError ? `${inputId("caption")}-error` : undefined}
              />
              {captionError ? (
                <p id={`${inputId("caption")}-error`} className="field-error">
                  {captionError}
                </p>
              ) : null}

              {separable ? (
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    name={imageField(row.key, "is_separated")}
                    defaultChecked={row.initial?.is_separated ?? false}
                  />
                  <span>{fmt(texts.images_separated_label, { page: photosName })}</span>
                </label>
              ) : row.initial?.is_separated ? (
                <input type="hidden" name={imageField(row.key, "is_separated")} value="on" />
              ) : null}

              <div className={fieldStyles.actions}>
                {row.status === "failed" ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      patch(row.key, { status: "waiting", error: undefined });
                      enqueue(row.key);
                    }}
                  >
                    {texts.images_retry}
                  </button>
                ) : null}
                <button type="button" className={fieldStyles.removeBtn} onClick={() => remove(row.key)}>
                  {texts.upload_remove}
                  <span className="visually-hidden"> ({fmt(texts.images_item, { n: i + 1 })})</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}

      <div className={fieldStyles.actions}>
        <button
          ref={addRef}
          type="button"
          className={`btn btn-secondary ${fieldStyles.uploadBtn}`}
          onClick={() => pickRef.current?.click()}
          disabled={full}
          data-invalid={listError ? true : undefined}
          aria-describedby={listError ? `${id}-error` : undefined}
        >
          <UploadIcon />
          {texts.images_add}
        </button>
        <button type="button" className={`btn btn-ghost ${styles.addLink}`} onClick={addLink} disabled={full}>
          {texts.images_add_link}
        </button>
      </div>
      <input
        ref={pickRef}
        type="file"
        multiple
        accept={UPLOAD_ACCEPT}
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const chosen = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = ""; // so the same file can be chosen again
          if (chosen.length) addFiles(chosen);
        }}
      />

      {overLimit ? (
        <p className="field-error" role="alert">
          {fmt(texts.images_limit, { max: LIMITS.images })}
        </p>
      ) : null}
      {blocked === "failed" ? <p className="field-error">{texts.images_failed}</p> : null}
      {listError ? (
        <p id={`${id}-error`} className="field-error">
          {listError}
        </p>
      ) : null}
      <span className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </span>
    </fieldset>
  );
}
