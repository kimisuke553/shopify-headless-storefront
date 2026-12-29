import { describe, expect, it } from "vitest";
import { MappingError } from "./mapping-error";
import { toMoney } from "./money";

describe("toMoney", () => {
  it('文字列の "3800.0" を整数の 3800 にする', () => {
    expect(toMoney({ amount: "3800.0", currencyCode: "JPY" })).toEqual({
      amount: 3800,
      currency: "JPY",
    });
  });

  it("JPY 以外は MappingError（多通貨はやらないので黙って通さない）", () => {
    expect(() => toMoney({ amount: "38.0", currencyCode: "USD" })).toThrow(MappingError);
  });

  it("円が小数・数値でない場合は MappingError", () => {
    expect(() => toMoney({ amount: "3800.5", currencyCode: "JPY" })).toThrow(MappingError);
    expect(() => toMoney({ amount: "abc", currencyCode: "JPY" })).toThrow(MappingError);
  });
});
