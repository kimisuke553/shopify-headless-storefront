import type { ProductSummary } from "@/domain/product";
import { ProductCard } from "./ProductCard";
import styles from "./RankingGrid.module.css";

interface RankingGridProps {
  readonly products: readonly ProductSummary[];
}

/** トップの RANKING。PC は5枚横並び、スマホは横スワイプ。1位だけイエローの丸バッジ */
export function RankingGrid({ products }: RankingGridProps) {
  return (
    <ul role="list" className={styles.grid}>
      {products.map((product, index) => (
        <li key={product.handle}>
          <ProductCard
            product={product}
            headingLevel="h3"
            rank={index + 1}
            preloadImage={index < 2}
          />
        </li>
      ))}
    </ul>
  );
}
