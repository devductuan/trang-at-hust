import { hasIntro, PHOTOS_CATEGORY, type Category } from "@/lib/categories";
import { resolveCategoryTexts } from "@/lib/category-texts";
import { loadContent, loadSettings } from "@/lib/data";
import { galleryItems } from "@/lib/gallery";
import { CategoryFeed } from "./CategoryFeed";

/** Loads and shows one category's messages or photos. */
export async function CategorySection({ category }: { category: Category }) {
  const [{ messages, categories, error }, { settings }] = await Promise.all([loadContent(), loadSettings()]);
  const isGallery = category.kind === "gallery";
  return (
    <CategoryFeed
      key={category.id}
      category={{ id: category.id, kind: category.kind }}
      headingLevel={hasIntro(category.id) ? "h2" : "h1"}
      categoryTexts={resolveCategoryTexts(category)}
      messages={isGallery ? [] : messages.filter((m) => m.category === category.id)}
      photos={isGallery ? galleryItems(messages, category.id) : []}
      photosName={categories.find((c) => c.id === PHOTOS_CATEGORY)!.name}
      loadError={error}
      texts={settings.ui_texts}
    />
  );
}
