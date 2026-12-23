"use client";

import { useState, type CSSProperties } from "react";
import { excerpt } from "@/lib/excerpt";
import { formatViDate } from "@/lib/format-date";
import type { Message } from "@/lib/models/messages";
import { noteStyle } from "@/lib/noteStyle";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import styles from "./messages.module.css";

/** Truncated note in the board. Clicking it opens the full message (where it can be deleted). */
export function StickyNote({
  message,
  texts,
  isNew = false,
  onOpen,
}: {
  message: Message;
  texts: UiTexts;
  isNew?: boolean;
  onOpen: (message: Message, opener: HTMLElement) => void;
}) {
  const { tint, rotation } = noteStyle(message.id);
  const [imageFailed, setImageFailed] = useState(false);
  const preview = excerpt(message.content);
  const date = formatViDate(message.created_at);

  return (
    <li
      className={`${styles.note} ${isNew ? styles.noteNew : ""}`}
      data-tint={tint}
      style={{ "--note-rotation": `${rotation}deg` } as CSSProperties}
    >
      <span className={styles.tape} aria-hidden="true" />
      <button
        type="button"
        className={styles.noteOpen}
        onClick={(e) => onOpen(message, e.currentTarget)}
        aria-label={fmt(texts.note_open, { name: message.name })}
      >
        {message.media_url && !imageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={message.media_url}
            alt={fmt(texts.note_image_alt, { name: message.name })}
            className={styles.noteThumb}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
        ) : null}
        <span className={styles.noteExcerpt}>{preview.text}</span>
        {preview.truncated ? <span className={styles.readMore}>{texts.note_read_more} →</span> : null}
        <span className={styles.noteFooter}>
          <span className={styles.rule} aria-hidden="true" />
          <span className={styles.noteName}>{message.name}</span>
          <span className={styles.noteDivision}>{message.division}</span>
          {date ? (
            <time className={styles.noteDate} dateTime={message.created_at}>
              {date}
            </time>
          ) : null}
        </span>
      </button>
    </li>
  );
}
