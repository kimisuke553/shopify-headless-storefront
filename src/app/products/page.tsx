import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryFilter } from "@/components/product/CategoryFilter";
import { ProductGrid } from "@/components/product/ProductGrid";
import { CATEGORY_LABELS, isCategorySlug, type CategorySlug } from "@/domain/category";
import { getProducts, getProductsByCategory } from "@/server/catalog";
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
  // メタデータの段階でも 404 扱いにする（タブのタイトルが商品名や「商品一覧」のまま残らないように）
  if (category === "invalid") notFound();
  const label = category === null ? null : CATEGORY_LABELS[category];
  return {
    title: label ?? "商品一覧",
    description: label
      ? `MONO & CO. の${label}の一覧です。`
      : "MONO & CO. のすべての商品の一覧です。",
  };
}

/** S-02 商品一覧（カテゴリ絞り込みは URL の ?category=） */
export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const category = parseCategory((await searchParams).category);
  if (category === "invalid") notFound();

  const products = category === null ? await getProducts() : await getProductsByCategory(category);
  // コレクションが Shopify に無い＝存在しないカテゴリとして 404
  if (products === null) notFound();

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
