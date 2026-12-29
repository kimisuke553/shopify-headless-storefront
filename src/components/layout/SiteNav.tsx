import Link from "next/link";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/category";
import styles from "./SiteNav.module.css";

/** 商品一覧とカテゴリへのナビ。どこにいるかの表示は一覧ページの CategoryFilter が担う */
export function SiteNav() {
  return (
    <nav aria-label="メイン" className={styles.nav}>
      <ul role="list" className={styles.list}>
        <li>
          <Link href="/products" className={styles.link}>
            すべての商品
          </Link>
        </li>
        {CATEGORY_SLUGS.map((slug) => (
          <li key={slug}>
            <Link href={`/products?category=${slug}`} className={styles.link}>
              {CATEGORY_LABELS[slug]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
