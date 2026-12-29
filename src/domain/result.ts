export type AppErrorCode =
  | "NETWORK" // 通信失敗・タイムアウト
  | "THROTTLED" // 混み合い（429 相当）
  | "UNAUTHORIZED" // トークン・権限の問題（設定ミス）
  | "INVALID_RESPONSE" // Zod 失敗・Shopify の想定外の応答
  | "USER_ERROR" // カート操作の userErrors（入力・在庫など）
  | "VALIDATION" // クライアントから来た入力が不正
  | "CART_EMPTY" // 空カートでチェックアウトしようとした
  | "CART_EXPIRED" // カート失効（チェックアウト時）
  | "UNKNOWN";

/** 画面に渡してよいエラー。生の例外メッセージ・スタック・トークンは入れない */
export interface AppError {
  readonly code: AppErrorCode;
  /** 画面に出してよい日本語だけ */
  readonly userMessage: string;
}

/** 画面の一部分で使う状態（例：トップのおすすめは失敗しても他を出す） */
export type FetchState<T> =
  | { readonly status: "loading" }
  | { readonly status: "success"; readonly data: T }
  | { readonly status: "error"; readonly error: AppError };

/** Server Action の返り値は必ずこれに畳む（例外を投げっぱなしにしない） */
export type ActionResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: AppError };

/** ボタンの処理中状態（idle / submitting / error が同時に成立しない） */
export type SubmitState =
  | { readonly status: "idle" }
  | { readonly status: "submitting" }
  | { readonly status: "error"; readonly error: AppError };
