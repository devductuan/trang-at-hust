import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_UI_TEXTS } from "@/lib/ui-texts";
import { DEFAULT_SETTINGS, getSettings, saveSettings, SETTINGS_KEY } from "./settings";

const ddb = mockClient(DynamoDBDocumentClient);

beforeEach(() => {
  ddb.reset();
  vi.stubEnv("DYNAMODB_TABLE", "test-table");
});

describe("getSettings", () => {
  it("falls back to defaults when the item is missing", async () => {
    ddb.on(GetCommand).resolves({});
    await expect(getSettings()).resolves.toEqual(DEFAULT_SETTINGS);
    expect(ddb.commandCalls(GetCommand)[0].args[0].input).toEqual({
      TableName: "test-table",
      Key: { pk: SETTINGS_KEY },
    });
  });

  it("returns stored values", async () => {
    const stored = {
      page_title: "Stored",
      logo_url: "https://x/logo.png",
      hero_image_url: "https://x/hero.jpg",
      footer_text: "Foot",
    };
    ddb.on(GetCommand).resolves({ Item: { pk: SETTINGS_KEY, ...stored } });
    await expect(getSettings()).resolves.toEqual({ ...stored, ui_texts: DEFAULT_UI_TEXTS });
  });

  it("uses the default title when the stored one is blank", async () => {
    ddb.on(GetCommand).resolves({ Item: { pk: SETTINGS_KEY, page_title: " " } });
    expect((await getSettings()).page_title).toBe(DEFAULT_SETTINGS.page_title);
  });
});

describe("saveSettings", () => {
  it("writes the admin:settings item", async () => {
    ddb.on(UpdateCommand).resolves({});
    const input = { ...DEFAULT_SETTINGS, page_title: "New Title" };
    await saveSettings(input);
    const put = ddb.commandCalls(UpdateCommand)[0].args[0].input;
    expect(put.TableName).toBe("test-table");
    const { ui_texts: _texts, ...rest } = input;
    expect(put.Key).toEqual({ pk: SETTINGS_KEY });
    expect(Object.values(put.ExpressionAttributeValues!)).toEqual(expect.arrayContaining(Object.values(rest)));
    expect(put.ExpressionAttributeValues?.[":texts"]).toEqual({});
    expect(put.UpdateExpression).not.toMatch(/introduction|REMOVE/); // an older record keeps its introduction
  });

  it("stores only customised UI texts", async () => {
    ddb.on(UpdateCommand).resolves({});
    await saveSettings({ ...DEFAULT_SETTINGS, ui_texts: { ...DEFAULT_UI_TEXTS, skip_link: "Nhà" } });
    expect(ddb.commandCalls(UpdateCommand)[0].args[0].input.ExpressionAttributeValues?.[":texts"]).toEqual({ skip_link: "Nhà" });
  });
});

describe("getSettings ui_texts", () => {
  it("merges stored overrides with defaults", async () => {
    ddb.on(GetCommand).resolves({ Item: { pk: SETTINGS_KEY, page_title: "T", ui_texts: { skip_link: "Nhà" } } });
    const s = await getSettings();
    expect(s.ui_texts.skip_link).toBe("Nhà");
    expect(s.ui_texts.close_label).toBe(DEFAULT_UI_TEXTS.close_label);
  });
});
