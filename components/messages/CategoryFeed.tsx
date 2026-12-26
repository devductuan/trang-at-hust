"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/categories";
import type { CategoryTexts } from "@/lib/category-texts";
import type { GalleryItem } from "@/lib/gallery";
import type { Message } from "@/lib/models/messages";
import type { UiTexts } from "@/lib/ui-texts";
import { MessageViewDialog, type MessageViewDialogHandle } from "./MessageViewDialog";
import { PhotoGallery } from "./PhotoGallery";
import { PostMessageDialog, type PostMessageDialogHandle } from "./PostMessageDialog";
import { StickyNote } from "./StickyNote";
import styles from "./messages.module.css";

/**
 * One category's content, newest first, with its heading and post form: sticky notes for a
 * board, photos for a gallery. New posts appear right away.
 */
export function CategoryFeed({
  category,
  categoryTexts,
  headingLevel: Heading,
  messages,
  photos,
  photosName,
  loadError,
  texts,
}: {
  category: Pick<Category, "id" | "kind">;
  categoryTexts: CategoryTexts;
  /** h1 when the page has no introduction above. */
  headingLevel: "h1" | "h2";
  /** Notes to show (boards). */
  messages: Message[];
  /** Photos to show (galleries). */
  photos: GalleryItem[];
  /** Name of the photographs category. */
  photosName: string;
  loadError: boolean;
  texts: UiTexts;
}) {
  const [toast, setToast] = useState<string | null>(null);
  const postRef = useRef<PostMessageDialogHandle>(null);
  const viewRef = useRef<MessageViewDialogHandle>(null);
  const isGallery = category.kind === "gallery";

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  const onPosted = useCallback(() => setToast(categoryTexts.posted), [categoryTexts.posted]);
  const openPost = (e: React.MouseEvent<HTMLButtonElement>) => postRef.current?.open(e.currentTarget);

  return (
    <>
      <div className={styles.headingRow}>
        <div>
          <p className="eyebrow">{categoryTexts.eyebrow}</p>
          <Heading className={styles.heading}>{categoryTexts.heading}</Heading>
          <span className="gold-rule" aria-hidden="true" />
        </div>
        <button type="button" className={`btn btn-primary ${styles.inlineCta}`} onClick={openPost}>
          {categoryTexts.cta}
        </button>
      </div>

      <p className={styles.toast} role="status" aria-live="polite">
        {toast ?? ""}
      </p>

      {loadError ? (
        <p className="notice" role="status">
          {texts.messages_unavailable}
        </p>
      ) : (isGallery ? photos : messages).length === 0 ? (
        <div className={`notice ${styles.empty}`}>
          <p>{categoryTexts.empty}</p>
          <button type="button" className="btn btn-primary" onClick={openPost}>
            {categoryTexts.empty_cta}
          </button>
        </div>
      ) : isGallery ? (
        <PhotoGallery
          items={photos}
          label={categoryTexts.heading}
          texts={texts}
          onOpen={(p, opener) => viewRef.current?.open(p.message, opener, p.image)}
        />
      ) : (
        <ul className={styles.board} aria-label={categoryTexts.heading}>
          {messages.map((m) => (
            <StickyNote key={m.id} message={m} texts={texts} onOpen={(msg, opener) => viewRef.current?.open(msg, opener)} />
          ))}
        </ul>
      )}

      {/* Floating CTA on phones; hidden from 640px where the inline button shows. */}
      <button type="button" className={`btn btn-primary ${styles.fab}`} onClick={openPost} aria-label={categoryTexts.cta}>
        <span aria-hidden="true">＋</span>
        <span>{categoryTexts.fab}</span>
      </button>

      <PostMessageDialog
        ref={postRef}
        category={category}
        title={categoryTexts.form_title}
        photosName={photosName}
        texts={texts}
        onPosted={onPosted}
      />
      <MessageViewDialog ref={viewRef} texts={texts} />
    </>
  );
}
