import { describe, expect, it } from "vitest";
import { capProduct, toteProduct, tshirtProduct } from "@/test/products";
import { isSoldOut } from "./product";
import {
  NO_VARIANT_MESSAGE,
  SOLD_OUT_MESSAGE,
  getOptionChoiceGroups,
  initialSelection,
  resolveSelection,
  selectOption,
  toAddability,
  type OptionChoiceGroup,
  type Selection,
} from "./selection";

/** groups から「オプション名 → { 値: kind }」の表を作る（期待値を読みやすくするため） */
function kinds(groups: readonly OptionChoiceGroup[], name: string): Record<string, string> {
  const group = groups.find((candidate) => candidate.name === name);
  return Object.fromEntries(group?.choices.map((choice) => [choice.value, choice.kind]) ?? []);
}

describe("selection（Tシャツ：カラー2×サイズ3、ホワイト/Mだけ在庫0）", () => {
  const product = tshirtProduct();

  it("#1 ホワイトを選ぶと、サイズ M が sold-out、S・L は available", () => {
    const groups = getOptionChoiceGroups(product, { カラー: "ホワイト" });
    expect(kinds(groups, "サイズ")).toEqual({ S: "available", M: "sold-out", L: "available" });
  });

  it("#2 ホワイト＋M は sold-out。「この組み合わせは在庫切れです」で追加できない", () => {
    const result = resolveSelection(product, { カラー: "ホワイト", サイズ: "M" });
    expect(result.kind).toBe("sold-out");
    expect(toAddability(result)).toEqual({
      canAdd: false,
      reason: "sold-out",
      userMessage: "この組み合わせは在庫切れです",
    });
  });

  it("#3 ブラック＋M は ready。追加でき、variantId はブラック/M のもの", () => {
    const addability = toAddability(resolveSelection(product, { カラー: "ブラック", サイズ: "M" }));
    expect(addability).toEqual({
      canAdd: true,
      variantId: "gid://shopify/ProductVariant/9101000000005",
    });
  });

  it("#4 何も選んでいないと incomplete。「カラーとサイズを選んでください」", () => {
    const selection = initialSelection(product);
    expect(selection).toEqual({});

    const result = resolveSelection(product, selection);
    expect(result).toEqual({ kind: "incomplete", missingOptionNames: ["カラー", "サイズ"] });
    expect(toAddability(result)).toMatchObject({
      canAdd: false,
      reason: "incomplete",
      userMessage: "カラーとサイズを選んでください",
    });
  });

  it("未選択のときの在庫表示は「その値を使う組み合わせのどれかに在庫があるか」で決まる", () => {
    const groups = getOptionChoiceGroups(product, {});
    expect(kinds(groups, "カラー")).toEqual({ ホワイト: "available", ブラック: "available" });
    expect(kinds(groups, "サイズ")).toEqual({ S: "available", M: "available", L: "available" });
  });

  it("サイズ M を先に選ぶと、カラーのホワイトが sold-out になる（逆向きの判定）", () => {
    const groups = getOptionChoiceGroups(product, { サイズ: "M" });
    expect(kinds(groups, "カラー")).toEqual({ ホワイト: "sold-out", ブラック: "available" });
  });

  it("selected は選択中の値だけ true", () => {
    const groups = getOptionChoiceGroups(product, { カラー: "ブラック" });
    const colors = groups.find((group) => group.name === "カラー")?.choices ?? [];
    expect(colors.map((choice) => [choice.value, choice.selected])).toEqual([
      ["ホワイト", false],
      ["ブラック", true],
    ]);
  });

  it("selectOption は元の Selection を変えず、新しい Selection を返す", () => {
    const before: Selection = { カラー: "ホワイト", サイズ: "M" };
    const after = selectOption(before, "カラー", "ブラック");
    expect(after).toEqual({ カラー: "ブラック", サイズ: "M" });
    expect(before).toEqual({ カラー: "ホワイト", サイズ: "M" });
    expect(resolveSelection(product, after).kind).toBe("ready");
  });
});

describe("selection（いろいろな商品の形）", () => {
  it("#5 カラーだけの商品：最初は未選択、カラーを選べば ready", () => {
    const tote = toteProduct();
    expect(initialSelection(tote)).toEqual({});
    expect(toAddability(resolveSelection(tote, {}))).toMatchObject({
      reason: "incomplete",
      userMessage: "カラーを選んでください",
    });
    expect(resolveSelection(tote, { カラー: "ナチュラル" }).kind).toBe("ready");
  });

  it("#6 サイズが ONE SIZE だけ：サイズは最初から選択済み。カラーを選べば ready", () => {
    const cap = capProduct();
    const selection = initialSelection(cap);
    expect(selection).toEqual({ サイズ: "ONE SIZE" });

    const groups = getOptionChoiceGroups(cap, selection);
    expect(groups[1]?.choices).toEqual([{ value: "ONE SIZE", kind: "available", selected: true }]);
    expect(toAddability(resolveSelection(cap, selection))).toMatchObject({
      userMessage: "カラーを選んでください",
    });
    expect(resolveSelection(cap, selectOption(selection, "カラー", "ブラック")).kind).toBe("ready");
  });

  it("#7 全バリエーション在庫切れ：すべての値が sold-out、どの組み合わせも追加できない", () => {
    const soldOut = tshirtProduct((body) => {
      for (const variant of body.data.product.variants.nodes) variant.availableForSale = false;
    });

    const groups = getOptionChoiceGroups(soldOut, {});
    expect(Object.values(kinds(groups, "カラー"))).toEqual(["sold-out", "sold-out"]);
    expect(Object.values(kinds(groups, "サイズ"))).toEqual(["sold-out", "sold-out", "sold-out"]);
    expect(toAddability(resolveSelection(soldOut, { カラー: "ブラック", サイズ: "S" }))).toEqual({
      canAdd: false,
      reason: "sold-out",
      userMessage: SOLD_OUT_MESSAGE,
    });
  });

  it("#8 isSoldOut は「全バリエーションが売れない」ときだけ true", () => {
    const soldOut = tshirtProduct((body) => {
      for (const variant of body.data.product.variants.nodes) variant.availableForSale = false;
    });
    expect(isSoldOut(soldOut)).toBe(true);
    expect(isSoldOut(tshirtProduct())).toBe(false);
  });

  it("バリエーションが存在しない組み合わせは unavailable、選ぶと no-variant", () => {
    // ブラック/L のバリエーションを消した商品
    const missingBlackL = tshirtProduct((body) => {
      body.data.product.variants.nodes = body.data.product.variants.nodes.filter(
        (variant) => variant.title !== "ブラック / L",
      );
    });

    const groups = getOptionChoiceGroups(missingBlackL, { カラー: "ブラック" });
    expect(kinds(groups, "サイズ")).toEqual({ S: "available", M: "available", L: "unavailable" });

    const result = resolveSelection(missingBlackL, { カラー: "ブラック", サイズ: "L" });
    expect(result).toEqual({ kind: "no-variant" });
    expect(toAddability(result)).toEqual({
      canAdd: false,
      reason: "no-variant",
      userMessage: NO_VARIANT_MESSAGE,
    });
  });
});
