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

  /** ＋ を押す → 処理中（ブラウザと同じくフォーカスが外れる）→ 終わって数量が変わる、までを再現する */
  async function pressPlusAndFinish(from: number, focusElsewhere = false) {
    const user = userEvent.setup();
    const view = (value: number, disabled: boolean) => (
      <>
        <QuantityStepper value={value} label="Tシャツ" disabled={disabled} onChange={vi.fn()} />
        <button type="button">別のボタン</button>
      </>
    );
    const { rerender } = render(view(from, false));
    const plus = screen.getByRole("button", { name: "数量を1つ増やす" });
    await user.click(plus);
    rerender(view(from, true));
    plus.blur(); // jsdom は無効になってもフォーカスを外さないので、手で外す
    if (focusElsewhere) screen.getByRole("button", { name: "別のボタン" }).focus();
    rerender(view(from + 1, false));
  }

  it("処理が終わったら、押したボタンにフォーカスを戻す", async () => {
    await pressPlusAndFinish(3);
    expect(screen.getByRole("button", { name: "数量を1つ増やす" })).toHaveFocus();
  });

  it("上限に着いて ＋ が押せなくなったら、− にフォーカスを移す", async () => {
    await pressPlusAndFinish(9);
    expect(screen.getByRole("button", { name: "数量を1つ減らす" })).toHaveFocus();
  });

  it("処理中に別の場所へ移っていたら、フォーカスを奪わない", async () => {
    await pressPlusAndFinish(3, true);
    expect(screen.getByRole("button", { name: "別のボタン" })).toHaveFocus();
  });

  it("どの商品の数量かを group の名前で伝える", () => {
    renderStepper(2);
    expect(screen.getByRole("group", { name: "Tシャツ ブラック / M の数量" })).toBeInTheDocument();
  });
});
