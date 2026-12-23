import { DeleteCommand, DynamoDBDocumentClient, PutCommand, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMessage, deleteMessage, listMessages, setMessageStatus, updateMessage } from "./messages";

const ddb = mockClient(DynamoDBDocumentClient);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

beforeEach(() => {
  ddb.reset();
  vi.stubEnv("DYNAMODB_TABLE", "test-table");
});

describe("listMessages", () => {
  it("scans only message items and sorts newest first", async () => {
    ddb.on(ScanCommand).resolves({
      Items: [
        { pk: "message:a", id: "a", name: "A", division: "D", content: "old", created_at: "2026-01-01T00:00:00.000Z" },
        { pk: "message:c", id: "c", name: "C", division: "D", content: "new", created_at: "2026-03-01T00:00:00.000Z" },
        { pk: "message:b", id: "b", name: "B", division: "D", content: "mid", created_at: "2026-02-01T00:00:00.000Z", media_url: "https://x/y.jpg" },
      ],
    });

    const messages = await listMessages();
    expect(messages.map((m) => m.id)).toEqual(["c", "b", "a"]);
    expect(messages[1].media_url).toBe("https://x/y.jpg");
    expect(messages[0]).not.toHaveProperty("media_url");
    // Items stored before statuses existed count as published.
    expect(messages.every((m) => m.status === "published")).toBe(true);

    const input = ddb.commandCalls(ScanCommand)[0].args[0].input;
    expect(input.FilterExpression).toBe("begins_with(pk, :prefix)");
    expect(input.ExpressionAttributeValues).toEqual({ ":prefix": "message:" });
  });

  it("public listing: published or legacy (no status) only", async () => {
    ddb.on(ScanCommand).resolves({ Items: [] });
    await listMessages("published");
    const input = ddb.commandCalls(ScanCommand)[0].args[0].input;
    expect(input.FilterExpression).toBe("begins_with(pk, :prefix) AND (attribute_not_exists(#status) OR #status = :status)");
    expect(input.ExpressionAttributeValues).toEqual({ ":prefix": "message:", ":status": "published" });
    expect(input.ExpressionAttributeNames).toEqual({ "#status": "status" });
  });

  it("review listing: drafts only", async () => {
    ddb.on(ScanCommand).resolves({ Items: [{ id: "d", status: "draft", created_at: "1" }] });
    expect((await listMessages("draft"))[0].status).toBe("draft");
    const input = ddb.commandCalls(ScanCommand)[0].args[0].input;
    expect(input.FilterExpression).toBe("begins_with(pk, :prefix) AND #status = :status");
    expect(input.ExpressionAttributeValues?.[":status"]).toBe("draft");
  });

  it("follows pagination", async () => {
    ddb
      .on(ScanCommand)
      .resolvesOnce({ Items: [{ id: "1", created_at: "1" }], LastEvaluatedKey: { pk: "message:1" } })
      .resolvesOnce({ Items: [{ id: "2", created_at: "2" }] });
    expect((await listMessages()).map((m) => m.id)).toEqual(["2", "1"]);
    expect(ddb.commandCalls(ScanCommand)).toHaveLength(2);
  });
});

describe("createMessage", () => {
  it("generates a UUID, stores it under message:<id>, and guards against overwrite", async () => {
    ddb.on(PutCommand).resolves({});
    const msg = await createMessage({ name: "An", division: "K65", content: "Hello!" });

    expect(msg.id).toMatch(UUID_RE);
    expect(Date.parse(msg.created_at)).not.toBeNaN();

    const put = ddb.commandCalls(PutCommand)[0].args[0].input;
    expect(put.Item?.pk).toBe(`message:${msg.id}`);
    expect(put.Item?.id).toBe(msg.id);
    expect(put.ConditionExpression).toBe("attribute_not_exists(pk)");
    expect(put.Item).not.toHaveProperty("media_url");
    expect(put.Item?.status).toBe("draft");
    expect(msg.status).toBe("draft");
  });

  it("ignores client-supplied id, pk, and created_at", async () => {
    ddb.on(PutCommand).resolves({});
    const forged = {
      name: "An",
      division: "K65",
      content: "Hi",
      id: "attacker-id",
      pk: "admin:settings",
      created_at: "1999-01-01T00:00:00.000Z",
    };
    const msg = await createMessage(forged);
    const put = ddb.commandCalls(PutCommand)[0].args[0].input;
    expect(msg.id).not.toBe("attacker-id");
    expect(put.Item?.pk).toBe(`message:${msg.id}`);
    expect(put.Item?.created_at).not.toBe("1999-01-01T00:00:00.000Z");
  });

  it("keeps media_url when provided", async () => {
    ddb.on(PutCommand).resolves({});
    const msg = await createMessage({ name: "a", division: "b", content: "c", media_url: "https://x/y.png" });
    expect(msg.media_url).toBe("https://x/y.png");
  });
});

describe("deleteMessage", () => {
  const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";

  it("deletes message:<id> guarded by attribute_exists", async () => {
    ddb.on(DeleteCommand).resolves({ Attributes: { id, name: "An", division: "K", content: "x", created_at: "c", media_url: "/media/a" } });
    await expect(deleteMessage(id)).resolves.toMatchObject({ id, media_url: "/media/a" });
    const input = ddb.commandCalls(DeleteCommand)[0].args[0].input;
    expect(input.Key).toEqual({ pk: `message:${id}` });
    expect(input.ConditionExpression).toBe("attribute_exists(pk)");
  });

  it.each(["", "admin:settings", "../x", "not-a-uuid", `${id}x`])("refuses malformed id %j without calling DynamoDB", async (bad) => {
    await expect(deleteMessage(bad)).resolves.toBeNull();
    expect(ddb.commandCalls(DeleteCommand)).toHaveLength(0);
  });

  it("returns false when the message is already gone", async () => {
    const err = Object.assign(new Error("gone"), { name: "ConditionalCheckFailedException" });
    ddb.on(DeleteCommand).rejects(err);
    await expect(deleteMessage(id)).resolves.toBeNull();
  });
});

describe("updateMessage", () => {
  const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";
  const input = { name: "An", division: "K65", content: "Đã sửa" };

  it("updates editable fields only, guarded by attribute_exists, and returns new + previous", async () => {
    ddb.on(UpdateCommand).resolves({
      Attributes: { pk: `message:${id}`, id, name: "Old", division: "K", content: "cũ", media_url: "/media/old", created_at: "2026-01-01T00:00:00.000Z" },
    });
    const res = await updateMessage(id, input);
    expect(res?.message).toMatchObject({ id, ...input, created_at: "2026-01-01T00:00:00.000Z" });
    expect(res?.message.media_url).toBeUndefined();
    expect(res?.message.updated_at).toBeTruthy();
    expect(res?.previous).toMatchObject({ name: "Old", media_url: "/media/old" });
    const cmd = ddb.commandCalls(UpdateCommand)[0].args[0].input;
    expect(cmd.Key).toEqual({ pk: `message:${id}` });
    expect(cmd.ConditionExpression).toBe("attribute_exists(pk)");
    expect(cmd.UpdateExpression).toContain("REMOVE media_url");
    expect(cmd.UpdateExpression).not.toMatch(/created_at|\bid\b/);
  });

  it("sets media_url when provided", async () => {
    ddb.on(UpdateCommand).resolves({ Attributes: { id } });
    await updateMessage(id, { ...input, media_url: "https://x/y.png" });
    const cmd = ddb.commandCalls(UpdateCommand)[0].args[0].input;
    expect(cmd.UpdateExpression).toContain("media_url = :media");
    expect(cmd.ExpressionAttributeValues?.[":media"]).toBe("https://x/y.png");
  });

  it("returns null for malformed ids without calling DynamoDB", async () => {
    await expect(updateMessage("admin:settings", input)).resolves.toBeNull();
    expect(ddb.commandCalls(UpdateCommand)).toHaveLength(0);
  });

  it("returns null when the message no longer exists", async () => {
    ddb.on(UpdateCommand).rejects(Object.assign(new Error("gone"), { name: "ConditionalCheckFailedException" }));
    await expect(updateMessage(id, input)).resolves.toBeNull();
  });
});

describe("setMessageStatus", () => {
  const id = "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01";

  it("publishes, stamping published_at, guarded by attribute_exists", async () => {
    ddb.on(UpdateCommand).resolves({ Attributes: { id, name: "An", status: "published", created_at: "c" } });
    await expect(setMessageStatus(id, "published")).resolves.toMatchObject({ id, status: "published" });
    const cmd = ddb.commandCalls(UpdateCommand)[0].args[0].input;
    expect(cmd.Key).toEqual({ pk: `message:${id}` });
    expect(cmd.ConditionExpression).toBe("attribute_exists(pk)");
    expect(cmd.UpdateExpression).toContain("published_at = :now");
    expect(cmd.ExpressionAttributeValues?.[":status"]).toBe("published");
  });

  it("moves back to draft without touching published_at", async () => {
    ddb.on(UpdateCommand).resolves({ Attributes: { id, status: "draft" } });
    await setMessageStatus(id, "draft");
    expect(ddb.commandCalls(UpdateCommand)[0].args[0].input.UpdateExpression).not.toContain("published_at");
  });

  it("rejects bad ids / statuses and missing messages", async () => {
    await expect(setMessageStatus("admin:settings", "published")).resolves.toBeNull();
    await expect(setMessageStatus(id, "deleted" as never)).resolves.toBeNull();
    expect(ddb.commandCalls(UpdateCommand)).toHaveLength(0);
    ddb.on(UpdateCommand).rejects(Object.assign(new Error("gone"), { name: "ConditionalCheckFailedException" }));
    await expect(setMessageStatus(id, "published")).resolves.toBeNull();
  });
});
