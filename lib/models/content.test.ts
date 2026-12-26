import { DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadContent } from "../data";
import { listContent } from "./content";

const ddb = mockClient(DynamoDBDocumentClient);

beforeEach(() => {
  ddb.reset();
  vi.stubEnv("DYNAMODB_TABLE", "test-table");
});

describe("listContent", () => {
  it("reads messages and categories in one scan, messages newest first", async () => {
    ddb.on(ScanCommand).resolves({
      Items: [
        { pk: "message:a", id: "a", created_at: "2026-01-01", media_url: "https://x/y.jpg" },
        { pk: "category:ban-be", id: "ban-be", name: "Bạn bè", kind: "board", created_at: "2026-01-01" },
        { pk: "message:c", id: "c", category: "ban-be", status: "draft", created_at: "2026-03-01" },
        { pk: "message:b", id: "b", category: "da-xoa", created_at: "2026-02-01", images: [] },
      ],
    });
    const { messages, categories } = await listContent();
    expect(messages.map((m) => [m.id, m.category])).toEqual([["c", "ban-be"], ["b", "children"], ["a", "children"]]);
    expect(messages[2].images).toEqual([{ url: "https://x/y.jpg", is_separated: false }]);
    expect(messages[0]).not.toHaveProperty("status");
    expect(categories.map((c) => c.id)).toEqual(["memories", "children", "photographs", "ban-be"]);
    expect(ddb.commandCalls(ScanCommand)).toHaveLength(1);
  });

  it("shows an introduction saved in the settings on the children page", async () => {
    ddb.on(ScanCommand).resolves({ Items: [{ pk: "admin:settings", introduction: "Lời cũ" }] });
    const { messages, categories } = await listContent();
    expect(messages).toEqual([]);
    expect(categories.filter((c) => c.introduction === "Lời cũ").map((c) => c.id)).toEqual(["children"]);
  });

  it("follows pagination", async () => {
    ddb
      .on(ScanCommand)
      .resolvesOnce({ Items: [{ pk: "message:1", id: "1", created_at: "1" }], LastEvaluatedKey: { pk: "message:1" } })
      .resolvesOnce({ Items: [{ pk: "message:2", id: "2", created_at: "2" }] });
    expect((await listContent()).messages.map((m) => m.id)).toEqual(["2", "1"]);
  });
});

describe("loadContent", () => {
  it("falls back to the built-in categories with the error flag", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    ddb.on(ScanCommand).rejects(new Error("down"));
    const res = await loadContent();
    expect(res).toMatchObject({ error: true, messages: [] });
    expect(res.categories).toHaveLength(3);
  });
});
