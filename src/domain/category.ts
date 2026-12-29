/** カテゴリの正体は Shopify のコレクション。handle をこの3つに固定する */
export const CATEGORY_SLUGS = ["tops", "bottoms", "goods"] as const;

/** "tops" | "bottoms" | "goods" */
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

/** 表示名はここを正とする（管理画面のコレクション名は参考にしない） */
export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  tops: "トップス",
  bottoms: "ボトムス",
  goods: "雑貨",
};

/** URL から来た文字列が、知っているカテゴリかを確かめる（型ガード） */
export function isCategorySlug(value: string): value is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}
