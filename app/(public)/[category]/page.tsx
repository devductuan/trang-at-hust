import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategorySection } from "@/components/messages/CategorySection";
import { CategoryView } from "@/components/messages/CategoryView";
import { hasIntro, HOME_CATEGORY, RESERVED_IDS } from "@/lib/categories";
import { loadContent, loadSettings } from "@/lib/data";
import { fmt } from "@/lib/ui-texts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ category: string }> };

/** The category at this address, if any. The homepage category has no page of its own. */
async function findCategory({ params }: Props) {
  const { category: id } = await params;
  const { categories, error } = await loadContent();
  const category = id === HOME_CATEGORY ? undefined : categories.find((c) => c.id === id);
  // While the data store is down, an unknown address may still be a category the admin created.
  return { category, maybeCategory: error && !RESERVED_IDS.has(id) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [{ category }, { settings }] = await Promise.all([findCategory(props), loadSettings()]);
  return { title: category ? `${category.name} · ${settings.page_title}` : settings.page_title };
}

export default async function CategoryPage(props: Props) {
  const { category, maybeCategory } = await findCategory(props);
  if (!category && !maybeCategory) notFound();
  const { settings } = await loadSettings();
  if (category && hasIntro(category.id)) {
    const title = category.name;
    const src = category.image_url || settings.hero_image_url || "/hero.svg";
    return (
      <CategoryView category={category} title={title} hero={{ src, alt: fmt(settings.ui_texts.home_hero_alt, { title }) }} />
    );
  }
  return (
    <main id="main" className="page-main">
      <div className="container">
        {category ? (
          <CategorySection category={category} />
        ) : (
          <p className="notice" role="status">
            {settings.ui_texts.messages_unavailable}
          </p>
        )}
      </div>
    </main>
  );
}
