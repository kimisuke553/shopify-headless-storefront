import type { ProductImage } from "./product";

/**
 * サンプル商品画像（public/products/）と Shopify の商品 handle の対応表。
 * products-import.csv の handle に合わせてある。Shopify 側で商品画像が未登録のときに、
 * カードや商品詳細が「画像なし」にならないよう表示だけを補う（データは Shopify が正）。
 */
const SAMPLE_IMAGES = {
  "organic-cotton-tshirt": "/products/01-organic-cotton-tshirt.png",
  "heavyweight-sweat": "/products/02-heavyweight-sweat.png",
  "linen-shirt": "/products/03-linen-shirt.png",
  "straight-denim-pants": "/products/04-straight-denim-pants.png",
  "wide-cargo-pants": "/products/05-wide-cargo-pants.png",
  "canvas-tote-bag": "/products/06-canvas-tote-bag.png",
  "stainless-bottle": "/products/07-stainless-bottle.png",
  "cotton-cap": "/products/08-cotton-cap.png",
} as const satisfies Record<string, string>;

type SampleHandle = keyof typeof SAMPLE_IMAGES;

function isSampleHandle(handle: string): handle is SampleHandle {
  return Object.hasOwn(SAMPLE_IMAGES, handle);
}

/** handle に対応するサンプル画像の URL。対応が無ければ null */
export function getSampleProductImageUrl(handle: string): string | null {
  return isSampleHandle(handle) ? SAMPLE_IMAGES[handle] : null;
}

/** Shopify から返された画像を優先し、無い（null）ときだけ handle 対応のサンプル画像を使う */
export function resolveProductImage(product: {
  readonly handle: string;
  readonly title: string;
  readonly image: ProductImage | null;
}): ProductImage | null {
  if (product.image !== null) return product.image;
  const url = getSampleProductImageUrl(product.handle);
  return url === null ? null : { url, alt: product.title };
}

/**
 * 詳細ページ用。Shopify の画像が1枚以上あればそれをそのまま使い、
 * 空のときだけ handle 対応のサンプル画像1枚を返す（対応が無ければ空）。
 */
export function resolveProductImages(product: {
  readonly handle: string;
  readonly title: string;
  readonly images: readonly ProductImage[];
}): readonly ProductImage[] {
  if (product.images.length > 0) return product.images;
  const url = getSampleProductImageUrl(product.handle);
  return url === null ? [] : [{ url, alt: product.title }];
}
