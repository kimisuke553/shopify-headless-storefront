import "server-only";
import { cache } from "react";
import { EMPTY_CART, type Cart, type CartMutationPayload } from "@/domain/cart";
import type { CheckoutUrl } from "@/domain/checkout";
import type { CartId, LineId, VariantId } from "@/domain/ids";
import { extractCartId, extractCheckoutUrl, mapCart, warningsToNotices } from "@/mappers/cart";
import { graphqlFetch } from "@/services/shopify/client";
import {
  CART,
  CART_CREATE,
  CART_LINES_ADD,
  CART_LINES_REMOVE,
  CART_LINES_UPDATE,
} from "@/services/shopify/documents/cart";
import { ShopifyRequestError } from "@/services/shopify/errors";
import {
  cartCreateDataSchema,
  cartDataSchema,
  cartLinesAddDataSchema,
  cartLinesRemoveDataSchema,
  cartLinesUpdateDataSchema,
  type RawCart,
  type RawCartMutationPayload,
} from "@/services/shopify/schemas";
import { AppFailure, toAppError } from "./app-error";
import { clearCartId, readCartId, saveCartId } from "./cart-cookie";

/** カートは自分だけの・書き換わるデータなので、絶対にキャッシュしない */
const NO_STORE = { kind: "no-store" } as const;

const EMPTY_PAYLOAD: CartMutationPayload = { cart: EMPTY_CART, notices: [] };

/** Cookie の ID でカートを読む（失効していれば null）。読み取りなので THROTTLED は1回だけ再試行 */
async function fetchRawCart(cartId: CartId, retryOnThrottle: boolean): Promise<RawCart | null> {
  const data = await graphqlFetch({
    operationName: "Cart",
    document: CART,
    variables: { cartId },
    schema: cartDataSchema,
    cache: NO_STORE,
    retryOnThrottle,
  });
  return data.cart;
}

/**
 * 画面に出すカート（layout のバッジ・ドロワー・/cart の初期値）。
 * React の cache() で、同じリクエストの中では Shopify への問い合わせを1回にまとめる。
 *
 * 失効していたら空のカートを返す（エラー画面にしない）。
 * ここは Server Component から呼ばれ、Cookie を書き換えられないので、Cookie の削除は次のカート操作に任せる。
 */
export const getCart = cache(async (): Promise<Cart> => {
  const cartId = await readCartId();
  if (cartId === null) return EMPTY_CART;

  const raw = await fetchRawCart(cartId, true);
  return raw === null ? EMPTY_CART : mapCart(raw);
});

/**
 * 操作の対象のカートが見つからない（失効・存在しない ID）ときの返り方か。
 * このとき Shopify は cart を null にするとは限らず、代わりのカートを入れて返してくることがある。
 * だから cart の有無ではなく、userErrors が cartId を指しているかで判定する。
 */
function isMissingCart(payload: RawCartMutationPayload): boolean {
  return (
    payload.userErrors.some((error) => error.field?.includes("cartId") === true) ||
    (payload.cart === null && payload.userErrors.length === 0)
  );
}

/**
 * 在庫切れで追加できなかった商品の、数量 0 の行を Shopify のカートから取り除く。
 * 残しておくと、その後のどの操作にも「在庫切れ」の warning が付き、関係のない知らせが出続ける。
 * もとの操作は済んでいるので、ここで失敗しても記録だけして続ける（画面には mapCart が出さない）。
 */
async function discardEmptyLines(cart: RawCart): Promise<void> {
  const lineIds = cart.lines.nodes.filter((line) => line.quantity === 0).map((line) => line.id);
  if (lineIds.length === 0) return;

  try {
    await graphqlFetch({
      operationName: "CartLinesRemove",
      document: CART_LINES_REMOVE,
      variables: { cartId: extractCartId(cart), lineIds },
      schema: cartLinesRemoveDataSchema,
      cache: NO_STORE,
    });
  } catch (error) {
    toAppError(error, "discardEmptyLines");
  }
}

/**
 * ミューテーションの結果を確かめて、画面用の形にする。
 * userErrors があれば失敗（操作は適用されていない）。warnings は CartNotice にして返す。
 * 成功したら Cookie を保存し直して、有効期限（30日）を延ばす。
 */
async function completeMutation(
  payload: RawCartMutationPayload,
  operationName: string,
): Promise<CartMutationPayload> {
  const [firstError] = payload.userErrors;
  if (firstError !== undefined) {
    throw new ShopifyRequestError({
      kind: "user-error",
      code: firstError.code ?? "UNKNOWN",
      message: firstError.message,
    });
  }
  if (payload.cart === null) {
    throw new ShopifyRequestError({
      kind: "invalid-response",
      detail: `${operationName}: cart が null です`,
    });
  }

  await saveCartId(extractCartId(payload.cart));
  await discardEmptyLines(payload.cart);
  return { cart: mapCart(payload.cart), notices: warningsToNotices(payload.warnings) };
}

/** 新しいカートを作って1点入れる。カート操作は自動で再試行しない（二重追加を防ぐ） */
async function createCartWith(variantId: VariantId): Promise<CartMutationPayload> {
  const data = await graphqlFetch({
    operationName: "CartCreate",
    document: CART_CREATE,
    variables: { lines: [{ merchandiseId: variantId, quantity: 1 }] },
    schema: cartCreateDataSchema,
    cache: NO_STORE,
  });
  return completeMutation(data.cartCreate, "CartCreate");
}

/**
 * カートに1点追加する。
 * Cookie にカートが無ければ作る。あれば行を追加し、失効していたら Cookie を消して1回だけ作り直す。
 */
export async function addVariantToCart(variantId: VariantId): Promise<CartMutationPayload> {
  const cartId = await readCartId();
  if (cartId === null) {
    return createCartWith(variantId);
  }

  const data = await graphqlFetch({
    operationName: "CartLinesAdd",
    document: CART_LINES_ADD,
    variables: { cartId, lines: [{ merchandiseId: variantId, quantity: 1 }] },
    schema: cartLinesAddDataSchema,
    cache: NO_STORE,
  });

  if (isMissingCart(data.cartLinesAdd)) {
    await clearCartId();
    return createCartWith(variantId);
  }
  return completeMutation(data.cartLinesAdd, "CartLinesAdd");
}

/**
 * 更新・削除の前に、いまのカートを読み、lineId がその中にあるかを確かめる。
 * 失効していれば null（呼び出し側で空カートに戻す）。
 */
async function loadCartForLine(lineId: LineId): Promise<{ cartId: CartId } | null> {
  const cartId = await readCartId();
  if (cartId === null) {
    throw new AppFailure("VALIDATION", "カートが無いのに行の操作が来ました");
  }

  const raw = await fetchRawCart(cartId, true);
  if (raw === null) {
    await clearCartId();
    return null;
  }
  if (!raw.lines.nodes.some((line) => line.id === lineId)) {
    // 他人のカートの行・改ざんされた ID は Shopify に渡さない
    throw new AppFailure("VALIDATION", "カートに存在しない行です");
  }
  return { cartId };
}

/** 行の数量を変える（数量 1〜10 の検証は Server Action の入口で済んでいる） */
export async function updateLineQuantity(
  lineId: LineId,
  quantity: number,
): Promise<CartMutationPayload> {
  const target = await loadCartForLine(lineId);
  if (target === null) return EMPTY_PAYLOAD;

  const data = await graphqlFetch({
    operationName: "CartLinesUpdate",
    document: CART_LINES_UPDATE,
    variables: { cartId: target.cartId, lines: [{ id: lineId, quantity }] },
    schema: cartLinesUpdateDataSchema,
    cache: NO_STORE,
  });

  if (isMissingCart(data.cartLinesUpdate)) {
    await clearCartId();
    return EMPTY_PAYLOAD;
  }
  return completeMutation(data.cartLinesUpdate, "CartLinesUpdate");
}

/** 行を削除する */
export async function removeLine(lineId: LineId): Promise<CartMutationPayload> {
  const target = await loadCartForLine(lineId);
  if (target === null) return EMPTY_PAYLOAD;

  const data = await graphqlFetch({
    operationName: "CartLinesRemove",
    document: CART_LINES_REMOVE,
    variables: { cartId: target.cartId, lineIds: [lineId] },
    schema: cartLinesRemoveDataSchema,
    cache: NO_STORE,
  });

  if (isMissingCart(data.cartLinesRemove)) {
    await clearCartId();
    return EMPTY_PAYLOAD;
  }
  return completeMutation(data.cartLinesRemove, "CartLinesRemove");
}

/**
 * 「購入に進む」：最新のカートを取り直して checkoutUrl を検証して返す。
 * 遷移の直前なので自動再試行はしない（混み合っていたら案内を出して、押し直してもらう）。
 */
export async function createCheckoutUrl(): Promise<CheckoutUrl> {
  const cartId = await readCartId();
  if (cartId === null) throw new AppFailure("CART_EMPTY");

  const raw = await fetchRawCart(cartId, false);
  if (raw === null) {
    await clearCartId();
    throw new AppFailure("CART_EXPIRED");
  }
  // 画面と同じ基準で空かどうかを決める（数量 0 の行しか無いカートも空とみなす）
  if (mapCart(raw).lines.length === 0) throw new AppFailure("CART_EMPTY");

  const url = extractCheckoutUrl(raw);
  if (url === null) {
    throw new AppFailure(
      "INVALID_RESPONSE",
      "checkoutUrl が https の Shopify ドメインではありません",
    );
  }
  return url;
}
