import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS, CATEGORY_SLUGS, isCategorySlug } from "./category";

describe("isCategorySlug", () => {
  it("知っているカテゴリなら true", () => {
    for (const slug of CATEGORY_SLUGS) {
      expect(isCategorySlug(slug)).toBe(true);
    }
  });

  it("知らない値・大文字違い・空文字は false（ページでは 404 にする）", () => {
    expect(isCategorySlug("shoes")).toBe(false);
    expect(isCategorySlug("Tops")).toBe(false);
    expect(isCategorySlug("")).toBe(false);
  });

  it("すべてのカテゴリに表示名がある", () => {
    expect(CATEGORY_LABELS).toEqual({ tops: "トップス", bottoms: "ボトムス", goods: "雑貨" });
  });
});
