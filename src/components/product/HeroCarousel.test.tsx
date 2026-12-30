// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HeroCarousel } from "./HeroCarousel";

afterEach(cleanup);

describe("HeroCarousel", () => {
  it("各スライドが商品詳細へのリンクになっている", () => {
    render(<HeroCarousel />);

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
});
