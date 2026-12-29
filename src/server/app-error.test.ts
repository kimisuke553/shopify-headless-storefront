import { afterEach, describe, expect, it, vi } from "vitest";
import { MappingError } from "@/mappers/mapping-error";
import { ShopifyEnvError } from "@/services/shopify/env";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { AppFailure, USER_MESSAGES, classifyError, redactSecrets, toAppError } from "./app-error";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("classifyError（例外 → 画面用の AppError）", () => {
  it("通信失敗・HTTP エラーは NETWORK", () => {
    expect(classifyError(new ShopifyRequestError({ kind: "network" })).code).toBe("NETWORK");
    expect(classifyError(new ShopifyRequestError({ kind: "http", status: 503 })).code).toBe(
      "NETWORK",
    );
  });

  it("THROTTLED は「混み合っています」の文言", () => {
    const appError = classifyError(
      new ShopifyRequestError({ kind: "throttled", operation: "Products" }),
    );
    expect(appError).toEqual({ code: "THROTTLED", userMessage: USER_MESSAGES.THROTTLED });
    expect(appError.userMessage).toContain("混み合っています");
  });

  it("Zod の失敗（invalid-response）と MappingError は INVALID_RESPONSE", () => {
    expect(
      classifyError(new ShopifyRequestError({ kind: "invalid-response", detail: "x" })).code,
    ).toBe("INVALID_RESPONSE");
    expect(classifyError(new MappingError("USD")).code).toBe("INVALID_RESPONSE");
  });

  it("トークンの権限不足・環境変数の不足は UNAUTHORIZED（画面は汎用の文言）", () => {
    expect(
      classifyError(new ShopifyRequestError({ kind: "unauthorized", code: "ACCESS_DENIED" })),
    ).toEqual({ code: "UNAUTHORIZED", userMessage: USER_MESSAGES.UNAUTHORIZED });
    expect(classifyError(new ShopifyEnvError(["SHOPIFY_STORE_DOMAIN"])).code).toBe("UNAUTHORIZED");
  });

  it("カートの userErrors は USER_ERROR。在庫切れのコードは専用の文言", () => {
    expect(
      classifyError(new ShopifyRequestError({ kind: "user-error", code: "INVALID", message: "x" })),
    ).toEqual({ code: "USER_ERROR", userMessage: USER_MESSAGES.USER_ERROR });
    expect(
      classifyError(
        new ShopifyRequestError({
          kind: "user-error",
          code: "MERCHANDISE_OUT_OF_STOCK",
          message: "x",
        }),
      ).userMessage,
    ).toBe("在庫切れのため追加できませんでした。");
  });

  it("AppFailure はそのコードの文言", () => {
    expect(classifyError(new AppFailure("CART_EXPIRED")).userMessage).toBe(
      USER_MESSAGES.CART_EXPIRED,
    );
  });

  it("知らない例外は UNKNOWN。生の message を画面用の文言に入れない", () => {
    const appError = classifyError(new Error("token=abc を含む内部エラー"));
    expect(appError.code).toBe("UNKNOWN");
    expect(appError.userMessage).not.toContain("token");
  });
});

describe("redactSecrets / toAppError のログ", () => {
  it("カート ID の ?key= と ID 本体を伏せる", () => {
    expect(redactSecrets("cart gid://shopify/Cart/c1-abc?key=secret123 failed")).toBe(
      "cart gid://shopify/Cart/***?key=*** failed",
    );
  });

  it("toAppError はサーバーのログに伏せた詳細を出し、AppError を返す", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    const appError = toAppError(
      new Error("failed for gid://shopify/Cart/c1-abc?key=secret123"),
      "test",
    );

    expect(appError.code).toBe("UNKNOWN");
    const logged = String(spy.mock.calls[0]?.[0]);
    expect(logged).toContain("[test] UNKNOWN");
    expect(logged).not.toContain("secret123");
  });
});
