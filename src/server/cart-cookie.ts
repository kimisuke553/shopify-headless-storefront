import "server-only";
import { cookies } from "next/headers";
import type { CartId } from "@/domain/ids";
import { parseCartId } from "@/mappers/cart";

/** カート ID を入れる Cookie の名前 */
export const CART_COOKIE_NAME = "mono_cart";

/** 30日（秒）。カート操作が成功するたびに保存し直して延長する */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** Cookie の属性（設計書 §6.3） */
export function cartCookieOptions() {
  return {
    // JavaScript（document.cookie）から読めない。XSS があっても ?key= を盗まれない
    httpOnly: true,
    // 本番（HTTPS）だけ Secure。開発の http://localhost では付けない
    secure: process.env.NODE_ENV === "production",
    // 他サイトからの POST には付かないが、Shopify のチェックアウトから戻る通常の遷移では送られる
    sameSite: "lax" as const,
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  };
}

/** Cookie からカート ID を読む。無い・形が違うなら null */
export async function readCartId(): Promise<CartId | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(CART_COOKIE_NAME)?.value;
  return value ? parseCartId(value) : null;
}

/**
 * カート ID を丸ごと（?key= を含めて）保存する。
 * 値の URL エンコードは Next.js が行うので、ここでは encodeURIComponent しない。
 * Cookie を書き換えられるのは Server Action（と Route Handler）の中だけ。
 */
export async function saveCartId(cartId: CartId): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(CART_COOKIE_NAME, cartId, cartCookieOptions());
}

/** カートが失効していたときに Cookie を消す（Max-Age=0） */
export async function clearCartId(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(CART_COOKIE_NAME, "", { ...cartCookieOptions(), maxAge: 0 });
}
