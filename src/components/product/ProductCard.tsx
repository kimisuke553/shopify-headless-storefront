import Image from "next/image";
import Link from "next/link";
import type { ProductSummary } from "@/domain/product";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";
import styles from "./ProductCard.module.css";

interface ProductCardProps {
  readonly product: ProductSummary;
  /** ページの見出し構造に合わせて h2 / h3 を選ぶ */
  readonly headingLevel?: "h2" | "h3";
  /** ファーストビューに入る画像だけ true（LCP の改善） */
  readonly preloadImage?: boolean;
}

/** 一覧カード。props は ProductSummary（ドメイン型）だけ。カード全体が詳細へのリンク */
export function ProductCard({
  product,
  headingLevel = "h2",
  preloadImage = false,
}: ProductCardProps) {
  const Heading = headingLevel;
  return (
    <Link href={`/products/${product.handle}`} className={styles.card}>
      <div className={styles.imageFrame}>
        {product.image ? (
          <Image
            src={product.image.url}
            alt={product.image.alt}
            fill
            sizes="(min-width: 768px) 25vw, 50vw"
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
      </div>
      <Heading className={styles.title}>{product.title}</Heading>
      <Price money={product.price} />
    </Link>
  );
}
