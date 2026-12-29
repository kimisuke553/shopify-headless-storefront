import { describe, expect, it } from "vitest";
import { isSoldOut } from "@/domain/product";
import { productByHandleDataSchema, productsDataSchema } from "@/services/shopify/schemas";
import { fixtures } from "@/test/fixtures/shopify/load";
import { MappingError } from "./mapping-error";
import { mapProduct, mapProductSummary } from "./product";

/** fixture（レスポンス本文）→ Zod で検証 → product を取り出す */
function parseProduct(body: { data: unknown }) {
  const data = productByHandleDataSchema.parse(body.data);
  if (data.product === null) throw new Error("fixture に product がない");
  return data.product;
}

describe("mapProduct（Tシャツ：カラー2×サイズ3、ホワイト/Mだけ在庫0）", () => {
  const product = mapProduct(parseProduct(fixtures.productTshirt()));

  it('金額の文字列 "3800.0" を円の整数 3800 にする', () => {
    expect(product.price).toEqual({ amount: 3800, currency: "JPY" });
    expect(product.variants[0]?.price.amount).toBe(3800);
  });

  it("オプションは optionValues から名前の配列にする（順番も保つ）", () => {
    expect(product.options).toEqual([
      { name: "カラー", values: ["ホワイト", "ブラック"] },
      { name: "サイズ", values: ["S", "M", "L"] },
    ]);
  });

  it("availableForSale: false を保ったまま変換する", () => {
    const whiteM = product.variants.find((variant) => variant.title === "ホワイト / M");
    expect(whiteM?.availableForSale).toBe(false);
    expect(product.variants.filter((variant) => variant.availableForSale)).toHaveLength(5);
  });

  it("altText が null の画像は、商品名などで alt を補う", () => {
    expect(product.images[1]?.alt).toBe("オーガニックコットン Tシャツ（画像2）");
    expect(product.variants[0]?.image?.alt).toBe("オーガニックコットン Tシャツ ホワイト / S");
    expect(product.variants[3]?.image?.alt).toBe("オーガニックコットン Tシャツ ブラック");
  });

  it("isSoldOut は在庫ありのバリエーションがあるので false", () => {
    expect(isSoldOut(product)).toBe(false);
  });

  it("説明文 HTML は無害化して残す", () => {
    expect(product.descriptionHtml).toContain("<strong>オーガニックコットン</strong>");
    expect(product.descriptionHtml).toContain("<h3>素材とお手入れ</h3>");
  });
});

describe("mapProduct（いろいろな商品の形）", () => {
  it("カラーだけの商品（トートバッグ）はオプションが1つ、バリエーション画像は null", () => {
    const product = mapProduct(parseProduct(fixtures.productTote()));
    expect(product.options).toEqual([{ name: "カラー", values: ["ナチュラル", "ブラック"] }]);
    expect(product.variants.every((variant) => variant.image === null)).toBe(true);
    expect(product.images[0]?.alt).toBe("キャンバス トートバッグ");
  });

  it("ONE SIZE の商品（キャップ）。images が空なら featuredImage を1枚目にする", () => {
    const product = mapProduct(parseProduct(fixtures.productCap()));
    expect(product.options[1]).toEqual({ name: "サイズ", values: ["ONE SIZE"] });
    expect(product.images).toEqual([
      {
        url: "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/cap-beige.jpg?v=1734567890",
        alt: "コットン キャップ ベージュ",
      },
    ]);
  });

  it("全バリエーションが在庫切れなら isSoldOut は true", () => {
    const body = fixtures.productTshirt();
    for (const variant of body.data.product.variants.nodes) variant.availableForSale = false;
    expect(isSoldOut(mapProduct(parseProduct(body)))).toBe(true);
  });

  it("JPY 以外の通貨が来たら MappingError", () => {
    const body = fixtures.productTshirt();
    body.data.product.priceRange.minVariantPrice.currencyCode = "USD";
    expect(() => mapProduct(parseProduct(body))).toThrow(MappingError);
  });

  it("バリエーション ID が ProductVariant の GID でなければ MappingError", () => {
    const body = fixtures.productTshirt();
    const first = body.data.product.variants.nodes[0];
    if (first) first.id = "gid://shopify/Product/1";
    expect(() => mapProduct(parseProduct(body))).toThrow(MappingError);
  });

  it("必須の項目が欠けていたら Zod の検証で失敗する（mapper まで来ない）", () => {
    const body = fixtures.productTshirt() as { data: { product: Record<string, unknown> } };
    delete body.data.product.variants;
    expect(productByHandleDataSchema.safeParse(body.data).success).toBe(false);
  });
});

describe("mapProductSummary（一覧カード）", () => {
  const summaries = productsDataSchema
    .parse(fixtures.products().data)
    .products.nodes.map(mapProductSummary);

  it("8件をカード用の形にする", () => {
    expect(summaries).toHaveLength(8);
    expect(summaries[0]).toEqual({
      handle: "organic-cotton-tee",
      title: "オーガニックコットン Tシャツ",
      price: { amount: 3800, currency: "JPY" },
      image: {
        url: "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
        alt: "オーガニックコットン Tシャツ ホワイト",
      },
      soldOut: false,
    });
  });

  it("availableForSale: false の商品は soldOut: true", () => {
    const bottle = summaries.find((summary) => summary.handle === "stainless-bottle");
    expect(bottle?.soldOut).toBe(true);
  });

  it("altText が null なら商品名を alt にする", () => {
    const sweat = summaries.find((summary) => summary.handle === "heavyweight-sweatshirt");
    expect(sweat?.image?.alt).toBe("ヘビーウェイト スウェット");
  });
});
