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

export interface Message {
  id: string;
  name: string;
  division: string;
  content: string;
  media_url?: string;
  created_at: string;
  updated_at?: string;
}

export const messageKey = (id: string) => `${MESSAGE_PREFIX}${id}`;

function toMessage(item: Record<string, unknown>): Message {
  return {
    id: String(item.id),
    name: String(item.name ?? ""),
    division: String(item.division ?? ""),
    content: String(item.content ?? ""),
    ...(typeof item.media_url === "string" && item.media_url ? { media_url: item.media_url } : {}),
    created_at: String(item.created_at ?? ""),
    ...(typeof item.updated_at === "string" ? { updated_at: item.updated_at } : {}),
  };
}

/**
 * All messages, newest first. Every message is public as soon as it is posted.
 * Uses a filtered Scan (fine at this project's scale).
 */
export async function listMessages(): Promise<Message[]> {
  const items: Record<string, unknown>[] = [];
  let ExclusiveStartKey: ScanCommandOutput["LastEvaluatedKey"];
  do {
    const page: ScanCommandOutput = await getDocClient().send(
      new ScanCommand({
        TableName: getTableName(),
        FilterExpression: "begins_with(pk, :prefix)",
        ExpressionAttributeValues: { ":prefix": MESSAGE_PREFIX },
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

