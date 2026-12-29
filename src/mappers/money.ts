import type { Money } from "@/domain/money";
import type { RawMoney } from "@/services/shopify/schemas";
import { MappingError } from "./mapping-error";

/** { amount: "3800.0", currencyCode: "JPY" } → { amount: 3800, currency: "JPY" } */
export function toMoney(raw: RawMoney): Money {
  if (raw.currencyCode !== "JPY") {
    throw new MappingError(`想定外の通貨です: ${raw.currencyCode}`);
  }
  const amount = Number(raw.amount);
  if (!Number.isInteger(amount)) {
    throw new MappingError(`円の金額が整数ではありません: ${raw.amount}`);
  }
  return { amount, currency: "JPY" };
}
