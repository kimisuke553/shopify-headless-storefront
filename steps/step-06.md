# Step 6：カートのサーバー側（セキュリティ境界）

> ブランチ：`feat/step-06-cart-server`
> 対応する設計書：§2.4, §2.5（②③）, §4.7, §5.2〜§5.4, §6.1〜§6.4, §6.6, §8.3（Step 6） ／ 要件定義書：§4.2（S-04 の永続化）, §6.4

## このステップの目的

カートを「サーバーの中だけで」読み書きする仕組みを作ります。カート ID（`gid://shopify/Cart/...?key=...`）はカートの合鍵です。ブラウザの JavaScript から読めない HttpOnly Cookie に入れ、カートの操作はすべて Server Action（ブラウザから呼べる、サーバーで動く関数）の中で行います。ブラウザから受け取るのは「どの商品を（`variantId`）」「どの行を何個に（`lineId`, `quantity`）」だけです。

このステップで作るのは次のものです。

- カートを取る GraphQL（Q5）と、カートを操作する GraphQL（M1〜M4）
- その Zod スキーマ、画面用の `Cart` 型、Shopify の形から `Cart` への変換
- Cookie の読み書き（`server/cart-cookie.ts`）と、カートのユースケース（`server/cart.ts`）
- 4つの Server Action（`app/actions/cart.ts`）
- 動作確認のための、商品詳細の「カートに追加」ボタンの仮の接続（設計書からの変更点 #11）

ドロワーや `/cart` ページなどの見た目は Step 7 で作ります。このステップは「守るべきもの（カート ID）をどこに置き、どこから先に出さないか」という境界を固めることが中心です。

## 学べること

- Shopify のカート操作の結果にある `userErrors`（失敗＝操作は適用されていない）と `warnings`（成功したが、在庫の都合などで自動調整された）の違いと、それぞれの扱い方
- 「型に無ければ載せられない」：`Cart` 型にカート ID と `checkoutUrl` を持たせないことで、秘密をブラウザに渡す経路を型の段階でふさぐ方法
- HttpOnly Cookie の属性（`HttpOnly`・`SameSite=Lax`・`Secure`・`Path`・`Max-Age`）がそれぞれ何を守るか
- `await cookies()` と、「Server Component では Cookie を書けない」という Next.js の制約
- React の `cache()` と `fetch` の `cache: "no-store"` の組み合わせ
- Server Action は「公開された入口」なので、引数を Zod で検証して `ActionResult` に畳むこと。`"use server"` のファイルから export できるのは async 関数だけであること
- テストで `next/headers` や通信を `vi.mock` で差し替えて、流れだけを確かめる書き方

## なぜこの順番なのか

設計書 §8.1 の順番は「通信と型（1〜3）→ 画面（4）→ ルール（5）→ セキュリティ境界（6）→ UI（7）→ 仕上げ（8）」です。カートの UI（Step 7）より先にサーバー側の境界を固めるのは、UI を作っている最中にセキュリティのことを考えなくて済むようにするためです。Step 7 の部品は、このステップで作る Server Action と `Cart` 型だけを相手にすればよく、カート ID に触れる手段そのものがありません。

ステップの中でも「依存される側が先」に作ります。

1. GraphQL（どの項目を取るか）
2. Zod スキーマ（届いた JSON の形を確かめる）
3. ドメイン型（画面が使う `Cart`）
4. fixture（テスト用のレスポンス）
5. mapper（Shopify の形 → `Cart`）
6. Cookie（カート ID の置き場所）
7. カートのユースケース（Cookie と Shopify をつなぐ流れ）
8. Server Actions（ブラウザからの入口）
9. 追加ボタンを仮につなぐ（ブラウザで確かめるため）

## 完了チェックリスト

- [ ] ブランチ `feat/step-06-cart-server` を main から作った
- [ ] GraphQL：`fragments.ts` に `CART_FIELDS` を足し、`documents/cart.ts` を作った
- [ ] `schemas.ts` にカートのスキーマと Raw 型を足した
- [ ] `domain/cart.ts` とテストを作った
- [ ] fixture（`cart.json`・`cart-lines-add-warning.json`）を作り、`load.ts` に登録した
- [ ] `mappers/cart.ts` とテストを作った
- [ ] `server/cart-cookie.ts` とテストを作った
- [ ] `server/cart.ts` とテストを作った
- [ ] `app/actions/cart.ts` とテストを作った
- [ ] `ProductPurchasePanel`（tsx・css・test）を変更し、「カートに追加」を Server Action に仮につないだ
- [ ] `npm run typecheck` がエラーなし
- [ ] `npm run lint` がエラーなし
- [ ] `npm run test` が Test Files 17 passed (17)／Tests 137 passed (137)
- [ ] `npm run build` が成功し、ルートの種類が Step 5 と変わらない
- [ ] ブラウザで「カートに追加」→「カートに追加しました（カートの中身：1点）」、もう一度押すと2点になった
- [ ] DevTools で `mono_cart` に HttpOnly・SameSite=Lax・期限30日が付き、dev では Secure が付いていないことを確かめた
- [ ] Server Action のレスポンスに `gid://shopify/Cart/` が含まれないことを確かめた
- [ ] Cookie を書き換えて追加すると、新しいカートが作られることを確かめた
- [ ] Console の `document.cookie` に `mono_cart` が出ないことを確かめた
- [ ] 4つのコミットに分けて push し、PR を作った
- [ ] CI が緑になり、「Create a merge commit」でマージした
- [ ] `git switch main` と `git pull` で main を最新にした

## 1. ブランチを作る

Step 5 をマージした main から、このステップのブランチを作ります。まず main に切り替えます。

```powershell
git switch main
```

`Switched to branch 'main'`（すでに main なら `Already on 'main'`）と出れば成功です。

GitHub でマージした内容を手元の main に取り込みます。

```powershell
git pull
```

Step 5 のマージコミットが取り込まれれば成功です。`Already up to date.` と出た場合は、Step 5 の PR がマージ済みかを GitHub で確かめてください。

このステップのブランチを作って切り替えます。

```powershell
git switch -c feat/step-06-cart-server
```

`Switched to a new branch 'feat/step-06-cart-server'` と出れば成功です。

## 2. GraphQL：カートの項目と操作を書く

### 2.1 カートの共通項目（fragment）を足す

既存のファイル `src/services/shopify/documents/fragments.ts` を変更します。Step 3 で説明した fragment（何度も使う項目の組み合わせ）に、カート用の `CART_FIELDS` を足します。

**変更点**

- ファイルの末尾に `CART_FIELDS`（`fragment CartFields on Cart`）を追加した。
- `PRODUCT_CARD_FIELDS` と `VARIANT_FIELDS` は変えていない。

#### `src/services/shopify/documents/fragments.ts`

```ts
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

/** カート：画面に出す行の情報＋サーバーだけで使う id と checkoutUrl */
export const CART_FIELDS = /* GraphQL */ `
  fragment CartFields on Cart {
    id
    checkoutUrl
    totalQuantity
    cost {
      subtotalAmount {
        amount
        currencyCode
      }
      totalAmount {
        amount
        currencyCode
      }
    }
    lines(first: 100) {
      nodes {
        id
        quantity
        cost {
          amountPerQuantity {
            amount
            currencyCode
          }
          subtotalAmount {
            amount
            currencyCode
          }
        }
        merchandise {
          ... on ProductVariant {
            id
            title
            availableForSale
            selectedOptions {
              name
              value
            }
            image {
              url
              altText
            }
            product {
              handle
              title
            }
          }
        }
      }
    }
  }
`;
```

**このファイルの役割**

カートを取るクエリ（Q5）と、カートを操作する4つのミューテーション（M1〜M4）は、どれも「操作した後のカート」を同じ形で返してもらいます。その「同じ形」を1か所にまとめたのが `CartFields` です。5か所に同じ項目を書くと、1か所だけ直し忘れて形がずれる危険があるので、fragment にしています（設計書 §5.3）。

**ブロックごとの説明**

- `id` と `checkoutUrl`：コメントにあるとおり「サーバーだけで使う」項目です。`id` は `?key=` を含むカート ID で、Cookie に保存するために取ります。`checkoutUrl` は「購入に進む」のときに使います。どちらも画面用の `Cart` 型には写しません（§4 で説明します）。
- `totalQuantity` と `cost`：合計点数と小計・合計です。Zod で形は確かめますが、画面の合計は行から計算し直すので、表示には使いません（§4.1）。取っておくのは、API の形を設計書 §5.3 のとおりにそろえておくためです。
- `lines(first: 100)`：カートの行です。GraphQL の一覧は件数（`first`）を書かないと取れません。設計書 §5.1 で「カート lines 100」と決めています。数量の上限が1行10個で商品は8点なので、100行あれば足ります。
- `merchandise { ... on ProductVariant { ... } }`：`merchandise`（行に入っている商品）は、型の上では複数の種類になりうる項目です。`... on ProductVariant` は「中身が ProductVariant のときは、この項目を取る」という書き方（インラインフラグメント）です。このストアのカートに入るのはバリエーションだけなので、この1種類だけを書きます。
- `availableForSale`：カートに入れた後で在庫切れ・販売終了になった行に、案内を出すために取ります（要件定義書 §4.2 S-04）。
- `product { handle title }`：行から商品詳細へリンクするための `handle` と、行に出す商品名です。

**つまずきやすい点**

- **`... on ProductVariant` を書き忘れると、バリエーションの項目が取れない。** `merchandise` の型は「いくつかの型のどれか」なので、どの型のときに何を取るかを書かないと、GraphQL はその項目を知らないものとしてエラーにします。
- **fragment は使う側の文字列の末尾に連結しないと効かない。** 次の `documents/cart.ts` では、どのクエリも末尾に `${CART_FIELDS}` を付けています。付け忘れると「`CartFields` という fragment が無い」というエラーが Shopify から返ります。

### 2.2 カートのクエリとミューテーションを作る

新しいファイル `src/services/shopify/documents/cart.ts` を作ります。カートを取る1つのクエリと、カートを操作する4つのミューテーション（データを書き換える GraphQL の操作）を置きます。

#### `src/services/shopify/documents/cart.ts`

```ts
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
```

**このファイルの役割**

設計書 §5.2 の Q5（`Cart`）と M1〜M4（`CartCreate`・`CartLinesAdd`・`CartLinesUpdate`・`CartLinesRemove`）の GraphQL の文字列です。どれも `CartFields` で同じ形のカートを返します。

**ブロックごとの説明**

- `CART`（Q5）：`cart(id: $cartId)` で1つのカートを取ります。カートが失効している・存在しない ID のときは、エラーではなく `cart: null` が返ります。この「null が返る」が、あとで「失効したら空のカートに戻す」処理の手がかりになります。
- `@inContext(country: JP, language: JA)`：Step 3 で説明したとおり、日本・日本語・円の文脈で答えてもらう指定です。カートの金額も JPY で返ってきます（設計書 §5.1）。
- `CART_CREATE`（M1）：最初の「カートに追加」のときにカートを作ります。`buyerIdentity: { countryCode: JP }` は「日本の買い手のカート」という指定です（設計書 §5.1）。
- `CART_LINES_ADD`（M2）：カートに行を足します。コメントのとおり、同じバリエーションを足すと、行は増えずに数量が加算されます（Shopify の仕様。設計書 §5.2）。
- `CART_LINES_UPDATE`（M3）と `CART_LINES_REMOVE`（M4）：行の数量を変える・行を消す操作です。画面から使うのは Step 7 ですが、サーバー側の入口はこのステップでそろえます。
- 各ミューテーションの `userErrors { field message code }` と `warnings { code message target }`：ここがこのファイルでいちばん大事な所です。
  - `userErrors`：**操作が適用されなかった**理由です。たとえば存在しないバリエーション ID を渡した、カートの ID が無効、などです。これがあれば「失敗」として扱います。
  - `warnings`：**操作は成功したが、Shopify が自動で調整した**ことの知らせです。たとえば「在庫が足りないので数量を 1 に減らした」です。`userErrors` は空のまま、`warnings` にだけ入ってきます。

ファイル冒頭のコメント「warnings を取らないと、在庫不足で数量が減らされたことに気づけない」がその理由です。`warnings` を取らないと、画面は「2個入れた」つもりで、実際の Shopify のカートは1個、という表示のずれが起きます（設計書 §5.3）。

**つまずきやすい点**

- **`warnings` は「エラー」ではない。** 名前から失敗の一種に見えますが、操作自体は成功しています。だから例外にせず、画面に出す知らせ（`CartNotice`）に変えます（§6 の `warningsToNotices`）。逆に、`userErrors` を見落とすと「失敗したのに成功したつもり」になります。両方を必ず取るのはこのためです。
- **変数の型（`[CartLineInput!]!` など）は Shopify のスキーマの名前どおりに書く。** 1文字でも違うと、GraphQL の検証エラーになり、`errors` が返ります（Step 1 の `client.ts` が `invalid-response` に分類します）。

## 3. Zod スキーマにカートを足す

既存のファイル `src/services/shopify/schemas.ts` を変更します。Step 2 で作った、Storefront API のレスポンスの形を実行時に確かめるファイルです。

**変更点**

- `// ---- カート ----` の区切りを追加し、その下に `rawCartLineSchema`・`rawCartSchema`・`rawCartUserErrorSchema`・`rawCartWarningSchema`・`rawCartMutationPayloadSchema` を追加した。
- 操作ごとのレスポンス全体のスキーマ（`cartDataSchema`・`cartCreateDataSchema`・`cartLinesAddDataSchema`・`cartLinesUpdateDataSchema`・`cartLinesRemoveDataSchema`）を追加した。
- 型の export に `RawCartLine`・`RawCart`・`RawCartWarning`・`RawCartMutationPayload` を追加した。
- 既存の商品・コレクションのスキーマは変えていない（`rawMoneySchema`・`rawImageSchema`・`rawSelectedOptionSchema` をカートでも使い回している）。

#### `src/services/shopify/schemas.ts`

```ts
import { z } from "zod";

/**
 * Storefront API（2026-10）のレスポンスの「形」を実行時に確かめるスキーマ。
 * ここで作る Raw 型は Shopify の形そのもの。UI には渡さず、mappers でドメイン型に直す。
 */

// ---- 共通 ----

/** MoneyV2。amount は "3800.0" のような文字列で返る */
export const rawMoneySchema = z.object({
  amount: z.string(),
  currencyCode: z.string(),
});

/** Image。altText は管理画面で未入力なら null */
export const rawImageSchema = z.object({
  url: z.url(),
  altText: z.string().nullable(),
});

const rawSelectedOptionSchema = z.object({
  name: z.string(),
  value: z.string(),
});

// ---- 商品 ----

/** fragment ProductCardFields（一覧カード用） */
export const rawProductCardSchema = z.object({
  id: z.string(),
  handle: z.string(),
  title: z.string(),
  availableForSale: z.boolean(),
  featuredImage: rawImageSchema.nullable(),
  priceRange: z.object({ minVariantPrice: rawMoneySchema }),
});

/** fragment VariantFields */
export const rawVariantSchema = z.object({
  id: z.string(),
  title: z.string(),
  availableForSale: z.boolean(),
  selectedOptions: z.array(rawSelectedOptionSchema),
  price: rawMoneySchema,
  image: rawImageSchema.nullable(),
});

/** query ProductByHandle の product */
export const rawProductSchema = z.object({
  id: z.string(),
  handle: z.string(),
  title: z.string(),
  descriptionHtml: z.string(),
  availableForSale: z.boolean(),
  featuredImage: rawImageSchema.nullable(),
  priceRange: z.object({ minVariantPrice: rawMoneySchema }),
  images: z.object({ nodes: z.array(rawImageSchema) }),
  options: z.array(
    z.object({
      name: z.string(),
      optionValues: z.array(z.object({ name: z.string() })),
    }),
  ),
  variants: z.object({ nodes: z.array(rawVariantSchema) }),
});

// ---- オペレーションごとの data ----

/** query Products */
export const productsDataSchema = z.object({
  products: z.object({ nodes: z.array(rawProductCardSchema) }),
});

/** query ProductByHandle（存在しない handle なら product は null） */
export const productByHandleDataSchema = z.object({
  product: rawProductSchema.nullable(),
});

/** query CollectionProducts（存在しない handle なら collection は null） */
export const collectionProductsDataSchema = z.object({
  collection: z
    .object({
      title: z.string(),
      products: z.object({ nodes: z.array(rawProductCardSchema) }),
    })
    .nullable(),
});

// ---- カート ----

/** fragment CartFields の lines.nodes の1行。merchandise は ProductVariant だけを使う */
export const rawCartLineSchema = z.object({
  id: z.string(),
  quantity: z.number().int(),
  cost: z.object({
    amountPerQuantity: rawMoneySchema,
    subtotalAmount: rawMoneySchema,
  }),
  merchandise: z.object({
    id: z.string(),
    title: z.string(),
    availableForSale: z.boolean(),
    selectedOptions: z.array(rawSelectedOptionSchema),
    image: rawImageSchema.nullable(),
    product: z.object({ handle: z.string(), title: z.string() }),
  }),
});

/** fragment CartFields。id（?key= を含む）と checkoutUrl はサーバーの中だけで使う */
export const rawCartSchema = z.object({
  id: z.string(),
  checkoutUrl: z.string(),
  totalQuantity: z.number().int(),
  cost: z.object({
    subtotalAmount: rawMoneySchema,
    totalAmount: rawMoneySchema,
  }),
  lines: z.object({ nodes: z.array(rawCartLineSchema) }),
});

/** 操作が適用されなかった理由（CartUserError） */
const rawCartUserErrorSchema = z.object({
  field: z.array(z.string()).nullable(),
  message: z.string(),
  code: z.string().nullable(),
});

/** 操作は成功したが、在庫などの都合で自動調整されたことの知らせ（CartWarning） */
export const rawCartWarningSchema = z.object({
  code: z.string(),
  message: z.string(),
  target: z.string(),
});

/** cartCreate / cartLines* の返り値（payload）は同じ形 */
export const rawCartMutationPayloadSchema = z.object({
  cart: rawCartSchema.nullable(),
  userErrors: z.array(rawCartUserErrorSchema),
  warnings: z.array(rawCartWarningSchema),
});

/** query Cart（失効・存在しない ID なら cart は null） */
export const cartDataSchema = z.object({ cart: rawCartSchema.nullable() });
export const cartCreateDataSchema = z.object({ cartCreate: rawCartMutationPayloadSchema });
export const cartLinesAddDataSchema = z.object({ cartLinesAdd: rawCartMutationPayloadSchema });
export const cartLinesUpdateDataSchema = z.object({
  cartLinesUpdate: rawCartMutationPayloadSchema,
});
export const cartLinesRemoveDataSchema = z.object({
  cartLinesRemove: rawCartMutationPayloadSchema,
});

export type RawMoney = z.infer<typeof rawMoneySchema>;
export type RawImage = z.infer<typeof rawImageSchema>;
export type RawProductCard = z.infer<typeof rawProductCardSchema>;
export type RawVariant = z.infer<typeof rawVariantSchema>;
export type RawProduct = z.infer<typeof rawProductSchema>;
export type ProductsData = z.infer<typeof productsDataSchema>;
export type ProductByHandleData = z.infer<typeof productByHandleDataSchema>;
export type CollectionProductsData = z.infer<typeof collectionProductsDataSchema>;
export type RawCartLine = z.infer<typeof rawCartLineSchema>;
export type RawCart = z.infer<typeof rawCartSchema>;
export type RawCartWarning = z.infer<typeof rawCartWarningSchema>;
export type RawCartMutationPayload = z.infer<typeof rawCartMutationPayloadSchema>;
```

**このファイルの役割**

Step 1 で説明したとおり、TypeScript の型は実行時に消えます。Shopify から届いた JSON が本当にこの形かは、実行時に Zod で確かめるしかありません。このステップでは、`CartFields` の形と、ミューテーションの返り値（payload）の形を足しました。

**ブロックごとの説明**

- `rawCartLineSchema`：`CartFields` の `lines.nodes` の1行です。`quantity` は `z.number().int()` で整数だけを通します。`merchandise` は `... on ProductVariant` で取った項目そのままの形です。`image` は `rawImageSchema.nullable()` で、画像の無いバリエーションでは `null` が来ることを認めます。
- `rawCartSchema`：カート全体です。コメントのとおり、`id`（`?key=` を含む）と `checkoutUrl` はサーバーの中だけで使います。スキーマには含めますが、画面用の型には写しません。
- `rawCartUserErrorSchema`：`userErrors` の1件です。`field` は「どの入力が悪かったか」を表す文字列の配列（例：`["lines", "0", "merchandiseId"]`）で、無いときは `null` です。`code` も `null` がありえます。この `field` に `"cartId"` が入っているかどうかを、あとで「カートが見つからない」の判定に使います（§8）。このスキーマは外で使わないので export していません。
- `rawCartWarningSchema`：`warnings` の1件です。`target` は、どの行が調整されたかを表す ID の文字列です。
- `rawCartMutationPayloadSchema`：コメントのとおり、`cartCreate` と `cartLines*` の返り値は同じ形（`cart`・`userErrors`・`warnings`）です。だから1つのスキーマを使い回します。`cart` が `nullable()` なのは、失敗やカート失効のときに `cart: null` が返るからです。
- `cartDataSchema` ほか：GraphQL の `data` の直下は、操作の名前（`cart`・`cartCreate`・`cartLinesAdd` …）になります。操作ごとにその名前で包んだスキーマを用意し、`graphqlFetch` に渡します。
- `export type RawCart ...`：`z.infer` でスキーマから型を作ります。型とスキーマを二重に書かないので、片方だけ直してずれることがありません（Step 2 で説明した書き方）。

**つまずきやすい点**

- **`nullable()` を付け忘れると、失効したカートで Zod が失敗する。** `cart` が `null` のときに `rawCartSchema` だけで検証すると「object が来るはずなのに null」で失敗し、`invalid-response`（画面ではエラー）になります。失効は「空のカートに戻す」べき正常な場面なので、`null` を認めておく必要があります。
- **`userErrors` の `field` と `code` も `null` がありうる。** Shopify のスキーマで任意の項目です。`null` を認めないと、エラーの内容を読む前に Zod で落ちてしまいます。

## 4. ドメインのカート型を作る

### 4.1 `Cart`・`CartLine`・`CartNotice` と数量のルール

新しいファイル `src/domain/cart.ts` を作ります。画面が使うカートの型と、数量のルール（1〜10）を置きます。`domain` は依存ゼロの層（設計書 §2.1）なので、React も Zod も Shopify も import しません。

#### `src/domain/cart.ts`

```ts
import type { LineId } from "./ids";
import { sumMoney, type Money } from "./money";
import type { ProductImage, SelectedOption } from "./product";

/** カートの1行で選べる数量の範囲（仮の上限 10） */
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 10;

export interface CartLine {
  readonly id: LineId;
  /** 1..10（表示上。Shopify 側の在庫の都合で減らされることがある） */
  readonly quantity: number;
  /** 商品名 */
  readonly title: string;
  /** 例: "ホワイト / M" */
  readonly variantTitle: string;
  readonly selectedOptions: readonly SelectedOption[];
  readonly image: ProductImage | null;
  /** 単価（cost.amountPerQuantity） */
  readonly unitPrice: Money;
  /** 行の小計（cost.subtotalAmount） */
  readonly lineTotal: Money;
  /** 商品詳細へのリンク用 */
  readonly productHandle: string | null;
  /** 行の「在庫切れ」表示に使う */
  readonly availableForSale: boolean;
}

/**
 * 画面に出すカート。id（?key= を含む秘密）と checkoutUrl は持たせない。
 * 型に無ければ、props や Server Action の返り値にうっかり載せることもできない。
 */
export interface Cart {
  readonly lines: readonly CartLine[];
  /** 行から導出（API の値を写さない） */
  readonly totalQuantity: number;
  /** 行から導出（API の値を写さない） */
  readonly subtotal: Money;
}

export type CartNoticeCode = "STOCK_REDUCED" | "ITEM_UNAVAILABLE";

/** Shopify の warnings を、画面に出してよい日本語にしたもの */
export interface CartNotice {
  readonly code: CartNoticeCode;
  readonly message: string;
  readonly targetLineId: LineId | null;
}

/** カート操作（Server Action）の成功時に返す中身 */
export interface CartMutationPayload {
  readonly cart: Cart;
  readonly notices: readonly CartNotice[];
}

/** 行から合計点数と小計を計算して Cart を作る（Cart はこの関数でだけ作る） */
export function buildCart(lines: readonly CartLine[]): Cart {
  return {
    lines,
    totalQuantity: lines.reduce((total, line) => total + line.quantity, 0),
    subtotal: sumMoney(lines.map((line) => line.lineTotal)),
  };
}

export const EMPTY_CART: Cart = buildCart([]);

/** ＋ボタンを押せるか（上限 10 未満） */
export function canIncrement(quantity: number): boolean {
  return quantity < MAX_QUANTITY;
}

/** −ボタンを押せるか（下限 1 より大きい）。0 にしたいときは「削除」を使う */
export function canDecrement(quantity: number): boolean {
  return quantity > MIN_QUANTITY;
}

/** 範囲外の数量を 1〜10 に収める */
export function clampQuantity(quantity: number): number {
  return Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, Math.trunc(quantity)));
}
```

**このファイルの役割**

画面（Step 7 のドロワーや `/cart`）と Server Action の返り値が使う、カートの「正しい形」を決めます。設計書 §4.7 のとおりです。

**ブロックごとの説明**

- import：`LineId`（Step 2 のブランド型）、`sumMoney` と `Money`（金額の足し算）、`ProductImage` と `SelectedOption`（商品の型）だけです。どれも `domain` の中なので、依存の向き（設計書 §2.1）を守っています。
- `MIN_QUANTITY = 1` と `MAX_QUANTITY = 10`：要件定義書 §4.2 S-04 の「範囲は 1〜10（仮の上限）」です。数字を1か所に置き、Server Action の Zod（§9）と Step 7 の −／＋ ボタンの両方がここを見ます。
- `CartLine`：カートの1行です。`unitPrice`（単価）と `lineTotal`（行の小計）を別に持つのは、Shopify が返す行の小計（`cost.subtotalAmount`）をそのまま表示するためです。`availableForSale` は、行の「在庫切れ」の案内に使います。全部 `readonly` にして、画面側で書き換えられないようにしています。
- `Cart`：`lines`・`totalQuantity`・`subtotal` の3つだけです。**`id` と `checkoutUrl` はありません。** コメントのとおり「型に無ければ、props や Server Action の返り値にうっかり載せることもできない」からです。カート ID の `?key=` はカートの合鍵なので、ブラウザに届く値の中に入れたくありません。「気をつけて載せない」は、いつか誰かが忘れます。型に項目が無ければ、載せようとした時点で TypeScript がエラーにします（設計書 §4.7）。`checkoutUrl` も同じ扱いにするのは、購入に進むときに最新のカートから取り直すと決めているためです（設計書 §0.4 ③。§8 の `createCheckoutUrl`）。
- `totalQuantity` と `subtotal` の「行から導出（API の値を写さない）」：Shopify のカートにも `totalQuantity` と `cost.subtotalAmount` はあります。それを写さず、行から計算し直します。設計書 §4.1 の「カートの合計数量・小計が行とズレる」を防ぐためです。2つの値を別々に持つと、どちらかだけ古い・どちらかだけ変換に失敗した、というずれが起きえます。行から毎回計算すれば、合計と行は必ず一致します。
- `CartNoticeCode` と `CartNotice`：Shopify の `warnings` を、画面に出してよい日本語に直したものです。`code` は2種類だけ（数量が減らされた・在庫切れで入らなかった）に絞っています。`targetLineId` は「どの行の話か」で、分からなければ `null` です。
- `CartMutationPayload`：カート操作が成功したときに Server Action が返す中身です。新しいカートと、知らせの一覧の組です。
- `buildCart`：コメントのとおり「Cart はこの関数でだけ作る」ことにしています。合計の計算をここに閉じ込めれば、どこで `Cart` を作っても合計と行がずれません。
- `EMPTY_CART`：`buildCart([])` で作る空のカートです。Cookie が無いとき・失効したときに返します。空のカートも同じ関数で作るので、「0点・¥0」が自動で決まります。
- `canIncrement`・`canDecrement`・`clampQuantity`：−／＋ ボタンを押せるかと、範囲外の数を 1〜10 に収める関数です。使うのは Step 7 ですが、数量のルールなのでここに置きます。`canDecrement` のコメントのとおり、0 にしたいときは「削除」を使う設計です。

**つまずきやすい点**

- **「秘密を型に持たせない」は、持たせてから気をつけるより強い。** 例えば `Cart` に `id` があると、Step 7 で `<CartUiProvider initialCart={cart}>` と書いただけで、カート ID がブラウザに送られます。どこにも悪いコードが無いように見えるのに漏れる、という形の事故です。型から外しておけば、この事故は起きようがありません。
- **`sumMoney` は空の配列なら ¥0 を返す。** だから `EMPTY_CART` の `subtotal` は `{ amount: 0, currency: "JPY" }` になります（Step 2 の `money.ts`）。

### 4.2 `domain/cart.ts` のテスト

新しいファイル `src/domain/cart.test.ts` を作ります。

#### `src/domain/cart.test.ts`

```ts
import { describe, expect, it } from "vitest";
import {
  EMPTY_CART,
  MAX_QUANTITY,
  MIN_QUANTITY,
  buildCart,
  canDecrement,
  canIncrement,
  clampQuantity,
  type CartLine,
} from "./cart";
import { asLineId } from "./ids";

function line(id: string, quantity: number, unitPrice: number): CartLine {
  return {
    id: asLineId(`gid://shopify/CartLine/${id}`),
    quantity,
    title: "商品",
    variantTitle: "ホワイト / M",
    selectedOptions: [],
    image: null,
    unitPrice: { amount: unitPrice, currency: "JPY" },
    lineTotal: { amount: unitPrice * quantity, currency: "JPY" },
    productHandle: "item",
    availableForSale: true,
  };
}

describe("buildCart（#10）", () => {
  it("合計点数と小計を行から計算する", () => {
    const cart = buildCart([line("a", 2, 3800), line("b", 1, 3200)]);
    expect(cart.totalQuantity).toBe(3);
    expect(cart.subtotal).toEqual({ amount: 10800, currency: "JPY" });
  });

  it("空のカートは 0点・¥0", () => {
    expect(EMPTY_CART).toEqual({
      lines: [],
      totalQuantity: 0,
      subtotal: { amount: 0, currency: "JPY" },
    });
  });

  it("Cart に id や checkoutUrl のフィールドは無い", () => {
    expect(Object.keys(buildCart([line("a", 1, 100)])).sort()).toEqual([
      "lines",
      "subtotal",
      "totalQuantity",
    ]);
  });
});

describe("数量のルール（#9）", () => {
  it("範囲は 1〜10", () => {
    expect([MIN_QUANTITY, MAX_QUANTITY]).toEqual([1, 10]);
  });

  it("canIncrement(10) と canDecrement(1) は false（端のボタンを無効にする）", () => {
    expect(canIncrement(10)).toBe(false);
    expect(canDecrement(1)).toBe(false);
  });

  it("canIncrement(9) と canDecrement(2) は true", () => {
    expect(canIncrement(9)).toBe(true);
    expect(canDecrement(2)).toBe(true);
  });

  it("clampQuantity は 1〜10 の整数に収める", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(11)).toBe(10);
    expect(clampQuantity(3.7)).toBe(3);
  });
});
```

**このファイルの役割**

合計が行から計算されること、`Cart` に秘密の項目が無いこと、数量のルールが 1〜10 であることを確かめます。どれも純粋関数なので、モックなしで書けます。

**ブロックごとの説明**

- `line(id, quantity, unitPrice)`：テスト用の行を作る小さな関数です。`lineTotal` を `unitPrice * quantity` にして、合計の計算を確かめやすくしています。`asLineId` は Step 2 のブランド型を付ける関数です。
- `describe("buildCart（#10）")`：2点×¥3,800＋1点×¥3,200 で「3点・¥10,800」になることと、空のカートが「0点・¥0」であることを確かめます。3つ目の `it` は `Object.keys` で項目名の一覧を取り、`lines`・`subtotal`・`totalQuantity` の3つだけであることを確かめます。型の上だけでなく、実行時の値にも `id` や `checkoutUrl` が紛れ込んでいないことの確認です。
- `describe("数量のルール（#9）")`：範囲の両端（1 と 10）で −／＋ を押せないこと、その1つ内側（2 と 9）では押せることを確かめます。`clampQuantity(3.7)` が 3 になるのは `Math.trunc`（小数点以下の切り捨て）を使っているからです。
- `describe` の名前にある `#10`・`#9` は、設計書 §7.4 のテストケースの表の番号です（#9 が `canIncrement(10)` / `canDecrement(1)`、#10 が `buildCart(lines)`）。設計書のどのケースをどのテストで確かめたかを、たどれるようにしています。

**つまずきやすい点**

- **境界値は「端」と「端の1つ内側」をセットで確かめる。** 10 だけ確かめると、`<` と `<=` を書き間違えても気づけないことがあります。9 と 10 の両方を見ると、境界がどちらに寄っているかまで確かめられます。

## 5. テスト用のレスポンス（fixture）を足す

### 5.1 カートの fixture

新しいファイル `src/test/fixtures/shopify/cart.json` を作ります。Step 2 と同じく、Storefront API のレスポンス本文そのもの（`{ "data": … }`）の形です。

#### `src/test/fixtures/shopify/cart.json`

```json
{
  "data": {
    "cart": {
      "id": "gid://shopify/Cart/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c",
      "checkoutUrl": "https://mono-and-co.myshopify.com/cart/c/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c",
      "totalQuantity": 3,
      "cost": {
        "subtotalAmount": {
          "amount": "10800.0",
          "currencyCode": "JPY"
        },
        "totalAmount": {
          "amount": "10800.0",
          "currencyCode": "JPY"
        }
      },
      "lines": {
        "nodes": [
          {
            "id": "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q",
            "quantity": 2,
            "cost": {
              "amountPerQuantity": {
                "amount": "3800.0",
                "currencyCode": "JPY"
              },
              "subtotalAmount": {
                "amount": "7600.0",
                "currencyCode": "JPY"
              }
            },
            "merchandise": {
              "id": "gid://shopify/ProductVariant/9101000000005",
              "title": "ブラック / M",
              "availableForSale": true,
              "selectedOptions": [
                {
                  "name": "カラー",
                  "value": "ブラック"
                },
                {
                  "name": "サイズ",
                  "value": "M"
                }
              ],
              "image": {
                "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-black.jpg?v=1734567890",
                "altText": null
              },
              "product": {
                "handle": "organic-cotton-tee",
                "title": "オーガニックコットン Tシャツ"
              }
            }
          },
          {
            "id": "gid://shopify/CartLine/1a2b3c4d-0002?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q",
            "quantity": 1,
            "cost": {
              "amountPerQuantity": {
                "amount": "3200.0",
                "currencyCode": "JPY"
              },
              "subtotalAmount": {
                "amount": "3200.0",
                "currencyCode": "JPY"
              }
            },
            "merchandise": {
              "id": "gid://shopify/ProductVariant/9106000000001",
              "title": "ナチュラル",
              "availableForSale": false,
              "selectedOptions": [
                {
                  "name": "カラー",
                  "value": "ナチュラル"
                }
              ],
              "image": null,
              "product": {
                "handle": "canvas-tote-bag",
                "title": "キャンバス トートバッグ"
              }
            }
          }
        ]
      }
    }
  }
}
```

**このファイルの役割**

`query Cart` が返す、2行入ったカートです。`mappers/cart.test.ts` と `server/cart.test.ts` で使います。

**大事な値**

- `id` の末尾の `?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c`：`?key=` を落とさず丸ごと取り出せるか（`extractCartId`）、そして画面用の `Cart` に `key=` が紛れ込まないか、を確かめるための値です。
- `checkoutUrl` が `https://mono-and-co.myshopify.com/...`：`parseCheckoutUrl` が通す「https の Shopify ドメイン」です。テストではこれを `https://evil.example/pay` に書き換えて、通らないことも確かめます。
- 1行目（Tシャツ ブラック / M）：`quantity: 2`、単価 `"3800.0"`、小計 `"7600.0"`。金額が文字列で返ることと、円の整数 3800・7600 に直せることを確かめます。`image.altText` が `null` なので、代わりの文言（商品名＋バリエーション名）が付くことも確かめます。
- 2行目（トートバッグ ナチュラル）：`availableForSale: false` と `image: null`。カートに入れた後で販売終了になった行と、画像の無い行の両方をこの1行で確かめます。`selectedOptions` がカラーだけなのは、オプションが1つの商品（要件定義書 §7.3）の例です。
- `totalQuantity: 3` と `subtotalAmount: "10800.0"`：行から計算した値（2＋1 点、7600＋3200 円）と一致させてあります。mapper はこの値を使いませんが、実際の API のレスポンスとして矛盾が無い形にしています。

### 5.2 在庫不足の warning が付いた追加の fixture

新しいファイル `src/test/fixtures/shopify/cart-lines-add-warning.json` を作ります。

#### `src/test/fixtures/shopify/cart-lines-add-warning.json`

```json
{
  "data": {
    "cartLinesAdd": {
      "cart": {
        "id": "gid://shopify/Cart/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c",
        "checkoutUrl": "https://mono-and-co.myshopify.com/cart/c/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c",
        "totalQuantity": 1,
        "cost": {
          "subtotalAmount": {
            "amount": "3800.0",
            "currencyCode": "JPY"
          },
          "totalAmount": {
            "amount": "3800.0",
            "currencyCode": "JPY"
          }
        },
        "lines": {
          "nodes": [
            {
              "id": "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q",
              "quantity": 1,
              "cost": {
                "amountPerQuantity": {
                  "amount": "3800.0",
                  "currencyCode": "JPY"
                },
                "subtotalAmount": {
                  "amount": "3800.0",
                  "currencyCode": "JPY"
                }
              },
              "merchandise": {
                "id": "gid://shopify/ProductVariant/9101000000005",
                "title": "ブラック / M",
                "availableForSale": true,
                "selectedOptions": [
                  {
                    "name": "カラー",
                    "value": "ブラック"
                  },
                  {
                    "name": "サイズ",
                    "value": "M"
                  }
                ],
                "image": {
                  "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-black.jpg?v=1734567890",
                  "altText": null
                },
                "product": {
                  "handle": "organic-cotton-tee",
                  "title": "オーガニックコットン Tシャツ"
                }
              }
            }
          ]
        }
      },
      "userErrors": [],
      "warnings": [
        {
          "code": "MERCHANDISE_NOT_ENOUGH_STOCK",
          "message": "在庫が不足しているため、数量を 1 に変更しました。",
          "target": "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q"
        }
      ]
    }
  }
}
```

**このファイルの役割**

`cartLinesAdd` が「成功したが、在庫不足で数量を 1 に減らした」と返してきた場面です。`warnings` を `CartNotice` に直す処理（`mappers/cart.test.ts`）と、`addVariantToCart` がそれをエラーにせず返すこと（`server/cart.test.ts`）を確かめます。

**大事な値**

- `"userErrors": []`：失敗ではない、ということです。ここが空なので、操作は適用されています。
- `warnings[0].code` が `"MERCHANDISE_NOT_ENOUGH_STOCK"`：在庫不足のコードです。mapper はこれを `STOCK_REDUCED`（「在庫の都合で数量を変更しました」）に直します。
- `warnings[0].message`：Shopify が返す文章です。mapper はこの文章を画面に出さず、自分で決めた日本語を出します（画面に出す文言をアプリ側で管理するため。設計書 §6.6）。
- `warnings[0].target`：1行目の行 ID と同じ値です。どの行が調整されたか（`targetLineId`）を取り出せることを確かめます。
- 行の `quantity: 1`：数量が減らされた後のカートが返ってくる、という Shopify の振る舞いを表しています。

### 5.3 fixture の入口に登録する

既存のファイル `src/test/fixtures/shopify/load.ts` を変更します。

**変更点**

- `cart-lines-add-warning.json` と `cart.json` の import を追加した。
- `fixtures` に `cart` と `cartLinesAddWarning` を追加した。どちらも `structuredClone` でコピーを返す。

#### `src/test/fixtures/shopify/load.ts`

```ts
import cartLinesAddWarning from "./cart-lines-add-warning.json";
import cart from "./cart.json";
import collectionTops from "./collection-tops.json";
import productCap from "./product-cap.json";
import productTote from "./product-tote.json";
import productTshirt from "./product-tshirt.json";
import products from "./products.json";

/**
 * fixture JSON（Storefront API のレスポンス本文そのもの）をテストに渡す入口。
 * 実ストアのレスポンスに差し替えるときは、JSON ファイルを置き換えるだけでよい。
 * structuredClone で毎回コピーを返すので、テストの中で書き換えても他のテストに影響しない。
 */
export const fixtures = {
  productTshirt: () => structuredClone(productTshirt),
  productTote: () => structuredClone(productTote),
  productCap: () => structuredClone(productCap),
  products: () => structuredClone(products),
  collectionTops: () => structuredClone(collectionTops),
  cart: () => structuredClone(cart),
  cartLinesAddWarning: () => structuredClone(cartLinesAddWarning),
};
```

**このファイルの役割**

Step 2 で作った、fixture をテストに渡す入口です。テストは JSON を直接 import せず、ここを通して受け取ります。

**ブロックごとの説明**

- import の並び：ファイル名の順（アルファベット順）に並べ、新しい2つ（`cart-lines-add-warning.json` と `cart.json`）を先頭に足しています。fixture が増えても探しやすいようにするためです。
- `cart: () => structuredClone(cart)`：呼ぶたびに深いコピーを返します。`server/cart.test.ts` では `{ ...rawCart(), checkoutUrl: "https://evil.example/pay" }` のように中身を変えたカートを作るので、元の JSON を共有していると、あるテストの書き換えが別のテストに漏れる危険があります。コピーを返せば、テストの順番に関係なく同じ結果になります。

**つまずきやすい点**

- **JSON の import には tsconfig の `resolveJsonModule` が必要。** Step 1 の tsconfig で有効になっているので、このステップで設定を足す必要はありません。

## 6. Shopify のカートを画面用の `Cart` に変換する

### 6.1 `mappers/cart.ts`

新しいファイル `src/mappers/cart.ts` を作ります。Step 2 で作った mapper（Raw → domain の純粋関数）の、カート版です。

#### `src/mappers/cart.ts`

```ts
import { buildCart, type Cart, type CartLine, type CartNotice } from "@/domain/cart";
import { parseCheckoutUrl, type CheckoutUrl } from "@/domain/checkout";
import { asLineId, type CartId, type LineId } from "@/domain/ids";
import type { RawCart, RawCartLine, RawCartWarning } from "@/services/shopify/schemas";
import { mapOptionalImage } from "./image";
import { MappingError, expectGid } from "./mapping-error";
import { toMoney } from "./money";

/**
 * 文字列が Shopify のカート ID の形かを確かめて CartId にする（違えば null）。
 * CartId を作れるのはこの関数だけ。?key= を含めて丸ごと保つ。
 */
export function parseCartId(raw: string): CartId | null {
  return raw.startsWith("gid://shopify/Cart/") ? (raw as CartId) : null;
}

/** レスポンスのカートから ID を取り出す（Cookie に保存するため。サーバーの中だけで使う） */
export function extractCartId(raw: RawCart): CartId {
  const cartId = parseCartId(raw.id);
  if (cartId === null) {
    throw new MappingError("カート ID の形式が想定と違います");
  }
  return cartId;
}

/** checkoutUrl を検証して取り出す（https かつ Shopify のホストだけ。違えば null） */
export function extractCheckoutUrl(raw: RawCart): CheckoutUrl | null {
  return parseCheckoutUrl(raw.checkoutUrl);
}

function mapCartLine(raw: RawCartLine): CartLine {
  const { merchandise } = raw;
  return {
    id: asLineId(expectGid(raw.id, "CartLine")),
    quantity: raw.quantity,
    title: merchandise.product.title,
    variantTitle: merchandise.title,
    selectedOptions: merchandise.selectedOptions.map(({ name, value }) => ({ name, value })),
    image: mapOptionalImage(merchandise.image, `${merchandise.product.title} ${merchandise.title}`),
    unitPrice: toMoney(raw.cost.amountPerQuantity),
    lineTotal: toMoney(raw.cost.subtotalAmount),
    productHandle: merchandise.product.handle,
    availableForSale: merchandise.availableForSale,
  };
}

/** Shopify のカート → 画面用の Cart（id と checkoutUrl は写さない） */
export function mapCart(raw: RawCart): Cart {
  return buildCart(raw.lines.nodes.map(mapCartLine));
}

function toTargetLineId(target: string): LineId | null {
  return target.startsWith("gid://shopify/CartLine/") ? asLineId(target) : null;
}

/**
 * warnings（在庫の都合で数量が変わった等）→ 画面に出す CartNotice。
 * エラーではないので例外にしない。知らないコードは表示しない。
 */
export function warningsToNotices(warnings: readonly RawCartWarning[]): CartNotice[] {
  return warnings.flatMap((warning): CartNotice[] => {
    const targetLineId = toTargetLineId(warning.target);
    switch (warning.code) {
      case "MERCHANDISE_NOT_ENOUGH_STOCK":
        return [{ code: "STOCK_REDUCED", message: "在庫の都合で数量を変更しました", targetLineId }];
      case "MERCHANDISE_OUT_OF_STOCK":
        return [
          { code: "ITEM_UNAVAILABLE", message: "在庫切れのため追加できませんでした", targetLineId },
        ];
      default:
        return [];
    }
  });
}
```

**このファイルの役割**

Shopify の形（`RawCart`）から、画面用の `Cart`・カート ID（`CartId`）・チェックアウト URL（`CheckoutUrl`）・知らせ（`CartNotice`）を取り出します。どの関数も通信も Cookie も触らない純粋関数なので、fixture だけでテストできます。

**ブロックごとの説明**

- `parseCartId(raw)`：文字列が `gid://shopify/Cart/` で始まれば `CartId` にし、違えば `null` を返します。コメントのとおり、**`CartId` を作れるのはこの関数だけ**です。Step 2 の `domain/ids.ts` には `asProductId` などはありますが、`CartId` を作る関数はわざと置いていません（`ids.ts` のコメント「作る関数はここには置かない」）。`CartId` 型の値は「形を確かめた後の値」だけになるので、`readCartId`（Cookie）や `saveCartId` が受け取る値を信用できます。
- 「?key= を含めて丸ごと保つ」：`parseCartId` は文字列を切ったり整えたりせず、そのまま返します。カート ID の `?key=` を落とすと、カートの更新が失敗します（要件定義書 §7.9 の「カートの更新が失敗する」）。`?` の後ろはいらない、と思って URL のように扱うのがよくある間違いです。
- `extractCartId(raw)`：レスポンスのカートから ID を取り出します。形が違えば `MappingError`（Step 2。Step 3 の `app-error.ts` が `INVALID_RESPONSE` に分類する）を投げます。Shopify が返した ID が想定と違うのは異常事態なので、黙って続けずに止めます。
- `extractCheckoutUrl(raw)`：Step 2 の `parseCheckoutUrl` に任せ、https かつ Shopify のホストだけを通します。
- `mapCartLine(raw)`：1行を `CartLine` に直します。`expectGid(raw.id, "CartLine")` で行 ID の形を確かめてから `asLineId` を付けます。`selectedOptions` は `{ name, value }` だけを取り出して新しい配列にします（Raw の余分な項目を持ち込まないため）。`mapOptionalImage` の代わりの文言は「商品名 バリエーション名」（例：「オーガニックコットン Tシャツ ブラック / M」）で、alt を空にしないためです（Step 2 の `image.ts`）。`toMoney` は `"3800.0"` を 3800 に直し、JPY 以外や小数なら `MappingError` にします。
- `mapCart(raw)`：行を変換して `buildCart` に渡すだけです。`raw.id`・`raw.checkoutUrl`・`raw.totalQuantity`・`raw.cost` は使いません。コメントの「id と checkoutUrl は写さない」がこの関数の約束です。
- `toTargetLineId(target)`：`warnings` の `target` が行 ID の形なら `LineId` に、違えば `null` にします。
- `warningsToNotices(warnings)`：`MERCHANDISE_NOT_ENOUGH_STOCK` を「在庫の都合で数量を変更しました」、`MERCHANDISE_OUT_OF_STOCK` を「在庫切れのため追加できませんでした」に直します。コメントのとおり、エラーではないので例外にしません。知らないコードは `[]` を返して表示しません。`flatMap` を使うと、「1件を0件または1件に変える」処理を1回で書けます。

**つまずきやすい点**

- **`warnings` の知らないコードを、そのまま画面に出さない。** Shopify の `message` は英語のこともあり、文言の管理もできません。知らないコードは出さず、知っているコードだけを自分の日本語にする、と決めています（設計書 §5.4 ⑤）。
- **`CartId` を `as CartId` で作る場所を増やさない。** テストの中では `as CartId` を使っていますが、アプリのコードで `as CartId` と書くと、形を確かめていない文字列が `CartId` になってしまいます。本番のコードで `CartId` を作るのは `parseCartId` だけ、と決めておけば、その1か所を読むだけで「どんな値が `CartId` になりうるか」が分かります。

### 6.2 `mappers/cart.ts` のテスト

新しいファイル `src/mappers/cart.test.ts` を作ります。

#### `src/mappers/cart.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { cartDataSchema, cartLinesAddDataSchema } from "@/services/shopify/schemas";
import { fixtures } from "@/test/fixtures/shopify/load";
import { extractCartId, extractCheckoutUrl, mapCart, parseCartId, warningsToNotices } from "./cart";

function rawCart() {
  const data = cartDataSchema.parse(fixtures.cart().data);
  if (data.cart === null) throw new Error("fixture に cart がない");
  return data.cart;
}

describe("mapCart", () => {
  const cart = mapCart(rawCart());

  it("行を画面用の CartLine にし、金額を円の整数にする", () => {
    expect(cart.lines).toHaveLength(2);
    expect(cart.lines[0]).toMatchObject({
      quantity: 2,
      title: "オーガニックコットン Tシャツ",
      variantTitle: "ブラック / M",
      unitPrice: { amount: 3800, currency: "JPY" },
      lineTotal: { amount: 7600, currency: "JPY" },
      productHandle: "organic-cotton-tee",
      availableForSale: true,
    });
  });

  it("合計点数と小計は行から計算する", () => {
    expect(cart.totalQuantity).toBe(3);
    expect(cart.subtotal).toEqual({ amount: 10800, currency: "JPY" });
  });

  it("カート ID・checkoutUrl・?key= は画面用の Cart に含まれない", () => {
    const json = JSON.stringify(cart);
    expect(json).not.toContain("gid://shopify/Cart/");
    expect(json).not.toContain("key=");
    expect(json).not.toContain("checkout");
  });

  it("画像が無い行は null、altText が null なら商品名＋バリエーション名で補う", () => {
    expect(cart.lines[1]?.image).toBeNull();
    expect(cart.lines[0]?.image?.alt).toBe("オーガニックコットン Tシャツ ブラック / M");
  });

  it("販売終了になった行は availableForSale: false のまま（行に案内を出すため）", () => {
    expect(cart.lines[1]?.availableForSale).toBe(false);
  });
});

describe("カート ID と checkoutUrl", () => {
  it("extractCartId は ?key= を落とさず丸ごと取り出す", () => {
    expect(extractCartId(rawCart())).toBe(
      "gid://shopify/Cart/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c",
    );
  });

  it("parseCartId はカートの GID 以外を受け付けない", () => {
    expect(parseCartId("gid://shopify/Cart/abc?key=x")).toBe("gid://shopify/Cart/abc?key=x");
    expect(parseCartId("gid://shopify/Product/1")).toBeNull();
    expect(parseCartId("hello")).toBeNull();
  });

  it("extractCheckoutUrl は https の Shopify ドメインだけ通す", () => {
    expect(extractCheckoutUrl(rawCart())).toMatch(/^https:\/\/mono-and-co\.myshopify\.com\//);
    expect(
      extractCheckoutUrl({ ...rawCart(), checkoutUrl: "https://evil.example/pay" }),
    ).toBeNull();
  });
});

describe("warningsToNotices", () => {
  it("在庫不足の warning を「在庫の都合で数量を変更しました」にする", () => {
    const payload = cartLinesAddDataSchema.parse(fixtures.cartLinesAddWarning().data).cartLinesAdd;

    expect(warningsToNotices(payload.warnings)).toEqual([
      {
        code: "STOCK_REDUCED",
        message: "在庫の都合で数量を変更しました",
        targetLineId:
          "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q",
      },
    ]);
  });

  it("在庫切れは ITEM_UNAVAILABLE、知らないコードは表示しない", () => {
    expect(
      warningsToNotices([
        { code: "MERCHANDISE_OUT_OF_STOCK", message: "x", target: "" },
        { code: "PAYMENTS_GIFT_CARDS_UNAVAILABLE", message: "y", target: "" },
      ]),
    ).toEqual([
      {
        code: "ITEM_UNAVAILABLE",
        message: "在庫切れのため追加できませんでした",
        targetLineId: null,
      },
    ]);
  });
});
```

**このファイルの役割**

fixture を Zod で検証してから mapper に通し、画面用の形・秘密が漏れないこと・`warnings` の変換を確かめます。

**ブロックごとの説明**

- `rawCart()`：`cartDataSchema.parse(fixtures.cart().data)` で、本番と同じく Zod を通してから使います。fixture と Zod スキーマが食い違っていれば、ここで気づけます。`data.cart === null` のときに例外を投げるのは、型を `RawCart` に絞るためです（`null` の可能性が消えるので、後ろで `RawCart` として使えます）。
- `describe("mapCart")`：行の中身（金額が整数・商品名・バリエーション名・handle）、合計が行から計算されること、画像が無い行・altText が null の行、販売終了の行（`availableForSale: false`）を確かめます。
- 「カート ID・checkoutUrl・?key= は画面用の Cart に含まれない」：`JSON.stringify(cart)` で `Cart` を文字列にし、`gid://shopify/Cart/`・`key=`・`checkout` のどれも含まないことを確かめます。Server Action の返り値は最終的に文字列にしてブラウザに送られるので、「文字列にしたときに含まれない」が、確かめたいことそのものです。
- `describe("カート ID と checkoutUrl")`：`extractCartId` が `?key=` まで丸ごと返すこと、`parseCartId` が商品の GID や関係ない文字列を `null` にすること、`extractCheckoutUrl` が Shopify 以外のドメインを `null` にすることを確かめます。
- `describe("warningsToNotices")`：在庫不足の fixture から「在庫の都合で数量を変更しました」と行 ID が取れること、在庫切れが `ITEM_UNAVAILABLE` になり、知らないコード（`PAYMENTS_GIFT_CARDS_UNAVAILABLE`）は消えることを確かめます。`target: ""` のように行 ID の形でないときは `targetLineId: null` になることも、ここで確かめています。

**つまずきやすい点**

- **「含まないこと」のテストは、何を探すかが大事。** `not.toContain("key=")` のように、秘密の一部分で探すと、ID の形が少し変わっても見逃しにくくなります。

## 7. カート ID の Cookie を読み書きする

### 7.1 `server/cart-cookie.ts`

新しいファイル `src/server/cart-cookie.ts` を作ります。カート ID を Cookie に出し入れするのは、このファイルだけです（設計書 §6.3, §6.4）。

#### `src/server/cart-cookie.ts`

```ts
import "server-only";
import { cookies } from "next/headers";
import type { CartId } from "@/domain/ids";
import { parseCartId } from "@/mappers/cart";

/** カート ID を入れる Cookie の名前 */
export const CART_COOKIE_NAME = "mono_cart";

/** 30日（秒）。カート操作が成功するたびに保存し直して延長する */
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** Cookie の属性（設計書 §6.3） */
export function cartCookieOptions() {
  return {
    // JavaScript（document.cookie）から読めない。XSS があっても ?key= を盗まれない
    httpOnly: true,
    // 本番（HTTPS）だけ Secure。開発の http://localhost では付けない
    secure: process.env.NODE_ENV === "production",
    // 他サイトからの POST には付かないが、Shopify のチェックアウトから戻る通常の遷移では送られる
    sameSite: "lax" as const,
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  };
}

/** Cookie からカート ID を読む。無い・形が違うなら null */
export async function readCartId(): Promise<CartId | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(CART_COOKIE_NAME)?.value;
  return value ? parseCartId(value) : null;
}

/**
 * カート ID を丸ごと（?key= を含めて）保存する。
 * 値の URL エンコードは Next.js が行うので、ここでは encodeURIComponent しない。
 * Cookie を書き換えられるのは Server Action（と Route Handler）の中だけ。
 */
export async function saveCartId(cartId: CartId): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(CART_COOKIE_NAME, cartId, cartCookieOptions());
}

/** カートが失効していたときに Cookie を消す（Max-Age=0） */
export async function clearCartId(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(CART_COOKIE_NAME, "", { ...cartCookieOptions(), maxAge: 0 });
}
```

**このファイルの役割**

Cookie（ブラウザがサイトごとに保存し、同じサイトへのリクエストのたびに自動で送る小さな値）の名前と属性を1か所に決め、カート ID の読み・保存・削除の3つの関数を提供します。

**ブロックごとの説明**

- `import "server-only"`：Step 1 で説明したとおり、このファイルを Client Component から import するとビルドエラーにします。カート ID を扱うファイルがブラウザ用のコードに紛れ込むのを、機械で防ぎます。
- `import { cookies } from "next/headers"`：Next.js の、リクエストの Cookie を読み書きする関数です。
- `CART_COOKIE_NAME = "mono_cart"`：設計書 §6.3 の名前です。
- `MAX_AGE_SECONDS = 60 * 60 * 24 * 30`：30日を秒にしたものです。`60 * 60 * 24 * 30` と式で書くと、「30日」と読み取れます（2592000 と書くより間違いに気づきやすい）。
- `cartCookieOptions()`：Cookie の属性です。1つずつ意味を説明します。
  - `httpOnly: true`：JavaScript（`document.cookie`）から読めなくします。もしサイトに XSS（他人のスクリプトを埋め込まれる脆弱性）があっても、スクリプトから `?key=` を盗めません。
  - `secure: process.env.NODE_ENV === "production"`：`Secure` は「HTTPS の通信のときだけ送る」という属性です。本番は HTTPS なので付けます。開発の `http://localhost:3000` は HTTP なので、付けると（ブラウザによっては）保存や送信がされず動作確認ができなくなります。だから本番だけです。
  - `sameSite: "lax" as const`：`SameSite=Lax` は「他のサイトから送られる POST などには Cookie を付けないが、他のサイトのリンクから普通に移ってくるときは付ける」という属性です。外部の Shopify のチェックアウトから「ストアに戻る」で戻ってきたときにカートが見えるよう、`Strict` ではなく `Lax` にします（要件定義書 §6.4）。`as const` は、型を `string` ではなく `"lax"` という文字そのものにするためです。Next.js の `set` の型は `"lax" | "strict" | "none"` などしか受け付けないので、`string` のままだと型エラーになります。
  - `path: "/"`：サイトの全ページで送ります。Step 7 でヘッダーのバッジ（全ページ）が読むためです。
  - `maxAge: MAX_AGE_SECONDS`：`Max-Age` は「この秒数たったら消す」という属性です。要件定義書 §4.2 S-04 の「仮に30日」です。
- `readCartId()`：`await cookies()` で Cookie の入れ物を受け取り、`mono_cart` の値を読みます。値が無ければ `null`、あれば `parseCartId` に通して、形が違えば `null` にします。Cookie はブラウザ側で自由に書き換えられるので、「読んだ値は信用しない」の一例です。
- `saveCartId(cartId)`：カート ID を丸ごと保存します。コメントのとおり、`encodeURIComponent` は自分でしません（下の「設計書からの変更点」）。この関数はカート操作が成功するたびに呼ばれ、そのたびに `Max-Age` が30日に戻ります。つまり「最後にカートを触ってから30日」で消えます（設計書 §6.3「カート操作が成功するたびに保存し直して延長」）。最初の追加から30日で一律に消えると、買い物の途中でもカートが消えてしまうためです。
- `clearCartId()`：同じ名前・同じ属性で、値を空にして `maxAge: 0` で上書きします。`Max-Age=0` を受け取ったブラウザは、その Cookie をすぐ消します。属性をそろえるのは、`Path` などが違うと「別の Cookie」として扱われ、消したい Cookie が残るためです。

**設計書からの変更点（#9）：Cookie の値を自分でエンコードしない**

設計書 §6.3 の表では、値を「`encodeURIComponent` して保存」とあります。このリポジトリでは、自分ではエンコードしません。Next.js の `cookies().set` が値を自動でエンコードし、`get` が自動でデコードするためです。自分でもエンコードすると二重になり、`%` が `%25` に変わって、読み出したときに元のカート ID に戻らなくなります（ID が壊れる）。DevTools で Cookie の値を見ると `gid%3A%2F%2Fshopify...` のように `%` 入りで表示されますが、これは Next.js がエンコードした結果です。

**つまずきやすい点**

- **`cookies()` は `await` する。** Next.js 15 以降、`cookies()` は Promise を返します（Step 4 の `params`・`searchParams` と同じ理由で、リクエストの情報を非同期に取る形になりました）。`await` を忘れると、`cookieStore.get` が「関数ではない」という実行時エラーになるか、TypeScript が型エラーで止めます。
- **Server Component では Cookie を書けない。** Next.js の Cookie の書き込み（`set`）は、Server Action と Route Handler の中でしかできません。Server Component の描画中に呼ぶとエラーになります。HTTP では、レスポンスの本文を送り始めた後に `Set-Cookie` ヘッダーを足せないからです（Server Component の HTML はストリーミングで送られる）。だから `saveCartId` と `clearCartId` は、Server Action から呼ばれる流れの中でだけ使います。読む（`get`）だけなら Server Component でもできます。
- **HttpOnly の Cookie は DevTools では見える。** 「JavaScript から読めない」であって「誰にも見えない」ではありません。DevTools の Application タブでは、そのブラウザの持ち主が見られます。守っているのは「ページの中で動くスクリプトから」です。

### 7.2 `server/cart-cookie.ts` のテスト

新しいファイル `src/server/cart-cookie.test.ts` を作ります。

#### `src/server/cart-cookie.test.ts`

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CART_COOKIE_NAME,
  cartCookieOptions,
  clearCartId,
  readCartId,
  saveCartId,
} from "./cart-cookie";
import type { CartId } from "@/domain/ids";

// next/headers の cookies() を、テスト用の入れ物に差し替える
const store = { get: vi.fn(), set: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => store }));

const CART_ID = "gid://shopify/Cart/abc123?key=secret" as CartId;

beforeEach(() => {
  store.get.mockReset();
  store.set.mockReset();
});

describe("cart-cookie", () => {
  it("名前は mono_cart、HttpOnly・SameSite=Lax・Path=/・30日", () => {
    expect(CART_COOKIE_NAME).toBe("mono_cart");
    expect(cartCookieOptions()).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  });

  it("Secure は本番（NODE_ENV=production）だけ true", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(cartCookieOptions().secure).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    expect(cartCookieOptions().secure).toBe(true);
  });

  it("saveCartId は ?key= を含めて丸ごと保存する", async () => {
    await saveCartId(CART_ID);
    expect(store.set).toHaveBeenCalledWith(
      "mono_cart",
      "gid://shopify/Cart/abc123?key=secret",
      expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
    );
  });

  it("readCartId は Cookie の値を CartId にして返す。無い・形が違うなら null", async () => {
    store.get.mockReturnValueOnce({ value: "gid://shopify/Cart/abc123?key=secret" });
    await expect(readCartId()).resolves.toBe("gid://shopify/Cart/abc123?key=secret");

    store.get.mockReturnValueOnce(undefined);
    await expect(readCartId()).resolves.toBeNull();

    store.get.mockReturnValueOnce({ value: "tampered-value" });
    await expect(readCartId()).resolves.toBeNull();
  });

  it("clearCartId は Max-Age=0 で上書きして消す", async () => {
    await clearCartId();
    expect(store.set).toHaveBeenCalledWith(
      "mono_cart",
      "",
      expect.objectContaining({ maxAge: 0, httpOnly: true }),
    );
  });
});
```

**このファイルの役割**

Cookie の名前と属性、保存の値（`?key=` 込み）、読み出しの検証、削除の仕方を確かめます。

**ブロックごとの説明**

- `const store = { get: vi.fn(), set: vi.fn() }` と `vi.mock("next/headers", () => ({ cookies: async () => store }))`：`next/headers` を差し替えます。本物の `cookies()` は Next.js がリクエストを処理している最中にしか使えず、Vitest のようにリクエストの外で呼ぶとエラーになります。`vi.mock` は「このモジュールを import した所には、この偽物を渡す」という Vitest の機能です。偽物の `cookies` は `get` と `set` を持つ入れ物を返すだけにし、`set` が何を受け取ったかを後から確かめます。
- `beforeEach` の `mockReset()`：テストごとに、呼ばれた記録と返す値を消します。前のテストの記録が残っていると、「呼ばれた」の確認が正しくできません。
- 「名前は mono_cart、HttpOnly・SameSite=Lax・Path=/・30日」：`toMatchObject` で、属性の一部が期待どおりかを確かめます。
- 「Secure は本番（NODE_ENV=production）だけ true」：`vi.stubEnv` で `NODE_ENV` を一時的に変えます。Step 1 の `vitest.config.mts` の `unstubEnvs: true` で、テストが終わると元に戻ります。
- 「saveCartId は ?key= を含めて丸ごと保存する」：`set` が `"mono_cart"`、`?key=secret` まで含んだ値、`httpOnly: true` と `sameSite: "lax"` を含む属性、で呼ばれたことを確かめます。値がエンコードされていない（`%` が無い）ことも、ここで分かります。
- 「readCartId は …」：`mockReturnValueOnce` で、1回目は正しい値・2回目は Cookie 無し・3回目は形の違う値（`tampered-value`、改ざんの例）を返させ、それぞれ `CartId`・`null`・`null` になることを確かめます。
- 「clearCartId は Max-Age=0 で上書きして消す」：空の値と `maxAge: 0` で `set` が呼ばれることを確かめます。

**つまずきやすい点**

- **`vi.mock` はファイルの先頭に巻き上げられる。** 書いた位置に関係なく、import より先に実行されます。そのため、偽物の中で使う変数（ここでは `store`）は、`vi.mock` の工場関数（`() => ({ ... })`）が実際に呼ばれる時点で使えればよい、という順番の話になります。この例では `cookies` が呼ばれるのはテストの中なので、`store` の準備が間に合います。

## 8. カートのユースケースを作る（`server/cart.ts`）

### 8.1 `server/cart.ts`

新しいファイル `src/server/cart.ts` を作ります。Cookie のカート ID で Shopify を呼び、結果を画面用の形にする「流れ」を書くファイルです（設計書 §2.5 ②③）。

#### `src/server/cart.ts`

```ts
import "server-only";
import { cache } from "react";
import { EMPTY_CART, type Cart, type CartMutationPayload } from "@/domain/cart";
import type { CheckoutUrl } from "@/domain/checkout";
import type { CartId, LineId, VariantId } from "@/domain/ids";
import { extractCartId, extractCheckoutUrl, mapCart, warningsToNotices } from "@/mappers/cart";
import { graphqlFetch } from "@/services/shopify/client";
import {
  CART,
  CART_CREATE,
  CART_LINES_ADD,
  CART_LINES_REMOVE,
  CART_LINES_UPDATE,
} from "@/services/shopify/documents/cart";
import { ShopifyRequestError } from "@/services/shopify/errors";
import {
  cartCreateDataSchema,
  cartDataSchema,
  cartLinesAddDataSchema,
  cartLinesRemoveDataSchema,
  cartLinesUpdateDataSchema,
  type RawCart,
  type RawCartMutationPayload,
} from "@/services/shopify/schemas";
import { AppFailure } from "./app-error";
import { clearCartId, readCartId, saveCartId } from "./cart-cookie";

/** カートは自分だけの・書き換わるデータなので、絶対にキャッシュしない */
const NO_STORE = { kind: "no-store" } as const;

const EMPTY_PAYLOAD: CartMutationPayload = { cart: EMPTY_CART, notices: [] };

/** Cookie の ID でカートを読む（失効していれば null）。読み取りなので THROTTLED は1回だけ再試行 */
async function fetchRawCart(cartId: CartId, retryOnThrottle: boolean): Promise<RawCart | null> {
  const data = await graphqlFetch({
    operationName: "Cart",
    document: CART,
    variables: { cartId },
    schema: cartDataSchema,
    cache: NO_STORE,
    retryOnThrottle,
  });
  return data.cart;
}

/**
 * 画面に出すカート（layout のバッジ・ドロワー・/cart の初期値）。
 * React の cache() で、同じリクエストの中では Shopify への問い合わせを1回にまとめる。
 *
 * 失効していたら空のカートを返す（エラー画面にしない）。
 * ここは Server Component から呼ばれ、Cookie を書き換えられないので、Cookie の削除は次のカート操作に任せる。
 */
export const getCart = cache(async (): Promise<Cart> => {
  const cartId = await readCartId();
  if (cartId === null) return EMPTY_CART;

  const raw = await fetchRawCart(cartId, true);
  return raw === null ? EMPTY_CART : mapCart(raw);
});

/** 操作の対象のカートが見つからない（失効・存在しない ID）ときの返り方か */
function isMissingCart(payload: RawCartMutationPayload): boolean {
  return (
    payload.cart === null &&
    (payload.userErrors.length === 0 ||
      payload.userErrors.some((error) => error.field?.includes("cartId") === true))
  );
}

/**
 * ミューテーションの結果を確かめて、画面用の形にする。
 * userErrors があれば失敗（操作は適用されていない）。warnings は CartNotice にして返す。
 * 成功したら Cookie を保存し直して、有効期限（30日）を延ばす。
 */
async function completeMutation(
  payload: RawCartMutationPayload,
  operationName: string,
): Promise<CartMutationPayload> {
  const [firstError] = payload.userErrors;
  if (firstError !== undefined) {
    throw new ShopifyRequestError({
      kind: "user-error",
      code: firstError.code ?? "UNKNOWN",
      message: firstError.message,
    });
  }
  if (payload.cart === null) {
    throw new ShopifyRequestError({
      kind: "invalid-response",
      detail: `${operationName}: cart が null です`,
    });
  }

  await saveCartId(extractCartId(payload.cart));
  return { cart: mapCart(payload.cart), notices: warningsToNotices(payload.warnings) };
}

/** 新しいカートを作って1点入れる。カート操作は自動で再試行しない（二重追加を防ぐ） */
async function createCartWith(variantId: VariantId): Promise<CartMutationPayload> {
  const data = await graphqlFetch({
    operationName: "CartCreate",
    document: CART_CREATE,
    variables: { lines: [{ merchandiseId: variantId, quantity: 1 }] },
    schema: cartCreateDataSchema,
    cache: NO_STORE,
  });
  return completeMutation(data.cartCreate, "CartCreate");
}

/**
 * カートに1点追加する。
 * Cookie にカートが無ければ作る。あれば行を追加し、失効していたら Cookie を消して1回だけ作り直す。
 */
export async function addVariantToCart(variantId: VariantId): Promise<CartMutationPayload> {
  const cartId = await readCartId();
  if (cartId === null) {
    return createCartWith(variantId);
  }

  const data = await graphqlFetch({
    operationName: "CartLinesAdd",
    document: CART_LINES_ADD,
    variables: { cartId, lines: [{ merchandiseId: variantId, quantity: 1 }] },
    schema: cartLinesAddDataSchema,
    cache: NO_STORE,
  });

  if (isMissingCart(data.cartLinesAdd)) {
    await clearCartId();
    return createCartWith(variantId);
  }
  return completeMutation(data.cartLinesAdd, "CartLinesAdd");
}

/**
 * 更新・削除の前に、いまのカートを読み、lineId がその中にあるかを確かめる。
 * 失効していれば null（呼び出し側で空カートに戻す）。
 */
async function loadCartForLine(lineId: LineId): Promise<{ cartId: CartId } | null> {
  const cartId = await readCartId();
  if (cartId === null) {
    throw new AppFailure("VALIDATION", "カートが無いのに行の操作が来ました");
  }

  const raw = await fetchRawCart(cartId, true);
  if (raw === null) {
    await clearCartId();
    return null;
  }
  if (!raw.lines.nodes.some((line) => line.id === lineId)) {
    // 他人のカートの行・改ざんされた ID は Shopify に渡さない
    throw new AppFailure("VALIDATION", "カートに存在しない行です");
  }
  return { cartId };
}

/** 行の数量を変える（数量 1〜10 の検証は Server Action の入口で済んでいる） */
export async function updateLineQuantity(
  lineId: LineId,
  quantity: number,
): Promise<CartMutationPayload> {
  const target = await loadCartForLine(lineId);
  if (target === null) return EMPTY_PAYLOAD;

  const data = await graphqlFetch({
    operationName: "CartLinesUpdate",
    document: CART_LINES_UPDATE,
    variables: { cartId: target.cartId, lines: [{ id: lineId, quantity }] },
    schema: cartLinesUpdateDataSchema,
    cache: NO_STORE,
  });

  if (isMissingCart(data.cartLinesUpdate)) {
    await clearCartId();
    return EMPTY_PAYLOAD;
  }
  return completeMutation(data.cartLinesUpdate, "CartLinesUpdate");
}

/** 行を削除する */
export async function removeLine(lineId: LineId): Promise<CartMutationPayload> {
  const target = await loadCartForLine(lineId);
  if (target === null) return EMPTY_PAYLOAD;

  const data = await graphqlFetch({
    operationName: "CartLinesRemove",
    document: CART_LINES_REMOVE,
    variables: { cartId: target.cartId, lineIds: [lineId] },
    schema: cartLinesRemoveDataSchema,
    cache: NO_STORE,
  });

  if (isMissingCart(data.cartLinesRemove)) {
    await clearCartId();
    return EMPTY_PAYLOAD;
  }
  return completeMutation(data.cartLinesRemove, "CartLinesRemove");
}

/**
 * 「購入に進む」：最新のカートを取り直して checkoutUrl を検証して返す。
 * 遷移の直前なので自動再試行はしない（混み合っていたら案内を出して、押し直してもらう）。
 */
export async function createCheckoutUrl(): Promise<CheckoutUrl> {
  const cartId = await readCartId();
  if (cartId === null) throw new AppFailure("CART_EMPTY");

  const raw = await fetchRawCart(cartId, false);
  if (raw === null) {
    await clearCartId();
    throw new AppFailure("CART_EXPIRED");
  }
  if (raw.lines.nodes.length === 0) throw new AppFailure("CART_EMPTY");

  const url = extractCheckoutUrl(raw);
  if (url === null) {
    throw new AppFailure(
      "INVALID_RESPONSE",
      "checkoutUrl が https の Shopify ドメインではありません",
    );
  }
  return url;
}
```

**このファイルの役割**

カートを読む（`getCart`）、追加する（`addVariantToCart`）、数量を変える（`updateLineQuantity`）、行を消す（`removeLine`）、購入に進むための URL を作る（`createCheckoutUrl`）の5つの入口を提供します。カート ID を Shopify に渡すのは、このファイルだけです。

**ブロックごとの説明**

- import：Step 3 の `server/catalog.ts` と同じ層なので、`services/shopify`（通信と Zod）・`mappers`・`domain` を使います。`import "server-only"` で、ブラウザ用のコードに入るのを防ぎます。
- `NO_STORE = { kind: "no-store" } as const`：Step 1 の `client.ts` の `ShopifyCachePolicy` で、`fetch` に `cache: "no-store"` を付ける指定です。コメントのとおり、カートは自分だけの・書き換わるデータなので、絶対にキャッシュしません（設計書 §6.1）。もしキャッシュされると、他の人のカートが見えたり、追加したのに古い中身が出たりします。
- `EMPTY_PAYLOAD`：失効したときに返す「空のカート＋知らせなし」です。
- `fetchRawCart(cartId, retryOnThrottle)`：Q5 でカートを読みます。読み取りなので、混み合い（THROTTLED）のときに1回だけ再試行するかを引数で選べます。`getCart` と `loadCartForLine` は `true`、`createCheckoutUrl` は `false` を渡します。
- `getCart = cache(async () => ...)`：画面に出すカートを返します。使うのは Step 7 の layout で、このステップではまだどこからも呼びません。
  - Step 3 で説明した React の `cache()` で包むと、同じリクエストの中で何回呼んでも、Shopify への問い合わせは1回にまとまります。layout（バッジ）と `/cart` ページが同じリクエストで両方呼んでも1回です（設計書 §6.1）。
  - 一方、`fetch` には `no-store` を付けるので、リクエストをまたいで結果を使い回すことはありません。`cache()` は「1回のリクエストの中の重複をまとめる」、`no-store` は「リクエストをまたいで保存しない」で、役割が違います。この2つを組み合わせて「毎回最新を取るが、1回の表示の中では1回だけ」にしています。
  - Cookie が無ければ Shopify を呼ばずに `EMPTY_CART` を返します。訪問しただけの人のために Shopify を呼ばないためです。
  - 失効（`raw === null`）なら `EMPTY_CART` を返し、エラー画面にしません（要件定義書 §4.2 S-04）。
- `isMissingCart(payload)`：ミューテーションの結果が「操作の対象のカートが見つからない」かを判定します。`cart` が `null` で、かつ `userErrors` が空か、`field` に `"cartId"` を含む `userErrors` があるときです。`field` を見るのは、商品側の問題（`field` が `["lines", "0", "merchandiseId"]` など）とカートの問題を分けるためです。
- `completeMutation(payload, operationName)`：ミューテーションの結果を確かめて、画面用の形にします。
  - `userErrors` があれば、最初の1件を `ShopifyRequestError` の `user-error` にして投げます。操作は適用されていないので失敗です（設計書 §5.4 ④）。
  - `cart` が `null` なら `invalid-response` を投げます。`userErrors` が無いのに `cart` も無い、は想定外の応答だからです。
  - 成功したら `saveCartId(extractCartId(payload.cart))` で Cookie を保存し直します。これで30日の期限が延びます。新しいカートを作ったときは、ここで初めて Cookie が作られます。
  - 返すのは `mapCart` の結果と `warningsToNotices` の結果だけです。カート ID はここで Cookie にしまわれ、返り値には出てきません。
- `createCartWith(variantId)`：M1 で新しいカートを作り、1点入れます。`graphqlFetch` に `retryOnThrottle` を渡していないので、自動では再試行しません。
- `addVariantToCart(variantId)`：設計書 §2.5 ② の流れそのものです。
  - Cookie が無い → `createCartWith`。
  - Cookie がある → M2 で行を足す。結果が `isMissingCart` なら、`clearCartId()` で古い Cookie を消し、`createCartWith` で**1回だけ**作り直します。選んだ商品は新しいカートに入ります。
  - 作り直しを1回に限るのは、作り直しも失敗したときに、何度もくり返してカートを量産しないためです。2回目の `createCartWith` が失敗すれば、それはそのままエラーとして返ります。
  - `isMissingCart` を `completeMutation` より先に見るのは、カート失効の `userErrors` をエラーではなく「作り直しのきっかけ」として扱うためです（設計書 §5.4 の「失効の復帰を先に判定」）。
- `loadCartForLine(lineId)`：数量変更・削除の前に、いまのカートを読み、`lineId` がその中にあるかを確かめます。
  - Cookie が無いのに行の操作が来た → `VALIDATION`。画面はカートがあるときにしか行を出さないので、ふつうは起きない呼び出しです。
  - カートが失効していた → `clearCartId()` して `null`（呼び出し側で空のカートを返す）。
  - `lineId` がカートの行に無い → `VALIDATION`。コメントのとおり、**他人のカートの行・改ざんされた ID は Shopify に渡しません**。Server Action はブラウザから好きな値で呼べるので、`lineId` に何が入ってくるかは分かりません。カート ID は Cookie から読むので他人のカートは操作できませんが、「自分のカートに無い行 ID」を Shopify にそのまま渡す理由もありません。先に自分のカートで確かめることで、Shopify に届く値を「確かに自分のカートにある行」だけにします（設計書 §6.4「他人のカート操作」）。
- `updateLineQuantity` と `removeLine`：`loadCartForLine` で確かめてから M3・M4 を呼びます。失効なら `EMPTY_PAYLOAD`、それ以外は `completeMutation` に任せます。数量 1〜10 の検証は、Server Action の入口（§9）で済んでいます。
- `createCheckoutUrl()`：「購入に進む」で使う URL を作ります（使うのは Step 7）。
  - 最新のカートを取り直してから `extractCheckoutUrl` で検証します。画面が持っているカートは古いかもしれず、`checkoutUrl` も `Cart` 型に持たせていないからです（設計書 §0.4 ③）。取り直せば、別のタブで中身を変えていても、遷移する直前の正しい中身で進めます。
  - Cookie が無い・行が無い → `CART_EMPTY`。失効 → Cookie を消して `CART_EXPIRED`。URL が Shopify のものでない → `INVALID_RESPONSE`（遷移させない）。
  - `fetchRawCart(cartId, false)`：コメントのとおり、遷移の直前なので自動再試行はしません。混み合っていたら案内を出して押し直してもらいます（設計書 §5.4 の再試行の方針）。

**なぜカート操作は自動で再試行しないのか**

読み取り（Q1〜Q5）は、何回やり直しても結果は同じです。ところが「カートに1点追加」は、やり直すと2点になるかもしれません。たとえば、1回目の要求は Shopify に届いて処理されたのに、返事だけが混み合いで失敗した、という場合です。そこで自動でやり直すと、同じ商品が二重に追加されます。そのため、カート操作は自動では再試行せず、「ただいま混み合っています」と出して、利用者がもう一度押すかを決められるようにします（設計書 §5.4）。

**設計書からの変更点（#10）：`getCart()` は失効したカートを見つけても Cookie を消さない**

設計書 §2.5 ③ と §5.4 では、`getCart` は失効を見つけたら「Cookie を削除して `EMPTY_CART`」とあります。このリポジトリの `getCart` は、`EMPTY_CART` を返すだけで Cookie を消しません。`getCart()` は Step 7 で layout（Server Component）から呼ばれ、Server Component では Cookie を書き換えられないためです（§7.1 のつまずきやすい点）。消そうとすると、ページの表示そのものがエラーになります。失効した Cookie は、次のカート操作（Server Action の中）で `isMissingCart` や `loadCartForLine` が見つけて消します。それまでは、ページを開くたびに「Cookie はあるが Shopify では失効」→ 空のカートとして表示、となり、利用者から見た動きは設計書と変わりません。

**つまずきやすい点**

- **`cache()` は「同じリクエストの中だけ」。** 別のリクエスト（リロード、別の人）とは共有しません。Step 3 の `fetch` のデータキャッシュ（`revalidate`）とは別物です。カートで `revalidate` を使うと、他の人のリクエストで取ったカートが返る危険があるので、`no-store` にしています。
- **`cache()` が効くのは React の描画の中だけ。** テスト（§8.2）のように描画の外で `getCart()` を呼ぶと、まとめられずに毎回中身が実行されます。テストで呼ぶたびにモックの返事を用意しているのはそのためです。
- **`isMissingCart` を通さずに `completeMutation` に渡すと、失効がエラーになる。** 失効時の `userErrors` は `completeMutation` では `user-error` として投げられます。失効を「空のカート・作り直し」にしたいので、ミューテーションの後は必ず先に `isMissingCart` を見ます。

### 8.2 `server/cart.ts` のテスト

新しいファイル `src/server/cart.test.ts` を作ります。

#### `src/server/cart.test.ts`

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CartId, LineId, VariantId } from "@/domain/ids";
import { graphqlFetch, type GraphqlRequest } from "@/services/shopify/client";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { fixtures } from "@/test/fixtures/shopify/load";
import { AppFailure } from "./app-error";
import {
  addVariantToCart,
  createCheckoutUrl,
  getCart,
  removeLine,
  updateLineQuantity,
} from "./cart";
import { clearCartId, readCartId, saveCartId } from "./cart-cookie";

// 通信と Cookie を差し替え、カートのユースケース（流れ）だけを確かめる
vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }));
vi.mock("./cart-cookie", () => ({
  readCartId: vi.fn(),
  saveCartId: vi.fn(),
  clearCartId: vi.fn(),
}));

const graphqlFetchMock = vi.mocked(graphqlFetch);
const readCartIdMock = vi.mocked(readCartId);

const COOKIE_CART_ID = "gid://shopify/Cart/old-cart?key=old-secret" as CartId;
const NEW_CART_ID =
  "gid://shopify/Cart/Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q?key=4f7a2c9e1b8d3a6f5e0c2b7d9a1e4f3c";
const VARIANT_ID = "gid://shopify/ProductVariant/9101000000005" as VariantId;
const EXISTING_LINE_ID =
  "gid://shopify/CartLine/1a2b3c4d-0001?cart=Z2NwLWFzaWEtbm9ydGhlYXN0MTowMUpGS0Q" as LineId;

function rawCart() {
  return fixtures.cart().data.cart;
}

/** 次の graphqlFetch の呼び出しに、data をスキーマで検証して返させる */
function respond(data: unknown) {
  graphqlFetchMock.mockImplementationOnce(async (request: GraphqlRequest<unknown>) =>
    request.schema.parse(data),
  );
}

function mutationPayload(cart: unknown, userErrors: unknown[] = [], warnings: unknown[] = []) {
  return { cart, userErrors, warnings };
}

/** 呼ばれた operationName の一覧 */
function operations() {
  return graphqlFetchMock.mock.calls.map(([request]) => request.operationName);
}

beforeEach(() => {
  graphqlFetchMock.mockReset();
  readCartIdMock.mockReset();
  vi.mocked(saveCartId).mockReset();
  vi.mocked(clearCartId).mockReset();
});

describe("getCart", () => {
  it("Cookie が無ければ Shopify を呼ばずに空のカート", async () => {
    readCartIdMock.mockResolvedValue(null);

    const cart = await getCart();

    expect(cart.totalQuantity).toBe(0);
    expect(graphqlFetchMock).not.toHaveBeenCalled();
  });

  it("Cookie があれば no-store で取得し、画面用の Cart にする", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });

    const cart = await getCart();

    expect(cart.totalQuantity).toBe(3);
    expect(graphqlFetchMock.mock.calls[0]?.[0]).toMatchObject({
      operationName: "Cart",
      variables: { cartId: COOKIE_CART_ID },
      cache: { kind: "no-store" },
    });
  });

  it("失効（cart が null）ならエラーにせず空のカート（Cookie はここでは消さない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: null });

    await expect(getCart()).resolves.toMatchObject({ totalQuantity: 0, lines: [] });
    expect(clearCartId).not.toHaveBeenCalled();
  });
});

describe("addVariantToCart", () => {
  it("Cookie が無ければ cartCreate し、新しいカート ID を Cookie に保存する", async () => {
    readCartIdMock.mockResolvedValue(null);
    respond({ cartCreate: mutationPayload(rawCart()) });

    const result = await addVariantToCart(VARIANT_ID);

    expect(operations()).toEqual(["CartCreate"]);
    expect(graphqlFetchMock.mock.calls[0]?.[0].variables).toEqual({
      lines: [{ merchandiseId: VARIANT_ID, quantity: 1 }],
    });
    expect(saveCartId).toHaveBeenCalledWith(NEW_CART_ID);
    expect(result.cart.totalQuantity).toBe(3);
    // 返り値（ブラウザに返るもの）にカート ID は含まれない
    expect(JSON.stringify(result)).not.toContain("gid://shopify/Cart/");
  });

  it("Cookie があれば cartLinesAdd。カート操作は自動再試行しない", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cartLinesAdd: mutationPayload(rawCart()) });

    await addVariantToCart(VARIANT_ID);

    expect(operations()).toEqual(["CartLinesAdd"]);
    expect(graphqlFetchMock.mock.calls[0]?.[0].retryOnThrottle).toBeUndefined();
    expect(saveCartId).toHaveBeenCalledTimes(1);
  });

  it("カートが失効していたら Cookie を消し、新しいカートを1回だけ作る", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({
      cartLinesAdd: mutationPayload(null, [
        { field: ["cartId"], message: "The specified cart does not exist.", code: "INVALID" },
      ]),
    });
    respond({ cartCreate: mutationPayload(rawCart()) });

    await addVariantToCart(VARIANT_ID);

    expect(clearCartId).toHaveBeenCalledTimes(1);
    expect(operations()).toEqual(["CartLinesAdd", "CartCreate"]);
    expect(saveCartId).toHaveBeenCalledWith(NEW_CART_ID);
  });

  it("商品側の userErrors は user-error。カートは消さない", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({
      cartLinesAdd: mutationPayload(rawCart(), [
        {
          field: ["lines", "0", "merchandiseId"],
          message: "invalid",
          code: "INVALID_MERCHANDISE_LINE",
        },
      ]),
    });

    await expect(addVariantToCart(VARIANT_ID)).rejects.toBeInstanceOf(ShopifyRequestError);
    expect(clearCartId).not.toHaveBeenCalled();
    expect(saveCartId).not.toHaveBeenCalled();
  });

  it("warnings は CartNotice にして返す（エラーにしない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond(fixtures.cartLinesAddWarning().data);

    const result = await addVariantToCart(VARIANT_ID);

    expect(result.notices).toEqual([
      expect.objectContaining({ code: "STOCK_REDUCED", message: "在庫の都合で数量を変更しました" }),
    ]);
  });
});

describe("updateLineQuantity / removeLine", () => {
  it("いまのカートにある行だけを更新する", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });
    respond({ cartLinesUpdate: mutationPayload(rawCart()) });

    await updateLineQuantity(EXISTING_LINE_ID, 3);

    expect(operations()).toEqual(["Cart", "CartLinesUpdate"]);
    expect(graphqlFetchMock.mock.calls[1]?.[0].variables).toEqual({
      cartId: COOKIE_CART_ID,
      lines: [{ id: EXISTING_LINE_ID, quantity: 3 }],
    });
  });

  it("カートに無い行 ID は VALIDATION。Shopify には渡さない", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });

    const otherLine = "gid://shopify/CartLine/someone-else?cart=x" as LineId;
    await expect(removeLine(otherLine)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(operations()).toEqual(["Cart"]);
  });

  it("Cookie が無いのに行の操作が来たら VALIDATION", async () => {
    readCartIdMock.mockResolvedValue(null);
    await expect(updateLineQuantity(EXISTING_LINE_ID, 2)).rejects.toBeInstanceOf(AppFailure);
  });

  it("カートが失効していたら Cookie を消して空のカートを返す", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: null });

    const result = await removeLine(EXISTING_LINE_ID);

    expect(result.cart.lines).toEqual([]);
    expect(clearCartId).toHaveBeenCalledTimes(1);
  });
});

describe("createCheckoutUrl", () => {
  it("最新のカートを取り直し、検証済みの checkoutUrl を返す（自動再試行しない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: rawCart() });

    const url = await createCheckoutUrl();

    expect(url).toMatch(/^https:\/\/mono-and-co\.myshopify\.com\/cart\/c\//);
    expect(graphqlFetchMock.mock.calls[0]?.[0].retryOnThrottle).toBe(false);
  });

  it("Cookie が無い・行が無いなら CART_EMPTY", async () => {
    readCartIdMock.mockResolvedValue(null);
    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EMPTY" });

    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: { ...rawCart(), lines: { nodes: [] } } });
    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EMPTY" });
  });

  it("失効していたら CART_EXPIRED（Cookie は消す）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: null });

    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "CART_EXPIRED" });
    expect(clearCartId).toHaveBeenCalledTimes(1);
  });

  it("checkoutUrl が Shopify 以外を指していたら INVALID_RESPONSE（遷移させない）", async () => {
    readCartIdMock.mockResolvedValue(COOKIE_CART_ID);
    respond({ cart: { ...rawCart(), checkoutUrl: "https://evil.example/pay" } });

    await expect(createCheckoutUrl()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
```

**このファイルの役割**

通信と Cookie を差し替え、`server/cart.ts` の流れ（どの順番で何を呼び、何を返すか）だけを確かめます。

**ブロックごとの説明**

- `vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }))`：本物の `graphqlFetch` は Shopify に通信し、環境変数も必要です。テストで実際のストアに通信すると、結果がストアの状態で変わり、CI にトークンも置かなければなりません。そこで偽物に差し替え、返事をテストの中で決めます。
- `vi.mock("./cart-cookie", ...)`：Cookie の読み書きも差し替えます。`next/headers` まで降りずに、`readCartId` が何を返すか・`saveCartId` と `clearCartId` が呼ばれたか、だけを見ます。
- `respond(data)`：次の `graphqlFetch` の呼び出しに、`data` を返させる小さな関数です。`request.schema.parse(data)` で、本物と同じく Zod を通してから返すので、テストで渡した形がスキーマと食い違っていれば気づけます。`mockImplementationOnce` は「次の1回だけ」この動きをする、という指定なので、2回続けて呼ぶと2つの返事を順番に返せます。
- `mutationPayload(cart, userErrors, warnings)`：ミューテーションの返り値の形を作ります。
- `operations()`：呼ばれた `operationName` の一覧です。「`CartLinesAdd` のあとに `CartCreate`」のような順番を1行で確かめられます。
- `describe("getCart")`：Cookie が無ければ Shopify を呼ばないこと、`no-store` で取ること、失効しても空のカートになり Cookie は消さないこと（#10）を確かめます。
- `describe("addVariantToCart")`：
  - Cookie が無ければ `cartCreate` だけを呼び、新しいカート ID を保存すること。返り値を `JSON.stringify` してもカート ID が含まれないこと。
  - Cookie があれば `cartLinesAdd` で、`retryOnThrottle` が `undefined`（＝自動再試行しない）こと。
  - 失効（`field: ["cartId"]` の `userErrors` と `cart: null`）なら Cookie を1回消し、`CartLinesAdd` → `CartCreate` の順で1回だけ作り直すこと。
  - 商品側の `userErrors` は `ShopifyRequestError` になり、Cookie は消さず・保存もしないこと。カート自体は生きているからです。
  - `warnings` は `CartNotice` になって返ること（エラーにならない）。
- `describe("updateLineQuantity / removeLine")`：先にカートを読んで（`Cart`）から更新する（`CartLinesUpdate`）こと、カートに無い行 ID は `VALIDATION` で Shopify の更新を呼ばないこと、Cookie が無ければ `AppFailure`、失効なら Cookie を消して空のカートを返すことを確かめます。
- `describe("createCheckoutUrl")`：検証済みの URL を返し、`retryOnThrottle` が `false` であること、空・失効・Shopify 以外のドメインがそれぞれ `CART_EMPTY`・`CART_EXPIRED`・`INVALID_RESPONSE` になることを確かめます。

**つまずきやすい点**

- **モックの返事は「呼ばれる順番」に並べる。** `respond` を2回書くと、1回目の `graphqlFetch` に1つ目、2回目に2つ目が返ります。並びを間違えると、Zod の parse が失敗して分かりにくいエラーになります。そのときは「何番目の呼び出しに何を返すつもりか」を確かめてください。
- **`beforeEach` で `mockReset()` を忘れると、前のテストの返事が残る。** `mockImplementationOnce` の残りが次のテストで使われ、順番がずれます。

## 9. Server Actions を作る（`app/actions/cart.ts`）

### 9.1 `app/actions/cart.ts`

新しいファイル `src/app/actions/cart.ts` を作ります。ブラウザから呼べるカート操作の入口です（設計書 §2.4）。`app/` の下に置きますが、`page.tsx` などの特別な名前ではないので、URL（ルート）にはなりません。

#### `src/app/actions/cart.ts`

```ts
"use server";

import { z } from "zod";
import { MAX_QUANTITY, MIN_QUANTITY, type CartMutationPayload } from "@/domain/cart";
import type { CheckoutUrl } from "@/domain/checkout";
import { asLineId, asVariantId } from "@/domain/ids";
import type { ActionResult } from "@/domain/result";
import { AppFailure, toAppError } from "@/server/app-error";
import { addVariantToCart, createCheckoutUrl, removeLine, updateLineQuantity } from "@/server/cart";

/*
 * カート操作の Server Actions（ブラウザから呼べるサーバーの関数）。
 * - 受け取るのは「どの商品を」「どの行を何個に」だけ。カート ID は引数にも返り値にも出さない（Cookie から読む）。
 * - ブラウザから来る値は信用しない。必ず Zod で検証してから server/ に渡す。
 * - 例外を投げっぱなしにせず、必ず ActionResult に畳んで返す。
 * - "use server" のファイルから export できるのは async 関数だけ。
 */

const variantIdSchema = z.string().startsWith("gid://shopify/ProductVariant/").max(200);
const lineIdSchema = z.string().startsWith("gid://shopify/CartLine/").max(500);

const addToCartInputSchema = z.object({ variantId: variantIdSchema });
const updateQuantityInputSchema = z.object({
  lineId: lineIdSchema,
  quantity: z.number().int().min(MIN_QUANTITY).max(MAX_QUANTITY),
});
const removeLineInputSchema = z.object({ lineId: lineIdSchema });

const CHECKOUT_FAILED_MESSAGE =
  "チェックアウトに進めませんでした。時間をおいて再度お試しください。";

/** 入力が不正だったときの返り値（改ざんの可能性があるのでログにも残す） */
function invalidInput(context: string): ActionResult<never> {
  return { ok: false, error: toAppError(new AppFailure("VALIDATION"), context) };
}

/** カートに1点追加する */
export async function addToCart(input: {
  variantId: string;
}): Promise<ActionResult<CartMutationPayload>> {
  const parsed = addToCartInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput("addToCart");

  try {
    const data = await addVariantToCart(asVariantId(parsed.data.variantId));
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toAppError(error, "addToCart") };
  }
}

/** 行の数量を変える（1〜10） */
export async function updateCartLineQuantity(input: {
  lineId: string;
  quantity: number;
}): Promise<ActionResult<CartMutationPayload>> {
  const parsed = updateQuantityInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput("updateCartLineQuantity");

  try {
    const data = await updateLineQuantity(asLineId(parsed.data.lineId), parsed.data.quantity);
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toAppError(error, "updateCartLineQuantity") };
  }
}

/** 行を削除する */
export async function removeCartLine(input: {
  lineId: string;
}): Promise<ActionResult<CartMutationPayload>> {
  const parsed = removeLineInputSchema.safeParse(input);
  if (!parsed.success) return invalidInput("removeCartLine");

  try {
    const data = await removeLine(asLineId(parsed.data.lineId));
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toAppError(error, "removeCartLine") };
  }
}

/** 「購入に進む」：最新のカートから検証済みの checkoutUrl を返す */
export async function beginCheckout(): Promise<ActionResult<{ url: CheckoutUrl }>> {
  try {
    const url = await createCheckoutUrl();
    return { ok: true, data: { url } };
  } catch (error) {
    const appError = toAppError(error, "beginCheckout");
    // 空カート・失効はそれぞれの文言、それ以外（通信・混雑・想定外の応答）はチェックアウト用の案内にそろえる
    if (appError.code === "CART_EMPTY" || appError.code === "CART_EXPIRED") {
      return { ok: false, error: appError };
    }
    return { ok: false, error: { code: appError.code, userMessage: CHECKOUT_FAILED_MESSAGE } };
  }
}
```

**このファイルの役割**

Client Component から呼ぶ4つの Server Action（`addToCart`・`updateCartLineQuantity`・`removeCartLine`・`beginCheckout`）です。どれも「入力を Zod で検証 → `server/cart.ts` を呼ぶ → 結果を `ActionResult` に畳んで返す」の形です。

**ブロックごとの説明**

- `"use server";`（1行目）：このファイルの export した関数を、すべて Server Action にする指定です。Client Component がこのファイルの関数を import すると、関数の中身ではなく「サーバーのこの関数を呼ぶための参照」だけがブラウザに渡ります。呼ぶと、ブラウザからサーバーへ POST が送られ、サーバーで関数が動き、返り値がブラウザに返ります。
- コメントの4つの約束：
  - **カート ID は引数にも返り値にも出さない。** 受け取るのは `variantId`・`lineId`・`quantity` だけで、カート ID は Cookie から読みます。だから、細工した呼び出しで他人のカートを指定することが、そもそもできません（設計書 §2.4）。
  - **ブラウザから来る値は信用しない。** Server Action は、画面のボタンからだけでなく、誰でも直接 POST で呼べる公開の入口です（Next.js のドキュメントにも「直接の POST で呼べるものとして扱う」とあります）。TypeScript の引数の型は実行時に消えるので、`{ variantId: string }` と書いても、実際には数字やオブジェクトが来るかもしれません。だから Zod で実行時に確かめます。
  - **例外を投げっぱなしにせず、必ず `ActionResult` に畳む。** Server Action が例外を投げると、本番ではメッセージが隠された汎用のエラーになり、画面で何が起きたか分からなくなります（設計書 §2.4）。`{ ok: true, data }` か `{ ok: false, error }` のどちらかを必ず返せば、画面は `ok` を見るだけで分岐できます。`ActionResult` は Step 2 の `domain/result.ts` にある判別共用体です。
  - **`"use server"` のファイルから export できるのは async 関数だけ。** 定数やスキーマを export すると、実行時に「Invalid "use server" Value」というエラーになります。だから Zod のスキーマ（`variantIdSchema` など）は export せず、ファイルの中だけで使います。`ActionResult` などの型は `domain/result.ts` に置いてあります（型だけの export はコンパイルで消えるので許されますが、置き場所を分けておくほうが迷いません）。
- `variantIdSchema`：`gid://shopify/ProductVariant/` で始まる、200文字以下の文字列だけを通します。長さに上限を付けるのは、とても長い文字列を送られて、そのまま Shopify やログに流れるのを防ぐためです。
- `lineIdSchema`：`gid://shopify/CartLine/` で始まる、500文字以下の文字列です。行 ID は `?cart=...` が付いて長くなるので、上限を大きめにしています。
- `updateQuantityInputSchema` の `quantity`：`z.number().int().min(MIN_QUANTITY).max(MAX_QUANTITY)` で 1〜10 の整数だけです（設計書 §2.4）。`domain/cart.ts` の定数を使うので、上限を変えるときは1か所で済みます。
- `CHECKOUT_FAILED_MESSAGE`：要件定義書 §4.2 S-05 の「チェックアウトに進めませんでした。時間をおいて再度お試しください」です。
- `invalidInput(context)`：入力が不正なときの返り値です。`toAppError(new AppFailure("VALIDATION"), context)` で、画面用の「入力の内容を確認してください。」に直しつつ、サーバーのログにも残します。コメントのとおり、ふつうの画面操作では起きない値なので、改ざんの手がかりとしてログに残します。
- `addToCart(input)`：`safeParse` で検証し、通らなければ `invalidInput`。通れば `asVariantId` でブランド型を付けて `addVariantToCart` を呼びます。`try/catch` で例外を受け止め、`toAppError`（Step 3）で `AppError` に直して返します。`toAppError` はログを伏せた形（`key=***`）で出すので、カート ID が漏れません。
- `updateCartLineQuantity`・`removeCartLine`：`addToCart` と同じ形で、`lineId` と `quantity` を検証します。行がいまのカートにあるかの確認は、`server/cart.ts` の `loadCartForLine` が行います。入口の Zod は「形」を、`server/` は「自分のカートにあるか」を確かめる、という分担です。
- `beginCheckout()`：引数はありません。`createCheckoutUrl` の結果を返します。失敗のうち、空のカートと失効はそれぞれの文言のまま、それ以外（通信・混雑・想定外の応答）は `CHECKOUT_FAILED_MESSAGE` にそろえます。要件定義書 §4.2 S-05 が「取得に失敗したとき・Throttled のときも同じ案内」と決めているためです。

**CSRF は Next.js の同一オリジン検査が守る**

CSRF（クロスサイト・リクエスト・フォージェリ。他のサイトから、ログイン中の人のブラウザを使って勝手に操作させる攻撃）を、このステップでは自分で作り込みません。Server Action は POST でしか呼べず、さらに Next.js が、リクエストの `Origin` ヘッダー（送り元のサイト）と `Host` ヘッダー（宛先）が一致するかを確かめ、違えば処理を止めます。加えて Cookie は `SameSite=Lax` なので、他のサイトからの POST にはそもそも `mono_cart` が付きません。`app/api` に POST の入口を作らないのも、この検査の外にある入口を増やさないためです（設計書 §2.4, §6.4）。

**`revalidatePath` を呼ばない理由**

`revalidatePath` は「このページのキャッシュを捨てて、作り直す」という Next.js の関数です。カート操作の後で呼びたくなりますが、呼びません（設計書 §6.1）。カートの正しい中身は Shopify が持っていて、Server Action の返り値として新しい `Cart` が手に入ります。画面（Step 7 の `CartUiProvider`）はその返り値で表示を置き換えます。キャッシュの作り直しとクライアントの状態の両方でカートを更新すると、二重管理になり、ずれたときにどちらが正しいか分からなくなります。リロードしたときは、layout が Cookie から `no-store` で取り直すので、最新になります。

**つまずきやすい点**

- **Server Action の引数の型を信用しない。** `addToCart(input: { variantId: string })` の型は、自分のコードから呼ぶときの補助にすぎません。外から直接呼ばれたときは何でも来ます。テスト（§9.2）で `variantId` にカート ID を入れても弾かれることを確かめているのは、このためです。
- **`try` の外で検証する。** `safeParse` は例外を投げずに `success: false` を返すので、`try` に入れなくても安全です。検証と「Shopify とのやりとりの失敗」を分けて書くと、どちらの失敗かが読みやすくなります。

### 9.2 Server Actions のテスト

新しいファイル `src/app/actions/cart.test.ts` を作ります。

#### `src/app/actions/cart.test.ts`

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CART } from "@/domain/cart";
import type { CheckoutUrl } from "@/domain/checkout";
import { AppFailure } from "@/server/app-error";
import { addVariantToCart, createCheckoutUrl, removeLine, updateLineQuantity } from "@/server/cart";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { addToCart, beginCheckout, removeCartLine, updateCartLineQuantity } from "./cart";

vi.mock("@/server/cart", () => ({
  addVariantToCart: vi.fn(),
  updateLineQuantity: vi.fn(),
  removeLine: vi.fn(),
  createCheckoutUrl: vi.fn(),
}));

const VARIANT_ID = "gid://shopify/ProductVariant/9101000000005";
const LINE_ID = "gid://shopify/CartLine/1a2b3c4d-0001?cart=abc";

beforeEach(() => {
  vi.mocked(addVariantToCart).mockReset();
  vi.mocked(updateLineQuantity).mockReset();
  vi.mocked(removeLine).mockReset();
  vi.mocked(createCheckoutUrl).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("addToCart", () => {
  it("正しい variantId なら server/cart に渡し、ok: true で返す", async () => {
    vi.mocked(addVariantToCart).mockResolvedValue({ cart: EMPTY_CART, notices: [] });

    await expect(addToCart({ variantId: VARIANT_ID })).resolves.toEqual({
      ok: true,
      data: { cart: EMPTY_CART, notices: [] },
    });
    expect(addVariantToCart).toHaveBeenCalledWith(VARIANT_ID);
  });

  it("ProductVariant の GID でない値は VALIDATION（server/cart を呼ばない）", async () => {
    const result = await addToCart({ variantId: "gid://shopify/Cart/abc?key=x" });

    expect(result).toEqual({
      ok: false,
      error: { code: "VALIDATION", userMessage: "入力の内容を確認してください。" },
    });
    expect(addVariantToCart).not.toHaveBeenCalled();
  });

  it("例外は投げずに ActionResult に畳む（生のメッセージは返さない）", async () => {
    vi.mocked(addVariantToCart).mockRejectedValue(
      new ShopifyRequestError({ kind: "throttled", operation: "CartLinesAdd" }),
    );

    const result = await addToCart({ variantId: VARIANT_ID });

    expect(result).toEqual({
      ok: false,
      error: {
        code: "THROTTLED",
        userMessage: "ただいま混み合っています。少し時間をおいて再度お試しください。",
      },
    });
  });
});

describe("updateCartLineQuantity / removeCartLine", () => {
  it.each([0, 11, 1.5])("数量 %s は VALIDATION", async (quantity) => {
    const result = await updateCartLineQuantity({ lineId: LINE_ID, quantity });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(updateLineQuantity).not.toHaveBeenCalled();
  });

  it("数量 1〜10 の整数なら更新する", async () => {
    vi.mocked(updateLineQuantity).mockResolvedValue({ cart: EMPTY_CART, notices: [] });

    await expect(updateCartLineQuantity({ lineId: LINE_ID, quantity: 10 })).resolves.toMatchObject({
      ok: true,
    });
    expect(updateLineQuantity).toHaveBeenCalledWith(LINE_ID, 10);
  });

  it("行の ID でない値は VALIDATION", async () => {
    const result = await removeCartLine({ lineId: "not-a-line" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(removeLine).not.toHaveBeenCalled();
  });

  it("server/cart の VALIDATION（他人の行など）もそのまま返す", async () => {
    vi.mocked(removeLine).mockRejectedValue(new AppFailure("VALIDATION"));
    await expect(removeCartLine({ lineId: LINE_ID })).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
  });
});

describe("beginCheckout", () => {
  it("成功なら検証済みの URL を返す", async () => {
    const url = "https://mono-and-co.myshopify.com/cart/c/abc?key=x" as CheckoutUrl;
    vi.mocked(createCheckoutUrl).mockResolvedValue(url);

    await expect(beginCheckout()).resolves.toEqual({ ok: true, data: { url } });
  });

  it("混雑・通信失敗は「チェックアウトに進めませんでした」の案内にそろえる", async () => {
    vi.mocked(createCheckoutUrl).mockRejectedValue(
      new ShopifyRequestError({ kind: "throttled", operation: "Cart" }),
    );

    await expect(beginCheckout()).resolves.toEqual({
      ok: false,
      error: {
        code: "THROTTLED",
        userMessage: "チェックアウトに進めませんでした。時間をおいて再度お試しください。",
      },
    });
  });

  it("カート失効は専用の文言のまま", async () => {
    vi.mocked(createCheckoutUrl).mockRejectedValue(new AppFailure("CART_EXPIRED"));

    await expect(beginCheckout()).resolves.toMatchObject({
      ok: false,
      error: { code: "CART_EXPIRED" },
    });
  });
});
```

**このファイルの役割**

入力の検証で弾くべき値が弾かれること、`server/cart.ts` に正しい値が渡ること、例外が `ActionResult` に畳まれることを確かめます。

**ブロックごとの説明**

- `vi.mock("@/server/cart", ...)`：`server/cart.ts` の4つの関数を偽物にします。ここで確かめたいのは「入口の検証と畳み方」だけなので、その先の流れ（§8.2 で確かめ済み）には進ませません。本物を通すと、Cookie（`next/headers`）や通信まで用意しなければならなくなります。
- `vi.spyOn(console, "error").mockImplementation(() => {})`：`toAppError` がサーバーのログ（`console.error`）を出すので、テストの出力が汚れないように黙らせます。Step 1 の `vitest.config.mts` の `restoreMocks: true` で、テストが終わると元に戻ります。
- `describe("addToCart")`：
  - 正しい `variantId` ならそのまま `addVariantToCart` に渡り、`{ ok: true, data }` が返ること。
  - `gid://shopify/Cart/abc?key=x`（カート ID の形）を `variantId` として送っても `VALIDATION` で弾かれ、`addVariantToCart` が呼ばれないこと。
  - `ShopifyRequestError`（混み合い）を投げられても、例外ではなく `{ ok: false, error: { code: "THROTTLED", userMessage: ... } }` で返ること。生のメッセージ（`Shopify request failed: throttled`）が画面用の文言に置き換わっていることも、ここで分かります。
- `describe("updateCartLineQuantity / removeCartLine")`：`it.each([0, 11, 1.5])` で、範囲外と小数の3つを1つのテストで確かめます（`%s` にそれぞれの値が入ってテスト名になります）。10 は通ること、行 ID の形でない値は弾かれること、`server/cart` が投げた `VALIDATION`（他人の行など）もそのまま返ることを確かめます。
- `describe("beginCheckout")`：成功時の形、混み合いが「チェックアウトに進めませんでした」にそろうこと、失効は専用の文言（`CART_EXPIRED`）のままであることを確かめます。

**つまずきやすい点**

- **`"use server"` のファイルも、Vitest ではふつうのモジュールとして読める。** 1行目の `"use server"` は、Vitest にとってはただの文字列で、何もしません。だから関数をそのまま呼んでテストできます。

## 10. 「カートに追加」ボタンを仮につなぐ

**設計書からの変更点（#11）：「カートに追加」ボタンを Step 6 の時点で Server Action につなぐ**

設計書 §8.3 では、`ProductPurchasePanel` の「カートに追加」を `addToCart` につなぐのは Step 7 です。このリポジトリでは Step 6 でつなぎ、成功したら「カートに追加しました（カートの中身：N点）」と文字で出します。Step 6 の完了条件（Cookie の属性が付くこと、追加が Shopify のカートに反映されること）をブラウザで確かめるには、追加の入口が必要だからです。この文字の表示は仮のもので、Step 7 でカートドロワーに置き換えます。

### 10.1 `ProductPurchasePanel.tsx`

既存のファイル `src/components/product/ProductPurchasePanel.tsx` を変更します。

**変更点**

- `useTransition` と、Server Action の `addToCart` を import した。型の `VariantId` と `SubmitState` も import した。
- `useTransition()` の `isPending` と `startTransition`、`SubmitState` の state、仮の「追加しました」の文言の state（`addedMessage`）を追加した。
- `handleSelect` で、選択を変えたらエラーと「追加しました」の表示を消すようにした。
- `handleAdd` を追加し、`AddToCartButton` の `onAdd` と `pending` につないだ（Step 5 では `pending={false}` と空の `onAdd` だった）。
- `VariantSelector` に `disabled={isPending}` を渡すようにした。
- エラーの文言（`role="alert"`）と「追加しました」の文言（`role="status"`）を表示する部分を追加した。

#### `src/components/product/ProductPurchasePanel.tsx`

```tsx
"use client";

import { useState, useTransition } from "react";
import { addToCart } from "@/app/actions/cart";
import type { VariantId } from "@/domain/ids";
import type { Product } from "@/domain/product";
import type { SubmitState } from "@/domain/result";
import {
  getOptionChoiceGroups,
  initialSelection,
  resolveSelection,
  selectOption,
  toAddability,
  type Selection,
} from "@/domain/selection";
import { AddToCartButton } from "./AddToCartButton";
import { AvailabilityMessage } from "./AvailabilityMessage";
import styles from "./ProductPurchasePanel.module.css";
import { VariantSelector } from "./VariantSelector";

interface ProductPurchasePanelProps {
  readonly product: Product;
}

/**
 * 商品詳細の「選んで、カートに入れる」部分（クライアント境界の入口）。
 * 選択状態だけを useState で持ち、在庫や追加可否の計算は domain/selection.ts の関数に任せる。
 */
export function ProductPurchasePanel({ product }: ProductPurchasePanelProps) {
  // 関数を渡すと、初回の描画のときだけ initialSelection が呼ばれる
  const [selection, setSelection] = useState<Selection>(() => initialSelection(product));
  const [isPending, startTransition] = useTransition();
  const [submitState, setSubmitState] = useState<SubmitState>({ status: "idle" });
  // Step 6 の確認用：追加できたことを文字で出す（Step 7 でカートドロワーに置き換える）
  const [addedMessage, setAddedMessage] = useState<string | null>(null);

  const groups = getOptionChoiceGroups(product, selection);
  const addability = toAddability(resolveSelection(product, selection));

  function handleSelect(name: string, value: string) {
    setSelection((current) => selectOption(current, name, value));
    setSubmitState({ status: "idle" });
    setAddedMessage(null);
  }

  function handleAdd(variantId: VariantId) {
    setSubmitState({ status: "submitting" });
    setAddedMessage(null);
    // Server Action の完了を待つ間、isPending が true になる（ボタンを無効にして二重送信を防ぐ）
    startTransition(async () => {
      const result = await addToCart({ variantId });
      if (result.ok) {
        setSubmitState({ status: "idle" });
        setAddedMessage(
          `カートに追加しました（カートの中身：${result.data.cart.totalQuantity}点）`,
        );
      } else {
        setSubmitState({ status: "error", error: result.error });
      }
    });
  }

  return (
    <div className={styles.panel}>
      <VariantSelector groups={groups} onSelect={handleSelect} disabled={isPending} />
      <AvailabilityMessage addability={addability} />
      <AddToCartButton addability={addability} pending={isPending} onAdd={handleAdd} />
      {submitState.status === "error" ? (
        <p className={styles.error} role="alert">
          {submitState.error.userMessage}
        </p>
      ) : null}
      {addedMessage !== null ? (
        <p className={styles.added} role="status">
          {addedMessage}
        </p>
      ) : null}
    </div>
  );
}
```

**このファイルの役割**

Step 5 で作った、商品詳細の「選んで、カートに入れる」部分です。クライアント境界の入口（`'use client'`）で、このステップで「カートに追加」が実際にサーバーへ届くようになりました。

**ブロックごとの説明**

- `import { addToCart } from "@/app/actions/cart"`：components が `app/actions/cart` を import するのは、設計書 §7.3 の R1 で認めた唯一の例外です。`"use server"` のファイルなので、ブラウザ用のコードに入るのは「サーバーの関数を呼ぶための参照」だけです。`server/cart.ts` や `server-only` の中身はブラウザに入らないので、ビルドエラーにもなりません。
- `const [isPending, startTransition] = useTransition();`：`useTransition` は、時間のかかる更新を「transition（後回しにしてよい更新）」として扱う React のフックです。`startTransition` に async 関数を渡すと、その関数が終わるまで `isPending` が `true` になります。ここではそれを「処理中」の印として使い、ボタンを無効にして二重送信を防ぎます（設計書 §4.1「二重送信される」）。`useTransition` の詳しい動きと、ドロワーと組み合わせた使い方は Step 7 で扱います。
- `submitState`：Step 2 の `SubmitState`（`idle`・`submitting`・`error` のどれか1つ）です。画面の「処理中」の表示は `isPending` で行い、`submitState` はエラーの表示に使います。判別共用体なので、「エラーなのに処理中」のような状態は作れません。新しく追加を始めた時点で `submitting` にすると、前のエラーは自然に消えます。
- `addedMessage`：コメントのとおり、Step 6 の確認用の文言です。`null` のときは何も出しません。
- `handleSelect`：選択を変えたら、エラーと「追加しました」を消します。別の組み合わせを選んだのに、前の組み合わせの結果が残っていると紛らわしいからです。
- `handleAdd(variantId)`：
  - 受け取る `variantId` は、`AddToCartButton` が `addability.canAdd` のときだけ渡してくる値です（Step 5 の判別共用体）。在庫切れや未選択のときは、そもそも呼ばれません。
  - `startTransition(async () => { ... })` の中で `await addToCart({ variantId })` を呼びます。送るのはバリエーション ID だけです。
  - `result.ok` で分岐します。成功なら `result.data.cart.totalQuantity` を使って「カートに追加しました（カートの中身：N点）」を出します。失敗なら `result.error`（`code` と `userMessage` だけ）を state に入れます。`ActionResult` が判別共用体なので、`result.ok` が `true` の枝でしか `result.data` に触れません。
- `<VariantSelector ... disabled={isPending} />`：追加の処理中は、選択肢のボタンも押せなくします。処理中に組み合わせを変えると、どの組み合わせを追加したのかが分かりにくくなるためです。`disabled` の props は Step 5 の `VariantSelector` にすでにあり、これまでは渡していませんでした。
- `<AddToCartButton ... pending={isPending} onAdd={handleAdd} />`：処理中はボタンが無効になり、文字が「追加中…」に変わります（Step 5 の `AddToCartButton`）。
- エラーの `<p role="alert">`：`role="alert"` は、出てきた瞬間に読み上げソフトが割り込んで読む印です。失敗はすぐ伝えたいのでこれを使います。出すのは `userMessage` だけで、生のエラーは出しません（要件定義書 §4.2 E-02）。
- 「追加しました」の `<p role="status">`：`role="status"` は、読み上げソフトが手が空いたときに読む印です（Step 5 の `AvailabilityMessage` と同じ）。成功は急ぎではないので、`alert` ではなく `status` にしています。

**つまずきやすい点**

- **`'use client'` のファイルから `server/cart.ts` を直接 import してはいけない。** `server/cart.ts` は `server-only` なので、ビルドエラーになります。Client Component からサーバーの処理を呼ぶ入口は、`"use server"` の Server Action だけです。
- **返り値のカートはまだ画面のどこにも保存していない。** このステップでは点数を文字で出すだけです。ヘッダーのバッジやドロワーへの反映は、Step 7 の `CartUiProvider` が行います。
- **ページを再読み込みすると「追加しました」は消える。** state はブラウザのメモリにあるだけだからです。カートの中身そのものは Shopify にあり、Cookie でつながっているので消えていません（Step 7 でリロードしても残ることを画面で確かめます）。

### 10.2 `ProductPurchasePanel.module.css`

既存のファイル `src/components/product/ProductPurchasePanel.module.css` を変更します。

**変更点**

- エラーの文言用の `.error` を追加した。
- 「追加しました」の文言用の `.added` を追加した。

#### `src/components/product/ProductPurchasePanel.module.css`

```css
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}

.error {
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.added {
  font-size: var(--font-size-sm);
}
```

**このファイルの役割**

購入パネルの並びと、このステップで足した2つの文言の見た目です。

**ブロックごとの説明**

- `.panel`：Step 5 から変えていません。縦に並べ、間を `--space-4` で空けます。
- `.error`：`--color-danger`（Step 4 の `globals.css` で決めた赤、`#b91c1c`）で、太字にします。色だけでなく文字そのものでも失敗を伝えているので、色が分かりにくい人にも内容は伝わります。`#b91c1c` は白い背景に対して十分なコントラストがある濃い赤です。
- `.added`：小さめの文字にするだけで、色は付けません。仮の表示なので、目立たせすぎない程度にしています。

**つまずきやすい点**

- **色の値を直接書かず、変数（デザイントークン）を使う。** Step 4 で決めた `--color-danger` を使えば、後で色を変えるときに `globals.css` の1か所で済みます。

### 10.3 `ProductPurchasePanel.test.tsx`

既存のファイル `src/components/product/ProductPurchasePanel.test.tsx` を変更します。

**変更点**

- `beforeEach`・`vi` と、`addToCart`・`EMPTY_CART` を import した。
- `vi.mock("@/app/actions/cart", ...)` で Server Action を偽物に差し替え、`beforeEach` で毎回リセットするようにした。
- 「カートに追加を押すと、選んだバリエーションの ID だけを Server Action に渡す」と「失敗したら、画面用の文言（userMessage）を表示する」の2つのテストを追加した。
- Step 5 からあるテストは変えていない。

#### `src/components/product/ProductPurchasePanel.test.tsx`

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToCart } from "@/app/actions/cart";
import { EMPTY_CART } from "@/domain/cart";
import { capProduct, tshirtProduct } from "@/test/products";
import { ProductPurchasePanel } from "./ProductPurchasePanel";

// Server Action はテストでは呼べないので、偽物に差し替える
vi.mock("@/app/actions/cart", () => ({ addToCart: vi.fn() }));
const addToCartMock = vi.mocked(addToCart);

beforeEach(() => {
  addToCartMock.mockReset();
});

afterEach(cleanup);

describe("ProductPurchasePanel（Tシャツ：ホワイト/Mだけ在庫0）", () => {
  it("最初は「カラーとサイズを選んでください」と出て、追加ボタンは無効", () => {
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    expect(screen.getByRole("status")).toHaveTextContent("カラーとサイズを選んでください");
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("ホワイトを選ぶと、M のボタンに「在庫なし」が文字と読み上げで付く（押せるまま）", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));

    const sizeM = screen.getByRole("button", { name: "サイズ M 在庫なし" });
    expect(sizeM).toHaveTextContent("在庫なし");
    expect(sizeM).toBeEnabled();
    expect(screen.getByRole("button", { name: "サイズ S" })).toBeEnabled();
  });

  it("ホワイト＋M を選ぶと「この組み合わせは在庫切れです」、追加ボタンは無効", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));
    await user.click(screen.getByRole("button", { name: "サイズ M 在庫なし" }));

    expect(screen.getByRole("button", { name: "サイズ M 在庫なし" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("この組み合わせは在庫切れです");
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("在庫のある組み合わせ（ブラック＋M）を選ぶと、追加ボタンが有効になる", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));

    expect(screen.getByRole("status")).toHaveTextContent("在庫あり");
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });

  it("カートに追加を押すと、選んだバリエーションの ID だけを Server Action に渡す", async () => {
    addToCartMock.mockResolvedValue({
      ok: true,
      data: { cart: { ...EMPTY_CART, totalQuantity: 1 }, notices: [] },
    });
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(addToCartMock).toHaveBeenCalledWith({
      variantId: "gid://shopify/ProductVariant/9101000000005",
    });
    expect(
      await screen.findByText("カートに追加しました（カートの中身：1点）"),
    ).toBeInTheDocument();
  });

  it("失敗したら、画面用の文言（userMessage）を表示する", async () => {
    addToCartMock.mockResolvedValue({
      ok: false,
      error: { code: "THROTTLED", userMessage: "ただいま混み合っています。" },
    });
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={tshirtProduct()} />);

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ S" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("ただいま混み合っています。");
  });
});

describe("ProductPurchasePanel（キャップ：サイズは ONE SIZE だけ）", () => {
  it("ONE SIZE は最初から選択済みで、カラーを選ぶだけで追加できる", async () => {
    const user = userEvent.setup();
    render(<ProductPurchasePanel product={capProduct()} />);

    expect(screen.getByRole("button", { name: "サイズ ONE SIZE" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("status")).toHaveTextContent("カラーを選んでください");

    await user.click(screen.getByRole("button", { name: "カラー ベージュ" }));

    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });
});
```

**このファイルの役割**

Step 5 の選択のテストに加えて、「カートに追加」を押したときに Server Action へ何を渡し、結果をどう表示するかを確かめます。

**ブロックごとの説明**

- `// @vitest-environment jsdom`：Step 5 と同じく、このファイルだけブラウザに似た環境（jsdom）で動かします。
- `vi.mock("@/app/actions/cart", () => ({ addToCart: vi.fn() }))`：コメントのとおり、Server Action はテストでは呼べないので偽物にします。テストの中では `"use server"` は何もしないので、本物を import すると `server/cart.ts` → `next/headers` まで読み込まれ、Cookie や通信が無くて失敗します。偽物にすれば、「何を渡したか」と「返り値をどう表示したか」だけを確かめられます。
- `addToCartMock.mockResolvedValue(...)`：偽物が返す `ActionResult` を決めます。成功のテストでは `{ ...EMPTY_CART, totalQuantity: 1 }` で「1点」のカートを返させます。
- 成功のテスト：ブラック → M → 「カートに追加」の順に押し、`addToCart` が `{ variantId: "gid://shopify/ProductVariant/9101000000005" }` だけで呼ばれることを確かめます。カート ID やほかの情報を送っていないことの確認です。そのあと `findByText` で「カートに追加しました（カートの中身：1点）」が出るのを待ちます。
- 失敗のテスト：`{ ok: false, error: { code: "THROTTLED", userMessage: ... } }` を返させ、`role="alert"` の要素に `userMessage` が出ることを確かめます。
- キャップ（ONE SIZE）のテスト：Step 5 から変えていません。

**つまずきやすい点**

- **結果の表示は `getBy...` ではなく `findBy...` で待つ。** Server Action の呼び出しは非同期で、返事を受けてから state が変わります。`findBy...` は、見つかるまで少し待ってくれるので、表示が後から出る場面に向いています。`getBy...` だと、まだ出ていない瞬間に探して失敗します。

## 11. 動作確認

### 11.1 コマンドで確かめる

型のエラーが無いことを確かめます。

```powershell
npm run typecheck
```

何も出ずに終われば成功です。エラーが出たら、`Cart` に存在しない項目（`id` など）を読もうとしていないか、`cookies()` に `await` を付け忘れていないか、`sameSite: "lax" as const` の `as const` が抜けていないかを疑ってください。

ESLint で書き方の問題が無いことを確かめます。

```powershell
npm run lint
```

何も出ずに終われば成功です。未使用の import（例：fixture の読み込み）が残っているとエラーになります。

すべてのテストを実行します。

```powershell
npm run test
```

最後に `Test Files  17 passed (17)` と `Tests  137 passed (137)` と出れば成功です。Step 5 の 12 ファイル・85 件に、このステップで5ファイル（`domain/cart.test.ts`・`mappers/cart.test.ts`・`server/cart-cookie.test.ts`・`server/cart.test.ts`・`app/actions/cart.test.ts`）と 52 件が増えています（`ProductPurchasePanel.test.tsx` の2件を含む）。失敗したら、エラーの出たテストの名前から、どのファイルの話かを確かめてください。`server/cart.test.ts` で Zod の parse エラーが出たときは、`respond` に渡した形と、`schemas.ts` のスキーマが合っているかを見ます。

本番用にビルドできることを確かめます。

```powershell
npm run build
```

`✓ Compiled successfully` のあと、ルートの一覧で `/`・`/products`・`/products/[handle]` が `ƒ`（動的）、`/_not-found` が `○`（静的）と出れば成功です。Step 5 と同じです。`app/actions/cart.ts` は URL にならないので、ルートは増えません。`server-only` に関するエラーが出たら、Client Component から `server/` のファイルを直接 import していないかを確かめてください。

### 11.2 ブラウザで確かめる

`.env.local` に実ストアの値が入っている状態で、開発サーバーを起動します。

```powershell
npm run dev
```

`Local: http://localhost:3000` と出れば起動しています。止めるときは `Ctrl + C` です。

1. **追加できる**：`http://localhost:3000/products` を開き、在庫のある組み合わせがある商品（例：オーガニックコットン Tシャツ）の詳細を開きます。在庫のある組み合わせ（例：ブラック / M）を選び、「カートに追加」を押します。ボタンが一瞬「追加中…」になり、その下に「カートに追加しました（カートの中身：1点）」と出れば成功です。
2. **同じバリエーションは数量が加算される**：同じ組み合わせのまま、もう一度「カートに追加」を押します。「カートに追加しました（カートの中身：2点）」と出れば成功です。行が増えるのではなく、同じ行の数量が 2 になっています（Shopify の仕様。設計書 §5.2 の M2）。
3. **Cookie の属性**：DevTools（`F12`）の **Application** タブ → 左の **Cookies** → `http://localhost:3000` を開きます。`mono_cart` の行で、次を確かめます。
   - **HttpOnly** に ✓ が付いている。
   - **SameSite** が `Lax`。
   - **Expires / Max-Age** が今日から30日後の日時。
   - **Secure** に ✓ が付いていない（`npm run dev` は開発モードなので、`NODE_ENV` が `production` ではないため）。
   - **Value** は `gid%3A%2F%2Fshopify%2FCart%2F...` のように `%` 入りで見えます。Next.js が自動でエンコードしているためです（設計書からの変更点 #9）。
4. **Server Action のレスポンスにカート ID が無い**：DevTools の **Network** タブを開いた状態で、もう一度「カートに追加」を押します。一覧に、いま開いている商品ページの URL への **POST** が増えます。それを選び、**Headers** の `Content-Type`（Response Headers）が `text/x-component` であること（Server Action のレスポンスの形式）を確かめます。**Response**（またはプレビュー）を開き、`Ctrl + F` で `gid://shopify/Cart/` を探して、見つからないことを確かめます。中身には `totalQuantity` などの画面用の値は見えますが、カート ID と `key=` はありません。
5. **失効からの復帰**：Application タブで `mono_cart` の **Value** をダブルクリックし、末尾（`key%3D` のあとの文字）を1文字だけ別の英数字に変えて Enter を押します。形は正しいが見つからないカート、つまり「失効したカート」と同じ状態になります。商品詳細で「カートに追加」を押すと、「カートに追加しました（カートの中身：1点）」と出ます。古いカートが見つからないので Cookie を消し、新しいカートを1回だけ作ったからです。`mono_cart` の値が新しいカート ID に変わっていることも確かめます。
   - もしエラーの文言が出た場合は、Shopify がこの値を「形が不正」と判断して GraphQL の `errors` を返した可能性があります（`invalid-response` に分類されます）。そのときは値を `hello` のように `gid://shopify/Cart/` で始まらない文字にしてください。`readCartId` が「Cookie 無し」と同じ扱いにするので、新しいカートが作られます。失効したときの流れそのもの（`cart` が null → Cookie を消して作り直す）は、`server/cart.test.ts` のテストで確かめています。
6. **JavaScript から読めない**：DevTools の **Console** タブで次を入力して Enter を押します（ブラウザのコンソールに入力する JavaScript です）。

   ```js
   document.cookie
   ```

   表示される文字列に `mono_cart` が含まれないことを確かめます。HttpOnly の Cookie は、ページの JavaScript からは見えないためです。

要件定義書 §4.3「数量変更・削除が Shopify のカートに反映される（Shopify 管理画面の下書きカートと一致する）」のうち、追加の部分（同じバリエーションで数量が加算されること）がここで確認できます。数量変更・削除の反映は、操作する画面ができる Step 7 で確認します（サーバー側の入口は、このステップのテストで確かめ済みです）。また、要件定義書 §4.2 S-04 の「保存するのはカート ID だけ」「失効したら空のカートとして復帰」のうち、Cookie に保存されることと失効からの復帰も、ここで確認できます。

## 12. コミットとプルリクエスト

### 12.1 変更を確かめる

コミットする前に、変更されたファイルを確かめます。

```powershell
git status
```

新しいファイル（Untracked）と変更したファイル（modified）が、このステップの19ファイルだけであることを確かめます。`.env.local` が出ていたら `.gitignore` を確かめてください（Git に入れてはいけません）。

### 12.2 1つ目のコミット：カートの型・スキーマ・変換

GraphQL・スキーマ・ドメイン型・fixture・mapper をまとめます。ほかのファイルに依存されるだけの「土台」なので、最初に入れます。まず GraphQL のファイルを追加します。

```powershell
git add src/services/shopify/documents/fragments.ts src/services/shopify/documents/cart.ts src/services/shopify/schemas.ts
```

何も出なければ成功です。

ドメインの型とテストを追加します。

```powershell
git add src/domain/cart.ts src/domain/cart.test.ts
```

何も出なければ成功です。

fixture のフォルダを追加します（2つの JSON と `load.ts` の変更が入ります）。

```powershell
git add src/test/fixtures/shopify
```

何も出なければ成功です。

mapper とテストを追加します。

```powershell
git add src/mappers/cart.ts src/mappers/cart.test.ts
```

何も出なければ成功です。

コミットします。

```powershell
git commit -m "feat: カートの型・スキーマ・変換を追加"
```

`10 files changed` のように出れば成功です。

### 12.3 2つ目のコミット：Cookie とカートのユースケース

Cookie とカートの流れのファイルを追加します。

```powershell
git add src/server/cart-cookie.ts src/server/cart-cookie.test.ts src/server/cart.ts src/server/cart.test.ts
```

何も出なければ成功です。

コミットします。

```powershell
git commit -m "feat: カート ID の Cookie とカートのユースケースを追加"
```

`4 files changed` と出れば成功です。

### 12.4 3つ目のコミット：Server Actions とテスト

Server Action のフォルダを追加します。

```powershell
git add src/app/actions
```

何も出なければ成功です。

コミットします。

```powershell
git commit -m "feat: カート操作の Server Actions を追加"
```

`2 files changed` と出れば成功です。

### 12.5 4つ目のコミット：追加ボタンを仮につなぐ

購入パネルの3ファイルを追加します。

```powershell
git add src/components/product/ProductPurchasePanel.tsx src/components/product/ProductPurchasePanel.module.css src/components/product/ProductPurchasePanel.test.tsx
```

何も出なければ成功です。

コミットします。

```powershell
git commit -m "feat: カートに追加ボタンを Server Action に仮接続"
```

`3 files changed` と出れば成功です。最後に `git status` で `nothing to commit, working tree clean` と出ることを確かめてください。

### 12.6 push とプルリクエスト

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-06-cart-server
```

`branch 'feat/step-06-cart-server' set up to track 'origin/feat/step-06-cart-server'` と出れば成功です。

GitHub のリポジトリのページを開くと、「feat/step-06-cart-server had recent pushes」と「Compare & pull request」ボタンが出ます。ボタンを押し、base が `main`、compare が `feat/step-06-cart-server` であることを確かめて、次のタイトルと本文を入れます。

PR タイトル：

```
feat: カートのセキュリティ境界（HttpOnly Cookie・カート操作・Server Actions）を追加
```

PR 本文：

```markdown
## 変更内容

- カートの GraphQL（`CART_FIELDS`、Q5 `Cart`、M1〜M4）を追加。ミューテーションは `userErrors` と `warnings` を必ず取る
- カートの Zod スキーマ、`domain/cart.ts`（`Cart` は id と checkoutUrl を持たない。合計は行から導出）、`mappers/cart.ts`（`parseCartId` だけが `CartId` を作る、`warnings` → `CartNotice`）
- `server/cart-cookie.ts`：`mono_cart`（HttpOnly / SameSite=Lax / 本番だけ Secure / Path=/ / Max-Age 30日）。成功のたびに保存し直して延長
- `server/cart.ts`：`getCart`（`cache()`＋`no-store`、失効は空カート）、追加（失効時は1回だけ作り直し）、数量変更・削除（`lineId` がいまのカートにあるか確認）、`createCheckoutUrl`（最新を取り直して検証）。カート操作は自動再試行しない
- `app/actions/cart.ts`：4つの Server Action。入力を Zod で検証し、`ActionResult` に畳む。`revalidatePath` は呼ばない
- 動作確認のため、商品詳細の「カートに追加」を `addToCart` に仮につなぎ、点数を文字で表示（Step 7 でドロワーに置き換える）

## 確認したこと

- [ ] `npm run typecheck` / `npm run lint` がエラーなし
- [ ] `npm run test`：Test Files 17 passed / Tests 137 passed
- [ ] `npm run build` が成功（ルートは Step 5 と同じ）
- [ ] 追加で「カートの中身：1点」、もう一度で「2点」（同じバリエーションは数量加算）
- [ ] `mono_cart` に HttpOnly・SameSite=Lax・期限30日（dev では Secure なし）
- [ ] Server Action のレスポンス（`text/x-component`）に `gid://shopify/Cart/` が含まれない
- [ ] Cookie を書き換えて追加すると新しいカートが作られる
- [ ] `document.cookie` に `mono_cart` が出ない

## 対応する設計書の節

- 設計書 §2.4, §2.5（②③）, §4.7, §5.2〜§5.4, §6.1〜§6.4, §6.6, §8.3（Step 6）
- 要件定義書 §4.2（S-04 の永続化）, §6.4
- 設計書からの変更点：#9（Cookie の値を自分でエンコードしない）、#10（`getCart` は Cookie を消さない）、#11（Step 6 で追加ボタンを仮につなぐ）

## レビューで見てほしい点

- カート ID が `Cart` 型・Server Action の引数・返り値のどこにも出ていないか
- `isMissingCart` の判定（失効と商品側の `userErrors` の切り分け）が妥当か
- `lineId` の存在確認が、更新・削除の両方で Shopify を呼ぶ前に行われているか
```

「Create pull request」を押します。PR のページで CI（GitHub Actions）が動き始めます。

### 12.7 CI を待ってマージする

PR のページの下の方に、CI のチェックが表示されます。黄色の丸（実行中）が緑のチェック（成功）に変わるまで待ちます。赤い × が出たら「Details」から失敗したコマンドを確かめ、手元で同じコマンドを実行して直してから、コミットと push をやり直します。

緑になったら、「Merge pull request」の横の ▼ で **Create a merge commit** を選び、「Merge pull request」→「Confirm merge」を押します。

手元の main に戻ります。

```powershell
git switch main
```

`Switched to branch 'main'` と出れば成功です。

マージした内容を取り込みます。

```powershell
git pull
```

このステップの4つのコミットとマージコミットが取り込まれれば成功です。次の Step 7 のブランチは、この main から作ります。

## このステップのまとめ

- カート ID（`?key=` 込み）は HttpOnly Cookie `mono_cart` にだけ置き、読み書きは `server/cart-cookie.ts` だけで行う。属性は HttpOnly・SameSite=Lax・本番だけ Secure・Path=/・Max-Age 30日で、操作が成功するたびに保存し直して期限を延ばす。
- 画面用の `Cart` 型には `id` も `checkoutUrl` も無い。型に無ければ、props や Server Action の返り値にうっかり載せることができない。合計点数と小計は行から計算し、行とずれない。
- `CartId` を作れるのは `parseCartId` だけ。Cookie から読んだ値も、Shopify から来た値も、ここで形を確かめる。
- ミューテーションの `userErrors` は失敗（適用されていない）、`warnings` は成功したが自動調整（`CartNotice` にして知らせる）。
- カートは `no-store` で取り、`getCart` は `cache()` で1回のリクエストの中の重複をまとめる。失効は空のカートに戻し、追加なら1回だけ作り直す。
- 更新・削除の前に `lineId` がいまのカートにあるかを確かめ、他人の行や改ざんした ID を Shopify に渡さない。カート操作は二重追加を防ぐため自動で再試行しない。購入に進むときは最新のカートを取り直して `checkoutUrl` を検証する。
- Server Action は誰でも POST で呼べる公開の入口なので、引数は Zod で検証し、結果は必ず `ActionResult` に畳む。CSRF は Next.js の同一オリジン検査と SameSite=Lax が守る。`"use server"` のファイルから export するのは async 関数だけ。`revalidatePath` は呼ばない。
- 設計書からの変更点は3つ：Cookie の値は Next.js が自動でエンコードするので自分ではしない（#9）、`getCart` は Server Component から呼ばれるので Cookie を消さない（#10）、ブラウザで確かめるために「カートに追加」を Step 6 で仮につなぐ（#11）。

次の Step 7 では、このステップで作った Server Action と `Cart` 型を使って、ヘッダーのバッジ・カートドロワー・`/cart` ページを作り、Shopify のチェックアウトまでつなぎます。
