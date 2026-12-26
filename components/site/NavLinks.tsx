"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import styles from "./site.module.css";

export interface NavLink {
  href: string;
  label: string;
}

export function NavLinks({ links, ariaLabel }: { links: NavLink[]; ariaLabel: string }) {
  const pathname = usePathname();
  const listRef = useRef<HTMLUListElement>(null);

  // On phones the row scrolls sideways when it overflows: bring the current page's link into view.
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]')?.parentElement;
    if (list && current) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav aria-label={ariaLabel} className={styles.nav}>
      <ul ref={listRef}>
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} className={styles.navLink} aria-current={pathname === href ? "page" : undefined}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
