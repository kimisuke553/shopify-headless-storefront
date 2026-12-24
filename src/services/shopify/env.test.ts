import { describe, expect, it } from "vitest";
import { DEFAULT_SHOPIFY_API_VERSION, ShopifyEnvError, getShopifyEnv } from "./env";

const validSource = {
  SHOPIFY_STORE_DOMAIN: "mono-and-co.myshopify.com",
  SHOPIFY_STOREFRONT_ACCESS_TOKEN: "test-public-token",
};

describe("getShopifyEnv", () => {
  it("必要な値がそろっていれば、エンドポイントを組み立てて返す", () => {
    const env = getShopifyEnv({ ...validSource, SHOPIFY_API_VERSION: "2026-10" });

    expect(env).toEqual({
      storeDomain: "mono-and-co.myshopify.com",
      accessToken: "test-public-token",
      apiVersion: "2026-10",
      endpoint: "https://mono-and-co.myshopify.com/api/2026-10/graphql.json",
    });
  });

  it("SHOPIFY_API_VERSION が無い・空なら 2026-10 を使う", () => {
    expect(getShopifyEnv(validSource).apiVersion).toBe(DEFAULT_SHOPIFY_API_VERSION);
    expect(getShopifyEnv({ ...validSource, SHOPIFY_API_VERSION: "" }).apiVersion).toBe("2026-10");
  });

  it("未設定のキーがあると ShopifyEnvError になり、キー名を教えてくれる", () => {
    expect(() => getShopifyEnv({})).toThrow(ShopifyEnvError);

    try {
      getShopifyEnv({ SHOPIFY_STORE_DOMAIN: "mono-and-co.myshopify.com" });
      expect.unreachable("例外になるはず");
    } catch (error) {
      expect(error).toBeInstanceOf(ShopifyEnvError);
      expect((error as ShopifyEnvError).keys).toEqual(["SHOPIFY_STOREFRONT_ACCESS_TOKEN"]);
    }
  });

  it("空白だけの値も未設定として扱う", () => {
    expect(() => getShopifyEnv({ ...validSource, SHOPIFY_STOREFRONT_ACCESS_TOKEN: "   " })).toThrow(
      ShopifyEnvError,
    );
  });

  it("ドメインに https:// を付けるなど形式が違うと失敗する", () => {
    expect(() =>
      getShopifyEnv({ ...validSource, SHOPIFY_STORE_DOMAIN: "https://mono-and-co.myshopify.com" }),
    ).toThrow(ShopifyEnvError);
  });

  it("エラーメッセージにトークンの値を含めない", () => {
    try {
      getShopifyEnv({ ...validSource, SHOPIFY_STORE_DOMAIN: "wrong-domain" });
      expect.unreachable("例外になるはず");
    } catch (error) {
      expect((error as Error).message).not.toContain("test-public-token");
      expect((error as Error).message).toContain("SHOPIFY_STORE_DOMAIN");
    }
  });
});
