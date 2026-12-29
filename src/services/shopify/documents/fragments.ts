/**
 * 何度も使う項目の組み合わせ（GraphQL フラグメント）。
 * クエリの文字列の末尾に連結して使う。文字列の前の「GraphQL」というコメントは、エディタの色分け用の目印。
 */

/** 一覧カード用：商品の最小限の項目 */
export const PRODUCT_CARD_FIELDS = /* GraphQL */ `
  fragment ProductCardFields on Product {
    id
    handle
    title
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
  }
`;

/** 商品詳細用：バリエーション1つ分の項目 */
export const VARIANT_FIELDS = /* GraphQL */ `
  fragment VariantFields on ProductVariant {
    id
    title
    availableForSale
    selectedOptions {
      name
      value
    }
    price {
      amount
      currencyCode
    }
    image {
      url
      altText
    }
  }
`;
