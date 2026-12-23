import type { Metadata } from "next";
import Link from "next/link";
import { Markdown } from "@/components/Markdown";
import { loadSettings } from "@/lib/data";
import { fmt } from "@/lib/ui-texts";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await loadSettings();
  return { title: settings.page_title };
}

export default async function HomePage() {
  const { settings, error } = await loadSettings();
  const t = settings.ui_texts;
  const hasHero = Boolean(settings.hero_image_url);

  return (
    <main id="main" className={styles.main}>
      <div className={`container ${styles.grid} ${hasHero ? styles.withHero : ""}`}>
        {hasHero && (
          <figure className={`${styles.heroWrap} fade-in`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={settings.hero_image_url}
              alt={fmt(t.home_hero_alt, { title: settings.page_title })}
              className={styles.hero}
              referrerPolicy="no-referrer"
              fetchPriority="high"
            />
          </figure>
        )}

        <section className={`${styles.intro} fade-in`}>
          <h1 className={styles.title}>{settings.page_title}</h1>
          <span className="gold-rule" aria-hidden="true" />

          {error ? (
            <p className="notice" role="status">
              {t.home_unavailable}
            </p>
          ) : settings.introduction ? (
            <Markdown className={styles.introText}>{settings.introduction}</Markdown>
          ) : null}

          <p className={styles.cta}>
            <Link href="/messages" className="btn btn-secondary">
              {t.home_cta}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
