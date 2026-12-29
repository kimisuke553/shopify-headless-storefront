import type { ProductSummary } from "@/domain/product";
import type { FetchState } from "@/domain/result";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProductGrid } from "./ProductGrid";
import styles from "./RecommendedProducts.module.css";

interface RecommendedProductsProps {
  readonly state: FetchState<readonly ProductSummary[]>;
}

/**
 * トップのおすすめ商品。FetchState の status ごとに出し分ける。
 * 取得はページ側（app/page.tsx）が行い、このコンポーネントは結果を描くだけ。
 */
export function RecommendedProducts({ state }: RecommendedProductsProps) {
  switch (state.status) {
    case "loading":
      return <RecommendedProductsSkeleton />;
    case "error":
      // 失敗しても、ヒーローやカテゴリなど他の部分は表示されたまま
      return (
        <p className={styles.message} role="status">
          おすすめ商品を表示できませんでした。{state.error.userMessage}
        </p>
      );
    case "success":
      // 0件（Headless チャネル未公開など）のときは、おすすめ自体を出さない
      return state.data.length === 0 ? null : (
        <ProductGrid products={state.data} headingLevel="h3" />
      );
  }
}

export function RecommendedProductsSkeleton() {
  return (
    <div className={styles.skeletonGrid}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={styles.skeletonCard}>
          <Skeleton aspectRatio="4 / 5" />
          <Skeleton height="1rem" width="80%" />
          <Skeleton height="1rem" width="40%" />
        </div>
      ))}
    </div>
  );
}
