import { CART_FIELDS } from "./fragments";

/**
 * カートの取得と操作。ミューテーションは userErrors（失敗）と warnings（自動調整）を必ず取る。
 * warnings を取らないと、在庫不足で数量が減らされたことに気づけない。
 */

/** Q5 カート取得（失効・存在しない ID なら cart は null） */
export const CART = /* GraphQL */ `
  query Cart($cartId: ID!) @inContext(country: JP, language: JA) {
    cart(id: $cartId) {
      ...CartFields
    }
  }
  ${CART_FIELDS}
`;

/** M1 カート作成（最初の「カートに追加」のとき） */
export const CART_CREATE = /* GraphQL */ `
  mutation CartCreate($lines: [CartLineInput!]!) @inContext(country: JP, language: JA) {
    cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: JP } }) {
      cart {
        ...CartFields
      }
      userErrors {
        field
        message
        code
      }
      warnings {
        code
        message
        target
      }
    }
  }
  ${CART_FIELDS}
`;

/** M2 行の追加（同じバリエーションなら行は増えず数量が加算される） */
export const CART_LINES_ADD = /* GraphQL */ `
  mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!)
  @inContext(country: JP, language: JA) {
    cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart {
        ...CartFields
      }
      userErrors {
        field
        message
        code
      }
      warnings {
        code
        message
        target
      }
    }
  }
  ${CART_FIELDS}
`;

/** M3 数量の変更 */
export const CART_LINES_UPDATE = /* GraphQL */ `
  mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!)
  @inContext(country: JP, language: JA) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) {
      cart {
        ...CartFields
      }
      userErrors {
        field
        message
        code
      }
      warnings {
        code
        message
        target
      }
    }
  }
  ${CART_FIELDS}
`;

/** M4 行の削除 */
export const CART_LINES_REMOVE = /* GraphQL */ `
  mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) @inContext(country: JP, language: JA) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
      cart {
        ...CartFields
      }
      userErrors {
        field
        message
        code
      }
      warnings {
        code
        message
        target
      }
    }
  }
  ${CART_FIELDS}
`;
