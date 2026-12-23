import "server-only";
import { randomUUID } from "node:crypto";
import {
  DeleteCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
  type ScanCommandOutput,
} from "@aws-sdk/lib-dynamodb";
import { getDocClient, getTableName } from "@/lib/dynamo";
import { MESSAGE_ID_RE, type MessageInput } from "@/lib/validation";

export const MESSAGE_PREFIX = "message:";

/**
 * Review state. New submissions are drafts until an admin publishes them.
 * Messages stored before statuses existed have no attribute and count as published.
 */
export const MESSAGE_STATUSES = ["draft", "published"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
export const isMessageStatus = (v: unknown): v is MessageStatus =>
  typeof v === "string" && (MESSAGE_STATUSES as readonly string[]).includes(v);

export interface Message {
  id: string;
  name: string;
  division: string;
  content: string;
  media_url?: string;
  status: MessageStatus;
  created_at: string;
  updated_at?: string;
  /** When the message was last published by an admin. */
  published_at?: string;
}

export const messageKey = (id: string) => `${MESSAGE_PREFIX}${id}`;

function toMessage(item: Record<string, unknown>): Message {
  return {
    id: String(item.id),
    name: String(item.name ?? ""),
    division: String(item.division ?? ""),
    content: String(item.content ?? ""),
    ...(typeof item.media_url === "string" && item.media_url ? { media_url: item.media_url } : {}),
    status: isMessageStatus(item.status) ? item.status : "published",
    created_at: String(item.created_at ?? ""),
    ...(typeof item.updated_at === "string" ? { updated_at: item.updated_at } : {}),
    ...(typeof item.published_at === "string" ? { published_at: item.published_at } : {}),
  };
}

/**
 * Messages with the given status (all when omitted), newest first.
 * Uses a filtered Scan (fine at this project's scale). The public board must pass "published".
 */
export async function listMessages(status?: MessageStatus): Promise<Message[]> {
  const items: Record<string, unknown>[] = [];
  let ExclusiveStartKey: ScanCommandOutput["LastEvaluatedKey"];
  // Legacy items without a status attribute count as published.
  const filter =
    status === "published"
      ? " AND (attribute_not_exists(#status) OR #status = :status)"
      : status
        ? " AND #status = :status"
        : "";
  do {
    const page: ScanCommandOutput = await getDocClient().send(
      new ScanCommand({
        TableName: getTableName(),
        FilterExpression: `begins_with(pk, :prefix)${filter}`,
        ExpressionAttributeValues: { ":prefix": MESSAGE_PREFIX, ...(status ? { ":status": status } : {}) },
        ...(status ? { ExpressionAttributeNames: { "#status": "status" } } : {}),
        ExclusiveStartKey,
      }),
    );
    items.push(...(page.Items ?? []));
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  return items
    .map(toMessage)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
}

/**
 * Stores a new message. The id and timestamp are always generated here;
 * anything else on the input object (e.g. a client-sent id) is ignored.
 */
export async function createMessage(input: MessageInput): Promise<Message> {
  const message: Message = {
    id: randomUUID(),
    name: input.name,
    division: input.division,
    content: input.content,
    ...(input.media_url ? { media_url: input.media_url } : {}),
    status: "draft", // always: publishing is an admin decision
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

/**
 * Updates the editable fields of an existing message (id and created_at never change).
 * Input must already be validated. Returns the updated message and the previous version,
 * or null if the id is malformed or the message no longer exists.
 */
export async function updateMessage(
  id: string,
  input: MessageInput,
): Promise<{ message: Message; previous: Message } | null> {
  if (!MESSAGE_ID_RE.test(id)) return null;
  const media = input.media_url?.trim();
  const now = new Date().toISOString();
  try {
    const { Attributes } = await getDocClient().send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: { pk: messageKey(id) },
        ConditionExpression: "attribute_exists(pk)",
        UpdateExpression:
          "SET #name = :name, division = :division, content = :content, updated_at = :now" +
          (media ? ", media_url = :media" : " REMOVE media_url"),
        ExpressionAttributeNames: { "#name": "name" },
        ExpressionAttributeValues: {
          ":name": input.name,
          ":division": input.division,
          ":content": input.content,
          ":now": now,
          ...(media ? { ":media": media } : {}),
        },
        ReturnValues: "ALL_OLD",
      }),
    );
    if (!Attributes) return null;
    const previous = toMessage(Attributes);
    const { media_url: _old, ...rest } = previous;
    const message: Message = {
      ...rest,
      name: input.name,
      division: input.division,
      content: input.content,
      ...(media ? { media_url: media } : {}),
      updated_at: now,
    };
    return { message, previous };
  } catch (err) {
    if ((err as { name?: string })?.name === "ConditionalCheckFailedException") return null;
    throw err;
  }
}

/**
 * Publishes a message or moves it back to drafts. Returns the updated message,
 * or null if the id is malformed or the message no longer exists.
 */
export async function setMessageStatus(id: string, status: MessageStatus): Promise<Message | null> {
  if (!MESSAGE_ID_RE.test(id) || !isMessageStatus(status)) return null;
  const now = new Date().toISOString();
  try {
    const { Attributes } = await getDocClient().send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: { pk: messageKey(id) },
        ConditionExpression: "attribute_exists(pk)",
        UpdateExpression:
          "SET #status = :status, updated_at = :now" + (status === "published" ? ", published_at = :now" : ""),
        ExpressionAttributeNames: { "#status": "status" },
        ExpressionAttributeValues: { ":status": status, ":now": now },
        ReturnValues: "ALL_NEW",
      }),
    );
    return Attributes ? toMessage(Attributes) : null;
  } catch (err) {
    if ((err as { name?: string })?.name === "ConditionalCheckFailedException") return null;
    throw err;
  }
}
