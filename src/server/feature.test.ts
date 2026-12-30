import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlFetch, type GraphqlRequest } from "@/services/shopify/client";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { fixtures } from "@/test/fixtures/shopify/load";
import { getFeature, getFeatures, getHomeFeatures } from "./feature";

// 通信部分だけを差し替える。スキーマの検証（request.schema.parse）は本物を通す
vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }));
const graphqlFetchMock = vi.mocked(graphqlFetch);

function respondWith(body: { data: unknown }) {
  graphqlFetchMock.mockImplementationOnce(async (request: GraphqlRequest<unknown>) =>
    request.schema.parse(body.data),
  );
}

beforeEach(() => {
  graphqlFetchMock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getFeatures", () => {
  it("feature- で始まるコレクションだけを返す（カテゴリの tops は含めない）", async () => {
    respondWith(fixtures.featureCollections());

    const features = await getFeatures();

    expect(features.map((feature) => feature.handle)).toEqual([
      "feature-linen",
      "feature-everyday-tops",
    ]);
  });

  it("コレクションが1つも無ければ空配列", async () => {
    respondWith({ data: { collections: { nodes: [] } } });
    await expect(getFeatures()).resolves.toEqual([]);
  });
});

describe("getHomeFeatures", () => {
  it("成功したら success の FetchState", async () => {
    respondWith(fixtures.featureCollections());
    await expect(getHomeFeatures()).resolves.toMatchObject({
      status: "success",
      data: [{ handle: "feature-linen" }, { handle: "feature-everyday-tops" }],
    });
  });

  it("失敗しても例外にせず、error の FetchState で返す（トップページを落とさない）", async () => {
    graphqlFetchMock.mockRejectedValueOnce(
      new ShopifyRequestError({ kind: "throttled", operation: "FeatureCollections" }),
    );
    await expect(getHomeFeatures()).resolves.toMatchObject({
      status: "error",
      error: { code: "THROTTLED" },
    });
  });
});

describe("getFeature", () => {
  it("handle で特集と商品を取る", async () => {
    respondWith(fixtures.featureEverydayTops());

    const feature = await getFeature("feature-everyday-tops");

    expect(feature?.title).toBe("毎日着られる定番トップス");
    expect(feature?.products).toHaveLength(3);
    expect(graphqlFetchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        operationName: "FeatureByHandle",
        variables: { handle: "feature-everyday-tops", first: 24 },
      }),
    );
  });

  it("feature- で始まらない handle は、Shopify に問い合わせずに null（ページで 404）", async () => {
    await expect(getFeature("tops")).resolves.toBeNull();
    expect(graphqlFetchMock).not.toHaveBeenCalled();
  });

  it("存在しない特集なら null", async () => {
    respondWith({ data: { collection: null } });
    await expect(getFeature("feature-no-such")).resolves.toBeNull();
  });
});
