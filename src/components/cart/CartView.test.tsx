// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removeCartLine } from "@/app/actions/cart";
import { buildCart, type CartLine } from "@/domain/cart";
import { asLineId } from "@/domain/ids";
import { CartUiProvider } from "./CartUiProvider";
import { CartView } from "./CartView";

// Server Action はテストでは呼べないので、偽物に差し替える
vi.mock("@/app/actions/cart", () => ({
  removeCartLine: vi.fn(),
  updateCartLineQuantity: vi.fn(),
  beginCheckout: vi.fn(),
}));
const removeCartLineMock = vi.mocked(removeCartLine);

beforeEach(() => {
  removeCartLineMock.mockReset();
});

afterEach(cleanup);

function line(title: string): CartLine {
  return {
    id: asLineId(`gid://shopify/CartLine/${title}`),
    quantity: 1,
    title,
    variantTitle: "M",
    selectedOptions: [{ name: "サイズ", value: "M" }],
    image: null,
    unitPrice: { amount: 3800, currency: "JPY" },
    lineTotal: { amount: 3800, currency: "JPY" },
    productHandle: null,
    availableForSale: true,
  };
}

function renderCart(...lines: CartLine[]) {
  render(
    <CartUiProvider initialCart={buildCart(lines)}>
      <CartView />
    </CartUiProvider>,
  );
}

type RemoveResult = Awaited<ReturnType<typeof removeCartLine>>;

/** 削除を押し、ブラウザと同じく処理中にフォーカスを外してから、結果を返す */
async function pressRemove(title: string, result: RemoveResult, duringPending?: () => void) {
  let finish: (value: RemoveResult) => void = () => {};
  removeCartLineMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const button = screen.getByRole("button", { name: `${title} M をカートから削除` });
  await userEvent.setup().click(button);
  button.blur(); // jsdom は無効になってもフォーカスを外さないので、手で外す
  duringPending?.();
  finish(result);
}

describe("CartView：削除したあとのフォーカス", () => {
  it("行が消えたら、見出しへ移す。離れたら tabindex は残さない", async () => {
    renderCart(line("シャツ"), line("キャップ"));

    await pressRemove("シャツ", {
      ok: true,
      data: { cart: buildCart([line("キャップ")]), notices: [] },
    });

    const heading = screen.getByRole("heading", { name: "カート" });
    await waitFor(() => expect(heading).toHaveFocus());
    heading.blur();
    expect(heading).not.toHaveAttribute("tabindex");
  });

  it("最後の1行を消して空になったときも、見出しへ移す", async () => {
    renderCart(line("シャツ"));

    await pressRemove("シャツ", { ok: true, data: { cart: buildCart([]), notices: [] } });

    expect(await screen.findByText("カートは空です")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "カート" })).toHaveFocus();
  });

  it("削除に失敗して行が残ったら、「削除」ボタンへ戻す", async () => {
    renderCart(line("シャツ"));

    await pressRemove("シャツ", {
      ok: false,
      error: { code: "NETWORK", userMessage: "通信に失敗しました" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("通信に失敗しました");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "シャツ M をカートから削除" })).toHaveFocus(),
    );
  });

  it("処理中に別の場所へ移っていたら、フォーカスを奪わない", async () => {
    renderCart(line("シャツ"), line("キャップ"));
    const link = screen.getByRole("link", { name: "買い物を続ける" });

    await pressRemove(
      "シャツ",
      { ok: true, data: { cart: buildCart([line("キャップ")]), notices: [] } },
      () => link.focus(),
    );

    await waitFor(() => expect(screen.queryByText("シャツ")).not.toBeInTheDocument());
    expect(link).toHaveFocus();
  });
});
