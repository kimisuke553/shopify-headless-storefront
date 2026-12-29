import Link from "next/link";
import { CartButton } from "./CartButton";
import styles from "./Header.module.css";
import { SiteNav } from "./SiteNav";

/** ロゴ・ナビ・カートボタン（Header 自体は Server Component。CartButton だけがクライアント） */
export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          MONO &amp; CO.
        </Link>
        <SiteNav />
        {/* スマホではナビが2行目に回り、カートボタンはロゴと同じ1行目の右端に来る（SiteNav.module.css の order） */}
        <div className={styles.actions}>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
