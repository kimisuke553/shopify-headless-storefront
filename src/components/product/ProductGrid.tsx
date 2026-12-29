import type { ProductSummary } from "@/domain/product";
import { ProductCard } from "./ProductCard";
import styles from "./ProductGrid.module.css";

interface ProductGridProps {
  readonly products: readonly ProductSummary[];
  readonly headingLevel?: "h2" | "h3";
}

/** 2列（スマホ）／4列（タブレット以上）で並べる */
export function ProductGrid({ products, headingLevel = "h2" }: ProductGridProps) {
  return (
    <ul role="list" className={styles.grid}>
      {products.map((product, index) => (
        <li key={product.handle}>
          <ProductCard product={product} headingLevel={headingLevel} preloadImage={index < 2} />
        </li>
      ))}
    </ul>
  );
}
