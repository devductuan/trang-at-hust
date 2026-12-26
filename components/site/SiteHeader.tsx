import Link from "next/link";
import { NavLinks, type NavLink } from "./NavLinks";
import styles from "./site.module.css";

export function SiteHeader({ title, logoUrl, links }: { title: string; logoUrl?: string; links: NavLink[] }) {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.headerInner}`}>
        <Link href="/" className={styles.brand}>
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className={styles.logo} width={36} height={36} referrerPolicy="no-referrer" />
          ) : null}
          <span className={styles.brandText}>{title}</span>
        </Link>
        <NavLinks links={links} ariaLabel={title} />
      </div>
    </header>
  );
}
