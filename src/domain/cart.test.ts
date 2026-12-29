import { describe, expect, it } from "vitest";
import {
  EMPTY_CART,
  MAX_QUANTITY,
  MIN_QUANTITY,
  buildCart,
  canDecrement,
  canIncrement,
  clampQuantity,
  type CartLine,
} from "./cart";
import { asLineId } from "./ids";

function line(id: string, quantity: number, unitPrice: number): CartLine {
  return {
    id: asLineId(`gid://shopify/CartLine/${id}`),
    quantity,
    title: "商品",
    variantTitle: "ホワイト / M",
    selectedOptions: [],
    image: null,
    unitPrice: { amount: unitPrice, currency: "JPY" },
    lineTotal: { amount: unitPrice * quantity, currency: "JPY" },
    productHandle: "item",
    availableForSale: true,
  };
}

describe("buildCart（#10）", () => {
  it("合計点数と小計を行から計算する", () => {
    const cart = buildCart([line("a", 2, 3800), line("b", 1, 3200)]);
    expect(cart.totalQuantity).toBe(3);
    expect(cart.subtotal).toEqual({ amount: 10800, currency: "JPY" });
  });

  it("空のカートは 0点・¥0", () => {
    expect(EMPTY_CART).toEqual({
      lines: [],
      totalQuantity: 0,
      subtotal: { amount: 0, currency: "JPY" },
    });
  });

  it("Cart に id や checkoutUrl のフィールドは無い", () => {
    expect(Object.keys(buildCart([line("a", 1, 100)])).sort()).toEqual([
      "lines",
      "subtotal",
      "totalQuantity",
    ]);
  });
});

describe("数量のルール（#9）", () => {
  it("範囲は 1〜10", () => {
    expect([MIN_QUANTITY, MAX_QUANTITY]).toEqual([1, 10]);
  });

  it("canIncrement(10) と canDecrement(1) は false（端のボタンを無効にする）", () => {
    expect(canIncrement(10)).toBe(false);
    expect(canDecrement(1)).toBe(false);
  });

  it("canIncrement(9) と canDecrement(2) は true", () => {
    expect(canIncrement(9)).toBe(true);
    expect(canDecrement(2)).toBe(true);
  });

  it("clampQuantity は 1〜10 の整数に収める", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(11)).toBe(10);
    expect(clampQuantity(3.7)).toBe(3);
  });
});
