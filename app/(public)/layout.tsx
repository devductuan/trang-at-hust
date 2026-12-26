import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { categoryPath, HOME_CATEGORY } from "@/lib/categories";
import { loadContent, loadSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [{ settings }, { categories }] = await Promise.all([loadSettings(), loadContent()]);
  // The title links to the homepage category.
  const links = categories
    .filter((c) => c.id !== HOME_CATEGORY)
    .map((c) => ({ href: categoryPath(c.id), label: c.name }));
  return (
    <>
      <a href="#main" className="visually-hidden">
        {settings.ui_texts.skip_link}
      </a>
      <SiteHeader
        title={settings.page_title}
        logoUrl={settings.logo_url || undefined}
        links={links}
      />
      {children}
      <SiteFooter text={settings.footer_text} />
    </>
  );
}
