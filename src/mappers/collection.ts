import type { ProductSummary } from "@/domain/product";
import type { CollectionProductsData } from "@/services/shopify/schemas";
import { mapProductSummary } from "./product";

type RawCollection = NonNullable<CollectionProductsData["collection"]>;

/** コレクション（カテゴリ）の商品 → 一覧カード用の ProductSummary[] */
export function mapCollectionProducts(raw: RawCollection): ProductSummary[] {
  return raw.products.nodes.map(mapProductSummary);
}
