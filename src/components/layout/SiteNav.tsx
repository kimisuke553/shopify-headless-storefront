import Link from "next/link";
import { CATEGORY_SLUGS } from "@/domain/category";
import styles from "./SiteNav.module.css";

/** PC 用のテキストナビ（ヘッダーの下段）。スマホでは MobileMenu が同じ行き先を出す */
const LINKS = [
  { href: "/", label: "HOME" },
  ...CATEGORY_SLUGS.map((slug) => ({
    href: `/products?category=${slug}`,
    label: slug.toUpperCase(),
  })),
  { href: "/features", label: "FEATURES" },
  { href: "/#about", label: "ABOUT" },
];

/** 表示名の日本語は読み上げ用に補う（TOPS → トップス など）は各ページの見出しが担う */
export function SiteNav() {
  return (
    <nav aria-label="メイン" className={styles.nav}>
      <ul role="list" className={styles.list}>
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={styles.link}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
