// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ProductSummary } from "@/domain/product";
import { ProductCard } from "./ProductCard";

afterEach(cleanup);

const baseProduct: ProductSummary = {
  handle: "organic-cotton-tshirt",
  title: "オーガニックコットン Tシャツ",
  price: { amount: 3800, currency: "JPY" },
  image: null,
  soldOut: false,
};

describe("ProductCard", () => {
  it("Shopify の画像が無いとき、handle 対応のサンプル画像を表示する", () => {
    const { container } = render(<ProductCard product={baseProduct} />);

    const src = container.querySelector("img")?.getAttribute("src") ?? "";
    expect(decodeURIComponent(src)).toContain("/products/01-organic-cotton-tshirt.png");
  });

  it("Shopify の画像があるときは、サンプル画像より Shopify の画像を優先する", () => {
    const { container } = render(
      <ProductCard
        product={{
          ...baseProduct,
          image: { url: "https://cdn.shopify.com/tee.jpg", alt: "Tシャツ" },
        }}
      />,
    );

    const src = container.querySelector("img")?.getAttribute("src") ?? "";
    expect(decodeURIComponent(src)).toContain("https://cdn.shopify.com/tee.jpg");
  });

  it("画像も対応 handle も無ければ「画像なし」と表示する", () => {
    render(<ProductCard product={{ ...baseProduct, handle: "unknown-product" }} />);

    expect(screen.getByText("画像なし")).toBeInTheDocument();
  });

  it("rank を渡すと順位の丸バッジと読み上げ用の「ランキング1位」を出す", () => {
    render(<ProductCard product={baseProduct} rank={1} headingLevel="h3" />);

    expect(screen.getByText("ランキング1位")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "オーガニックコットン Tシャツ" }),
    ).toBeInTheDocument();
  });

  it("rank が無ければランキングの読み上げ文は出さない", () => {
    render(<ProductCard product={baseProduct} />);

    expect(screen.queryByText(/ランキング/)).not.toBeInTheDocument();
  });
});
