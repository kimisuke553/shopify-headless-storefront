import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  RecommendedProducts,
  RecommendedProductsSkeleton,
} from "@/components/product/RecommendedProducts";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/category";
import { getRecommendedProducts } from "@/server/catalog";
import styles from "./page.module.css";

const RECOMMENDED_LIMIT = 4;

/** S-01 トップ：ヒーロー・カテゴリ導線・おすすめ商品 */
export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <h1 id="hero-heading" className={styles.heroTitle}>
          MONO &amp; CO.
        </h1>
        <p className={styles.heroLead}>
          毎日に、ちょうどいい定番を。
          <br />
          ユニセックスで長く使える服と雑貨のお店です。
        </p>
        <Link href="/products" className={styles.heroLink}>
          商品を見る
        </Link>
      </section>

      <section aria-labelledby="category-heading">
        <h2 id="category-heading" className={styles.sectionTitle}>
          カテゴリから探す
        </h2>
        <ul role="list" className={styles.categories}>
          {CATEGORY_SLUGS.map((slug) => (
            <li key={slug}>
              <Link href={`/products?category=${slug}`} className={styles.categoryLink}>
                {CATEGORY_LABELS[slug]}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="recommended-heading">
        <h2 id="recommended-heading" className={styles.sectionTitle}>
          おすすめ商品
        </h2>
        {/* おすすめの取得を待つ間も、上のヒーローとカテゴリは先に表示される */}
        <Suspense fallback={<RecommendedProductsSkeleton />}>
          <RecommendedSection />
        </Suspense>
      </section>
    </div>
  );
}

/** おすすめを取得して描く部分（非同期の Server Component） */
async function RecommendedSection() {
  // ビルド時ではなく、リクエストが来たときに取得する（ビルドで Shopify を呼ばない）
  await connection();
  const state = await getRecommendedProducts(RECOMMENDED_LIMIT);
  return <RecommendedProducts state={state} />;
}
