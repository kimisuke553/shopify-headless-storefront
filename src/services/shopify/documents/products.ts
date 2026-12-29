import { PRODUCT_CARD_FIELDS, VARIANT_FIELDS } from "./fragments";

/** Q1 商品一覧（トップのおすすめ・一覧の「すべて」） */
export const PRODUCTS = /* GraphQL */ `
  query Products($first: Int!) @inContext(country: JP, language: JA) {
    products(first: $first) {
      nodes {
        ...ProductCardFields
      }
    }
  }
  ${PRODUCT_CARD_FIELDS}
`;

/** Q4 商品詳細（存在しない handle なら product は null） */
export const PRODUCT_BY_HANDLE = /* GraphQL */ `
  query ProductByHandle($handle: String!) @inContext(country: JP, language: JA) {
    product(handle: $handle) {
      id
      handle
      title
      descriptionHtml
      availableForSale
      featuredImage {
        url
        altText
      }
      priceRange {
        minVariantPrice {
          amount
          currencyCode
        }
      }
      images(first: 10) {
        nodes {
          url
          altText
        }
      }
      options {
        name
        optionValues {
          name
        }
      }
      variants(first: 100) {
        nodes {
          ...VariantFields
        }
      }
    }
  }
  ${VARIANT_FIELDS}
`;
