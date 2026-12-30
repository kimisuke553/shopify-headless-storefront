// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FeatureSummary } from "@/domain/feature";
import { FeaturesSection } from "./FeaturesSection";

afterEach(cleanup);

const feature: FeatureSummary = {
  handle: "feature-everyday-tops",
  title: "毎日着られる定番トップス",
  description: "定番トップスをまとめました。",
  image: { url: "https://cdn.shopify.com/tops.jpg", alt: "トップス" },
};

describe("FeaturesSection", () => {
  it("見出しと、特集ページへのリンクになったカードを出す", () => {
    render(<FeaturesSection features={[feature]} />);

    expect(screen.getByRole("heading", { level: 2, name: "FEATURES" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: feature.title })).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/features/feature-everyday-tops");
    expect(screen.getByText("定番トップスをまとめました。")).toBeInTheDocument();
  });

  it("画像も説明文も無い特集でも表示できる", () => {
    const { container } = render(
      <FeaturesSection features={[{ ...feature, description: "", image: null }]} />,
    );

    expect(screen.getByRole("heading", { level: 3, name: feature.title })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("0件なら見出しも含めて何も出さない", () => {
    const { container } = render(<FeaturesSection features={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
