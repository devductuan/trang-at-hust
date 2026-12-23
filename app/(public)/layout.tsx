import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { loadSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const { settings } = await loadSettings();
  return (
    <>
      <a href="#main" className="visually-hidden">
        {settings.ui_texts.skip_link}
      </a>
      <SiteHeader
        title={settings.page_title}
        logoUrl={settings.logo_url || undefined}
        homeLabel={settings.ui_texts.nav_home}
        messagesLabel={settings.ui_texts.nav_messages}
      />
      {children}
      <SiteFooter text={settings.footer_text} />
    </>
  );
}
