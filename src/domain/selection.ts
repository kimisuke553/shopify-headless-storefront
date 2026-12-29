import type { VariantId } from "./ids";
import type { Product, ProductVariant } from "./product";

/** 選択中の値（オプション名 → 値）。未選択のオプションはキー自体を持たない */
export type Selection = Readonly<Record<string, string>>;

export type OptionChoiceKind =
  | "available" // 選べる（在庫ありの組み合わせが1つ以上ある）
  | "sold-out" // 組み合わせは存在するが、在庫ありのバリエーションが無い
  | "unavailable"; // その値を持つバリエーションがそもそも存在しない

export interface OptionChoice {
  readonly value: string;
  readonly kind: OptionChoiceKind;
  readonly selected: boolean;
}

export interface OptionChoiceGroup {
  readonly name: string;
  readonly choices: readonly OptionChoice[];
}

/** 選んだ結果。「variant が undefined かもしれない」を作らず、種類（kind）で分ける */
export type SelectionResult =
  | { readonly kind: "incomplete"; readonly missingOptionNames: readonly string[] }
  | { readonly kind: "ready"; readonly variant: ProductVariant }
  | { readonly kind: "sold-out"; readonly variant: ProductVariant }
  | { readonly kind: "no-variant" };

/** 追加ボタンの状態。押せるときだけ variantId を持つ（押せないときは理由と文言を持つ） */
export type Addability =
  | { readonly canAdd: true; readonly variantId: VariantId }
  | {
      readonly canAdd: false;
      readonly reason: "incomplete" | "sold-out" | "no-variant";
      readonly userMessage: string;
    };

export const SOLD_OUT_MESSAGE = "この組み合わせは在庫切れです";
export const NO_VARIANT_MESSAGE = "この組み合わせは選べません";

/** バリエーションが、選択中の値をすべて持っているか */
function matchesSelection(variant: ProductVariant, selection: Selection): boolean {
  return Object.entries(selection).every(([name, value]) =>
    variant.selectedOptions.some((option) => option.name === name && option.value === value),
  );
}

/**
 * 最初の選択状態。値が1つしかないオプション（ONE SIZE など）は最初から選んでおく。
 * 値が2つ以上あるオプションは未選択（キーを持たない）。
 */
export function initialSelection(product: Product): Selection {
  const entries = product.options.flatMap((option) => {
    const [onlyValue] = option.values;
    return option.values.length === 1 && onlyValue !== undefined
      ? [[option.name, onlyValue] as const]
      : [];
  });
  return Object.fromEntries(entries);
}

/** 1つのオプションの値を選び直した、新しい Selection を返す（元のオブジェクトは変えない） */
export function selectOption(selection: Selection, name: string, value: string): Selection {
  return { ...selection, [name]: value };
}

/**
 * 各オプションの各値が「選べるか・在庫なしか・存在しないか」を計算する。
 * 判定は「他のオプションの選択はそのままに、その値を選んだとしたら」で行う。
 */
export function getOptionChoiceGroups(product: Product, selection: Selection): OptionChoiceGroup[] {
  return product.options.map((option) => ({
    name: option.name,
    choices: option.values.map((value): OptionChoice => {
      const candidate = selectOption(selection, option.name, value);
      const matching = product.variants.filter((variant) => matchesSelection(variant, candidate));
      const kind: OptionChoiceKind =
        matching.length === 0
          ? "unavailable"
          : matching.some((variant) => variant.availableForSale)
            ? "available"
            : "sold-out";
      return { value, kind, selected: selection[option.name] === value };
    }),
  }));
}

/** 選択状態から、どのバリエーションに決まったか（決まっていないか）を返す */
export function resolveSelection(product: Product, selection: Selection): SelectionResult {
  const missingOptionNames = product.options
    .filter((option) => selection[option.name] === undefined)
    .map((option) => option.name);
  if (missingOptionNames.length > 0) {
    return { kind: "incomplete", missingOptionNames };
  }

  const variant = product.variants.find((candidate) => matchesSelection(candidate, selection));
  if (variant === undefined) {
    return { kind: "no-variant" };
  }
  return variant.availableForSale ? { kind: "ready", variant } : { kind: "sold-out", variant };
}

/** 選択の結果 → 追加ボタンの状態と、画面に出す案内文 */
export function toAddability(result: SelectionResult): Addability {
  switch (result.kind) {
    case "ready":
      return { canAdd: true, variantId: result.variant.id };
    case "incomplete":
      return {
        canAdd: false,
        reason: "incomplete",
        userMessage: `${result.missingOptionNames.join("と")}を選んでください`,
      };
    case "sold-out":
      return { canAdd: false, reason: "sold-out", userMessage: SOLD_OUT_MESSAGE };
    case "no-variant":
      return { canAdd: false, reason: "no-variant", userMessage: NO_VARIANT_MESSAGE };
  }
}
