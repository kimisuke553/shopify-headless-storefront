import type { Metadata } from "next";
import Link from "next/link";
import { CategoryFilter } from "@/components/product/CategoryFilter";
import { ProductGrid } from "@/components/product/ProductGrid";
import { CATEGORY_LABELS, isCategorySlug, type CategorySlug } from "@/domain/category";
import { getProducts, getProductsByCategory } from "@/server/catalog";
import NotFound, { metadata as notFoundMetadata } from "../not-found";
import styles from "./page.module.css";

interface ProductsPageProps {
  /** Next.js 15 以降、searchParams は Promise で渡される */
  readonly searchParams: Promise<{ category?: string | string[] }>;
}

/** ?category= の値を読む。無ければ null（すべて）、知らない値なら "invalid" */
function parseCategory(value: string | string[] | undefined): CategorySlug | null | "invalid" {
  if (value === undefined) return null;
  if (typeof value !== "string") return "invalid"; // ?category=a&category=b のような指定
  return isCategorySlug(value) ? value : "invalid";
}

export async function generateMetadata({ searchParams }: ProductsPageProps): Promise<Metadata> {
  const category = parseCategory((await searchParams).category);
  // タブのタイトルも 404 の画面に合わせる
  if (category === "invalid") return notFoundMetadata;
  const label = category === null ? null : CATEGORY_LABELS[category];
  return {
    title: label ?? "商品一覧",
    description: label
      ? `MONO & CO. の${label}の一覧です。`
      : "MONO & CO. のすべての商品の一覧です。",
  };
}

/**
 * 存在しないカテゴリの 404。notFound() は使わず、404 の画面をページの中身として描く。
 * notFound() の表示は URL のパスが変わるまで解除されないので、?category= だけが変わる移動
 * （404 の「商品一覧を見る」・ヘッダーのナビ・ブラウザの「戻る」）で 404 が残ってしまうため。
 */
function CategoryNotFound() {
  return (
    <>
      {/* notFound() が付けてくれる noindex を自分で付ける（React が head に移す） */}
      <meta name="robots" content="noindex" />
      <NotFound />
    </>
  );
}

/** S-02 商品一覧（カテゴリ絞り込みは URL の ?category=） */
export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const category = parseCategory((await searchParams).category);
  if (category === "invalid") return <CategoryNotFound />;

  const products = category === null ? await getProducts() : await getProductsByCategory(category);
  // コレクションが Shopify に無い＝存在しないカテゴリとして 404
  if (products === null) return <CategoryNotFound />;

  return (
    <div>
      <h1 className={styles.title}>{category === null ? "商品一覧" : CATEGORY_LABELS[category]}</h1>
      <CategoryFilter current={category} />
      {products.length === 0 ? (
        <div className={styles.empty}>
          <p>このカテゴリの商品はありません</p>
          <Link href="/products">すべての商品を見る</Link>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  );
}
