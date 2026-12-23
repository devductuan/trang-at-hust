import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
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
      introduction: "Hi",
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
    ddb.on(PutCommand).resolves({});
    const input = { ...DEFAULT_SETTINGS, page_title: "New Title" };
    await saveSettings(input);
    const put = ddb.commandCalls(PutCommand)[0].args[0].input;
    expect(put.TableName).toBe("test-table");
    const { ui_texts: _texts, ...rest } = input;
    expect(put.Item).toMatchObject({ pk: SETTINGS_KEY, ...rest });
    expect(typeof put.Item?.updated_at).toBe("string");
    expect(put.Item?.ui_texts).toEqual({});
  });

  it("stores only customised UI texts", async () => {
    ddb.on(PutCommand).resolves({});
    await saveSettings({ ...DEFAULT_SETTINGS, ui_texts: { ...DEFAULT_UI_TEXTS, nav_home: "Nhà" } });
    expect(ddb.commandCalls(PutCommand)[0].args[0].input.Item?.ui_texts).toEqual({ nav_home: "Nhà" });
  });
});

describe("getSettings ui_texts", () => {
  it("merges stored overrides with defaults", async () => {
    ddb.on(GetCommand).resolves({ Item: { pk: SETTINGS_KEY, page_title: "T", ui_texts: { nav_home: "Nhà" } } });
    const s = await getSettings();
    expect(s.ui_texts.nav_home).toBe("Nhà");
    expect(s.ui_texts.nav_messages).toBe(DEFAULT_UI_TEXTS.nav_messages);
  });
});
