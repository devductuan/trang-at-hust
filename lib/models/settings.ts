import "server-only";
import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { getDocClient, getTableName } from "@/lib/dynamo";
import { DEFAULT_UI_TEXTS, resolveUiTexts, uiTextOverrides } from "@/lib/ui-texts";
import type { SettingsInput } from "@/lib/validation";

export const SETTINGS_KEY = "admin:settings";

export type Settings = SettingsInput;

export const DEFAULT_SETTINGS: Settings = {
  page_title: "Nhớ về Trang",
  logo_url: "",
  hero_image_url: "",
  footer_text: `© ${new Date().getFullYear()} Nhớ về Trang`,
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
    footer_text: asString(Item.footer_text, ""),
    ui_texts: resolveUiTexts(Item.ui_texts),
  };
}

/** Saves the settings record. Input must already be validated. Other attributes are kept: an older
 *  record's `introduction` still shows on the children page (see lib/models/content.ts).
 *  Only customised UI texts are stored, so default wording can evolve in code. */
export async function saveSettings(settings: Settings): Promise<void> {
  await getDocClient().send(
    new UpdateCommand({
      TableName: getTableName(),
      Key: { pk: SETTINGS_KEY },
      UpdateExpression:
        "SET page_title = :title, logo_url = :logo, hero_image_url = :hero, footer_text = :footer, ui_texts = :texts, updated_at = :now",
      ExpressionAttributeValues: {
        ":title": settings.page_title,
        ":logo": settings.logo_url,
        ":hero": settings.hero_image_url,
        ":footer": settings.footer_text,
        ":texts": uiTextOverrides(settings.ui_texts),
        ":now": new Date().toISOString(),
      },
    }),
  );
}
