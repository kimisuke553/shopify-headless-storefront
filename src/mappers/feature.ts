import type { Feature, FeatureSummary } from "@/domain/feature";
import type { ProductImage } from "@/domain/product";
import { resolveProductImage } from "@/domain/product-image";
import type { RawFeature, RawFeatureSummary } from "@/services/shopify/schemas";
import { mapImage } from "./image";
import { mapProductSummary } from "./product";
import { sanitizeDescription } from "./sanitize";

/** 特集の一覧（query FeatureCollections の1件）→ FeatureSummary */
export function mapFeatureSummary(raw: RawFeatureSummary): FeatureSummary {
  return {
    handle: raw.handle,
    title: raw.title,
    description: raw.description.trim(),
    image: mapFeatureImage(raw),
  };
}

/** 特集の詳細（query FeatureByHandle の collection）→ Feature */
export function mapFeature(raw: RawFeature): Feature {
  return {
    ...mapFeatureSummary(raw),
    descriptionHtml: sanitizeDescription(raw.descriptionHtml),
    products: raw.products.nodes.map(mapProductSummary),
  };
}

/** コレクションの画像を優先し、未登録なら先頭の商品の画像（product-image.ts の方針どおり）で補う */
function mapFeatureImage(raw: RawFeatureSummary): ProductImage | null {
  if (raw.image !== null) return mapImage(raw.image, raw.title);
  const firstProduct = raw.products.nodes[0];
  return firstProduct === undefined ? null : resolveProductImage(mapProductSummary(firstProduct));
}
