import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { FeatureGrid, FeatureGridSkeleton } from "@/components/feature/FeatureGrid";
import { Breadcrumb } from "@/components/layout/Breadcrumb";
import { getFeatures } from "@/server/feature";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "特集一覧",
  description: "MONO & CO. の特集の一覧です。",
};

/**
 * 特集一覧。loading.tsx は置かず、ページの中の Suspense で待つ
 * （loading.tsx は /features/[handle] にも効き、無い特集が 404 ではなく 200 で返ってしまうため）。
 */
export default function FeaturesPage() {
  return (
    <div>
      <Breadcrumb parents={[{ href: "/", label: "HOME" }]} current="FEATURES" />
      <h1 className={styles.title}>FEATURES</h1>
      <Suspense fallback={<FeatureGridSkeleton />}>
        <FeatureList />
      </Suspense>
    </div>
  );
}

async function FeatureList() {
  // ビルド時ではなく、リクエストが来たときに取得する（ビルドで Shopify を呼ばない）
  await connection();
  const features = await getFeatures();

  if (features.length === 0) {
    return (
      <div className={styles.empty}>
        <p>ただいま公開中の特集はありません</p>
        <Link href="/products" className={styles.emptyLink}>
          すべての商品を見る
        </Link>
      </div>
    );
  }
  return <FeatureGrid features={features} headingLevel="h2" preloadFirstImage />;
}
