import "server-only";
import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import {
  buildCategories,
  CATEGORY_ID_RE,
  freeId,
  isBuiltIn,
  type Category,
  type CategoryKind,
} from "@/lib/categories";
import { categoryTextOverrides } from "@/lib/category-texts";
import { getDocClient, getTableName } from "@/lib/dynamo";
import { CATEGORY_PREFIX, listContent } from "@/lib/models/content";

export const categoryKey = (id: string) => `${CATEGORY_PREFIX}${id}`;

const isConditionFailure = (err: unknown) => (err as { name?: string })?.name === "ConditionalCheckFailedException";

/** One category, or null if it doesn't exist. Built-in ones exist without being stored. */
export async function getCategory(id: string): Promise<Category | null> {
  if (!CATEGORY_ID_RE.test(id)) return null;
  if (isBuiltIn(id)) return buildCategories([]).find((c) => c.id === id) ?? null;
  const { Item } = await getDocClient().send(
    new GetCommand({ TableName: getTableName(), Key: { pk: categoryKey(id) } }),
  );
  return Item ? (buildCategories([Item]).find((c) => c.id === id) ?? null) : null;
}

/** Stores a new category under a free id derived from its name. The name must already be validated. */
export async function createCategory(
  input: { name: string; kind: CategoryKind },
  existing: readonly Category[],
): Promise<Category> {
  const taken = new Set(existing.map((c) => c.id));
  for (;;) {
    const id = freeId(input.name, taken);
    const item = { id, name: input.name, kind: input.kind, created_at: new Date().toISOString() };
    try {
      await getDocClient().send(
        new PutCommand({
          TableName: getTableName(),
          Item: { pk: categoryKey(id), ...item },
          ConditionExpression: "attribute_not_exists(pk)",
        }),
      );
      return buildCategories([item]).find((c) => c.id === id)!;
    } catch (err) {
      if (!isConditionFailure(err)) throw err;
      taken.add(id); // someone else just took it
    }
  }
}

/**
 * Saves a category's name, introduction, picture and page wording. Its id and kind never change. A built-in category
 * is stored the first time it is changed. Returns false if the category no longer exists.
 */
export async function updateCategory(
  category: Pick<Category, "id" | "kind">,
  input: { name: string; introduction: string; image_url: string; texts: Record<string, unknown> },
): Promise<boolean> {
  const now = new Date().toISOString();
  try {
    await getDocClient().send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: { pk: categoryKey(category.id) },
        ...(isBuiltIn(category.id) ? {} : { ConditionExpression: "attribute_exists(pk)" }),
        UpdateExpression:
          "SET #id = :id, #kind = :kind, #name = :name, introduction = :introduction, image_url = :image, #texts = :texts, updated_at = :now, created_at = if_not_exists(created_at, :now)",
        ExpressionAttributeNames: { "#id": "id", "#kind": "kind", "#name": "name", "#texts": "texts" },
        ExpressionAttributeValues: {
          ":id": category.id,
          ":kind": category.kind,
          ":name": input.name,
          ":introduction": input.introduction,
          ":image": input.image_url,
          ":texts": categoryTextOverrides({ ...category, name: input.name }, input.texts),
          ":now": now,
        },
      }),
    );
    return true;
  } catch (err) {
    if (isConditionFailure(err)) return false;
    throw err;
  }
}

/** Deletes a category the admin created, only while no message uses it. */
export async function deleteCategory(id: string): Promise<"deleted" | "built_in" | "not_empty" | "missing"> {
  if (isBuiltIn(id)) return "built_in";
  const { messages, categories } = await listContent({ consistent: true });
  if (!categories.some((c) => c.id === id)) return "missing";
  if (messages.some((m) => m.category === id)) return "not_empty";
  await getDocClient().send(new DeleteCommand({ TableName: getTableName(), Key: { pk: categoryKey(id) } }));
  return "deleted";
}
