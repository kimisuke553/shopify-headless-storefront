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

// ---- 特集（コレクション） ----

/** query FeatureCollections の nodes の1件。products は画像の代わり用に先頭の1点だけ */
export const rawFeatureSummarySchema = z.object({
  handle: z.string(),
  title: z.string(),
  description: z.string(),
  image: rawImageSchema.nullable(),
  products: z.object({ nodes: z.array(rawProductCardSchema) }),
});

/** query FeatureByHandle の collection */
export const rawFeatureSchema = rawFeatureSummarySchema.extend({
  descriptionHtml: z.string(),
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

/** query FeatureCollections（特集以外のコレクションも含む） */
export const featureCollectionsDataSchema = z.object({
  collections: z.object({ nodes: z.array(rawFeatureSummarySchema) }),
});

/** query FeatureByHandle（存在しない handle なら collection は null） */
export const featureByHandleDataSchema = z.object({
  collection: rawFeatureSchema.nullable(),
});

// ---- カート ----

/** fragment CartFields の lines.nodes の1行。merchandise は ProductVariant だけを使う */
export const rawCartLineSchema = z.object({
  id: z.string(),
  quantity: z.number().int(),
  cost: z.object({
    amountPerQuantity: rawMoneySchema,
    subtotalAmount: rawMoneySchema,
  }),
  merchandise: z.object({
    id: z.string(),
    title: z.string(),
    availableForSale: z.boolean(),
    selectedOptions: z.array(rawSelectedOptionSchema),
    image: rawImageSchema.nullable(),
    product: z.object({ handle: z.string(), title: z.string() }),
  }),
});

/** fragment CartFields。id（?key= を含む）と checkoutUrl はサーバーの中だけで使う */
export const rawCartSchema = z.object({
  id: z.string(),
  checkoutUrl: z.string(),
  totalQuantity: z.number().int(),
  cost: z.object({
    subtotalAmount: rawMoneySchema,
    totalAmount: rawMoneySchema,
  }),
  lines: z.object({ nodes: z.array(rawCartLineSchema) }),
});

/** 操作が適用されなかった理由（CartUserError） */
const rawCartUserErrorSchema = z.object({
  field: z.array(z.string()).nullable(),
  message: z.string(),
  code: z.string().nullable(),
});

/** 操作は成功したが、在庫などの都合で自動調整されたことの知らせ（CartWarning） */
export const rawCartWarningSchema = z.object({
  code: z.string(),
  message: z.string(),
  target: z.string(),
});

/** cartCreate / cartLines* の返り値（payload）は同じ形 */
export const rawCartMutationPayloadSchema = z.object({
  cart: rawCartSchema.nullable(),
  userErrors: z.array(rawCartUserErrorSchema),
  warnings: z.array(rawCartWarningSchema),
});

/** query Cart（失効・存在しない ID なら cart は null） */
export const cartDataSchema = z.object({ cart: rawCartSchema.nullable() });
export const cartCreateDataSchema = z.object({ cartCreate: rawCartMutationPayloadSchema });
export const cartLinesAddDataSchema = z.object({ cartLinesAdd: rawCartMutationPayloadSchema });
export const cartLinesUpdateDataSchema = z.object({
  cartLinesUpdate: rawCartMutationPayloadSchema,
});
export const cartLinesRemoveDataSchema = z.object({
  cartLinesRemove: rawCartMutationPayloadSchema,
});

export type RawMoney = z.infer<typeof rawMoneySchema>;
export type RawImage = z.infer<typeof rawImageSchema>;
export type RawProductCard = z.infer<typeof rawProductCardSchema>;
export type RawVariant = z.infer<typeof rawVariantSchema>;
export type RawProduct = z.infer<typeof rawProductSchema>;
export type RawFeatureSummary = z.infer<typeof rawFeatureSummarySchema>;
export type RawFeature = z.infer<typeof rawFeatureSchema>;
export type ProductsData = z.infer<typeof productsDataSchema>;
export type ProductByHandleData = z.infer<typeof productByHandleDataSchema>;
export type CollectionProductsData = z.infer<typeof collectionProductsDataSchema>;
export type RawCartLine = z.infer<typeof rawCartLineSchema>;
export type RawCart = z.infer<typeof rawCartSchema>;
export type RawCartWarning = z.infer<typeof rawCartWarningSchema>;
export type RawCartMutationPayload = z.infer<typeof rawCartMutationPayloadSchema>;
