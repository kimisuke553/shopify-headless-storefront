import "server-only";
import { cache } from "react";
import { COLLECTION_HANDLES, type CategorySlug } from "@/domain/category";
import type { Product, ProductSummary } from "@/domain/product";
import type { FetchState } from "@/domain/result";
import { mapCollectionProducts } from "@/mappers/collection";
import { mapProduct, mapProductSummary } from "@/mappers/product";
import { graphqlFetch } from "@/services/shopify/client";
import { COLLECTION_PRODUCTS } from "@/services/shopify/documents/collections";
import { PRODUCTS, PRODUCT_BY_HANDLE } from "@/services/shopify/documents/products";
import {
  collectionProductsDataSchema,
  productByHandleDataSchema,
  productsDataSchema,
} from "@/services/shopify/schemas";
import { logServerWarning, toAppError } from "./app-error";

/** 一覧で取る最大件数（商品は8点なのでページネーションは持たない） */
const PRODUCT_LIST_LIMIT = 24;

/** キャッシュの秒数（設計書 §6.1） */
const LIST_REVALIDATE_SECONDS = 300;
const DETAIL_REVALIDATE_SECONDS = 60;

function warnIfEmpty(products: readonly ProductSummary[], context: string): void {
  if (products.length === 0) {
    logServerWarning(
      context,
      "商品が0件です。商品のステータスが「有効」か、Headless チャネルに出版されているか確認してください。",
    );
  }
}

/** すべての商品（一覧の「すべて」） */
export async function getProducts(): Promise<ProductSummary[]> {
  const data = await graphqlFetch({
    operationName: "Products",
    document: PRODUCTS,
    variables: { first: PRODUCT_LIST_LIMIT },
    schema: productsDataSchema,
    cache: { kind: "revalidate", seconds: LIST_REVALIDATE_SECONDS, tags: ["products"] },
    retryOnThrottle: true,
  });
  const products = data.products.nodes.map(mapProductSummary);
  warnIfEmpty(products, "getProducts");
  return products;
}

/** カテゴリ別の商品。候補の handle のコレクションがどれも存在しなければ null（ページで 404 にする） */
export async function getProductsByCategory(slug: CategorySlug): Promise<ProductSummary[] | null> {
  for (const handle of COLLECTION_HANDLES[slug]) {
    const data = await graphqlFetch({
      operationName: "CollectionProducts",
      document: COLLECTION_PRODUCTS,
      variables: { handle, first: PRODUCT_LIST_LIMIT },
      schema: collectionProductsDataSchema,
      cache: {
        kind: "revalidate",
        seconds: LIST_REVALIDATE_SECONDS,
        tags: ["products", `collection:${slug}`],
      },
      retryOnThrottle: true,
    });
    if (data.collection !== null) return mapCollectionProducts(data.collection);
  }
  logServerWarning("getProductsByCategory", `コレクション "${slug}" が見つかりません。`);
  return null;
}

/**
 * 商品詳細。存在しない handle なら null（ページで notFound() にする）。
 * generateMetadata とページ本体の両方から呼ばれるので、React の cache() で同じリクエスト内の問い合わせを1回にまとめる。
 */
export const getProduct = cache(async (handle: string): Promise<Product | null> => {
  if (handle.length === 0 || handle.length > 255) return null;

  const data = await graphqlFetch({
    operationName: "ProductByHandle",
    document: PRODUCT_BY_HANDLE,
    variables: { handle },
    schema: productByHandleDataSchema,
    cache: {
      kind: "revalidate",
      seconds: DETAIL_REVALIDATE_SECONDS,
      tags: [`product:${handle}`, "products"],
    },
    retryOnThrottle: true,
  });
  return data.product === null ? null : mapProduct(data.product);
});

/**
 * トップのおすすめ。失敗してもページ全体をエラーにしないよう、例外ではなく FetchState で返す。
 */
export async function getRecommendedProducts(limit: number): Promise<FetchState<ProductSummary[]>> {
  try {
    const data = await graphqlFetch({
      operationName: "Products",
      document: PRODUCTS,
      variables: { first: limit },
      schema: productsDataSchema,
      cache: { kind: "revalidate", seconds: LIST_REVALIDATE_SECONDS, tags: ["products"] },
      retryOnThrottle: true,
    });
    const products = data.products.nodes.map(mapProductSummary);
    warnIfEmpty(products, "getRecommendedProducts");
    return { status: "success", data: products };
  } catch (error) {
    return { status: "error", error: toAppError(error, "getRecommendedProducts") };
  }
}
