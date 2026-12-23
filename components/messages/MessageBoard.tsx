"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Message } from "@/lib/models/messages";
import type { UiTexts } from "@/lib/ui-texts";
import { ConfirmDeleteDialog, type ConfirmDeleteDialogHandle } from "./ConfirmDeleteDialog";
import { MessageViewDialog, type MessageViewDialogHandle } from "./MessageViewDialog";
import { PostMessageDialog, type PostMessageDialogHandle } from "./PostMessageDialog";
import { StickyNote } from "./StickyNote";
import styles from "./messages.module.css";

export function MessageBoard({
  initialMessages,
  loadError,
  texts,
}: {
  initialMessages: Message[];
  loadError: boolean;
  texts: UiTexts;
}) {
  // Notes posted / deleted in this tab, applied instantly on top of server data.
  const [posted, setPosted] = useState<Message[]>([]);
  const [deleted, setDeleted] = useState<Set<string>>(() => new Set());
  const [edited, setEdited] = useState<Record<string, Message>>({});
  const [toast, setToast] = useState<string | null>(null);
  const postRef = useRef<PostMessageDialogHandle>(null);
  const viewRef = useRef<MessageViewDialogHandle>(null);
  const confirmRef = useRef<ConfirmDeleteDialogHandle>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const messages = useMemo(() => {
    const seen = new Set<string>();
    return [...posted, ...initialMessages]
      .filter((m) => (seen.has(m.id) || deleted.has(m.id) ? false : (seen.add(m.id), true)))
      .map((m) => edited[m.id] ?? m);
  }, [posted, initialMessages, deleted, edited]);
  const newIds = useMemo(() => new Set(posted.map((m) => m.id)), [posted]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const onPosted = useCallback(
    (message: Message | null) => {
      if (message) setPosted((prev) => [message, ...prev]);
      setToast(texts.messages_posted);
    },
    [texts.messages_posted],
  );

  const onDeleted = useCallback(
    (id: string) => {
      setDeleted((prev) => new Set(prev).add(id));
      viewRef.current?.close();
      setToast(texts.messages_deleted);
      headingRef.current?.focus(); // the note (and its buttons) no longer exist
    },
    [texts.messages_deleted],
  );

  const onUpdated = useCallback(
    (message: Message) => {
      setEdited((prev) => ({ ...prev, [message.id]: message }));
      setToast(texts.edit_saved);
    },
    [texts.edit_saved],
  );

  const openPost = (e: React.MouseEvent<HTMLButtonElement>) => postRef.current?.open(e.currentTarget);
  const openView = (m: Message, opener: HTMLElement) => viewRef.current?.open(m, opener);
  const askDelete = (m: Message, opener: HTMLElement) => confirmRef.current?.open(m, opener);

  return (
    <>
      <div className={styles.headingRow}>
        <div>
          <p className="eyebrow">{texts.messages_eyebrow}</p>
          <h1 className={styles.heading} ref={headingRef} tabIndex={-1}>
            {texts.messages_heading}
          </h1>
          <span className="gold-rule" aria-hidden="true" />
        </div>
        <button type="button" className={`btn btn-primary ${styles.inlineCta}`} onClick={openPost}>
          {texts.messages_cta}
        </button>
      </div>

      <p className={styles.toast} role="status" aria-live="polite">
        {toast ?? ""}
      </p>

      {loadError ? (
        <p className="notice" role="status">
          {texts.messages_unavailable}
        </p>
      ) : messages.length === 0 ? (
        <div className={`notice ${styles.empty}`}>
          <p>{texts.messages_empty}</p>
          <button type="button" className="btn btn-primary" onClick={openPost}>
            {texts.messages_empty_cta}
          </button>
        </div>
      ) : (
        <ul className={styles.board} aria-label={texts.messages_heading}>
          {messages.map((m) => (
            <StickyNote
              key={m.id}
              message={m}
              texts={texts}
              isNew={newIds.has(m.id)}
              onOpen={openView}
            />
          ))}
        </ul>
      )}

      {/* Floating CTA on phones; hidden from 640px where the inline button shows. */}
      <button type="button" className={`btn btn-primary ${styles.fab}`} onClick={openPost} aria-label={texts.messages_cta}>
        <span aria-hidden="true">＋</span>
        <span className={styles.fabLabel}>{texts.messages_fab}</span>
      </button>

      <PostMessageDialog ref={postRef} texts={texts} onPosted={onPosted} />
      <MessageViewDialog ref={viewRef} texts={texts} onDelete={askDelete} onUpdated={onUpdated} />
      <ConfirmDeleteDialog ref={confirmRef} texts={texts} onDeleted={onDeleted} />
    </>
  );
}
