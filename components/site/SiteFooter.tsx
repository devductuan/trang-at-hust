import styles from "./site.module.css";

export function SiteFooter({ text }: { text: string }) {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <span className={styles.footerRule} aria-hidden="true" />
        {text ? <p className={styles.footerText}>{text}</p> : null}
      </div>
    </footer>
  );
}
