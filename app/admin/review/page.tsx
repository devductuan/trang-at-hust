import type { Metadata } from "next";
import { LoginScreen } from "@/components/admin/LoginScreen";
import { ReviewList } from "@/components/admin/ReviewList";
import styles from "@/components/admin/admin.module.css";
import { isAdmin } from "@/lib/auth";
import { listContent, type Content } from "@/lib/models/content";
import { DEFAULT_UI_TEXTS, type UiTexts } from "@/lib/ui-texts";
import { getSettings } from "@/lib/models/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quản lý lời nhắn" };

export default async function ReviewPage() {
  if (!(await isAdmin())) return <LoginScreen />;

  let content: Content = { messages: [], categories: [] };
  let loadError = false;
  let texts: UiTexts = DEFAULT_UI_TEXTS;
  const [list, settings] = await Promise.allSettled([listContent(), getSettings()]);
  if (list.status === "fulfilled") content = list.value;
  else {
    console.error("[review] loading messages failed", list.reason);
    loadError = true;
  }
  if (settings.status === "fulfilled") texts = settings.value.ui_texts;

  return (
    <section className={styles.review} aria-labelledby="review-title">
      <div className={styles.reviewHead}>
        <h1 id="review-title" className={styles.title} tabIndex={-1}>
          Quản lý lời nhắn
        </h1>
        <p className="field-hint">Lời nhắn hiển thị trên bảng ngay khi được gửi. Bạn có thể sửa, chuyển sang danh mục khác hoặc xoá chúng tại đây.</p>
      </div>

      {loadError ? (
        <p className="notice notice-error" role="alert">
          Không thể tải danh sách lời nhắn từ DynamoDB. Vui lòng thử lại.
        </p>
      ) : (
        <ReviewList messages={content.messages} categories={content.categories} texts={texts} />
      )}
    </section>
  );
}
