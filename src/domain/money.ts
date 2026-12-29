/** このストアは日本円だけを扱う（多通貨はやらない：要件定義書 §5 #3） */
export type CurrencyCode = "JPY";

export interface Money {
  /** 円。整数（最小通貨単位 = 1円） */
  readonly amount: number;
  readonly currency: CurrencyCode;
}

export const ZERO_YEN: Money = { amount: 0, currency: "JPY" };

/** ¥3,800 の形にする */
export function formatMoney(money: Money): string {
  return `¥${money.amount.toLocaleString("ja-JP")}`;
}

/** 金額を足し合わせる（空なら ¥0） */
export function sumMoney(items: readonly Money[]): Money {
  return items.reduce<Money>(
    (total, item) => ({ amount: total.amount + item.amount, currency: total.currency }),
    ZERO_YEN,
  );
}
