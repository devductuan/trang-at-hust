import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/admin/LoginForm";
import { SettingsForm } from "@/components/admin/SettingsForm";
import styles from "@/components/admin/admin.module.css";
import { isAdmin } from "@/lib/auth";
import { DEFAULT_SETTINGS, getSettings, type Settings } from "@/lib/models/settings";
import { logout } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Quản trị",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <main className={styles.shell}>
        <div className={`container ${styles.loginWrap}`}>
          <LoginForm />
        </div>
      </main>
    );
  }

  let settings: Settings = DEFAULT_SETTINGS;
  let loadError = false;
  try {
    settings = await getSettings();
  } catch (err) {
    console.error("[admin] loading settings failed", err);
    loadError = true;
  }

  return (
    <main className={styles.shell}>
      <div className="container">
        <div className={styles.bar}>
          <Link href="/" className={styles.brand}>
            ← {settings.page_title}
          </Link>
          <form action={logout}>
            <button type="submit" className="btn btn-secondary">
              Đăng xuất
            </button>
          </form>
        </div>
        {loadError && (
          <p className="notice notice-error" role="alert" style={{ maxWidth: "40rem", margin: "0 auto 1rem" }}>
            Không thể tải cài đặt hiện tại từ DynamoDB. Bên dưới đang hiển thị giá trị mặc định.
          </p>
        )}
        <SettingsForm settings={settings} />
      </div>
    </main>
  );
}
