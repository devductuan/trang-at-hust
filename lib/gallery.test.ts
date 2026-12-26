import { describe, expect, it } from "vitest";
import { galleryItems } from "./gallery";
import type { Message } from "./models/messages";

const msg = (id: string, category: string, flags: boolean[]): Message => ({
  id, category, name: "An", division: "K", content: "x", created_at: "c",
  images: flags.map((is_separated, i) => ({ url: `https://x/${id}${i}.png`, is_separated })),
});
const urls = (messages: Message[], id: string) => galleryItems(messages, id).map((g) => g.image.url.slice(10, -4));

describe("galleryItems", () => {
  const messages = [
    msg("a", "children", [false, true]),
    msg("b", "photographs", [false, true]),
    msg("c", "ky-yeu", [false, true]),
    msg("d", "memories", []),
  ];

  it("photographs: its own images plus separated ones elsewhere, in order", () => {
    expect(urls(messages, "photographs")).toEqual(["a1", "b0", "b1", "c1"]);
  });

  it("other galleries: only their own images", () => {
    expect(urls(messages, "ky-yeu")).toEqual(["c0", "c1"]);
  });
});
