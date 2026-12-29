import type { LineId } from "./ids";
import { sumMoney, type Money } from "./money";
import type { ProductImage, SelectedOption } from "./product";

/** カートの1行で選べる数量の範囲（仮の上限 10） */
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 10;

export interface CartLine {
  readonly id: LineId;
  /** 1..10（表示上。Shopify 側の在庫の都合で減らされることがある） */
  readonly quantity: number;
  /** 商品名 */
  readonly title: string;
  /** 例: "ホワイト / M" */
  readonly variantTitle: string;
  readonly selectedOptions: readonly SelectedOption[];
  readonly image: ProductImage | null;
  /** 単価（cost.amountPerQuantity） */
  readonly unitPrice: Money;
  /** 行の小計（cost.subtotalAmount） */
  readonly lineTotal: Money;
  /** 商品詳細へのリンク用 */
  readonly productHandle: string | null;
  /** 行の「在庫切れ」表示に使う */
  readonly availableForSale: boolean;
}

/**
 * 画面に出すカート。id（?key= を含む秘密）と checkoutUrl は持たせない。
 * 型に無ければ、props や Server Action の返り値にうっかり載せることもできない。
 */
export interface Cart {
  readonly lines: readonly CartLine[];
  /** 行から導出（API の値を写さない） */
  readonly totalQuantity: number;
  /** 行から導出（API の値を写さない） */
  readonly subtotal: Money;
}

export type CartNoticeCode = "STOCK_REDUCED" | "ITEM_UNAVAILABLE";

/** Shopify の warnings を、画面に出してよい日本語にしたもの */
export interface CartNotice {
  readonly code: CartNoticeCode;
  readonly message: string;
  readonly targetLineId: LineId | null;
}

/** カート操作（Server Action）の成功時に返す中身 */
export interface CartMutationPayload {
  readonly cart: Cart;
  readonly notices: readonly CartNotice[];
}

/** 行から合計点数と小計を計算して Cart を作る（Cart はこの関数でだけ作る） */
export function buildCart(lines: readonly CartLine[]): Cart {
  return {
    lines,
    totalQuantity: lines.reduce((total, line) => total + line.quantity, 0),
    subtotal: sumMoney(lines.map((line) => line.lineTotal)),
  };
}

export const EMPTY_CART: Cart = buildCart([]);

/** ＋ボタンを押せるか（上限 10 未満） */
export function canIncrement(quantity: number): boolean {
  return quantity < MAX_QUANTITY;
}

/** −ボタンを押せるか（下限 1 より大きい）。0 にしたいときは「削除」を使う */
export function canDecrement(quantity: number): boolean {
  return quantity > MIN_QUANTITY;
}

/** 範囲外の数量を 1〜10 に収める */
export function clampQuantity(quantity: number): number {
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(quantity)));
}
