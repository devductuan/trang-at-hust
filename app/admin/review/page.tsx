import type { Metadata } from "next";
import Link from "next/link";
import { LoginScreen } from "@/components/admin/LoginScreen";
import { ReviewList } from "@/components/admin/ReviewList";
import styles from "@/components/admin/admin.module.css";
import { isAdmin } from "@/lib/auth";
import { listMessages, type Message, type MessageStatus } from "@/lib/models/messages";
import { DEFAULT_UI_TEXTS, type UiTexts } from "@/lib/ui-texts";
import { getSettings } from "@/lib/models/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Duyệt lời nhắn" };

const TABS: { status: MessageStatus; label: string; href: string }[] = [
  { status: "draft", label: "Chờ duyệt", href: "/admin/review" },
  { status: "published", label: "Đã đăng", href: "/admin/review?tab=published" },
];

export default async function ReviewPage({ searchParams }: PageProps<"/admin/review">) {
  if (!(await isAdmin())) return <LoginScreen />;

  const tab: MessageStatus = (await searchParams).tab === "published" ? "published" : "draft";
  let messages: Message[] = [];
  let loadError = false;
  let texts: UiTexts = DEFAULT_UI_TEXTS;
  const [list, settings] = await Promise.allSettled([listMessages(tab), getSettings()]);
  if (list.status === "fulfilled") messages = list.value;
  else {
    console.error("[review] loading messages failed", list.reason);
    loadError = true;
  }
  if (settings.status === "fulfilled") texts = settings.value.ui_texts;

  return (
    <section className={styles.review} aria-labelledby="review-title">
      <div className={styles.reviewHead}>
        <h1 id="review-title" className={styles.title}>
          Duyệt lời nhắn
        </h1>
        <p className="field-hint">
          Lời nhắn mới được lưu ở trạng thái nháp và chỉ hiển thị trên bảng sau khi bạn duyệt.
        </p>
      </div>

      <nav className={styles.tabs} aria-label="Trạng thái">
        {TABS.map((t) => (
          <Link key={t.status} href={t.href} className={styles.tab} aria-current={t.status === tab ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {loadError ? (
        <p className="notice notice-error" role="alert">
          Không thể tải danh sách lời nhắn từ DynamoDB. Vui lòng thử lại.
        </p>
      ) : (
        <ReviewList key={tab} messages={messages} tab={tab} texts={texts} />
      )}
    </section>
  );
}
