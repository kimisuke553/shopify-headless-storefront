import Image from "next/image";
import Link from "next/link";
import { CartButton } from "./CartButton";
import styles from "./Header.module.css";
import { MobileMenu } from "./MobileMenu";
import { SiteNav } from "./SiteNav";

/** ロゴ・ナビ・カートボタン（Header 自体は Server Component。CartButton と MobileMenu だけがクライアント） */
export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <div className={styles.left}>
          <MobileMenu />
        </div>
        <Link href="/" className={styles.logo} aria-label="MONO & CO. トップページへ">
          <Image
            src="/logo.svg"
            alt="MONO & CO."
            width={280}
            height={56}
            unoptimized
            preload
            className={styles.logoImage}
          />
        </Link>
        <div className={styles.actions}>
          <CartButton />
        </div>
      </div>
      <SiteNav />
    </header>
  );
}
