import { Markdown } from "@/components/Markdown";
import type { Category } from "@/lib/categories";
import { resolveCategoryTexts } from "@/lib/category-texts";
import { loadContent } from "@/lib/data";
import { CategorySection } from "./CategorySection";
import styles from "./intro.module.css";

/**
 * A category's whole page: title, introduction and a button that scrolls down to the
 * messages or photos below, with a picture beside them.
 */
export async function CategoryView({
  category,
  title,
  hero,
}: {
  category: Category;
  title: string;
  hero?: { src: string; alt: string };
}) {
  const { error } = await loadContent();
  return (
    <main id="main" className={styles.main}>
      <div className={`container ${styles.grid} ${hero ? styles.withHero : ""}`}>
        {hero && (
          <figure className={`${styles.heroWrap} fade-in`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={hero.src} alt={hero.alt} className={styles.hero} referrerPolicy="no-referrer" fetchPriority="high" />
          </figure>
        )}

        <section className={`${styles.intro} fade-in`}>
          <h1 className={styles.title}>{title}</h1>
          <span className="gold-rule" aria-hidden="true" />
          {/* On a failed load the admin's own text is unknown, so don't show the default instead. */}
          {category.introduction && !error ? (
            <Markdown className={styles.introText}>{category.introduction}</Markdown>
          ) : null}
          <p className={styles.cta}>
            <a href="#board" className="btn btn-secondary">
              {resolveCategoryTexts(category).intro_cta}
            </a>
          </p>
        </section>
      </div>
      <section id="board" className={`container ${styles.board}`}>
        <CategorySection category={category} />
      </section>
    </main>
  );
}
