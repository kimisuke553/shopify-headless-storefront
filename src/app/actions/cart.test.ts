import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CART } from "@/domain/cart";
import type { CheckoutUrl } from "@/domain/checkout";
import { AppFailure } from "@/server/app-error";
import { addVariantToCart, createCheckoutUrl, removeLine, updateLineQuantity } from "@/server/cart";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { addToCart, beginCheckout, removeCartLine, updateCartLineQuantity } from "./cart";

vi.mock("@/server/cart", () => ({
  addVariantToCart: vi.fn(),
  updateLineQuantity: vi.fn(),
  removeLine: vi.fn(),
  createCheckoutUrl: vi.fn(),
}));

const VARIANT_ID = "gid://shopify/ProductVariant/9101000000005";
const LINE_ID = "gid://shopify/CartLine/1a2b3c4d-0001?cart=abc";

beforeEach(() => {
  vi.mocked(addVariantToCart).mockReset();
  vi.mocked(updateLineQuantity).mockReset();
  vi.mocked(removeLine).mockReset();
  vi.mocked(createCheckoutUrl).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("addToCart", () => {
  it("正しい variantId なら server/cart に渡し、ok: true で返す", async () => {
    vi.mocked(addVariantToCart).mockResolvedValue({ cart: EMPTY_CART, notices: [] });

    await expect(addToCart({ variantId: VARIANT_ID })).resolves.toEqual({
      ok: true,
      data: { cart: EMPTY_CART, notices: [] },
    });
    expect(addVariantToCart).toHaveBeenCalledWith(VARIANT_ID);
  });

  it("ProductVariant の GID でない値は VALIDATION（server/cart を呼ばない）", async () => {
    const result = await addToCart({ variantId: "gid://shopify/Cart/abc?key=x" });

    expect(result).toEqual({
      ok: false,
      error: { code: "VALIDATION", userMessage: "入力の内容を確認してください。" },
    });
    expect(addVariantToCart).not.toHaveBeenCalled();
  });

  it("例外は投げずに ActionResult に畳む（生のメッセージは返さない）", async () => {
    vi.mocked(addVariantToCart).mockRejectedValue(
      new ShopifyRequestError({ kind: "throttled", operation: "CartLinesAdd" }),
    );

    const result = await addToCart({ variantId: VARIANT_ID });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "THROTTLED",
        userMessage: "ただいま混み合っています。少し時間をおいて再度お試しください。",
      },
    });
  });
});

describe("updateCartLineQuantity / removeCartLine", () => {
  it.each([0, 11, 1.5])("数量 %s は VALIDATION", async (quantity) => {
    const result = await updateCartLineQuantity({ lineId: LINE_ID, quantity });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(updateLineQuantity).not.toHaveBeenCalled();
  });

  it("数量 1〜10 の整数なら更新する", async () => {
    vi.mocked(updateLineQuantity).mockResolvedValue({ cart: EMPTY_CART, notices: [] });

    await expect(updateCartLineQuantity({ lineId: LINE_ID, quantity: 10 })).resolves.toMatchObject({
      ok: true,
    });
    expect(updateLineQuantity).toHaveBeenCalledWith(LINE_ID, 10);
  });

  it("行の ID でない値は VALIDATION", async () => {
    const result = await removeCartLine({ lineId: "not-a-line" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(removeLine).not.toHaveBeenCalled();
  });

  it("server/cart の VALIDATION（他人の行など）もそのまま返す", async () => {
    vi.mocked(removeLine).mockRejectedValue(new AppFailure("VALIDATION"));
    await expect(removeCartLine({ lineId: LINE_ID })).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
  });
});

describe("beginCheckout", () => {
  it("成功なら検証済みの URL を返す", async () => {
    const url = "https://mono-and-co.myshopify.com/cart/c/abc?key=x" as CheckoutUrl;
    vi.mocked(createCheckoutUrl).mockResolvedValue(url);

    await expect(beginCheckout()).resolves.toEqual({ ok: true, data: { url } });
  });

  it("混雑・通信失敗は「チェックアウトに進めませんでした」の案内にそろえる", async () => {
    vi.mocked(createCheckoutUrl).mockRejectedValue(
      new ShopifyRequestError({ kind: "throttled", operation: "Cart" }),
    );

    await expect(beginCheckout()).resolves.toEqual({
      ok: false,
      error: {
        code: "THROTTLED",
        userMessage: "チェックアウトに進めませんでした。時間をおいて再度お試しください。",
      },
    });
  });

  it("カート失効は専用の文言のまま", async () => {
    vi.mocked(createCheckoutUrl).mockRejectedValue(new AppFailure("CART_EXPIRED"));

    await expect(beginCheckout()).resolves.toMatchObject({
      ok: false,
      error: { code: "CART_EXPIRED" },
    });
  });
});
