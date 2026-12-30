import "server-only";
import { cache } from "react";
import {
  isFeatureCollection,
  selectFeatureCollections,
  type Feature,
  type FeatureSummary,
} from "@/domain/feature";
import type { FetchState } from "@/domain/result";
import { mapFeature, mapFeatureSummary } from "@/mappers/feature";
import { graphqlFetch } from "@/services/shopify/client";
import { FEATURE_BY_HANDLE, FEATURE_COLLECTIONS } from "@/services/shopify/documents/features";
import {
  featureByHandleDataSchema,
  featureCollectionsDataSchema,
} from "@/services/shopify/schemas";
import { toAppError } from "./app-error";

/** 特集を探すコレクションの件数（Storefront API が1回で返せる上限）。特集以外も含めて数える */
const COLLECTION_LIMIT = 250;

/** 1つの特集に出す商品の最大件数（商品一覧と同じ） */
const FEATURE_PRODUCT_LIMIT = 24;

/** キャッシュの秒数。商品一覧と同じ */
const FEATURE_REVALIDATE_SECONDS = 300;

/** すべての特集（新しく作った順）。1つも無ければ空配列 */
export async function getFeatures(): Promise<FeatureSummary[]> {
  const data = await graphqlFetch({
    operationName: "FeatureCollections",
    document: FEATURE_COLLECTIONS,
    variables: { first: COLLECTION_LIMIT },
    schema: featureCollectionsDataSchema,
    cache: {
      kind: "revalidate",
      seconds: FEATURE_REVALIDATE_SECONDS,
      tags: ["features", "products"],
    },
    retryOnThrottle: true,
  });
  // 変換の前に絞り込む（特集ではないコレクションのデータの不備で、特集まで止めない）
  return selectFeatureCollections(data.collections.nodes).map(mapFeatureSummary);
}

/** トップの FEATURES 用。失敗してもページ全体をエラーにしないよう、例外ではなく FetchState で返す */
export async function getHomeFeatures(): Promise<FetchState<FeatureSummary[]>> {
  try {
    return { status: "success", data: await getFeatures() };
  } catch (error) {
    return { status: "error", error: toAppError(error, "getHomeFeatures") };
  }
}

/**
 * 特集の詳細。特集ではない handle・存在しない handle なら null（ページで notFound() にする）。
 * generateMetadata とページ本体の両方から呼ばれるので、React の cache() で問い合わせを1回にまとめる。
 */
export const getFeature = cache(async (handle: string): Promise<Feature | null> => {
  // 「tops」などのカテゴリを /features/ で開けないよう、Shopify に聞く前に止める
  if (!isFeatureCollection(handle) || handle.length > 255) return null;

  const data = await graphqlFetch({
    operationName: "FeatureByHandle",
    document: FEATURE_BY_HANDLE,
    variables: { handle, first: FEATURE_PRODUCT_LIMIT },
    schema: featureByHandleDataSchema,
    cache: {
      kind: "revalidate",
      seconds: FEATURE_REVALIDATE_SECONDS,
      tags: ["features", "products"],
    },
    retryOnThrottle: true,
  });
  return data.collection === null ? null : mapFeature(data.collection);
});
