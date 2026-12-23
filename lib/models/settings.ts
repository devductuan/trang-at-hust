import "server-only";
import { GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { getDocClient, getTableName } from "@/lib/dynamo";
import { DEFAULT_UI_TEXTS, resolveUiTexts, uiTextOverrides } from "@/lib/ui-texts";
import type { SettingsInput } from "@/lib/validation";

export const SETTINGS_KEY = "admin:settings";

export type Settings = SettingsInput;

export const DEFAULT_SETTINGS: Settings = {
  page_title: "Trang tại HUST",
  logo_url: "",
  hero_image_url: "",
  introduction: "Chào mừng bạn! Hãy để lại đôi lời yêu thương trên bảng **Lời nhắn** nhé.",
  footer_text: `© ${new Date().getFullYear()} Trang tại HUST`,
  ui_texts: { ...DEFAULT_UI_TEXTS },
};

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/** Reads the settings record, falling back to defaults for a missing item or missing fields. */
export async function getSettings(): Promise<Settings> {
  const { Item } = await getDocClient().send(
    new GetCommand({ TableName: getTableName(), Key: { pk: SETTINGS_KEY } }),
  );
  if (!Item) return { ...DEFAULT_SETTINGS, ui_texts: { ...DEFAULT_UI_TEXTS } };
  return {
    page_title: asString(Item.page_title, "").trim() || DEFAULT_SETTINGS.page_title,
    logo_url: asString(Item.logo_url, ""),
    hero_image_url: asString(Item.hero_image_url, ""),
    introduction: asString(Item.introduction, ""),
    footer_text: asString(Item.footer_text, ""),
    ui_texts: resolveUiTexts(Item.ui_texts),
  };
}

/** Overwrites the settings record. Input must already be validated.
 *  Only customised UI texts are stored, so default wording can evolve in code. */
export async function saveSettings(settings: Settings): Promise<void> {
  await getDocClient().send(
    new PutCommand({
      TableName: getTableName(),
      Item: {
        pk: SETTINGS_KEY,
        ...settings,
        ui_texts: uiTextOverrides(settings.ui_texts),
        updated_at: new Date().toISOString(),
      },
    }),
  );
}
