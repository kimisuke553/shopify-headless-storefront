import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FeaturesSection } from "@/components/feature/FeaturesSection";
import { HomeCatalogSections, HomeCatalogSkeleton } from "@/components/product/HomeCatalogSections";
import { HeroCarousel } from "@/components/product/HeroCarousel";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/category";
import { getRecommendedProducts } from "@/server/catalog";
import { getHomeFeatures } from "@/server/feature";
import styles from "./page.module.css";

/** トップに出す商品の最大件数（RANKING 5件＋ITEMS の残り） */
const HOME_PRODUCT_LIMIT = 8;

/** ヒーロー帯の商品を探す範囲。商品が増えても見つかるよう、一覧ページと同じ件数を取る */
const HERO_PRODUCT_LIMIT = 24;

/** S-01 トップ：ヒーロー帯・カテゴリ導線・FEATURES・RANKING・ITEMS・ABOUT */
export default function HomePage() {
  return (
    <div className={styles.page}>
      <Suspense fallback={<HeroCarousel products={null} />}>
        <Hero />
      </Suspense>

      <section aria-labelledby="category-heading">
        <h2 id="category-heading" className={styles.categoriesHeading}>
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

      {/* FEATURES は0件なら出さない。後から割り込んで画面がずれないよう、RANKING と同じ Suspense で同時に出す */}
      <Suspense fallback={<HomeCatalogSkeleton />}>
        <HomeFeatures />
        <HomeCatalog />
      </Suspense>

      <section id="about" aria-labelledby="about-heading" className={styles.about}>
        <h2 id="about-heading" className={styles.sectionTitle}>
          ABOUT
        </h2>
        <p className={styles.aboutText}>
          MONO &amp; CO. は「毎日に、ちょうどいい定番を」を掲げた、架空のセレクトショップです。
          このサイトはポートフォリオ用のデモで、商品はすべてテスト商品のため購入・決済はできません。
        </p>
      </section>
    </div>
  );
}

/** 商品を取得してヒーロー帯を描く部分。失敗してもサンプル画像で表示を続ける */
async function Hero() {
  await connection();
  const state = await getRecommendedProducts(HERO_PRODUCT_LIMIT);
  return <HeroCarousel products={state.status === "success" ? state.data : []} />;
}

/** 特集を取得して FEATURES を描く部分。0件のときも取得に失敗したときも、セクションごと出さない */
async function HomeFeatures() {
  await connection();
  const state = await getHomeFeatures();
  return <FeaturesSection features={state.status === "success" ? state.data : []} />;
}

/** 商品を取得して RANKING と ITEMS を描く部分（非同期の Server Component） */
async function HomeCatalog() {
  // ビルド時ではなく、リクエストが来たときに取得する（ビルドで Shopify を呼ばない）
  await connection();
  const state = await getRecommendedProducts(HOME_PRODUCT_LIMIT);
  return <HomeCatalogSections state={state} />;
}
