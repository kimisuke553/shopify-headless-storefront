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

/**
 * カテゴリに対応する Shopify のコレクション handle の候補（先頭から順に探す）。
 * 正は slug と同じ handle（docs/01-requirements.md §7.4）。日本語名で作ったコレクションには
 * Shopify が日本語の handle を自動で付けるので、いまのストアの handle も候補に入れておく。
 */
export const COLLECTION_HANDLES: Record<CategorySlug, readonly string[]> = {
  tops: ["tops", "トップス"],
  bottoms: ["bottoms", "ボトムス"],
  goods: ["goods", "雑貨", "ボトムス-コピー"],
};

/** URL から来た文字列が、知っているカテゴリかを確かめる（型ガード） */
export function isCategorySlug(value: string): value is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}
