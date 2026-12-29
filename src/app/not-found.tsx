import type { Metadata } from "next";
import Link from "next/link";
import styles from "./status-page.module.css";

export const metadata: Metadata = {
  title: "ページが見つかりません",
};

/** E-01 404：存在しない URL・商品・カテゴリ */
export default function NotFound() {
  return (
    <div className={styles.status}>
      <p className={styles.code}>404</p>
      <h1 className={styles.title}>ページが見つかりません</h1>
      <p>お探しのページは、移動または削除された可能性があります。</p>
      <div className={styles.actions}>
        <Link href="/" className={styles.link}>
          トップへ戻る
        </Link>
        <Link href="/products" className={styles.link}>
          商品一覧を見る
        </Link>
      </div>
    </div>
  );
}
