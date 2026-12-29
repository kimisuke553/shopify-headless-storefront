import { describe, expect, it } from "vitest";
import { cartDataSchema, cartLinesAddDataSchema } from "@/services/shopify/schemas";
import { fixtures } from "@/test/fixtures/shopify/load";
import { extractCartId, extractCheckoutUrl, mapCart, parseCartId, warningsToNotices } from "./cart";

function rawCart() {
  const data = cartDataSchema.parse(fixtures.cart().data);
  if (data.cart === null) throw new Error("fixture に cart がない");
  return data.cart;
}

describe("mapCart", () => {
  const cart = mapCart(rawCart());

  it("行を画面用の CartLine にし、金額を円の整数にする", () => {
    expect(cart.lines).toHaveLength(2);
    expect(cart.lines[0]).toMatchObject({
      quantity: 2,
      title: "オーガニックコットン Tシャツ",
      variantTitle: "ブラック / M",
      unitPrice: { amount: 3800, currency: "JPY" },
      lineTotal: { amount: 7600, currency: "JPY" },
      productHandle: "organic-cotton-tee",
      availableForSale: true,
    });
  });

  it("合計点数と小計は行から計算する", () => {
    expect(cart.totalQuantity).toBe(3);
    expect(cart.subtotal).toEqual({ amount: 10800, currency: "JPY" });
  });

  it("カート ID・checkoutUrl・?key= は画面用の Cart に含まれない", () => {
    const json = JSON.stringify(cart);
    expect(json).not.toContain("gid://shopify/Cart/");
    expect(json).not.toContain("key=");
    expect(json).not.toContain("checkout");
  });

  it("画像が無い行は null、altText が null なら商品名＋バリエーション名で補う", () => {
    expect(cart.lines[1]?.image).toBeNull();
    expect(cart.lines[0]?.image?.alt).toBe("オーガニックコットン Tシャツ ブラック / M");
  });

  it("販売終了になった行は availableForSale: false のまま（行に案内を出すため）", () => {
    expect(cart.lines[1]?.availableForSale).toBe(false);
  });

  it("数量 0 の行（在庫切れで追加できなかった商品）は画面用の Cart に含めない", () => {
    const raw = rawCart();
    const [first, second] = raw.lines.nodes;
    if (first === undefined || second === undefined) throw new Error("fixture の行が足りない");

    const mapped = mapCart({
      ...raw,
      lines: { ...raw.lines, nodes: [first, { ...second, quantity: 0 }] },
    });

    expect(mapped.lines.map((line) => line.id)).toEqual([first.id]);
    expect(mapped.totalQuantity).toBe(2);
  });
});

describe("カート ID と checkoutUrl", () => {
  it("extractCartId は ?key= を落とさず丸ごと取り出す", () => {
    expect(extractCartId(rawCart())).toBe(
      "gid://shopify/Cart/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c",
    );
  });

  it("parseCartId はカートの GID 以外を受け付けない", () => {
    expect(parseCartId("gid://shopify/Cart/abc?key=x")).toBe("gid://shopify/Cart/abc?key=x");
    expect(parseCartId("gid://shopify/Product/1")).toBeNull();
    expect(parseCartId("hello")).toBeNull();
  });

  it("extractCheckoutUrl は https の Shopify ドメインだけ通す", () => {
    expect(extractCheckoutUrl(rawCart())).toMatch(/^https:\/\/mono-and-co\.myshopify\.com\//);
    expect(
      extractCheckoutUrl({ ...rawCart(), checkoutUrl: "https://evil.example/pay" }),
    ).toBeNull();
  });
});

describe("warningsToNotices", () => {
  it("在庫不足の warning を「在庫の都合で数量を変更しました」にする", () => {
    const payload = cartLinesAddDataSchema.parse(fixtures.cartLinesAddWarning().data).cartLinesAdd;

    expect(warningsToNotices(payload.warnings)).toEqual([
      {
        code: "STOCK_REDUCED",
        message: "在庫の都合で数量を変更しました",
        targetLineId:
          "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q",
      },
    ]);
  });

  it("在庫切れは ITEM_UNAVAILABLE、知らないコードは表示しない", () => {
    expect(
      warningsToNotices([
        { code: "MERCHANDISE_OUT_OF_STOCK", message: "x", target: "" },
        { code: "PAYMENTS_GIFT_CARDS_UNAVAILABLE", message: "y", target: "" },
      ]),
    ).toEqual([
      {
        code: "ITEM_UNAVAILABLE",
        message: "在庫切れのため追加できませんでした",
        targetLineId: null,
      },
    ]);
  });
});
