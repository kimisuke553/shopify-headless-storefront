import { describe, expect, it } from "vitest";
import { parseCheckoutUrl } from "./checkout";

describe("parseCheckoutUrl", () => {
  it("https の *.myshopify.com は許可する（?key= もそのまま残す）", () => {
    const raw = "https://mono-and-co.myshopify.com/cart/c/abc123?key=secret";
    expect(parseCheckoutUrl(raw)).toBe(raw);
  });

  it("https の shopify.com / *.shopify.com も許可する", () => {
    expect(parseCheckoutUrl("https://shopify.com/checkout/1")).not.toBeNull();
    expect(parseCheckoutUrl("https://checkout.shopify.com/1")).not.toBeNull();
  });

  it("http は拒否する", () => {
    expect(parseCheckoutUrl("http://mono-and-co.myshopify.com/cart/c/abc")).toBeNull();
  });

  it("Shopify 以外のホストは拒否する（よく似た名前も含む）", () => {
    expect(parseCheckoutUrl("https://example.com/checkout")).toBeNull();
    expect(parseCheckoutUrl("https://evilmyshopify.com/checkout")).toBeNull();
    expect(parseCheckoutUrl("https://mono-and-co.myshopify.com.evil.example/checkout")).toBeNull();
  });

  it("javascript: や壊れた URL、ユーザー情報付きの URL は拒否する", () => {
    expect(parseCheckoutUrl("javascript:alert(1)")).toBeNull();
    expect(parseCheckoutUrl("not a url")).toBeNull();
    expect(parseCheckoutUrl("https://user:pass@mono-and-co.myshopify.com/cart")).toBeNull();
  });
});
