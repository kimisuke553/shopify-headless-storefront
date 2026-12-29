/**
 * ブランド型：中身はただの string だが、型の上で「何の ID か」を区別するための目印を付ける。
 * 目印（brand）は型の世界にだけ存在し、実行時の値には何も足さない。
 */
declare const brand: unique symbol;
export type Brand<T, B extends string> = T & { readonly [brand]: B };

/** gid://shopify/Product/... */
export type ProductId = Brand<string, "ProductId">;
/** gid://shopify/ProductVariant/... */
export type VariantId = Brand<string, "VariantId">;
/** gid://shopify/CartLine/... */
export type LineId = Brand<string, "LineId">;
/**
 * gid://shopify/Cart/...?key=... ← サーバー専用・秘密。
 * 作る関数はここには置かない（mappers/cart.ts の parseCartId だけが作れる）。
 */
export type CartId = Brand<string, "CartId">;
/** 許可したタグだけを通した HTML（mappers/sanitize.ts の sanitizeDescription だけが作れる） */
export type SafeHtml = Brand<string, "SafeHtml">;

/** ブランド型を付ける関数。中身の正しさは呼び出し側（Zod・mapper）で確認してから使う */
export const asProductId = (raw: string): ProductId => raw as ProductId;
export const asVariantId = (raw: string): VariantId => raw as VariantId;
export const asLineId = (raw: string): LineId => raw as LineId;
