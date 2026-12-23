"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./site.module.css";

export function NavLinks({ homeLabel, messagesLabel, ariaLabel }: { homeLabel: string; messagesLabel: string; ariaLabel?: string }) {
  const pathname = usePathname();
  const links = [
    { href: "/", label: homeLabel },
    { href: "/messages", label: messagesLabel },
  ];
  return (
    <nav aria-label={ariaLabel ?? messagesLabel} className={styles.nav}>
      <ul>
        {links.map(({ href, label }) => {
          const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link href={href} className={styles.navLink} aria-current={current ? "page" : undefined}>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
