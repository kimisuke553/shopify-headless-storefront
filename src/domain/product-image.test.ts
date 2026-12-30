import { describe, expect, it } from "vitest";
import {
  getSampleProductImageUrl,
  resolveProductImage,
  resolveProductImages,
} from "./product-image";

const shopifyImage = { url: "https://cdn.shopify.com/tee.jpg", alt: "Tシャツ" };

describe("getSampleProductImageUrl", () => {
  it("CSV の handle に対応する画像パスを返す", () => {
    expect(getSampleProductImageUrl("organic-cotton-tshirt")).toBe(
      "/products/01-organic-cotton-tshirt.png",
    );
    expect(getSampleProductImageUrl("cotton-cap")).toBe("/products/08-cotton-cap.png");
  });

  it("対応が無い handle・プロトタイプの名前には null を返す", () => {
    expect(getSampleProductImageUrl("unknown-product")).toBeNull();
    expect(getSampleProductImageUrl("toString")).toBeNull();
    expect(getSampleProductImageUrl("__proto__")).toBeNull();
  });
});

describe("resolveProductImage", () => {
  it("Shopify の画像があれば、それを優先する", () => {
    expect(
      resolveProductImage({
        handle: "organic-cotton-tshirt",
        title: "オーガニックコットン Tシャツ",
        image: shopifyImage,
      }),
    ).toEqual(shopifyImage);
  });

  it("画像が null なら、handle 対応のサンプル画像を商品名の alt で使う", () => {
    expect(
      resolveProductImage({
        handle: "organic-cotton-tshirt",
        title: "オーガニックコットン Tシャツ",
        image: null,
      }),
    ).toEqual({
      url: "/products/01-organic-cotton-tshirt.png",
      alt: "オーガニックコットン Tシャツ",
    });
  });

  it("画像も対応 handle も無ければ null（画面は「画像なし」のまま）", () => {
    expect(
      resolveProductImage({ handle: "organic-cotton-tee", title: "Tシャツ", image: null }),
    ).toBeNull();
  });
});

describe("resolveProductImages", () => {
  it("Shopify の画像が1枚以上あれば、そのまま返す", () => {
    const images = [shopifyImage];
    expect(
      resolveProductImages({
        handle: "organic-cotton-tshirt",
        title: "オーガニックコットン Tシャツ",
        images,
      }),
    ).toBe(images);
  });

  it("空のときは、handle 対応のサンプル画像1枚を返す", () => {
    expect(
      resolveProductImages({
        handle: "linen-shirt",
        title: "リネン シャツ",
        images: [],
      }),
    ).toEqual([{ url: "/products/03-linen-shirt.png", alt: "リネン シャツ" }]);
  });

  it("空かつ対応 handle が無ければ空配列", () => {
    expect(resolveProductImages({ handle: "unknown", title: "商品", images: [] })).toEqual([]);
  });
});
