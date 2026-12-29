import { describe, expect, it } from "vitest";
import { ZERO_YEN, formatMoney, sumMoney } from "./money";

describe("formatMoney", () => {
  it("¥ と3桁区切りで表示する", () => {
    expect(formatMoney({ amount: 3800, currency: "JPY" })).toBe("¥3,800");
    expect(formatMoney({ amount: 12800, currency: "JPY" })).toBe("¥12,800");
  });

  it("0円は ¥0", () => {
    expect(formatMoney(ZERO_YEN)).toBe("¥0");
  });
});

describe("sumMoney", () => {
  it("金額を合計する", () => {
    expect(
      sumMoney([
        { amount: 3800, currency: "JPY" },
        { amount: 7600, currency: "JPY" },
      ]),
    ).toEqual({ amount: 11400, currency: "JPY" });
  });

  it("空の配列なら ¥0", () => {
    expect(sumMoney([])).toEqual(ZERO_YEN);
  });
});
