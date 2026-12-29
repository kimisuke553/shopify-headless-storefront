// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToCart } from "@/app/actions/cart";
import { EMPTY_CART } from "@/domain/cart";
import { capProduct, tshirtProduct } from "@/test/products";
import { ProductPurchasePanel } from "./ProductPurchasePanel";

// Server Action はテストでは呼べないので、偽物に差し替える
vi.mock("@/app/actions/cart", () => ({ addToCart: vi.fn() }));
const addToCartMock = vi.mocked(addToCart);

beforeEach(() => {
  addToCartMock.mockReset();
});

afterEach(cleanup);

describe("ProductPurchasePanel（Tシャツ：ホワイト/Mだけ在庫0）", () => {
  it("最初は「カラーとサイズを選んでください」と出て、追加ボタンは無効", () => {
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    expect(screen.getByRole("status")).toHaveTextContent("カラーとサイズを選んでください");
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("ホワイトを選ぶと、M のボタンに「在庫なし」が文字と読み上げで付く（押せるまま）", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));

    const sizeM = screen.getByRole("button", { name: "サイズ M 在庫なし" });
    expect(sizeM).toHaveTextContent("在庫なし");
    expect(sizeM).toBeEnabled();
    expect(screen.getByRole("button", { name: "サイズ S" })).toBeEnabled();
  });

  it("ホワイト＋M を選ぶと「この組み合わせは在庫切れです」、追加ボタンは無効", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));
    await user.click(screen.getByRole("button", { name: "サイズ M 在庫なし" }));

    expect(screen.getByRole("button", { name: "サイズ M 在庫なし" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("この組み合わせは在庫切れです");
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("在庫のある組み合わせ（ブラック＋M）を選ぶと、追加ボタンが有効になる", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));

    expect(screen.getByRole("status")).toHaveTextContent("在庫あり");
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });

  it("カートに追加を押すと、選んだバリエーションの ID だけを Server Action に渡す", async () => {
    addToCartMock.mockResolvedValue({
      ok: true,
      data: { cart: { ...EMPTY_CART, totalQuantity: 1 }, notices: [] },
    });
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(addToCartMock).toHaveBeenCalledWith({
      variantId: "gid://shopify/ProductVariant/9101000000005",
    });
    expect(
      await screen.findByText("カートに追加しました（カートの中身：1点）"),
    ).toBeInTheDocument();
  });

  it("失敗したら、画面用の文言（userMessage）を表示する", async () => {
    addToCartMock.mockResolvedValue({
      ok: false,
      error: { code: "THROTTLED", userMessage: "ただいま混み合っています。" },
    });
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ S" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("ただいま混み合っています。");
  });
});

describe("ProductPurchasePanel（キャップ：サイズは ONE SIZE だけ）", () => {
  it("ONE SIZE は最初から選択済みで、カラーを選ぶだけで追加できる", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={capProduct()} />);

    expect(screen.getByRole("button", { name: "サイズ ONE SIZE" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("カラーを選んでください");

    await user.click(screen.getByRole("button", { name: "カラー ベージュ" }));

    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });
});
