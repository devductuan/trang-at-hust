"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/models/messages";
import type { UiTexts } from "@/lib/ui-texts";
import { MessageViewDialog, type MessageViewDialogHandle } from "./MessageViewDialog";
import { PostMessageDialog, type PostMessageDialogHandle } from "./PostMessageDialog";
import { StickyNote } from "./StickyNote";
import styles from "./messages.module.css";

/** Public board: published messages only. New submissions wait for admin review. */
export function MessageBoard({
  initialMessages,
  loadError,
  texts,
}: {
  initialMessages: Message[];
  loadError: boolean;
  texts: UiTexts;
}) {
  const [toast, setToast] = useState<string | null>(null);
  const postRef = useRef<PostMessageDialogHandle>(null);
  const viewRef = useRef<MessageViewDialogHandle>(null);
  const messages = initialMessages;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  const onPosted = useCallback(() => setToast(texts.messages_posted), [texts.messages_posted]);

  const openPost = (e: React.MouseEvent<HTMLButtonElement>) => postRef.current?.open(e.currentTarget);
  const openView = (m: Message, opener: HTMLElement) => viewRef.current?.open(m, opener);

  return (
    <>
      <div className={styles.headingRow}>
        <div>
          <p className="eyebrow">{texts.messages_eyebrow}</p>
          <h1 className={styles.heading}>{texts.messages_heading}</h1>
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
            <StickyNote key={m.id} message={m} texts={texts} onOpen={openView} />
          ))}
        </ul>
      )}

      {/* Floating CTA on phones; hidden from 640px where the inline button shows. */}
      <button type="button" className={`btn btn-primary ${styles.fab}`} onClick={openPost} aria-label={texts.messages_cta}>
        <span aria-hidden="true">＋</span>
        <span className={styles.fabLabel}>{texts.messages_fab}</span>
      </button>

      <PostMessageDialog ref={postRef} texts={texts} onPosted={onPosted} />
      <MessageViewDialog ref={viewRef} texts={texts} />
    </>
  );
}
