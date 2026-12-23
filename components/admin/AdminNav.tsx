"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./admin.module.css";

const LINKS = [
  { href: "/admin/settings", label: "Cài đặt trang" },
  { href: "/admin/review", label: "Duyệt lời nhắn" },
] as const;

export function AdminNav({ pendingCount }: { pendingCount: number | null }) {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Quản trị">
      {LINKS.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link key={l.href} href={l.href} className={styles.navLink} aria-current={active ? "page" : undefined}>
            {l.label}
            {l.href === "/admin/review" && pendingCount ? (
              <span className={styles.badge} aria-label={`${pendingCount} đang chờ duyệt`}>
                {pendingCount}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
