import { DeleteCommand, DynamoDBDocumentClient, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMessage, deleteMessage, moveMessage, toMessage, updateMessage } from "./messages";

const ddb = mockClient(DynamoDBDocumentClient);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

beforeEach(() => {
  ddb.reset();
  vi.stubEnv("DYNAMODB_TABLE", "test-table");
});

const noImages = { images: [] };

describe("toMessage", () => {
  it("treats a missing category as children and a lone media_url as one image", () => {
    const m = toMessage({ id: "a", media_url: "https://x/y.jpg" });
    expect(m).toMatchObject({ category: "children", images: [{ url: "https://x/y.jpg", is_separated: false }] });
    expect(m).not.toHaveProperty("media_url");
  });

  it("prefers the image list, dropping malformed entries", () => {
    const m = toMessage({ id: "a", category: "memories", media_url: "https://old", images: [{ url: "https://x", caption: "c", is_separated: true }, { url: "" }, null] });
    expect(m.category).toBe("memories");
    expect(m.images).toEqual([{ url: "https://x", caption: "c", is_separated: true }]);
  });
});

describe("createMessage", () => {
  it("generates a UUID, stores it under message:<id>, and guards against overwrite", async () => {
    ddb.on(PutCommand).resolves({});
    const msg = await createMessage({ name: "An", division: "K65", content: "Hello!", ...noImages }, "memories");

    expect(msg.id).toMatch(UUID_RE);
    expect(Date.parse(msg.created_at)).not.toBeNaN();

    const put = ddb.commandCalls(PutCommand)[0].args[0].input;
    expect(put.Item?.pk).toBe(`message:${msg.id}`);
    expect(put.Item?.id).toBe(msg.id);
    expect(put.ConditionExpression).toBe("attribute_not_exists(pk)");
    expect(put.Item).toMatchObject({ category: "memories", images: [] });
    expect(put.Item).not.toHaveProperty("media_url");
    expect(put.Item).not.toHaveProperty("status");
  });

  it("ignores client-supplied id, pk, and created_at", async () => {
    ddb.on(PutCommand).resolves({});
    const forged = {
      name: "An",
      division: "K65",
      content: "Hi",
      ...noImages,
      id: "attacker-id",
      pk: "admin:settings",
      created_at: "1999-01-01T00:00:00.000Z",
    };
    const msg = await createMessage(forged, "children");
    const put = ddb.commandCalls(PutCommand)[0].args[0].input;
    expect(msg.id).not.toBe("attacker-id");
    expect(put.Item?.pk).toBe(`message:${msg.id}`);
    expect(put.Item?.created_at).not.toBe("1999-01-01T00:00:00.000Z");
  });

  it("stores images, separating them only for photographs posts", async () => {
    ddb.on(PutCommand).resolves({});
    const images = [{ url: "https://x/y.png", caption: "Hè", is_separated: false }];
    const input = { name: "a", division: "b", content: "c", images };
    expect((await createMessage(input, "children")).images).toEqual(images);
    expect((await createMessage(input, "ky-yeu")).images).toEqual(images);
    expect((await createMessage(input, "photographs")).images).toEqual([{ ...images[0], is_separated: true }]);
  });
});

describe("deleteMessage", () => {
  const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";

  it("deletes message:<id> guarded by attribute_exists", async () => {
    ddb.on(DeleteCommand).resolves({ Attributes: { id, name: "An", division: "K", content: "x", created_at: "c", media_url: "/media/a" } });
    await expect(deleteMessage(id)).resolves.toMatchObject({ id, images: [{ url: "/media/a" }] });
    const input = ddb.commandCalls(DeleteCommand)[0].args[0].input;
    expect(input.Key).toEqual({ pk: `message:${id}` });
    expect(input.ConditionExpression).toBe("attribute_exists(pk)");
  });

  it.each(["", "admin:settings", "../x", "not-a-uuid", `${id}x`])("refuses malformed id %j without calling DynamoDB", async (bad) => {
    await expect(deleteMessage(bad)).resolves.toBeNull();
    expect(ddb.commandCalls(DeleteCommand)).toHaveLength(0);
  });

  it("returns null when the message is already gone", async () => {
    const err = Object.assign(new Error("gone"), { name: "ConditionalCheckFailedException" });
    ddb.on(DeleteCommand).rejects(err);
    await expect(deleteMessage(id)).resolves.toBeNull();
  });
});

const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";
const failed = (Item?: object) => Object.assign(new Error("x"), { name: "ConditionalCheckFailedException", Item });
const lastUpdate = () => ddb.commandCalls(UpdateCommand)[0].args[0].input;

describe("updateMessage", () => {
  const image = { url: "https://x/y.png", is_separated: true };
  const input = { name: "An", division: "K65", content: "Đã sửa", images: [image] };

  it("updates editable fields only and returns new + previous", async () => {
    ddb.on(UpdateCommand).resolves({
      Attributes: { pk: `message:${id}`, id, category: "memories", name: "Old", division: "K", content: "cũ", media_url: "/media/old", created_at: "2026-01-01T00:00:00.000Z" },
    });
    const res = await updateMessage(id, input, ["photographs"]);
    if (typeof res === "string") throw new Error(res);
    expect(res.message).toMatchObject({ id, ...input, category: "memories", created_at: "2026-01-01T00:00:00.000Z" });
    expect(res.message.updated_at).toBeTruthy();
    expect(res.previous).toMatchObject({ name: "Old", images: [{ url: "/media/old" }] });
    const cmd = lastUpdate();
    expect(cmd.Key).toEqual({ pk: `message:${id}` });
    expect(cmd.ConditionExpression).toBe("attribute_exists(pk)");
    expect(cmd.UpdateExpression).toContain("REMOVE media_url");
    expect(cmd.UpdateExpression).not.toMatch(/created_at|category|\bid\b/);
  });

  it("refuses to leave a gallery message without images", async () => {
    ddb.on(UpdateCommand).rejects(failed({ pk: "x" }));
    await expect(updateMessage(id, { ...input, images: [] }, ["photographs", "ky-yeu"])).resolves.toBe("needs_image");
    const cmd = lastUpdate();
    expect(cmd.ConditionExpression).toContain("NOT #category IN (:g0, :g1)");
    expect(cmd.ExpressionAttributeValues).toMatchObject({ ":g0": "photographs", ":g1": "ky-yeu" });
  });

  it("reports malformed ids (without calling DynamoDB) and missing messages", async () => {
    await expect(updateMessage("admin:settings", input, [])).resolves.toBe("missing");
    expect(ddb.commandCalls(UpdateCommand)).toHaveLength(0);
    ddb.on(UpdateCommand).rejects(failed());
    await expect(updateMessage(id, input, [])).resolves.toBe("missing");
  });
});

describe("moveMessage", () => {
  it("changes only the category", async () => {
    ddb.on(UpdateCommand).resolves({ Attributes: { id, category: "children", name: "An", images: [{ url: "https://x", is_separated: true }] } });
    const res = await moveMessage(id, "memories", { requireImage: false });
    expect(res).toMatchObject({ message: { category: "memories", images: [{ is_separated: true }] }, previous: { category: "children" } });
    expect(lastUpdate().UpdateExpression).toBe("SET #category = :category, updated_at = :now");
    expect(lastUpdate().ConditionExpression).toBe("attribute_exists(pk)");
  });

  it("needs an image to enter a gallery, and says when the message is gone", async () => {
    ddb.on(UpdateCommand).rejectsOnce(failed({ pk: "x" })).rejects(failed());
    await expect(moveMessage(id, "photographs", { requireImage: true })).resolves.toBe("needs_image");
    await expect(moveMessage(id, "photographs", { requireImage: true })).resolves.toBe("missing");
    expect(lastUpdate().ConditionExpression).toContain("size(#images) > :zero OR attribute_exists(media_url)");
  });
});
