import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { graphqlFetch, type GraphqlRequest } from "./client";
import { ShopifyRequestError, type ShopifyError } from "./errors";

const shopSchema = z.object({ shop: z.object({ name: z.string() }) });

const baseRequest: GraphqlRequest<z.infer<typeof shopSchema>> = {
  operationName: "ShopName",
  document: "query ShopName { shop { name } }",
  schema: shopSchema,
  cache: { kind: "no-store" },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** graphqlFetch が投げた ShopifyError を取り出す */
async function captureError(promise: Promise<unknown>): Promise<ShopifyError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ShopifyRequestError) return error.error;
    throw error;
  }
  throw new Error("例外になるはずが成功した");
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("SHOPIFY_STORE_DOMAIN", "mono-and-co.myshopify.com");
  vi.stubEnv("SHOPIFY_STOREFRONT_ACCESS_TOKEN", "test-public-token");
  vi.stubEnv("SHOPIFY_API_VERSION", "2026-10");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.useRealTimers();
});

describe("graphqlFetch", () => {
  it("200 で data がスキーマに合えば、検証済みの data を返す", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "MONO & CO." } } }));

    await expect(graphqlFetch(baseRequest)).resolves.toEqual({ shop: { name: "MONO & CO." } });
  });

  it("エンドポイント・ヘッダ・本文を正しく組み立てる", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "x" } } }));

    await graphqlFetch({ ...baseRequest, variables: { first: 3 } });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://mono-and-co.myshopify.com/api/2026-10/graphql.json");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": "test-public-token",
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      query: baseRequest.document,
      variables: { first: 3 },
      operationName: "ShopName",
    });
    expect(init?.cache).toBe("no-store");
  });

  it("revalidate 指定は next.revalidate と next.tags に変換する", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "x" } } }));

    await graphqlFetch({
      ...baseRequest,
      cache: { kind: "revalidate", seconds: 300, tags: ["products"] },
    });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.next).toEqual({ revalidate: 300, tags: ["products"] });
    expect(init?.cache).toBeUndefined();
  });

  it("GraphQL の errors に THROTTLED があれば throttled", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
    );

    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "throttled",
      operation: "ShopName",
    });
  });

  it("GraphQL の errors に ACCESS_DENIED があれば unauthorized（設定ミス）", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ errors: [{ message: "denied", extensions: { code: "ACCESS_DENIED" } }] }),
    );

    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "unauthorized",
      code: "ACCESS_DENIED",
    });
  });

  it("HTTP 500 は http、429 は throttled、401 は unauthorized", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("error", { status: 500, headers: { "x-request-id": "req-1" } }),
    );
    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "http",
      status: 500,
      requestId: "req-1",
    });

    fetchMock.mockResolvedValueOnce(new Response("slow down", { status: 429 }));
    await expect(captureError(graphqlFetch(baseRequest))).resolves.toMatchObject({
      kind: "throttled",
    });

    fetchMock.mockResolvedValueOnce(new Response("no", { status: 401 }));
    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "unauthorized",
      code: "HTTP_401",
    });
  });

  it("fetch 自体の失敗（タイムアウト等）は network", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));

    await expect(captureError(graphqlFetch(baseRequest))).resolves.toMatchObject({
      kind: "network",
    });
  });

  it("data の形がスキーマと違えば invalid-response（黙って通さない）", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { title: "形が違う" } } }));

    const error = await captureError(graphqlFetch(baseRequest));
    expect(error.kind).toBe("invalid-response");
  });

  it("retryOnThrottle が true なら、THROTTLED のとき 300ms 待って1回だけ再試行する", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "retry ok" } } }));

    const promise = graphqlFetch({ ...baseRequest, retryOnThrottle: true });
    await vi.advanceTimersByTimeAsync(300);

    await expect(promise).resolves.toEqual({ shop: { name: "retry ok" } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retryOnThrottle を指定しない（ミューテーション）なら再試行しない", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
    );

    const error = await captureError(graphqlFetch(baseRequest));
    expect(error.kind).toBe("throttled");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
