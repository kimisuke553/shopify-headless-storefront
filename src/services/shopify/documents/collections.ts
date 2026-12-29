import { PRODUCT_CARD_FIELDS } from "./fragments";

/** Q3 カテゴリ（コレクション）別の商品一覧（存在しない handle なら collection は null） */
export const COLLECTION_PRODUCTS = /* GraphQL */ `
  query CollectionProducts($handle: String!, $first: Int!) @inContext(country: JP, language: JA) {
    collection(handle: $handle) {
      title
      products(first: $first) {
        nodes {
          ...ProductCardFields
        }
      }
    }
  }
  ${PRODUCT_CARD_FIELDS}
`;
