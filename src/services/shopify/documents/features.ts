import { PRODUCT_CARD_FIELDS } from "./fragments";

/**
 * Q6 特集一覧の元になるコレクション一覧（新しく作った順）。
 * Storefront API の collections は handle の前方一致で絞り込めないので、全件取って domain/feature.ts で選ぶ。
 * products(first: 1) は、コレクションの画像が未登録のときに代わりに使う画像のため。
 */
export const FEATURE_COLLECTIONS = /* GraphQL */ `
  query FeatureCollections($first: Int!) @inContext(country: JP, language: JA) {
    collections(first: $first, sortKey: ID, reverse: true) {
      nodes {
        handle
        title
        description
        image {
          url
          altText
        }
        products(first: 1) {
          nodes {
            ...ProductCardFields
          }
        }
      }
    }
  }
  ${PRODUCT_CARD_FIELDS}
`;

/** Q7 特集の詳細と、紐づく商品（存在しない handle なら collection は null） */
export const FEATURE_BY_HANDLE = /* GraphQL */ `
  query FeatureByHandle($handle: String!, $first: Int!) @inContext(country: JP, language: JA) {
    collection(handle: $handle) {
      handle
      title
      description
      descriptionHtml
      image {
        url
        altText
      }
      products(first: $first) {
        nodes {
          ...ProductCardFields
        }
      }
    }
  }
  ${PRODUCT_CARD_FIELDS}
`;
