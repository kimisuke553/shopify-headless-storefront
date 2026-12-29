"use server";

import { z } from "zod";
import { MAX_QUANTITY, MIN_QUANTITY, type CartMutationPayload } from "@/domain/cart";
import type { CheckoutUrl } from "@/domain/checkout";
import { asLineId, asVariantId } from "@/domain/ids";
import type { ActionResult } from "@/domain/result";
import { AppFailure, toAppError } from "@/server/app-error";
import { addVariantToCart, createCheckoutUrl, removeLine, updateLineQuantity } from "@/server/cart";

/*
 * カート操作の Server Actions（ブラウザから呼べるサーバーの関数）。
 * - 受け取るのは「どの商品を」「どの行を何個に」だけ。カート ID は引数にも返り値にも出さない（Cookie から読む）。
 * - ブラウザから来る値は信用しない。必ず Zod で検証してから server/ に渡す。
 * - 例外を投げっぱなしにせず、必ず ActionResult に畳んで返す。
 * - "use server" のファイルから export できるのは async 関数だけ。
 */

const variantIdSchema = z.string().startsWith("gid://shopify/ProductVariant/").max(200);
const lineIdSchema = z.string().startsWith("gid://shopify/CartLine/").max(500);

const addToCartInputSchema = z.object({ variantId: variantIdSchema });
const updateQuantityInputSchema = z.object({
  lineId: lineIdSchema,
  quantity: z.number().int().min(MIN_QUANTITY).max(MAX_QUANTITY),
});
const removeLineInputSchema = z.object({ lineId: lineIdSchema });

const CHECKOUT_FAILED_MESSAGE =
  "チェックアウトに進めませんでした。時間をおいて再度お試しください。";

/** 入力が不正だったときの返り値（改ざんの可能性があるのでログにも残す） */
function invalidInput(context: string): ActionResult<never> {
  return { ok: false, error: toAppError(new AppFailure("VALIDATION"), context) };
}

/** カートに1点追加する */
export async function addToCart(input: {
  variantId: string;
}): Promise<ActionResult<CartMutationPayload>> {
  const parsed = addToCartInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput("addToCart");

  try {
    const data = await addVariantToCart(asVariantId(parsed.data.variantId));
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toAppError(error, "addToCart") };
  }
}

/** 行の数量を変える（1〜10） */
export async function updateCartLineQuantity(input: {
  lineId: string;
  quantity: number;
}): Promise<ActionResult<CartMutationPayload>> {
  const parsed = updateQuantityInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput("updateCartLineQuantity");

  try {
    const data = await updateLineQuantity(asLineId(parsed.data.lineId), parsed.data.quantity);
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toAppError(error, "updateCartLineQuantity") };
  }
}

/** 行を削除する */
export async function removeCartLine(input: {
  lineId: string;
}): Promise<ActionResult<CartMutationPayload>> {
  const parsed = removeLineInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput("removeCartLine");

  try {
    const data = await removeLine(asLineId(parsed.data.lineId));
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toAppError(error, "removeCartLine") };
  }
}

/** 「購入に進む」：最新のカートから検証済みの checkoutUrl を返す */
export async function beginCheckout(): Promise<ActionResult<{ url: CheckoutUrl }>> {
  try {
    const url = await createCheckoutUrl();
    return { ok: true, data: { url } };
  } catch (error) {
    const appError = toAppError(error, "beginCheckout");
    // 空カート・失効はそれぞれの文言、それ以外（通信・混雑・想定外の応答）はチェックアウト用の案内にそろえる
    if (appError.code === "CART_EMPTY" || appError.code === "CART_EXPIRED") {
      return { ok: false, error: appError };
    }
    return { ok: false, error: { code: appError.code, userMessage: CHECKOUT_FAILED_MESSAGE } };
  }
}
