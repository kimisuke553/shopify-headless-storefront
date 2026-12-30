import { beforeEach, describe, expect, it, vi } from "vitest";
import { COLLECTION_HANDLES } from "@/domain/category";
import { graphqlFetch, type GraphqlRequest } from "@/services/shopify/client";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { fixtures } from "@/test/fixtures/shopify/load";
import { getProduct, getProductsByCategory, getRecommendedProducts } from "./catalog";

// 通信部分だけを差し替える。スキーマの検証（request.schema.parse）は本物を通す
vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }));
const graphqlFetchMock = vi.mocked(graphqlFetch);

/** 次の graphqlFetch 呼び出しに、fixture の data をスキーマで検証して返させる */
function respondWith(body: { data: unknown }) {
  graphqlFetchMock.mockImplementationOnce(async (request: GraphqlRequest<unknown>) =>
    request.schema.parse(body.data),
  );
}

beforeEach(() => {
  graphqlFetchMock.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getProduct", () => {
  it("handle で商品を取り、ドメインの Product にして返す（60秒キャッシュ・再試行あり）", async () => {
    respondWith(fixtures.productTshirt());

    const product = await getProduct("organic-cotton-tee");

    expect(product?.title).toBe("オーガニックコットン Tシャツ");
    expect(graphqlFetchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        operationName: "ProductByHandle",
        variables: { handle: "organic-cotton-tee" },
        cache: {
          kind: "revalidate",
          seconds: 60,
          tags: ["product:organic-cotton-tee", "products"],
        },
        retryOnThrottle: true,
      }),
    );
  });

  it("存在しない handle（product が null）なら null", async () => {
    respondWith({ data: { product: null } });
    await expect(getProduct("no-such-item")).resolves.toBeNull();
  });
});

describe("getProductsByCategory", () => {
  it("コレクションの商品を ProductSummary[] にする", async () => {
    respondWith(fixtures.collectionTops());

    const products = await getProductsByCategory("tops");

    expect(products?.map((product) => product.handle)).toEqual([
      "organic-cotton-tee",
      "heavyweight-sweatshirt",
      "linen-shirt",
    ]);
  });

  it("slug と同じ handle のコレクションが無ければ、日本語の handle でも探す", async () => {
    respondWith({ data: { collection: null } });
    respondWith(fixtures.collectionTops());

    await expect(getProductsByCategory("tops")).resolves.toHaveLength(3);
    expect(graphqlFetchMock.mock.calls.map(([request]) => request.variables)).toEqual([
      expect.objectContaining({ handle: "tops" }),
      expect.objectContaining({ handle: "トップス" }),
    ]);
  });

  it("どの handle のコレクションも無ければ null（ページで 404）", async () => {
    for (let i = 0; i < COLLECTION_HANDLES.goods.length; i++) {
      respondWith({ data: { collection: null } });
    }
    await expect(getProductsByCategory("goods")).resolves.toBeNull();
  });
});

describe("getRecommendedProducts", () => {
  it("成功したら success の FetchState", async () => {
    respondWith(fixtures.products());

    const state = await getRecommendedProducts(4);

    expect(state.status).toBe("success");
    expect(graphqlFetchMock).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { first: 4 } }),
    );
  });

  it("失敗しても例外にせず、error の FetchState で返す（ページ全体を落とさない）", async () => {
    graphqlFetchMock.mockRejectedValueOnce(
      new ShopifyRequestError({ kind: "throttled", operation: "Products" }),
    );

    const state = await getRecommendedProducts(4);

    expect(state).toEqual({
      status: "error",
      error: {
        code: "THROTTLED",
        userMessage: "ただいま混み合っています。少し時間をおいて再度お試しください。",
      },
    });
  });
});
