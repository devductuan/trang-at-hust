"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { updateSettings, type SettingsState } from "@/app/admin/actions";
import { ImageField } from "@/components/ImageField";
import { UI_TEXT_GROUPS, UI_TEXT_MAX } from "@/lib/ui-texts";
import type { SettingsField, SettingsInput } from "@/lib/validation";
import styles from "./admin.module.css";

const FIELDS: { name: SettingsField; label: string; hint?: string; multiline?: boolean; type?: string }[] = [
  { name: "page_title", label: "Tiêu đề trang", hint: "Hiển thị ở đầu mọi trang công khai." },
  { name: "logo_url", label: "Logo", hint: "Không bắt buộc. Tải ảnh lên, hoặc dán link http(s) / đường dẫn /… trong thư mục public/.", type: "image" },
  { name: "hero_image_url", label: "Ảnh bìa", hint: "Không bắt buộc. Hiển thị trên Trang chủ. Tải ảnh lên hoặc dán link.", type: "image" },
  { name: "introduction", label: "Lời giới thiệu", hint: "Hỗ trợ Markdown.", multiline: true },
  { name: "footer_text", label: "Chân trang" },
];

export function SettingsForm({ settings }: { settings: SettingsInput }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(updateSettings, {
    status: "idle",
  });
  // Count of image fields currently uploading; saving waits until they finish.
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const uploading = Object.values(busy).some(Boolean);
  const onBusyLogo = useCallback((b: boolean) => setBusy((prev) => ({ ...prev, logo_url: b })), []);
  const onBusyHero = useCallback((b: boolean) => setBusy((prev) => ({ ...prev, hero_image_url: b })), []);
  // Which text groups are expanded. Kept outside the form so saving doesn't collapse them.
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(() => new Set());
  const formRef = useRef<HTMLFormElement>(null);

  // After a failed save, take the admin to the problem: the first invalid field, else the error notice.
  useEffect(() => {
    if (state.status !== "error") return;
    // Next frame: React may still be resetting the form, which would undo the scroll.
    const frame = requestAnimationFrame(() => {
      const form = formRef.current;
      const invalid = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
      const target = invalid ?? form?.querySelector<HTMLElement>(".notice-error");
      target?.scrollIntoView({ block: "center" });
      invalid?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [state]);

  const values =
    state.status === "error"
      ? { ...settings, ...state.values, ui_texts: { ...settings.ui_texts, ...state.values.ui_texts } }
      : settings;
  const fieldErrors: Record<string, string | undefined> = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  // Re-mount inputs after a successful save or a failed one so defaultValue reflects the latest values.
  const formKey = state.status === "success" ? `ok-${state.savedAt}` : state.status;
  const groupHasError = (id: string) =>
    UI_TEXT_GROUPS.find((g) => g.id === id)?.fields.some((f) => fieldErrors[`ui_texts.${f.key}`]) ?? false;

  return (
    <form ref={formRef} action={formAction} className={styles.card} key={formKey} noValidate>
      <h2 className={styles.title}>Cài đặt trang</h2>
      <span className="gold-rule" aria-hidden="true" />

      {state.status === "success" && (
        <p className="notice notice-success" role="status">
          Đã lưu cài đặt. Các trang công khai đã được cập nhật.
        </p>
      )}
      {state.status === "error" && state.formError && (
        <p className="notice notice-error" role="alert">
          {state.formError}
        </p>
      )}
      {state.status === "error" && !state.formError && (
        <p className="notice notice-error" role="alert">
          Vui lòng kiểm tra lại các ô được đánh dấu.
        </p>
      )}

      {FIELDS.map((f) =>
        f.type === "image" ? (
          <ImageField
            key={f.name}
            id={f.name}
            name={f.name}
            scope="site"
            label={f.label}
            hint={f.hint}
            defaultValue={values[f.name]}
            error={fieldErrors[f.name]}
            texts={settings.ui_texts}
            onBusyChange={f.name === "logo_url" ? onBusyLogo : onBusyHero}
          />
        ) : (
        <Field
          key={f.name}
          id={f.name}
          name={f.name}
          label={f.label}
          hint={f.hint}
          multiline={f.multiline}
          rows={8}
          required={f.name === "page_title"}
          defaultValue={values[f.name]}
          error={fieldErrors[f.name]}
        />
        ),
      )}

      <h3 className={styles.sectionTitle}>Chữ hiển thị trên trang</h3>
      <p className="field-hint">
        Mọi chữ trên trang công khai (trừ nội dung lời nhắn). Để trống một ô để dùng lại chữ mặc định.
      </p>

      {UI_TEXT_GROUPS.map((group) => (
        <details
          key={group.id}
          className={styles.group}
          open={openGroups.has(group.id) || groupHasError(group.id)}
          onToggle={(e) => {
            const isOpen = e.currentTarget.open;
            setOpenGroups((prev) => {
              if (prev.has(group.id) === isOpen) return prev;
              const next = new Set(prev);
              if (isOpen) next.add(group.id);
              else next.delete(group.id);
              return next;
            });
          }}
        >
          <summary className={styles.groupSummary}>{group.title}</summary>
          <div className={styles.groupBody}>
            {group.fields.map((f) => {
              const id = `ui_texts.${f.key}`;
              const hint = [("hint" in f ? f.hint : undefined), `Mặc định: “${f.default}”`].filter(Boolean).join(" · ");
              return (
                <Field
                  key={f.key}
                  id={id}
                  name={id}
                  label={f.label}
                  hint={hint}
                  multiline={"multiline" in f && f.multiline}
                  rows={3}
                  maxLength={UI_TEXT_MAX}
                  placeholder={f.default}
                  defaultValue={values.ui_texts[f.key]}
                  error={fieldErrors[id]}
                />
              );
            })}
          </div>
        </details>
      ))}

      <div className={styles.saveBar}>
        <button type="submit" className="btn btn-primary" disabled={pending || uploading}>
          {pending ? "Đang lưu…" : uploading ? "Đang tải ảnh…" : "Lưu cài đặt"}
        </button>
        {/* Result next to the button: the notice at the top is often scrolled out of view. */}
        <span
          className={`${styles.saveStatus} ${state.status === "error" ? styles.saveStatusError : ""}`}
          role="status"
          aria-live="polite"
        >
          {pending
            ? ""
            : state.status === "success"
              ? `✓ Đã lưu lúc ${new Date(state.savedAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
              : state.status === "error"
                ? state.formError
                  ? "Chưa lưu được — xem thông báo phía trên."
                  : "Chưa lưu — vui lòng sửa các ô được đánh dấu."
                : ""}
        </span>
      </div>
    </form>
  );
}

function Field({
  id,
  name,
  label,
  hint,
  error,
  multiline,
  rows,
  ...inputProps
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  rows?: number;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  inputMode?: "url";
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const common = { id, name, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, ...inputProps };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? <textarea {...common} rows={rows} /> : <input {...common} type="text" />}
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
