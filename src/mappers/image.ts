import type { ProductImage } from "@/domain/product";
import type { RawImage } from "@/services/shopify/schemas";

/** altText が null・空なら fallbackAlt（商品名など）を使い、alt を空にしない */
export function mapImage(raw: RawImage, fallbackAlt: string): ProductImage {
  const alt = raw.altText?.trim();
  return { url: raw.url, alt: alt ? alt : fallbackAlt };
}

export function mapOptionalImage(raw: RawImage | null, fallbackAlt: string): ProductImage | null {
  return raw === null ? null : mapImage(raw, fallbackAlt);
}
