// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuantityStepper } from "./QuantityStepper";

afterEach(cleanup);

function renderStepper(value: number, disabled = false) {
  const onChange = vi.fn();
  render(
    <QuantityStepper
      value={value}
      label="Tシャツ ブラック / M"
      disabled={disabled}
      onChange={onChange}
    />,
  );
  return {
    onChange,
    minus: screen.getByRole("button", { name: "数量を1つ減らす" }),
    plus: screen.getByRole("button", { name: "数量を1つ増やす" }),
  };
}

describe("QuantityStepper", () => {
  it("数量 1 では − が無効、＋ は押せる", () => {
    const { minus, plus } = renderStepper(1);
    expect(minus).toBeDisabled();
    expect(plus).toBeEnabled();
  });

  it("数量 10 では ＋ が無効、− は押せる", () => {
    const { minus, plus } = renderStepper(10);
    expect(minus).toBeEnabled();
    expect(plus).toBeDisabled();
  });

  it("押すと、ひとつ増やした・減らした数で onChange を呼ぶ", async () => {
    const user = userEvent.setup();
    const { minus, plus, onChange } = renderStepper(3);

    await user.click(plus);
    await user.click(minus);

    expect(onChange.mock.calls).toEqual([[4], [2]]);
  });

  it("処理中（disabled）は両方とも押せない", () => {
    const { minus, plus } = renderStepper(5, true);
    expect(minus).toBeDisabled();
    expect(plus).toBeDisabled();
  });

  it("どの商品の数量かを group の名前で伝える", () => {
    renderStepper(2);
    expect(screen.getByRole("group", { name: "Tシャツ ブラック / M の数量" })).toBeInTheDocument();
  });
});
