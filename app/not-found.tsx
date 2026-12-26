import Link from "next/link";
import { connection } from "next/server";
import { loadSettings } from "@/lib/data";

export default async function NotFound() {
  await connection(); // not prerendered, so edited texts show up here too
  const t = (await loadSettings()).settings.ui_texts;
  return (
    <main className="page-main">
      <div className="container" style={{ textAlign: "center", maxWidth: "32rem" }}>
        <p className="eyebrow">{t.notfound_eyebrow}</p>
        <h1>{t.notfound_title}</h1>
        <span className="gold-rule" aria-hidden="true" style={{ marginInline: "auto" }} />
        <p style={{ color: "var(--ink-muted)" }}>{t.notfound_body}</p>
        <Link href="/" className="btn btn-secondary">
          {t.notfound_cta}
        </Link>
      </div>
    </main>
  );
}
