import { z } from "zod";

/**
 * Storefront API（2026-10）のレスポンスの「形」を実行時に確かめるスキーマ。
 * ここで作る Raw 型は Shopify の形そのもの。UI には渡さず、mappers でドメイン型に直す。
 */

// ---- 共通 ----

/** MoneyV2。amount は "3800.0" のような文字列で返る */
export const rawMoneySchema = z.object({
  amount: z.string(),
  currencyCode: z.string(),
});

/** Image。altText は管理画面で未入力なら null */
export const rawImageSchema = z.object({
  url: z.url(),
  altText: z.string().nullable(),
});

const rawSelectedOptionSchema = z.object({
  name: z.string(),
  value: z.string(),
});

// ---- 商品 ----

/** fragment ProductCardFields（一覧カード用） */
export const rawProductCardSchema = z.object({
  id: z.string(),
  handle: z.string(),
  title: z.string(),
  availableForSale: z.boolean(),
  featuredImage: rawImageSchema.nullable(),
  priceRange: z.object({ minVariantPrice: rawMoneySchema }),
});

/** fragment VariantFields */
export const rawVariantSchema = z.object({
  id: z.string(),
  title: z.string(),
  availableForSale: z.boolean(),
  selectedOptions: z.array(rawSelectedOptionSchema),
  price: rawMoneySchema,
  image: rawImageSchema.nullable(),
});

/** query ProductByHandle の product */
export const rawProductSchema = z.object({
  id: z.string(),
  handle: z.string(),
  title: z.string(),
  descriptionHtml: z.string(),
  availableForSale: z.boolean(),
  featuredImage: rawImageSchema.nullable(),
  priceRange: z.object({ minVariantPrice: rawMoneySchema }),
  images: z.object({ nodes: z.array(rawImageSchema) }),
  options: z.array(
    z.object({
      name: z.string(),
      optionValues: z.array(z.object({ name: z.string() })),
    }),
  ),
  variants: z.object({ nodes: z.array(rawVariantSchema) }),
});

// ---- オペレーションごとの data ----

/** query Products */
export const productsDataSchema = z.object({
  products: z.object({ nodes: z.array(rawProductCardSchema) }),
});

/** query ProductByHandle（存在しない handle なら product は null） */
export const productByHandleDataSchema = z.object({
  product: rawProductSchema.nullable(),
});

/** query CollectionProducts（存在しない handle なら collection は null） */
export const collectionProductsDataSchema = z.object({
  collection: z
    .object({
      title: z.string(),
      products: z.object({ nodes: z.array(rawProductCardSchema) }),
    })
    .nullable(),
});

export type RawMoney = z.infer<typeof rawMoneySchema>;
export type RawImage = z.infer<typeof rawImageSchema>;
export type RawProductCard = z.infer<typeof rawProductCardSchema>;
export type RawVariant = z.infer<typeof rawVariantSchema>;
export type RawProduct = z.infer<typeof rawProductSchema>;
export type ProductsData = z.infer<typeof productsDataSchema>;
export type ProductByHandleData = z.infer<typeof productByHandleDataSchema>;
export type CollectionProductsData = z.infer<typeof collectionProductsDataSchema>;
