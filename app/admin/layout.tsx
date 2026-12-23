import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/AdminNav";
import styles from "@/components/admin/admin.module.css";
import { isAdmin } from "@/lib/auth";
import { listMessages } from "@/lib/models/messages";
import { DEFAULT_SETTINGS, getSettings } from "@/lib/models/settings";
import { logout } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { template: "%s · Quản trị", default: "Quản trị" },
  robots: { index: false, follow: false },
};

/**
 * Admin shell: top bar + navigation between the admin subpages. Signed-out visitors only get
 * the page's own login form. Each page and server action checks the session itself too.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!(await isAdmin())) {
    return <main className={styles.shell}>{children}</main>;
  }

  const [title, pending] = await Promise.all([
    getSettings().then((s) => s.page_title, () => DEFAULT_SETTINGS.page_title),
    listMessages("draft").then((m) => m.length, () => null),
  ]);

  return (
    <main className={styles.shell}>
      <div className="container">
        <div className={styles.bar}>
          <Link href="/" className={styles.brand}>
            ← {title}
          </Link>
          <form action={logout}>
            <button type="submit" className="btn btn-secondary">
              Đăng xuất
            </button>
          </form>
        </div>
        <AdminNav pendingCount={pending} />
        {children}
      </div>
    </main>
  );
}
