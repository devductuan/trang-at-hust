import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { LoginScreen } from "@/components/admin/LoginScreen";
import styles from "@/components/admin/admin.module.css";
import { isAdmin } from "@/lib/auth";
import { listContent, type Content } from "@/lib/models/content";
import { getSettings } from "@/lib/models/settings";
import { DEFAULT_UI_TEXTS } from "@/lib/ui-texts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Danh mục" };

export default async function CategoriesPage() {
  if (!(await isAdmin())) return <LoginScreen />;

  let content: Content | null = null;
  try {
    content = await listContent();
  } catch (err) {
    console.error("[categories] loading categories failed", err);
  }

  // Only for the image field's wording, so a failure isn't fatal.
  const texts = await getSettings().then((s) => s.ui_texts, () => DEFAULT_UI_TEXTS);

  return (
    <section className={styles.review} aria-labelledby="categories-title">
      <div className={styles.reviewHead}>
        <h1 id="categories-title" className={styles.title} tabIndex={-1}>
          Danh mục
        </h1>
        <p className="field-hint">
          Mỗi danh mục có một trang riêng và một liên kết trên thanh menu, nơi khách có thể gửi lời nhắn hoặc ảnh.
        </p>
      </div>
      {content ? (
        <CategoryManager
          texts={texts}
          categories={content.categories.map((c) => ({
            ...c,
            count: content.messages.filter((m) => m.category === c.id).length,
          }))}
        />
      ) : (
        <p className="notice notice-error" role="alert">
          Không thể tải danh mục từ DynamoDB. Vui lòng thử lại.
        </p>
      )}
    </section>
  );
}
