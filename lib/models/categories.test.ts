import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildCategories } from "../categories";
import { createCategory, deleteCategory, getCategory, updateCategory } from "./categories";

const ddb = mockClient(DynamoDBDocumentClient);
const conflict = Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" });

beforeEach(() => {
  ddb.reset();
  vi.stubEnv("DYNAMODB_TABLE", "test-table");
});

describe("getCategory", () => {
  it("knows built-ins without reading, and reads created ones", async () => {
    expect((await getCategory("photographs"))?.kind).toBe("gallery");
    expect(ddb.commandCalls(GetCommand)).toHaveLength(0);
    ddb.on(GetCommand).resolvesOnce({ Item: { id: "ky-yeu", name: "Kỷ yếu", kind: "gallery" } }).resolves({});
    expect((await getCategory("ky-yeu"))?.kind).toBe("gallery");
    expect(await getCategory("khong-co")).toBeNull();
    expect(await getCategory("admin:settings")).toBeNull();
  });
});

describe("createCategory", () => {
  it("retries with the next suffix when the id is taken meanwhile", async () => {
    ddb.on(PutCommand).rejectsOnce(conflict).resolves({});
    const c = await createCategory({ name: "Bạn bè", kind: "board" }, buildCategories([]));
    expect(c).toMatchObject({ id: "ban-be-2", name: "Bạn bè", kind: "board", built_in: false });
    const input = ddb.commandCalls(PutCommand)[1].args[0].input;
    expect(input.Item).toMatchObject({ pk: "category:ban-be-2", id: "ban-be-2" });
    expect(input.ConditionExpression).toBe("attribute_not_exists(pk)");
  });
});

describe("updateCategory", () => {
  it("creates the item of a built-in category and stores only customised texts", async () => {
    ddb.on(UpdateCommand).resolves({});
    await expect(
      updateCategory({ id: "children", kind: "board" }, { name: "Gửi hai con", introduction: "Chào", image_url: "/a.png", texts: { heading: "Lời nhắn", cta: "Viết" } }),
    ).resolves.toBe(true);
    const input = ddb.commandCalls(UpdateCommand)[0].args[0].input;
    expect(input.ConditionExpression).toBeUndefined();
    expect(input.ExpressionAttributeValues).toMatchObject({ ":name": "Gửi hai con", ":introduction": "Chào", ":image": "/a.png", ":texts": { cta: "Viết" }, ":kind": "board" });
  });

  it("reports a created category that is gone instead of recreating it", async () => {
    ddb.on(UpdateCommand).rejects(conflict);
    await expect(updateCategory({ id: "ban-be", kind: "board" }, { name: "x", introduction: "", image_url: "", texts: {} })).resolves.toBe(false);
    expect(ddb.commandCalls(UpdateCommand)[0].args[0].input.ConditionExpression).toBe("attribute_exists(pk)");
  });
});

describe("deleteCategory", () => {
  const stored = { pk: "category:ban-be", id: "ban-be", name: "Bạn bè", kind: "board" };

  it("deletes an empty category after a consistent read", async () => {
    ddb.on(ScanCommand).resolves({ Items: [stored] });
    ddb.on(DeleteCommand).resolves({});
    await expect(deleteCategory("ban-be")).resolves.toBe("deleted");
    expect(ddb.commandCalls(ScanCommand)[0].args[0].input.ConsistentRead).toBe(true);
    expect(ddb.commandCalls(DeleteCommand)[0].args[0].input.Key).toEqual({ pk: "category:ban-be" });
  });

  it("refuses built-in, non-empty and unknown categories", async () => {
    ddb.on(ScanCommand).resolves({ Items: [stored, { pk: "message:a", id: "a", category: "ban-be" }] });
    await expect(deleteCategory("children")).resolves.toBe("built_in");
    await expect(deleteCategory("ban-be")).resolves.toBe("not_empty");
    await expect(deleteCategory("khong-co")).resolves.toBe("missing");
    expect(ddb.commandCalls(DeleteCommand)).toHaveLength(0);
  });
});
