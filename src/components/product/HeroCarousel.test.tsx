// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ProductSummary } from "@/domain/product";
import { HeroCarousel } from "./HeroCarousel";

afterEach(cleanup);

const tshirt: ProductSummary = {
  handle: "organic-cotton-tshirt",
  title: "Shopify の商品名",
  price: { amount: 1000, currency: "JPY" },
  image: { url: "https://cdn.shopify.com/tee.jpg", alt: "Tシャツ" },
  soldOut: false,
};

function imageSources(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("img"), (img) => decodeURIComponent(img.src));
}

describe("HeroCarousel", () => {
  it("各スライドが商品詳細へのリンクになっている", () => {
    render(<HeroCarousel products={[]} />);

    const hrefs = screen
      .getAllByRole("listitem")
      .map((slide) => slide.querySelector("a")?.getAttribute("href"));
    expect(hrefs).toEqual([
      "/products/organic-cotton-tshirt",
      "/products/straight-denim-pants",
      "/products/canvas-tote-bag",
      "/products/heavyweight-sweat",
    ]);
  });

  it("Shopify の画像と商品名を使い、取得できない商品はサンプル画像で補う", () => {
    const { container } = render(<HeroCarousel products={[tshirt]} />);

    const sources = imageSources(container);
    expect(sources).toHaveLength(4);
    expect(sources[0]).toContain("https://cdn.shopify.com/tee.jpg");
    expect(sources[1]).toContain("/products/04-straight-denim-pants.png");
    expect(screen.getByText("Shopify の商品名")).toBeInTheDocument();
  });

  it("商品はあるが画像が未登録なら、サンプル画像を使う", () => {
    const { container } = render(<HeroCarousel products={[{ ...tshirt, image: null }]} />);

    expect(imageSources(container)[0]).toContain("/products/01-organic-cotton-tshirt.png");
  });

  it("取得中は画像を出さず、枠とリンクだけを出す", () => {
    const { container } = render(<HeroCarousel products={null} />);

    expect(imageSources(container)).toEqual([]);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });
});
