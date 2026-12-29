import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartId, LineId, VariantId } from "@/domain/ids";
import { graphqlFetch, type GraphqlRequest } from "@/services/shopify/client";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { fixtures } from "@/test/fixtures/shopify/load";
import { AppFailure } from "./app-error";
import {
  addVariantToCart,
  createCheckoutUrl,
  getCart,
  removeLine,
  updateLineQuantity,
} from "./cart";
import { clearCartId, readCartId, saveCartId } from "./cart-cookie";

// 通信と Cookie を差し替え、カートのユースケース（流れ）だけを確かめる
vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }));
vi.mock("./cart-cookie", () => ({
  readCartId: vi.fn(),
  saveCartId: vi.fn(),
  clearCartId: vi.fn(),
}));

const graphqlFetchMock = vi.mocked(graphqlFetch);
const readCartIdMock = vi.mocked(readCartId);

const COOKIE_CART_ID = "gid://shopify/Cart/old-cart?key=old-secret" as CartId;
const NEW_CART_ID =
  "gid://shopify/Cart/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c";
const VARIANT_ID = "gid://shopify/ProductVariant/9101000000005" as VariantId;
const EXISTING_LINE_ID =
  "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q" as LineId;

function rawCart() {
  return fixtures.cart().data.cart;
}

/** 次の graphqlFetch の呼び出しに、data をスキーマで検証して返させる */
function respond(data: unknown) {
  graphqlFetchMock.mockImplementationOnce(async (request: GraphqlRequest<unknown>) =>
    request.schema.parse(data),
  );
}

function mutationPayload(cart: unknown, userErrors: unknown[] = [], warnings: unknown[] = []) {
  return { cart, userErrors, warnings };
}

/** 呼ばれた operationName の一覧 */
function operations() {
  return graphqlFetchMock.mock.calls.map(([request]) => request.operationName);
}

beforeEach(() => {
  graphqlFetchMock.mockReset();
  readCartIdMock.mockReset();
  vi.mocked(saveCartId).mockReset();
  vi.mocked(clearCartId).mockReset();
});

describe("getCart", () => {
  it("Cookie が無ければ Shopify を呼ばずに空のカート", async () => {
    readCartIdMock.mockResolvedValue(null);

    const cart = await getCart();

    expect(cart.totalQuantity).toBe(0);
    expect(graphqlFetchMock).not.toHaveBeenCalled();
  });

  it("Cookie があれば no-store で取得し、画面用の Cart にする", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });

    const cart = await getCart();

    expect(cart.totalQuantity).toBe(3);
    expect(graphqlFetchMock.mock.calls[0]?.[0]).toMatchObject({
      operationName: "Cart",
      variables: { cartId: COOKIE_CART_ID },
      cache: { kind: "no-store" },
    });
  });

  it("失効（cart が null）ならエラーにせず空のカート（Cookie はここでは消さない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: null });

    await expect(getCart()).resolves.toMatchObject({ totalQuantity: 0, lines: [] });
    expect(clearCartId).not.toHaveBeenCalled();
  });
});

describe("addVariantToCart", () => {
  it("Cookie が無ければ cartCreate し、新しいカート ID を Cookie に保存する", async () => {
    readCartIdMock.mockResolvedValue(null);
    respond({ cartCreate: mutationPayload(rawCart()) });

    const result = await addVariantToCart(VARIANT_ID);

    expect(operations()).toEqual(["CartCreate"]);
    expect(graphqlFetchMock.mock.calls[0]?.[0].variables).toEqual({
      lines: [{ merchandiseId: VARIANT_ID, quantity: 1 }],
    });
    expect(saveCartId).toHaveBeenCalledWith(NEW_CART_ID);
    expect(result.cart.totalQuantity).toBe(3);
    // 返り値（ブラウザに返るもの）にカート ID は含まれない
    expect(JSON.stringify(result)).not.toContain("gid://shopify/Cart/");
  });

  it("Cookie があれば cartLinesAdd。カート操作は自動再試行しない", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cartLinesAdd: mutationPayload(rawCart()) });

    await addVariantToCart(VARIANT_ID);

    expect(operations()).toEqual(["CartLinesAdd"]);
    expect(graphqlFetchMock.mock.calls[0]?.[0].retryOnThrottle).toBeUndefined();
    expect(saveCartId).toHaveBeenCalledTimes(1);
  });

  it("カートが失効していたら Cookie を消し、新しいカートを1回だけ作る", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    // Shopify は cart を null にせず、userErrors と一緒に代わりのカートを返してくる
    respond({
      cartLinesAdd: mutationPayload(rawCart(), [
        { field: ["cartId"], message: "The specified cart does not exist.", code: "INVALID" },
      ]),
    });
    respond({ cartCreate: mutationPayload(rawCart()) });

    await addVariantToCart(VARIANT_ID);

    expect(clearCartId).toHaveBeenCalledTimes(1);
    expect(operations()).toEqual(["CartLinesAdd", "CartCreate"]);
    expect(saveCartId).toHaveBeenCalledWith(NEW_CART_ID);
  });

  it("商品側の userErrors は user-error。カートは消さない", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({
      cartLinesAdd: mutationPayload(rawCart(), [
        {
          field: ["lines", "0", "merchandiseId"],
          message: "invalid",
          code: "INVALID_MERCHANDISE_LINE",
        },
      ]),
    });

    await expect(addVariantToCart(VARIANT_ID)).rejects.toBeInstanceOf(ShopifyRequestError);
    expect(clearCartId).not.toHaveBeenCalled();
    expect(saveCartId).not.toHaveBeenCalled();
  });

  it("warnings は CartNotice にして返す（エラーにしない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond(fixtures.cartLinesAddWarning().data);

    const result = await addVariantToCart(VARIANT_ID);

    expect(result.notices).toEqual([
      expect.objectContaining({ code: "STOCK_REDUCED", message: "在庫の都合で数量を変更しました" }),
    ]);
  });
});

describe("在庫切れで追加できず、Shopify のカートに数量 0 の行が残ったとき", () => {
  /** 2行目が数量 0 になったカート */
  function rawCartWithEmptyLine() {
    const raw = rawCart();
    const nodes = raw.lines.nodes.map((line, index) =>
      index === 1 ? { ...line, quantity: 0 } : line,
    );
    return { ...raw, lines: { ...raw.lines, nodes } };
  }
  const OUT_OF_STOCK = { code: "MERCHANDISE_OUT_OF_STOCK", message: "x", target: "" };

  it("その行を Shopify のカートからも取り除き、知らせは返す", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cartLinesAdd: mutationPayload(rawCartWithEmptyLine(), [], [OUT_OF_STOCK]) });
    respond({ cartLinesRemove: mutationPayload(rawCart()) });

    const result = await addVariantToCart(VARIANT_ID);

    expect(operations()).toEqual(["CartLinesAdd", "CartLinesRemove"]);
    expect(graphqlFetchMock.mock.calls[1]?.[0].variables).toEqual({
      cartId: NEW_CART_ID,
      lineIds: [rawCart().lines.nodes[1]?.id],
    });
    expect(result.cart.lines.map((line) => line.id)).toEqual([EXISTING_LINE_ID]);
    expect(result.notices).toEqual([expect.objectContaining({ code: "ITEM_UNAVAILABLE" })]);
  });

  it("取り除くのに失敗しても、もとの操作は成功のまま返す", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cartLinesAdd: mutationPayload(rawCartWithEmptyLine(), [], [OUT_OF_STOCK]) });
    graphqlFetchMock.mockRejectedValueOnce(new Error("network"));

    const result = await addVariantToCart(VARIANT_ID);

    expect(result.cart.lines.map((line) => line.id)).toEqual([EXISTING_LINE_ID]);
    consoleError.mockRestore();
  });
});

describe("updateLineQuantity / removeLine", () => {
  it("いまのカートにある行だけを更新する", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });
    respond({ cartLinesUpdate: mutationPayload(rawCart()) });

    await updateLineQuantity(EXISTING_LINE_ID, 3);

    expect(operations()).toEqual(["Cart", "CartLinesUpdate"]);
    expect(graphqlFetchMock.mock.calls[1]?.[0].variables).toEqual({
      cartId: COOKIE_CART_ID,
      lines: [{ id: EXISTING_LINE_ID, quantity: 3 }],
    });
  });

  it("カートに無い行 ID は VALIDATION。Shopify には渡さない", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });

    const otherLine = "gid://shopify/CartLine/someone-else?cart=x" as LineId;
    await expect(removeLine(otherLine)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(operations()).toEqual(["Cart"]);
  });

  it("Cookie が無いのに行の操作が来たら VALIDATION", async () => {
    readCartIdMock.mockResolvedValue(null);
    await expect(updateLineQuantity(EXISTING_LINE_ID, 2)).rejects.toBeInstanceOf(AppFailure);
  });

  it("カートが失効していたら Cookie を消して空のカートを返す", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: null });

    const result = await removeLine(EXISTING_LINE_ID);

    expect(result.cart.lines).toEqual([]);
    expect(clearCartId).toHaveBeenCalledTimes(1);
  });
});

describe("createCheckoutUrl", () => {
  it("最新のカートを取り直し、検証済みの checkoutUrl を返す（自動再試行しない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });

    const url = await createCheckoutUrl();

    expect(url).toMatch(/^https:\/\/mono-and-co\.myshopify\.com\/cart\/c\//);
    expect(graphqlFetchMock.mock.calls[0]?.[0].retryOnThrottle).toBe(false);
  });

  it("Cookie が無い・行が無いなら CART_EMPTY", async () => {
    readCartIdMock.mockResolvedValue(null);
    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EMPTY" });

    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: { ...rawCart(), lines: { nodes: [] } } });
    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EMPTY" });
  });

  it("数量 0 の行（在庫切れで追加できなかった商品）しか無いなら CART_EMPTY", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    const raw = rawCart();
    const nodes = raw.lines.nodes.map((line) => ({ ...line, quantity: 0 }));
    respond({ cart: { ...raw, lines: { ...raw.lines, nodes } } });

    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EMPTY" });
  });

  it("失効していたら CART_EXPIRED（Cookie は消す）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: null });

    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EXPIRED" });
    expect(clearCartId).toHaveBeenCalledTimes(1);
  });

  it("checkoutUrl が Shopify 以外を指していたら INVALID_RESPONSE（遷移させない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: { ...rawCart(), checkoutUrl: "https://evil.example/pay" } });

    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
