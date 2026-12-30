import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FeatureLabel } from "@/components/feature/FeatureLabel";
import { Breadcrumb } from "@/components/layout/Breadcrumb";
import { ProductDescription } from "@/components/product/ProductDescription";
import { ProductGrid } from "@/components/product/ProductGrid";
import type { Feature } from "@/domain/feature";
import { getFeature } from "@/server/feature";
import styles from "./page.module.css";

interface FeaturePageProps {
  /** Next.js 15 以降、params は Promise で渡される */
  readonly params: Promise<{ handle: string }>;
}

/**
 * URL の handle から特集を取る。特集ではない・存在しないなら 404。
 * 日本語の handle は「%E9%9B%91…」の形で届くので、Shopify に聞く前に元の文字へ戻す。
 */
async function loadFeature(params: FeaturePageProps["params"]): Promise<Feature> {
  const { handle } = await params;
  let decoded: string;
  try {
    decoded = decodeURIComponent(handle);
  } catch {
    notFound(); // 「%」の並びが壊れた URL
  }
  return (await getFeature(decoded)) ?? notFound();
}

export async function generateMetadata({ params }: FeaturePageProps): Promise<Metadata> {
  const feature = await loadFeature(params);
  const description = feature.description || `MONO & CO. の特集「${feature.title}」です。`;
  const image = feature.image;
  return {
    title: feature.title,
    description,
    openGraph: {
      title: feature.title,
      description,
      images: image ? [{ url: image.url, alt: image.alt }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: feature.title,
      description,
      images: image ? [image.url] : [],
    },
  };
}

/** 特集の詳細：パンくず → 画像 → タイトルと説明 → 商品 → 一覧へ戻る */
export default async function FeaturePage({ params }: FeaturePageProps) {
  const feature = await loadFeature(params);

  return (
    <div>
      <Breadcrumb
        parents={[
          { href: "/", label: "HOME" },
          { href: "/features", label: "FEATURES" },
        ]}
        current={feature.title}
      />

      {feature.image ? (
        <div className={styles.hero}>
          <Image
            src={feature.image.url}
            alt={feature.image.alt}
            fill
            sizes="(min-width: 1120px) 1072px, 100vw"
            preload
            className={styles.heroImage}
          />
        </div>
      ) : null}

      <div className={styles.intro}>
        <FeatureLabel />
        <h1 className={styles.title}>{feature.title}</h1>
        {feature.description ? <ProductDescription html={feature.descriptionHtml} /> : null}
      </div>

      <section aria-labelledby="feature-items-heading">
        <h2 id="feature-items-heading" className={styles.itemsHeading}>
          ITEMS
        </h2>
        {feature.products.length === 0 ? (
          <p className={styles.empty}>この特集の商品は、ただいま準備中です。</p>
        ) : (
          <ProductGrid products={feature.products} headingLevel="h3" />
        )}
      </section>

      <Link href="/features" className={styles.back}>
        <span aria-hidden="true">←</span> 特集一覧へ戻る
      </Link>
    </div>
  );
}
