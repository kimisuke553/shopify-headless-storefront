import type { Brand } from "./ids";

/** parseCheckoutUrl を通った URL だけが持てる型 */
export type CheckoutUrl = Brand<string, "CheckoutUrl">;

function isShopifyHost(hostname: string): boolean {
  return (
    hostname.endsWith(".myshopify.com") ||
    hostname === "shopify.com" ||
    hostname.endsWith(".shopify.com")
  );
}

/**
 * 遷移してよいチェックアウト URL かを確かめる。
 * https かつ Shopify のホスト（*.myshopify.com / shopify.com）だけを許可し、ダメなら null。
 */
export function parseCheckoutUrl(raw: string): CheckoutUrl | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username !== "" || url.password !== "") return null;
  if (!isShopifyHost(url.hostname)) return null;
  return url.toString() as CheckoutUrl;
}
