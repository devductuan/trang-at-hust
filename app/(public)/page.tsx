import type { Metadata } from "next";
import { CategoryView } from "@/components/messages/CategoryView";
import { HOME_CATEGORY } from "@/lib/categories";
import { loadContent, loadSettings } from "@/lib/data";
import { fmt } from "@/lib/ui-texts";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await loadSettings();
  return { title: settings.page_title };
}

export default async function HomePage() {
  const [{ settings }, { categories }] = await Promise.all([loadSettings(), loadContent()]);
  const { page_title: title, hero_image_url: src } = settings;
  return (
    <CategoryView
      category={categories.find((c) => c.id === HOME_CATEGORY)!}
      title={title}
      hero={src ? { src, alt: fmt(settings.ui_texts.home_hero_alt, { title }) } : undefined}
    />
  );
}
