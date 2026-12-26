"use client";

import { useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import { Markdown } from "@/components/Markdown";
import { formatViDate } from "@/lib/format-date";
import type { Message } from "@/lib/models/messages";
import { noteStyle } from "@/lib/noteStyle";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import type { MessageImage } from "@/lib/validation";
import styles from "./messages.module.css";

export interface MessageViewDialogHandle {
  /** Shows the message with all its images, or only `image` when given (from a gallery). */
  open: (message: Message, opener?: HTMLElement | null, image?: MessageImage) => void;
  close: () => void;
}

/** Full message shown as a large sticky note in a modal (read-only for visitors). */
export function MessageViewDialog({ ref, texts }: { ref: Ref<MessageViewDialogHandle>; texts: UiTexts }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [images, setImages] = useState<readonly MessageImage[]>([]);

  useImperativeHandle(ref, () => ({
    open(m, opener, image) {
      openerRef.current = opener ?? null;
      setMessage(m);
      setImages(image ? [image] : m.images);
      dialogRef.current?.showModal();
    },
    close() {
      dialogRef.current?.close();
    },
  }));

  const style = message ? noteStyle(message.id) : null;
  const date = formatViDate(message?.created_at);

  return (
    <dialog
      ref={dialogRef}
      className={styles.viewDialog}
      aria-labelledby="view-note-name"
      onClose={() => {
        const opener = openerRef.current;
        if (opener && document.contains(opener)) opener.focus();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      {message && style ? (
        <article
          className={`${styles.note} ${styles.noteLarge}`}
          data-tint={style.tint}
          style={{ "--note-rotation": `${style.rotation / 2}deg` } as CSSProperties}
        >
          <span className={styles.tape} aria-hidden="true" />
          <div className={styles.viewActions}>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => dialogRef.current?.close()}
              aria-label={texts.close_label}
              title={texts.close_label}
              autoFocus
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>
          <div className={styles.viewBody}>
            {images.map((image, i) => (
              <ViewImage key={`${message.id}-${i}-${image.url}`} image={image} alt={fmt(texts.note_image_alt, { name: message.name })} />
            ))}
            <Markdown className={styles.viewContent}>{message.content}</Markdown>
            <footer className={styles.noteFooter}>
              <span className={styles.rule} aria-hidden="true" />
              <h2 id="view-note-name" className={styles.noteName}>
                {message.name}
              </h2>
              <p className={styles.noteDivision}>{message.division}</p>
              {date ? (
                <time className={styles.noteDate} dateTime={message.created_at}>
                  {date}
                </time>
              ) : null}
            </footer>
          </div>
        </article>
      ) : null}
    </dialog>
  );
}

function ViewImage({ image, alt }: { image: MessageImage; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed && !image.caption) return null;
  return (
    <figure className={styles.viewFigure}>
      {failed ? null : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.url}
          alt={image.caption ? "" : alt}
          className={styles.viewImage}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
      {image.caption ? <figcaption className={styles.viewCaption}>{image.caption}</figcaption> : null}
    </figure>
  );
}
