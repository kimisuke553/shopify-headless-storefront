// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToCart } from "@/app/actions/cart";
import { CartUiProvider, useCart } from "@/components/cart/CartUiProvider";
import { CartButton } from "@/components/layout/CartButton";
import { EMPTY_CART } from "@/domain/cart";
import type { Product } from "@/domain/product";
import { capProduct, tshirtProduct } from "@/test/products";
import { ProductPurchasePanel } from "./ProductPurchasePanel";

// Server Action はテストでは呼べないので、偽物に差し替える
vi.mock("@/app/actions/cart", () => ({ addToCart: vi.fn() }));
const addToCartMock = vi.mocked(addToCart);

beforeEach(() => {
  addToCartMock.mockReset();
});

afterEach(cleanup);

/** 開閉と読み上げの文言を、テストから見えるようにする */
function CartProbe() {
  const { isOpen, announcement } = useCart();
  return (
    <>
      <span data-testid="announcement">{announcement}</span>
      {isOpen ? <span>開いた</span> : null}
    </>
  );
}

function announcement() {
  return screen.getByTestId("announcement").textContent;
}

/** 本番と同じく、CartUiProvider の内側に置いて描く（ヘッダーのカートボタンも一緒に） */
function renderPanel(product: Product) {
  render(
    <CartUiProvider initialCart={EMPTY_CART}>
      <CartButton />
      <CartProbe />
      <ProductPurchasePanel product={product} />
    </CartUiProvider>,
  );
}

describe("ProductPurchasePanel（Tシャツ：ホワイト/Mだけ在庫0）", () => {
  it("最初は「カラーとサイズを選んでください」と出て、追加ボタンは無効", () => {
    renderPanel(tshirtProduct());

    expect(screen.getByText("カラーとサイズを選んでください")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("ホワイトを選ぶと、M のボタンに「在庫なし」が文字と読み上げで付く（押せるまま）", async () => {
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));

    const sizeM = screen.getByRole("button", { name: "サイズ M 在庫なし" });
    expect(sizeM).toHaveTextContent("在庫なし");
    expect(sizeM).toBeEnabled();
    expect(screen.getByRole("button", { name: "サイズ S" })).toBeEnabled();
  });

  it("ホワイト＋M を選ぶと「この組み合わせは在庫切れです」、追加ボタンは無効", async () => {
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));
    await user.click(screen.getByRole("button", { name: "サイズ M 在庫なし" }));

    expect(screen.getByRole("button", { name: "サイズ M 在庫なし" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("この組み合わせは在庫切れです")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("在庫のある組み合わせ（ブラック＋M）を選ぶと、追加ボタンが有効になる", async () => {
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));

    expect(screen.getByText("在庫あり")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });

  it("追加すると、選んだバリエーションの ID だけを渡し、返ってきたカートでバッジが増える", async () => {
    addToCartMock.mockResolvedValue({
      ok: true,
      data: { cart: { ...EMPTY_CART, totalQuantity: 1 }, notices: [] },
    });
    const user = userEvent.setup();
    renderPanel(tshirtProduct());
    expect(screen.getByRole("button", { name: "カートを開く（0点）" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(addToCartMock).toHaveBeenCalledWith({
      variantId: "gid://shopify/ProductVariant/9101000000005",
    });
    expect(await screen.findByRole("button", { name: "カートを開く（1点）" })).toBeInTheDocument();
    expect(announcement()).toBe("オーガニックコットン Tシャツ をカートに追加しました");
  });

  it("在庫切れで追加できなかった知らせがあるときは「追加しました」と読み上げない", async () => {
    addToCartMock.mockResolvedValue({
      ok: true,
      data: {
        cart: EMPTY_CART,
        notices: [
          {
            code: "ITEM_UNAVAILABLE",
            message: "在庫切れのため追加できませんでした",
            targetLineId: null,
          },
        ],
      },
    });
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(await screen.findByText("開いた")).toBeInTheDocument();
    expect(announcement()).toBe("");
  });

  it("失敗したら、画面用の文言（userMessage）を表示する", async () => {
    addToCartMock.mockResolvedValue({
      ok: false,
      error: { code: "THROTTLED", userMessage: "ただいま混み合っています。" },
    });
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ S" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("ただいま混み合っています。");
  });
});

describe("ProductPurchasePanel（キャップ：サイズは ONE SIZE だけ）", () => {
  it("ONE SIZE は最初から選択済みで、カラーを選ぶだけで追加できる", async () => {
    const user = userEvent.setup();
    renderPanel(capProduct());

    expect(screen.getByRole("button", { name: "サイズ ONE SIZE" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("カラーを選んでください")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "カラー ベージュ" }));

    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });
});
