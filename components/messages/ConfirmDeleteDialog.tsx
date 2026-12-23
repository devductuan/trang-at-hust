"use client";

import { useImperativeHandle, useRef, useState, useTransition, type Ref } from "react";
import { deleteMessage } from "@/app/(public)/messages/actions";
import type { Message } from "@/lib/models/messages";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import styles from "./messages.module.css";

export interface ConfirmDeleteDialogHandle {
  open: (message: Message, opener?: HTMLElement | null) => void;
}

/** "Are you sure?" step before a message is permanently deleted. */
export function ConfirmDeleteDialog({
  ref,
  texts,
  onDeleted,
}: {
  ref: Ref<ConfirmDeleteDialogHandle>;
  texts: UiTexts;
  onDeleted: (id: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const deletedRef = useRef(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useImperativeHandle(ref, () => ({
    open(m, opener) {
      openerRef.current = opener ?? null;
      deletedRef.current = false;
      setMessage(m);
      setError(null);
      dialogRef.current?.showModal();
    },
  }));

  function confirm() {
    if (!message) return;
    startTransition(async () => {
      const res = await deleteMessage(message.id);
      if (res.ok) {
        deletedRef.current = true;
        dialogRef.current?.close();
        onDeleted(message.id);
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.confirmDialog}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={(e) => {
        if (pending) e.preventDefault(); // don't dismiss mid-delete
      }}
      onClose={() => {
        // After a successful delete the opener is gone; focus is handled by the board.
        const opener = openerRef.current;
        if (!deletedRef.current && opener && document.contains(opener)) opener.focus();
      }}
    >
      <h2 id="confirm-title" className={styles.confirmTitle}>
        {texts.confirm_title}
      </h2>
      <p id="confirm-body" className={styles.confirmBody}>
        {fmt(texts.confirm_body, { name: message?.name ?? "" })}
      </p>
      {error ? (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.confirmActions}>
        <button type="button" className="btn btn-secondary" onClick={() => dialogRef.current?.close()} disabled={pending} autoFocus>
          {texts.confirm_cancel}
        </button>
        <button type="button" className={`btn ${styles.btnDanger}`} onClick={confirm} disabled={pending}>
          {pending ? texts.confirm_deleting : texts.confirm_delete}
        </button>
      </div>
    </dialog>
  );
}
