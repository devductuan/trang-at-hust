import "server-only";
import { randomUUID } from "node:crypto";
import {
  DeleteCommand,
  PutCommand,
  UpdateCommand,
  type UpdateCommandInput,
} from "@aws-sdk/lib-dynamodb";
import { getDocClient, getTableName } from "@/lib/dynamo";
import { DEFAULT_CATEGORY, PHOTOS_CATEGORY } from "@/lib/categories";
import { MESSAGE_ID_RE, type MessageImage, type MessageInput } from "@/lib/validation";

export const MESSAGE_PREFIX = "message:";

export interface Message {
  id: string;
  /** Id of its category; see lib/categories.ts. */
  category: string;
  name: string;
  division: string;
  content: string;
  images: MessageImage[];
  created_at: string;
  updated_at?: string;
}

export const messageKey = (id: string) => `${MESSAGE_PREFIX}${id}`;

function toImages(item: Record<string, unknown>): MessageImage[] {
  if (Array.isArray(item.images)) {
    return item.images
      .filter((i): i is Record<string, unknown> => typeof i?.url === "string" && i.url !== "")
      .map((i) => ({
        url: String(i.url),
        ...(typeof i.caption === "string" && i.caption ? { caption: i.caption } : {}),
        is_separated: i.is_separated === true,
      }));
  }
  // Items from before messages could hold several images.
  return typeof item.media_url === "string" && item.media_url ? [{ url: item.media_url, is_separated: false }] : [];
}

/** Reads a stored item, including older ones without `category` or `images`. */
export function toMessage(item: Record<string, unknown>): Message {
  return {
    id: String(item.id),
    category: typeof item.category === "string" && item.category ? item.category : DEFAULT_CATEGORY,
    name: String(item.name ?? ""),
    division: String(item.division ?? ""),
    content: String(item.content ?? ""),
    images: toImages(item),
    created_at: String(item.created_at ?? ""),
    ...(typeof item.updated_at === "string" ? { updated_at: item.updated_at } : {}),
  };
}

/**
 * Stores a new message. The id and timestamp are always generated here;
 * anything else on the input object (e.g. a client-sent id) is ignored.
 * The category must already be checked. Photos posted straight to the photographs gallery
 * are marked `is_separated`, so they stay in it if the message is moved later.
 */
export async function createMessage(input: MessageInput, category: string): Promise<Message> {
  const message: Message = {
    id: randomUUID(),
    category,
    name: input.name,
    division: input.division,
    content: input.content,
    images: input.images.map((i) => ({ ...i, is_separated: i.is_separated || category === PHOTOS_CATEGORY })),
    created_at: new Date().toISOString(),
  };
  await getDocClient().send(
    new PutCommand({
      TableName: getTableName(),
      Item: { pk: messageKey(message.id), ...message },
      ConditionExpression: "attribute_not_exists(pk)",
    }),
  );
  return message;
}

/**
 * Deletes one message by id. Only `message:<uuid>` keys can be targeted, so this can
 * never remove the settings item. Returns the deleted message, or null if the id is
 * malformed or the message is already gone.
 */
export async function deleteMessage(id: string): Promise<Message | null> {
  if (!MESSAGE_ID_RE.test(id)) return null;
  try {
    const { Attributes } = await getDocClient().send(
      new DeleteCommand({
        TableName: getTableName(),
        Key: { pk: messageKey(id) },
        ConditionExpression: "attribute_exists(pk)",
        ReturnValues: "ALL_OLD",
      }),
    );
    return Attributes ? toMessage(Attributes) : null;
  } catch (err) {
    if ((err as { name?: string })?.name === "ConditionalCheckFailedException") return null;
    throw err;
  }
}

/** Why a change wasn't made: the message is gone, or a gallery message would be left without images. */
export type ChangeRefusal = "missing" | "needs_image";

/** Runs a conditional update. With `ALL_OLD` on failure, a returned item means the message still exists. */
async function changeItem(id: string, command: Pick<UpdateCommandInput, "UpdateExpression" | "ConditionExpression" | "ExpressionAttributeNames" | "ExpressionAttributeValues">) {
  if (!MESSAGE_ID_RE.test(id)) return "missing" as const;
  try {
    const { Attributes } = await getDocClient().send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: { pk: messageKey(id) },
        ...command,
        ReturnValues: "ALL_OLD",
        ReturnValuesOnConditionCheckFailure: "ALL_OLD",
      }),
    );
    return Attributes ? toMessage(Attributes) : ("missing" as const);
  } catch (err) {
    const e = err as { name?: string; Item?: unknown };
    if (e?.name === "ConditionalCheckFailedException") return e.Item ? ("needs_image" as const) : ("missing" as const);
    throw err;
  }
}

/**
 * Updates the editable fields of an existing message (id, category and created_at never change).
 * Input must already be validated. `galleryIds` are the categories whose messages need an image.
 * Returns the updated message and the previous version, or why nothing was changed.
 */
export async function updateMessage(
  id: string,
  input: MessageInput,
  galleryIds: readonly string[],
): Promise<{ message: Message; previous: Message } | ChangeRefusal> {
  const now = new Date().toISOString();
  const guard = input.images.length === 0 && galleryIds.length > 0;
  const previous = await changeItem(id, {
    ConditionExpression:
      "attribute_exists(pk)" +
      (guard ? ` AND (attribute_not_exists(#category) OR NOT #category IN (${galleryIds.map((_, i) => `:g${i}`).join(", ")}))` : ""),
    UpdateExpression:
      "SET #name = :name, division = :division, content = :content, #images = :images, updated_at = :now REMOVE media_url",
    ExpressionAttributeNames: { "#name": "name", "#images": "images", ...(guard ? { "#category": "category" } : {}) },
    ExpressionAttributeValues: {
      ":name": input.name,
      ":division": input.division,
      ":content": input.content,
      ":images": input.images,
      ":now": now,
      ...(guard ? Object.fromEntries(galleryIds.map((g, i) => [`:g${i}`, g])) : {}),
    },
  });
  if (typeof previous === "string") return previous;
  const { name, division, content, images } = input;
  return { message: { ...previous, name, division, content, images, updated_at: now }, previous };
}

/** Moves a message to an existing category, leaving everything else as it is. */
export async function moveMessage(
  id: string,
  category: string,
  { requireImage }: { requireImage: boolean },
): Promise<{ message: Message; previous: Message } | ChangeRefusal> {
  const now = new Date().toISOString();
  const previous = await changeItem(id, {
    ConditionExpression:
      "attribute_exists(pk)" + (requireImage ? " AND (size(#images) > :zero OR attribute_exists(media_url))" : ""),
    UpdateExpression: "SET #category = :category, updated_at = :now",
    ExpressionAttributeNames: { "#category": "category", ...(requireImage ? { "#images": "images" } : {}) },
    ExpressionAttributeValues: { ":category": category, ":now": now, ...(requireImage ? { ":zero": 0 } : {}) },
  });
  if (typeof previous === "string") return previous;
  return { message: { ...previous, category, updated_at: now }, previous };
}
