// Which images a gallery page shows. Pure module, safe for client and server.
import { PHOTOS_CATEGORY } from "@/lib/categories";
import type { Message } from "@/lib/models/messages";
import type { MessageImage } from "@/lib/validation";

export interface GalleryItem {
  message: Message;
  image: MessageImage;
  /** Position of the image within its message. */
  index: number;
}

/**
 * A gallery shows every image of its own messages. The photographs gallery also gathers
 * images marked `is_separated` from all other messages. Keeps the order of `messages`.
 */
export function galleryItems(messages: readonly Message[], categoryId: string): GalleryItem[] {
  return messages.flatMap((message) =>
    message.images.flatMap((image, index) =>
      message.category === categoryId || (categoryId === PHOTOS_CATEGORY && image.is_separated)
        ? [{ message, image, index }]
        : [],
    ),
  );
}
