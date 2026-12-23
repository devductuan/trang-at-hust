import type { Metadata } from "next";
import { MessageBoard } from "@/components/messages/MessageBoard";
import { loadMessages, loadSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await loadSettings();
  return { title: `${settings.ui_texts.messages_heading} · ${settings.page_title}` };
}

export default async function MessagesPage() {
  const [{ messages, error }, { settings }] = await Promise.all([loadMessages(), loadSettings()]);
  return (
    <main id="main" className="page-main">
      <div className="container">
        <MessageBoard initialMessages={messages} loadError={error} texts={settings.ui_texts} />
      </div>
    </main>
  );
}
