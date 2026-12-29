import { asProductId, asVariantId } from "@/domain/ids";
import type { Product, ProductSummary, ProductVariant } from "@/domain/product";
import type { RawProduct, RawProductCard, RawVariant } from "@/services/shopify/schemas";
import { mapImage, mapOptionalImage } from "./image";
import { expectGid } from "./mapping-error";
import { toMoney } from "./money";
import { sanitizeDescription } from "./sanitize";

/** 商品詳細（query ProductByHandle の product）→ Product */
export function mapProduct(raw: RawProduct): Product {
  const title = raw.title;

  // images が空でも featuredImage があればそれを1枚目にする
  const rawImages =
    raw.images.nodes.length > 0 ? raw.images.nodes : raw.featuredImage ? [raw.featuredImage] : [];

  return {
    id: asProductId(expectGid(raw.id, "Product")),
    handle: raw.handle,
    title,
    descriptionHtml: sanitizeDescription(raw.descriptionHtml),
    price: toMoney(raw.priceRange.minVariantPrice),
    images: rawImages.map((image, index) =>
      mapImage(image, index === 0 ? title : `${title}（画像${index + 1}）`),
    ),
    options: raw.options.map((option) => ({
      name: option.name,
      values: option.optionValues.map((value) => value.name),
    })),
    variants: raw.variants.nodes.map((variant) => mapVariant(variant, title)),
  };
}

function mapVariant(raw: RawVariant, productTitle: string): ProductVariant {
  return {
    id: asVariantId(expectGid(raw.id, "ProductVariant")),
    title: raw.title,
    availableForSale: raw.availableForSale,
    selectedOptions: raw.selectedOptions.map(({ name, value }) => ({ name, value })),
    price: toMoney(raw.price),
    image: mapOptionalImage(raw.image, `${productTitle} ${raw.title}`),
  };
}

/** 一覧カード（fragment ProductCardFields）→ ProductSummary */
export function mapProductSummary(raw: RawProductCard): ProductSummary {
  return {
    handle: raw.handle,
    title: raw.title,
    price: toMoney(raw.priceRange.minVariantPrice),
    image: mapOptionalImage(raw.featuredImage, raw.title),
    // Product.availableForSale は「1つでも売れるバリエーションがあれば true」。その反転が SOLD OUT
    soldOut: !raw.availableForSale,
  };
}
