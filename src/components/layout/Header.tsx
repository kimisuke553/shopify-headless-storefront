import Link from "next/link";
import styles from "./Header.module.css";
import { SiteNav } from "./SiteNav";

/** ロゴ・ナビ（Server Component。カートのボタンは Step 7 で追加する） */
export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          MONO &amp; CO.
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
