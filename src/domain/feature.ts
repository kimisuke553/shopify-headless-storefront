import type { SafeHtml } from "./ids";
import type { ProductImage, ProductSummary } from "./product";

/**
 * 特集の正体は Shopify のコレクション。handle がこの文字で始まるものを特集として扱う。
 * 管理画面で「feature-〇〇」のコレクションを公開すれば、コードを直さなくても特集に加わる。
 */
export const FEATURE_HANDLE_PREFIX = "feature-";

/** 特集の一覧カード用の軽い形 */
export interface FeatureSummary {
  readonly handle: string;
  readonly title: string;
  /** 書式なしの説明文。管理画面で未入力なら空文字 */
  readonly description: string;
  /** コレクションの画像。無ければ先頭の商品の画像で補い、それも無ければ null */
  readonly image: ProductImage | null;
}

/** 特集の詳細ページ用。一覧の項目に、書式つきの説明文と商品を足した形 */
export interface Feature extends FeatureSummary {
  /** 無害化済みの HTML だけが入る */
  readonly descriptionHtml: SafeHtml;
  /** 並び順は管理画面のコレクションの並び順のまま */
  readonly products: readonly ProductSummary[];
}

/** handle が特集のものか（「feature-」だけで後ろに名前が無いものは特集にしない） */
export function isFeatureCollection(handle: string): boolean {
  return handle.startsWith(FEATURE_HANDLE_PREFIX) && handle.length > FEATURE_HANDLE_PREFIX.length;
}

/** コレクションの一覧から特集だけを、元の並び順のまま取り出す */
export function selectFeatureCollections<T extends { readonly handle: string }>(
  collections: readonly T[],
): T[] {
  return collections.filter((collection) => isFeatureCollection(collection.handle));
}
