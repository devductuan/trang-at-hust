import "server-only";
import { ScanCommand, type ScanCommandOutput } from "@aws-sdk/lib-dynamodb";
import { buildCategories, resolveCategory, type Category } from "@/lib/categories";
import { getDocClient, getTableName } from "@/lib/dynamo";
import { SETTINGS_KEY } from "@/lib/models/settings";
import { MESSAGE_PREFIX, toMessage, type Message } from "@/lib/models/messages";

export const CATEGORY_PREFIX = "category:";

export interface Content {
  /** Newest first. Every message has a category that exists. */
  messages: Message[];
  categories: Category[];
}

/**
 * All messages and categories, read together in one filtered Scan (fine at this project's
 * scale) so a message can never be seen without its category.
 */
export async function listContent({ consistent = false } = {}): Promise<Content> {
  const messageItems: Record<string, unknown>[] = [];
  const categoryItems: Record<string, unknown>[] = [];
  let siteIntroduction: unknown;
  let ExclusiveStartKey: ScanCommandOutput["LastEvaluatedKey"];
  do {
    const page: ScanCommandOutput = await getDocClient().send(
      new ScanCommand({
        TableName: getTableName(),
        FilterExpression: "begins_with(pk, :messages) OR begins_with(pk, :categories) OR pk = :settings",
        ExpressionAttributeValues: { ":messages": MESSAGE_PREFIX, ":categories": CATEGORY_PREFIX, ":settings": SETTINGS_KEY },
        ExclusiveStartKey,
        ...(consistent ? { ConsistentRead: true } : {}),
      }),
    );
    for (const item of page.Items ?? []) {
      if (item.pk === SETTINGS_KEY) siteIntroduction = item.introduction;
      else (String(item.pk).startsWith(CATEGORY_PREFIX) ? categoryItems : messageItems).push(item);
    }
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  const categories = buildCategories(categoryItems, siteIntroduction);
  const messages = messageItems
    .map(toMessage)
    .map((m) => ({ ...m, category: resolveCategory(m.category, categories) }))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
  return { messages, categories };
}
