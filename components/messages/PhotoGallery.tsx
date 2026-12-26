"use client";

import { useState } from "react";
import type { GalleryItem } from "@/lib/gallery";
import { fmt, type UiTexts } from "@/lib/ui-texts";
import styles from "./messages.module.css";

/** Grid of photos. Clicking one opens it with its message. */
export function PhotoGallery({
  items,
  label,
  texts,
  onOpen,
}: {
  items: readonly GalleryItem[];
  label: string;
  texts: UiTexts;
  onOpen: (item: GalleryItem, opener: HTMLElement) => void;
}) {
  return (
    <ul className={styles.photos} aria-label={label}>
      {items.map((item) => (
        <Photo key={`${item.message.id}-${item.index}-${item.image.url}`} item={item} texts={texts} onOpen={onOpen} />
      ))}
    </ul>
  );
}

function Photo({
  item,
  texts,
  onOpen,
}: {
  item: GalleryItem;
  texts: UiTexts;
  onOpen: (item: GalleryItem, opener: HTMLElement) => void;
}) {
  const [failed, setFailed] = useState(false);
  const { image, message } = item;
  return (
    <li>
      <button
        type="button"
        className={styles.photo}
        onClick={(e) => onOpen(item, e.currentTarget)}
        aria-label={[fmt(texts.photo_open, { name: message.name }), image.caption].filter(Boolean).join(": ")}
      >
        <span className={styles.photoFrame}>
          {failed ? null : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image.url}
              alt={image.caption || fmt(texts.note_image_alt, { name: message.name })}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
            />
          )}
        </span>
        {image.caption ? <span className={styles.photoCaption}>{image.caption}</span> : null}
      </button>
    </li>
  );
}
