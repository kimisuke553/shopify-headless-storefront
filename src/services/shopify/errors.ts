/**
 * Shopify との通信で起きる失敗の種類（判別共用体）。
 * kind を見れば「何が起きたか」が1つに決まり、kind ごとに持てる情報も決まる。
 */
export type ShopifyError =
  | { readonly kind: "network"; readonly cause?: unknown }
  | { readonly kind: "http"; readonly status: number; readonly requestId?: string }
  | { readonly kind: "throttled"; readonly operation: string }
  | { readonly kind: "unauthorized"; readonly code: string }
  | { readonly kind: "invalid-response"; readonly detail: string }
  | { readonly kind: "user-error"; readonly code: string; readonly message: string };

/** ShopifyError を例外として投げるための入れ物 */
export class ShopifyRequestError extends Error {
  readonly error: ShopifyError;

  constructor(error: ShopifyError) {
    super(`Shopify request failed: ${error.kind}`);
    this.name = "ShopifyRequestError";
    this.error = error;
  }
}

export function isShopifyRequestError(value: unknown): value is ShopifyRequestError {
  return value instanceof ShopifyRequestError;
}
