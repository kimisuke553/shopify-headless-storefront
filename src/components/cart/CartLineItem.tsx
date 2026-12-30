import Image from "next/image";
import Link from "next/link";
import type { CartLine } from "@/domain/cart";
import { resolveProductImage } from "@/domain/product-image";
import { Price } from "@/components/ui/Price";
import { QuantityStepper } from "./QuantityStepper";
import { RemoveLineButton } from "./RemoveLineButton";
import styles from "./CartLineItem.module.css";

interface CartLineItemProps {
  readonly line: CartLine;
  /** カートの操作中は、すべての行のボタンを無効にする */
  readonly pending: boolean;
  readonly onQuantityChange: (line: CartLine, quantity: number) => void;
  readonly onRemove: (line: CartLine) => void;
  /** 商品名のリンクを押したとき（ドロワーなら閉じる） */
  readonly onNavigate?: () => void;
}

/** カートの1行。表示と、操作の「お願い」を親に伝えるだけ（Server Action は呼ばない） */
export function CartLineItem({
  line,
  pending,
  onQuantityChange,
  onRemove,
  onNavigate,
}: CartLineItemProps) {
  const label = `${line.title} ${line.variantTitle}`;
  // Shopify の画像を優先し、無いときだけ商品 handle 対応のサンプル画像を使う
  const image = resolveProductImage({
    handle: line.productHandle ?? "",
    title: line.title,
    image: line.image,
  });
  return (
    <li className={styles.line}>
      <div className={styles.imageFrame}>
        {image ? (
          <Image src={image.url} alt={image.alt} fill sizes="80px" className={styles.image} />
        ) : (
          <span className={styles.noImage}>画像なし</span>
        )}
      </div>

      <div className={styles.body}>
        <p className={styles.title}>
          {line.productHandle ? (
            <Link href={`/products/${line.productHandle}`} onClick={onNavigate}>
              {line.title}
            </Link>
          ) : (
            line.title
          )}
        </p>
        <p className={styles.options}>
          {line.selectedOptions.map((option) => `${option.name}：${option.value}`).join(" / ")}
        </p>
        <p className={styles.unitPrice}>
          単価 <Price money={line.unitPrice} />
        </p>
        {line.availableForSale ? null : (
          <p className={styles.unavailable}>
            この商品は在庫切れ、または販売終了です。購入手続きで最終確認されます。
          </p>
        )}

        <div className={styles.controls}>
          <QuantityStepper
            value={line.quantity}
            label={label}
            disabled={pending}
            onChange={(quantity) => onQuantityChange(line, quantity)}
          />
          <RemoveLineButton label={label} disabled={pending} onRemove={() => onRemove(line)} />
        </div>
      </div>

      <p className={styles.lineTotal}>
        <Price money={line.lineTotal} />
      </p>
    </li>
  );
}
