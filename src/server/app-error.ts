import "server-only";
import type { AppError, AppErrorCode } from "@/domain/result";
import { MappingError } from "@/mappers/mapping-error";
import { ShopifyEnvError } from "@/services/shopify/env";
import { isShopifyRequestError, type ShopifyError } from "@/services/shopify/errors";

/** 画面に出してよい文言（設計書 §6.6）。生のエラーメッセージは使わない */
export const USER_MESSAGES: Record<AppErrorCode, string> = {
  NETWORK: "読み込みに失敗しました。通信状況を確認して、もう一度お試しください。",
  THROTTLED: "ただいま混み合っています。少し時間をおいて再度お試しください。",
  UNAUTHORIZED: "エラーが発生しました。時間をおいて再度お試しください。",
  INVALID_RESPONSE: "エラーが発生しました。時間をおいて再度お試しください。",
  USER_ERROR: "カートを更新できませんでした。内容を確認して、もう一度お試しください。",
  VALIDATION: "入力の内容を確認してください。",
  CART_EMPTY: "カートに商品がありません。",
  CART_EXPIRED: "カートの有効期限が切れました。お手数ですが、商品を選び直してください。",
  UNKNOWN: "エラーが発生しました。時間をおいて再度お試しください。",
};

const OUT_OF_STOCK_MESSAGE = "在庫切れのため追加できませんでした。";
const OUT_OF_STOCK_CODES = new Set(["MERCHANDISE_OUT_OF_STOCK", "MERCHANDISE_NOT_ENOUGH_STOCK"]);

/**
 * アプリ自身が「この種類の失敗です」と決めて投げるための例外。
 * 例：存在しない行の操作（VALIDATION）、空カートでのチェックアウト（CART_EMPTY）。
 */
export class AppFailure extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, detail?: string) {
    super(detail ?? code);
    this.name = "AppFailure";
    this.code = code;
  }
}

function codeFromShopifyError(error: ShopifyError): AppErrorCode {
  switch (error.kind) {
    case "network":
    case "http":
      return "NETWORK";
    case "throttled":
      return "THROTTLED";
    case "unauthorized":
      return "UNAUTHORIZED";
    case "invalid-response":
      return "INVALID_RESPONSE";
    case "user-error":
      return "USER_ERROR";
  }
}

/** 例外 → AppError（ログは出さない純粋な対応表。テストしやすくするため分けている） */
export function classifyError(error: unknown): AppError {
  if (error instanceof AppFailure) {
    return { code: error.code, userMessage: USER_MESSAGES[error.code] };
  }
  if (isShopifyRequestError(error)) {
    const code = codeFromShopifyError(error.error);
    if (error.error.kind === "user-error" && OUT_OF_STOCK_CODES.has(error.error.code)) {
      return { code, userMessage: OUT_OF_STOCK_MESSAGE };
    }
    return { code, userMessage: USER_MESSAGES[code] };
  }
  if (error instanceof MappingError) {
    return { code: "INVALID_RESPONSE", userMessage: USER_MESSAGES.INVALID_RESPONSE };
  }
  if (error instanceof ShopifyEnvError) {
    // 環境変数の設定ミス。画面には汎用の文言だけを出す
    return { code: "UNAUTHORIZED", userMessage: USER_MESSAGES.UNAUTHORIZED };
  }
  return { code: "UNKNOWN", userMessage: USER_MESSAGES.UNKNOWN };
}

/** ログに出す前に秘密を伏せる（カート ID の ?key= と、カート ID そのもの） */
export function redactSecrets(text: string): string {
  return text
    .replace(/key=[^&\s"']+/g, "key=***")
    .replace(/gid:\/\/shopify\/Cart\/[^\s?"']+/g, "gid://shopify/Cart/***");
}

function describeError(error: unknown): string {
  if (isShopifyRequestError(error)) {
    const shopifyError = error.error;
    if (shopifyError.kind === "network") {
      // cause（元の例外）は JSON にできないので、名前とメッセージだけを出す
      const cause = shopifyError.cause;
      const causeText = cause instanceof Error ? `${cause.name}: ${cause.message}` : "unknown";
      return `ShopifyRequestError network cause=${causeText}`;
    }
    return `ShopifyRequestError ${JSON.stringify(shopifyError)}`;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}${error.stack ? `\n${error.stack}` : ""}`;
  }
  return String(error);
}

/** サーバーのログに伏せた形で出す（画面には出さない） */
export function logServerError(context: string, appError: AppError, error: unknown): void {
  const hint =
    appError.code === "UNAUTHORIZED"
      ? "（設定ミスの可能性：.env.local のドメイン・トークン・Headless の権限を確認）"
      : "";
  console.error(redactSecrets(`[${context}] ${appError.code}${hint} ${describeError(error)}`));
}

export function logServerWarning(context: string, message: string): void {
  console.warn(redactSecrets(`[${context}] ${message}`));
}

/** 例外を AppError に翻訳し、詳細はサーバーのログにだけ残す */
export function toAppError(error: unknown, context: string): AppError {
  const appError = classifyError(error);
  logServerError(context, appError, error);
  return appError;
}
