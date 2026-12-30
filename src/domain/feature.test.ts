import { describe, expect, it } from "vitest";
import { FEATURE_HANDLE_PREFIX, isFeatureCollection, selectFeatureCollections } from "./feature";

describe("isFeatureCollection", () => {
  it("feature- で始まる handle なら true（これから追加する特集も含む）", () => {
    expect(isFeatureCollection("feature-everyday-tops")).toBe(true);
    expect(isFeatureCollection("feature-daily-goods")).toBe(true);
    expect(isFeatureCollection("feature-雑貨")).toBe(true);
  });

  it("カテゴリなど、ほかのコレクションは false", () => {
    expect(isFeatureCollection("tops")).toBe(false);
    expect(isFeatureCollection("トップス")).toBe(false);
    expect(isFeatureCollection("frontpage")).toBe(false);
  });

  it("途中に含むだけ・ハイフン無し・大文字違い・接頭辞だけ・空文字は false", () => {
    expect(isFeatureCollection("new-feature-tops")).toBe(false);
    expect(isFeatureCollection("features")).toBe(false);
    expect(isFeatureCollection("Feature-tops")).toBe(false);
    expect(isFeatureCollection(FEATURE_HANDLE_PREFIX)).toBe(false);
    expect(isFeatureCollection("")).toBe(false);
  });
});

describe("selectFeatureCollections", () => {
  it("特集だけを、元の並び順のまま取り出す", () => {
    const collections = [
      { handle: "feature-daily-goods" },
      { handle: "tops" },
      { handle: "feature-everyday-tops" },
    ];
    expect(selectFeatureCollections(collections)).toEqual([
      { handle: "feature-daily-goods" },
      { handle: "feature-everyday-tops" },
    ]);
  });

  it("特集が無ければ空配列", () => {
    expect(selectFeatureCollections([{ handle: "tops" }])).toEqual([]);
    expect(selectFeatureCollections([])).toEqual([]);
  });
});
