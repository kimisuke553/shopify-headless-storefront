import Image from "next/image";
import Link from "next/link";
import { resolveProductImage } from "@/domain/product-image";
import type { ProductSummary } from "@/domain/product";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden";
import styles from "./ProductCard.module.css";

interface ProductCardProps {
  readonly product: ProductSummary;
  /** ページの見出し構造に合わせて h2 / h3 を選ぶ */
  readonly headingLevel?: "h2" | "h3";
  /** ファーストビューに入る画像だけ true（LCP の改善） */
  readonly preloadImage?: boolean;
  /** ランキングの順位（1始まり）。渡したときだけ右上に丸バッジを出す */
  readonly rank?: number;
}

/** 一覧カード。props は ProductSummary（ドメイン型）だけ。画像 → 商品名 → 価格 の3段 */
export function ProductCard({
  product,
  headingLevel = "h2",
  preloadImage = false,
  rank,
}: ProductCardProps) {
  const Heading = headingLevel;
  // Shopify の画像を優先し、無いときだけ handle 対応のサンプル画像を使う
  const image = resolveProductImage(product);

  return (
    <Link href={`/products/${product.handle}`} className={styles.card}>
      <div className={styles.imageFrame}>
        {image ? (
          <Image
            src={image.url}
            alt={image.alt}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            preload={preloadImage}
            className={styles.image}
          />
        ) : (
          <span className={styles.noImage}>画像なし</span>
        )}
        {product.soldOut ? (
          <span className={styles.badge}>
            <Badge tone="inverse">SOLD OUT</Badge>
          </span>
        ) : null}
        {rank !== undefined ? (
          <span
            className={rank === 1 ? `${styles.rank} ${styles.rankFirst}` : styles.rank}
            aria-hidden="true"
          >
            {rank}
          </span>
        ) : null}
        {rank !== undefined ? <VisuallyHidden>ランキング{rank}位</VisuallyHidden> : null}
      </div>
      <Heading className={styles.title}>{product.title}</Heading>
      <p className={styles.priceRow}>
        <Price money={product.price} />
      </p>
    </Link>
  );
}
