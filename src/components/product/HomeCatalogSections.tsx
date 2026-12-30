import type { ProductSummary } from "@/domain/product";
import type { FetchState } from "@/domain/result";
import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./HomeCatalogSections.module.css";
import { ProductGrid } from "./ProductGrid";
import { RankingGrid } from "./RankingGrid";

/** RANKING に出す件数 */
const RANKING_LIMIT = 5;

interface HomeCatalogSectionsProps {
  readonly state: FetchState<readonly ProductSummary[]>;
}

/**
 * トップの RANKING（上位5件）と ITEMS（全件）を、取得結果の status ごとに出し分ける。
 * 取得はページ側（app/page.tsx）が行い、このコンポーネントは結果を描くだけ。
 */
export function HomeCatalogSections({ state }: HomeCatalogSectionsProps) {
  switch (state.status) {
    case "loading":
      return <HomeCatalogSkeleton />;
    case "error":
      // 失敗しても、ヒーローやカテゴリなど他の部分は表示されたまま
      return (
        <p className={styles.message} role="status">
          商品を表示できませんでした。{state.error.userMessage}
        </p>
      );
    case "success":
      return (
        <>
          {state.data.length > 0 ? (
            <section aria-labelledby="ranking-heading">
              <h2 id="ranking-heading" className={styles.sectionTitle}>
                RANKING
              </h2>
              <RankingGrid products={state.data.slice(0, RANKING_LIMIT)} />
            </section>
          ) : null}

          <section aria-labelledby="items-heading">
            <h2 id="items-heading" className={styles.sectionTitle}>
              ITEMS
            </h2>
            {state.data.length === 0 ? (
              <p className={styles.message}>表示できる商品がありません。</p>
            ) : (
              <ProductGrid products={state.data} headingLevel="h3" />
            )}
          </section>
        </>
      );
  }
}

/** 取得を待つ間のスケルトン（RANKING と ITEMS の形を先に見せる） */
export function HomeCatalogSkeleton() {
  return (
    <>
      <div>
        <Skeleton height="1.75rem" width="160px" />
        <div className={styles.skeletonRow}>
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className={styles.skeletonCard}>
              <Skeleton aspectRatio="4 / 5" />
              <Skeleton height="1rem" width="80%" />
              <Skeleton height="1rem" width="40%" />
            </div>
          ))}
        </div>
      </div>
      <div>
        <Skeleton height="1.75rem" width="120px" />
        <div className={styles.skeletonGrid}>
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className={styles.skeletonCard}>
              <Skeleton aspectRatio="4 / 5" />
              <Skeleton height="1rem" width="80%" />
              <Skeleton height="1rem" width="40%" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
