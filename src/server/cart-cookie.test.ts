import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CART_COOKIE_NAME,
  cartCookieOptions,
  clearCartId,
  readCartId,
  saveCartId,
} from "./cart-cookie";
import type { CartId } from "@/domain/ids";

// next/headers の cookies() を、テスト用の入れ物に差し替える
const store = { get: vi.fn(), set: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => store }));

const CART_ID = "gid://shopify/Cart/abc123?key=secret" as CartId;

beforeEach(() => {
  store.get.mockReset();
  store.set.mockReset();
});

describe("cart-cookie", () => {
  it("名前は mono_cart、HttpOnly・SameSite=Lax・Path=/・30日", () => {
    expect(CART_COOKIE_NAME).toBe("mono_cart");
    expect(cartCookieOptions()).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  });

  it("Secure は本番（NODE_ENV=production）だけ true", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(cartCookieOptions().secure).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(cartCookieOptions().secure).toBe(true);
  });

  it("saveCartId は ?key= を含めて丸ごと保存する", async () => {
    await saveCartId(CART_ID);
    expect(store.set).toHaveBeenCalledWith(
      "mono_cart",
      "gid://shopify/Cart/abc123?key=secret",
      expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
    );
  });

  it("readCartId は Cookie の値を CartId にして返す。無い・形が違うなら null", async () => {
    store.get.mockReturnValueOnce({ value: "gid://shopify/Cart/abc123?key=secret" });
    await expect(readCartId()).resolves.toBe("gid://shopify/Cart/abc123?key=secret");

    store.get.mockReturnValueOnce(undefined);
    await expect(readCartId()).resolves.toBeNull();

    store.get.mockReturnValueOnce({ value: "tampered-value" });
    await expect(readCartId()).resolves.toBeNull();
  });

  it("clearCartId は Max-Age=0 で上書きして消す", async () => {
    await clearCartId();
    expect(store.set).toHaveBeenCalledWith(
      "mono_cart",
      "",
      expect.objectContaining({ maxAge: 0, httpOnly: true }),
    );
  });
});
