// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ProductSummary } from "@/domain/product";
import { HomeCatalogSections } from "./HomeCatalogSections";

afterEach(cleanup);

function product(index: number): ProductSummary {
  return {
    handle: `product-${index}`,
    title: `商品${index}`,
    price: { amount: 1000 * index, currency: "JPY" },
    image: null,
    soldOut: false,
  };
}

const products = [1, 2, 3, 4, 5, 6].map(product);

describe("HomeCatalogSections", () => {
  it("成功時は RANKING（上位5件）と ITEMS（全件）を出す", () => {
    render(<HomeCatalogSections state={{ status: "success", data: products }} />);

    expect(screen.getByRole("heading", { level: 2, name: "RANKING" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "ITEMS" })).toBeInTheDocument();
    // RANKING は5位まで。6件目は ITEMS にだけ出る
    expect(screen.getByText("ランキング5位")).toBeInTheDocument();
    expect(screen.queryByText("ランキング6位")).not.toBeInTheDocument();
    // ITEMS に商品6も出る（RANKING の5件＋ITEMS の6件で、商品6は1回だけ）
    expect(screen.getAllByText("商品6")).toHaveLength(1);
  });

  it("失敗時はメッセージを出し、RANKING / ITEMS は出さない", () => {
    render(
      <HomeCatalogSections
        state={{ status: "error", error: { code: "NETWORK", userMessage: "通信に失敗しました。" } }}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("商品を表示できませんでした。");
    expect(screen.queryByRole("heading", { name: "RANKING" })).not.toBeInTheDocument();
  });

  it("0件のときは RANKING を出さず、ITEMS に案内を出す", () => {
    render(<HomeCatalogSections state={{ status: "success", data: [] }} />);

    expect(screen.queryByRole("heading", { name: "RANKING" })).not.toBeInTheDocument();
    expect(screen.getByText("表示できる商品がありません。")).toBeInTheDocument();
  });
});
