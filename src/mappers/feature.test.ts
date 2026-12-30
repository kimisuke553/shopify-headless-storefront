import { describe, expect, it } from "vitest";
import {
  featureByHandleDataSchema,
  featureCollectionsDataSchema,
} from "@/services/shopify/schemas";
import { fixtures } from "@/test/fixtures/shopify/load";
import { mapFeature, mapFeatureSummary } from "./feature";

type FeatureBody = ReturnType<typeof fixtures.featureEverydayTops>;

/** fixture → Zod で検証 → collection を取り出す。edit で検証の前に書き換えられる */
function parseFeature(edit?: (body: FeatureBody) => void) {
  const body = fixtures.featureEverydayTops();
  edit?.(body);
  const { collection } = featureByHandleDataSchema.parse(body.data);
  if (collection === null) throw new Error("fixture に collection がない");
  return collection;
}

describe("mapFeatureSummary", () => {
  const [linen, everydayTops] = featureCollectionsDataSchema
    .parse(fixtures.featureCollections().data)
    .collections.nodes.map(mapFeatureSummary);

  it("一覧カード用の形にする。altText が null ならタイトルを alt にする", () => {
    expect(everydayTops).toEqual({
      handle: "feature-everyday-tops",
      title: "毎日着られる定番トップス",
      description: "一枚でも重ね着でも決まる、ユニセックスの定番トップスをまとめました。",
      image: {
        url: "https://cdn.shopify.com/s/files/1/0912/3456/7890/collections/everyday-tops.jpg?v=1734567890",
        alt: "毎日着られる定番トップス",
      },
    });
  });

  it("コレクションの画像が無ければ、先頭の商品の画像で補う", () => {
    expect(linen?.image).toEqual({
      url: "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/linen-white.jpg?v=1734567890",
      alt: "リネン シャツ",
    });
  });
});

describe("mapFeature", () => {
  it("商品を ProductCard 用の ProductSummary[] にする（並び順は管理画面のまま）", () => {
    const feature = mapFeature(parseFeature());

    expect(feature.products.map((product) => product.handle)).toEqual([
      "organic-cotton-tee",
      "heavyweight-sweatshirt",
      "linen-shirt",
    ]);
    expect(feature.products[0]?.price).toEqual({ amount: 3800, currency: "JPY" });
  });

  it("説明文の HTML は無害化する", () => {
    const feature = mapFeature(
      parseFeature((body) => {
        body.data.collection.descriptionHtml = "<p>定番</p><script>alert(1)</script>";
      }),
    );
    expect(feature.descriptionHtml).toBe("<p>定番</p>");
  });

  it("画像も商品も無ければ image は null", () => {
    const feature = mapFeature({ ...parseFeature(), image: null, products: { nodes: [] } });
    expect(feature.image).toBeNull();
    expect(feature.products).toEqual([]);
  });
});
