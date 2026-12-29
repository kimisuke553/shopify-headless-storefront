import type { ProductId, SafeHtml, VariantId } from "./ids";
import type { Money } from "./money";

export interface ProductImage {
  readonly url: string;
  /** 空にしない。API の altText が null なら mapper で商品名などに置き換える */
  readonly alt: string;
}

export interface ProductOption {
  /** "カラー" / "サイズ"（Shopify のオプション名をそのまま使う） */
  readonly name: string;
  /** ["ホワイト", "ブラック"] */
  readonly values: readonly string[];
}

export interface SelectedOption {
  readonly name: string;
  readonly value: string;
}

export interface ProductVariant {
  readonly id: VariantId;
  /** 例: "ホワイト / M" */
  readonly title: string;
  readonly availableForSale: boolean;
  readonly selectedOptions: readonly SelectedOption[];
  readonly price: Money;
  /** バリエーション画像が無ければ null（表示は商品画像に任せる） */
  readonly image: ProductImage | null;
}

export interface Product {
  readonly id: ProductId;
  readonly handle: string;
  readonly title: string;
  /** 無害化済みの HTML だけが入る */
  readonly descriptionHtml: SafeHtml;
  /** 全バリエーション同一価格の前提（priceRange.minVariantPrice） */
  readonly price: Money;
  readonly images: readonly ProductImage[];
  /** 1〜2個（カラー×サイズ、カラーだけ、ONE SIZE など） */
  readonly options: readonly ProductOption[];
  readonly variants: readonly ProductVariant[];
}

/**
 * 全バリエーションが売れないときだけ true。
 * Product に availableForSale を持たせず、毎回 variants から導出する（表示のズレを作らない）。
 */
export function isSoldOut(product: Pick<Product, "variants">): boolean {
  return product.variants.every((variant) => !variant.availableForSale);
}

/** 一覧カード・トップのおすすめ用の軽い形（一覧に variants を運ばない） */
export interface ProductSummary {
  readonly handle: string;
  readonly title: string;
  readonly price: Money;
  readonly image: ProductImage | null;
  readonly soldOut: boolean;
}
