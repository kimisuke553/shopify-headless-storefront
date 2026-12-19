# Step 3：商品データの取得（カタログ取得層）

> ブランチ：`feat/step-03-catalog`
> 対応する設計書：§2.1, §2.5, §5.1〜§5.4, §6.1, §6.6, §8.3 ／ 要件定義書：§4.2, §6.3

## このステップの目的

Step 1 で作った通信の入口（`graphqlFetch`）と、Step 2 で作った型・Zod スキーマ・mapper を組み合わせて、「商品一覧」「カテゴリ別の商品」「商品詳細」「トップのおすすめ」を取り出す関数をそろえます。あわせて、Shopify との通信で起きた失敗を「画面に出してよい日本語の文言」に翻訳する層（`server/app-error.ts`）を作ります。

このステップが終わると、Step 4 のページは `getProduct("organic-cotton-tee")` のように1行呼ぶだけで、検証済み・変換済みのドメイン型（`Product` や `ProductSummary[]`）を受け取れるようになります。ページは Shopify の GraphQL も、キャッシュの秒数も、エラーの分類も知らずに済みます。

## 学べること

- GraphQL の **fragment**（何度も使う項目の組み合わせに名前を付けて使い回す仕組み）と、クエリ文字列への連結のしかた
- `@inContext(country: JP, language: JA)` で、価格の通貨と表示の言語を固定する理由
- React の `cache()`（同じリクエストの中の重複した呼び出しを1回にまとめる）と、`fetch` の**データキャッシュ**（`next: { revalidate, tags }`、リクエストをまたいで結果を使い回す）の違い
- 読み取りだけ THROTTLED を1回再試行する（`retryOnThrottle: true`）理由
- 「見つからない」を例外ではなく `null` で返し、404 にするかどうかはページに任せる設計
- 一部分の失敗でページ全体を落とさないための `FetchState`
- 例外を画面用の `AppError` に翻訳する `classifyError` と、ログから秘密を伏せる `redactSecrets`
- 通信だけをモックし、fixture は本物の Zod スキーマに通して検証するテストの書き方

## なぜこの順番なのか

設計書 §8.1 の順番は「通信と型（1〜3）→ 画面（4）→ …」です。Step 3 は「通信と型」の最後で、ここで**取得の関数**と**エラーの翻訳**がそろいます。

画面（Step 4）より先にこれを作るのは、画面を作りながら「Shopify のどの項目を取るか」「キャッシュは何秒か」「失敗したら何と出すか」を同時に考えずに済むようにするためです。取得の層を先にテストで固めておけば、Step 4 では「受け取ったドメイン型をどう描くか」だけに集中できます。

ファイルの並びは「依存される側が先」です。GraphQL ドキュメント（問い合わせの文面）→ テスト用の fixture → mapper → エラーの翻訳 → それらを全部使う `server/catalog.ts`、の順に作ります。

## 完了チェックリスト

- [ ] `main` を最新にしてから `feat/step-03-catalog` ブランチを作った
- [ ] `src/services/shopify/documents/` に `fragments.ts`・`products.ts`・`collections.ts` を作った
- [ ] `src/test/fixtures/shopify/collection-tops.json` を作り、`load.ts` に `collectionTops` を足した
- [ ] `src/mappers/collection.ts` を作った
- [ ] `src/server/app-error.ts` とテストを作った
- [ ] `src/server/catalog.ts` とテストを作った
- [ ] `npm run typecheck` がエラーなしで終わる
- [ ] `npm run lint` がエラーなしで終わる
- [ ] `npm run test` が「Test Files 10 passed (10)」「Tests 67 passed (67)」になる
- [ ] `npm run build` が成功し、`/` が静的（○）のまま
- [ ] 3つのコミットに分けてコミットした
- [ ] PR を作り、CI が緑になってから「Create a merge commit」でマージした
- [ ] `main` に戻って `git pull` した

## 1. ブランチを作る

Step 2 のプルリクエストをマージした `main` から、新しいブランチを切ります。まず `main` に移ります。

```powershell
git switch main
```

`Switched to branch 'main'`（すでに `main` なら `Already on 'main'`）と出れば成功です。変更が残っていて切り替えられない場合は、Step 2 のコミット漏れを疑い、`git status` で確かめてください。

GitHub 上でマージした内容を手元に取り込みます。

```powershell
git pull
```

`Fast-forward` と Step 2 のファイル名が並ぶか、`Already up to date.` と出れば成功です。

このステップ用のブランチを作って移ります。

```powershell
git switch -c feat/step-03-catalog
```

`Switched to a new branch 'feat/step-03-catalog'` と出れば成功です。

## 2. GraphQL ドキュメントを作る

GraphQL ドキュメント（Shopify に送る問い合わせの文面）を、`src/services/shopify/documents/` フォルダにまとめます。設計書 §2.1 の R5 で「GraphQL ドキュメント・環境変数・fetch を知っている唯一の場所」は `services/shopify` と決めたので、問い合わせの文面もここに置きます。フォルダはエディタ（VS Code など）で作ってください。

### 2.1 共通の項目の組み合わせ（fragments.ts）

新規作成です。`src/services/shopify/documents/fragments.ts` に、一覧カード用と、商品詳細のバリエーション用の **fragment** を置きます。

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
```

**このファイルの役割**

GraphQL の fragment を2つ、文字列として export します。fragment は「この型（`on Product` など）から、この項目を取る」という組み合わせに名前を付けたものです。クエリの中で `...ProductCardFields` と書くと、その位置に fragment の項目が展開されます。

**ブロックごとの説明**

- 先頭のコメント：fragment は「クエリの文字列の末尾に連結して使う」こと、`/* GraphQL */` が何のためかを書いています。
- `PRODUCT_CARD_FIELDS`（`fragment ProductCardFields on Product`）：一覧のカード1枚を描くのに必要な最小限の項目です。`id`・`handle`（URL に使う商品の識別名）・`title`・`availableForSale`（1つでも売れるバリエーションがあれば true。SOLD OUT の判定に使う）・`featuredImage`・`priceRange.minVariantPrice` です。この形は Step 2 の `rawProductCardSchema` と1対1に対応しています。商品一覧（Q1）とカテゴリ別（Q3）の2つのクエリが同じカードを描くので、項目のリストを1か所にまとめました。片方だけ項目を足し忘れて、カードの表示が画面によって変わる事故を防ぐためです（設計書 §5.3）。
- `VARIANT_FIELDS`（`fragment VariantFields on ProductVariant`）：バリエーション（カラー×サイズの1つの組み合わせ）1つ分の項目です。`selectedOptions` は「カラー：ホワイト」「サイズ：M」のような組み合わせ、`availableForSale` はその組み合わせが売れるかどうかです。Step 5 の選択ロジックが「選んだ組み合わせが在庫切れか」を判定する材料になります。Step 6 ではカートの fragment（`CartFields`）をこのファイルに足します。

**`/* GraphQL */` は何のためか**

テンプレートリテラル（バッククォートの文字列）の前にある `/* GraphQL */` は、ただのコメントです。実行時には何の意味もなく、文字列の中身も変わりません。これは**エディタ用の目印**で、GraphQL の拡張機能を入れたエディタが「この文字列は GraphQL だ」と気づいて色分けなどをしてくれるようにするためのものです。目印がなくても動作は同じですが、長いクエリが1色の文字列になって読みにくくなります。

**つまずきやすい点**

- **fragment は「定義を同じ文字列に入れる」必要がある。** `...ProductCardFields` と書いただけでは、Shopify は ProductCardFields が何か分かりません。GraphQL では、使う fragment の定義（`fragment ProductCardFields on Product { … }`）を同じドキュメントの中に含めて送る決まりだからです。そのため次の `products.ts` では、クエリの末尾に `${PRODUCT_CARD_FIELDS}` を連結しています。
- **逆に、使わない fragment を連結するとエラーになる。** GraphQL の検証ルールに「定義したのに使っていない fragment があってはいけない」というものがあるためです。「とりあえず全部の fragment をくっつけておく」はできません。使うものだけを連結します。
- fragment の項目を増やしたら、Step 2 の Zod スキーマ（`rawProductCardSchema` など）も一緒に直します。Zod は「知らない項目」を捨てるだけなので、スキーマ側に足さないと、せっかく取った項目が mapper に届きません。

### 2.2 商品のクエリ（products.ts）

新規作成です。`src/services/shopify/documents/products.ts` に、設計書 §5.2 の Q1（商品一覧）と Q4（商品詳細）を置きます。

#### `src/services/shopify/documents/products.ts`

```ts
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
```

**このファイルの役割**

商品を取る2つのクエリ `PRODUCTS` と `PRODUCT_BY_HANDLE` を export します。`server/catalog.ts` がこれを `graphqlFetch` に渡します。

**ブロックごとの説明**

- `import { PRODUCT_CARD_FIELDS, VARIANT_FIELDS } from "./fragments";`：前の節の fragment を読み込みます。
- `PRODUCTS`（Q1）：`query Products($first: Int!)` は「`Products` という名前の問い合わせで、整数の変数 `$first` を必ず受け取る」という宣言です（`!` は「null を許さない」）。`products(first: $first)` で先頭から `$first` 件を取り、`nodes { ...ProductCardFields }` でカード用の項目を展開します。`nodes` は Shopify の connection（一覧を返す項目の形）の中身の配列です。最後の `${PRODUCT_CARD_FIELDS}` が fragment の定義の連結です。トップのおすすめ（4件）と一覧の「すべて」（24件）の両方がこのクエリを使い、件数だけを変数で変えます。
- `PRODUCT_BY_HANDLE`（Q4）：`product(handle: $handle)` で1商品を取ります。存在しない handle なら、エラーではなく `product: null` が返ります（Step 2 のスキーマも `nullable()` にしてあります）。詳細ページに必要な項目を全部ここで取ります。`descriptionHtml`（商品説明の HTML。Step 2 の `sanitizeDescription` で無害化する）、`images`、`options`（オプション名と値の一覧）、`variants` です。`options` の値は `optionValues { name }` で取ります。`values` という項目は非推奨なので使いません（設計書 §5.3）。
- 1回の問い合わせで詳細に必要なものを全部取るのは、「商品を取ってから、バリエーションを1つずつ取りに行く」ような N+1（1件取るたびに追加の問い合わせが増える形）を作らないためです（設計書 §5.1）。

**`@inContext(country: JP, language: JA)` は何のためか**

`@inContext` は Shopify の Storefront API が用意しているディレクティブ（クエリに付ける指示）で、「日本の買い手として、日本語で」答えてもらう指定です。国を決めると価格がその国の通貨（JPY）で返り、言語を決めると翻訳があれば日本語で返ります。Step 2 の mapper は JPY 以外の金額を `MappingError` で止めるので、ここで JP を指定しておかないと、ストアの設定しだいで価格の変換が失敗する可能性があります。設計書 §5.1 で「全クエリ・ミューテーションに付ける」と決めています。

**`images(first: 10)` と `variants(first: 100)` の理由**

Shopify の connection は、`first`（先頭から何件）か `last` を指定しないと問い合わせ自体がエラーになります。だから件数は必ず書きます。数字は設計書 §5.1 の値です。

- `images(first: 10)`：詳細ページのギャラリー（メイン画像＋サムネイル）に出す枚数の上限です。テスト商品の画像は数枚なので、10 で足ります。
- `variants(first: 100)`：バリエーションは「全部」取る必要があるので、多めの 100 にしています。Step 5 の選択ロジックは「この組み合わせは在庫があるか」を全バリエーションの中から探します。取りこぼしがあると、本当は売れる組み合わせを「在庫なし」と表示してしまいます。この店の商品はカラー2色×サイズ3つ程度なので、100 あれば必ず全部が入ります。

**つまずきやすい点**

- **クエリ名（`query Products`）と、`graphqlFetch` に渡す `operationName` は同じ文字列にする。** Step 1 の `client.ts` は、`operationName` を Shopify に送る本文にも、ログやエラーにも使います。ずれていると、Shopify が「その名前の操作はドキュメントにない」とエラーを返します。
- **`product: null` は失敗ではない。** 存在しない handle は GraphQL のエラーにならず、HTTP 200 で `null` が返ります。だから「null なら 404 にする」処理を、例外処理ではなく通常の分岐で書きます（`server/catalog.ts` で扱います）。

### 2.3 コレクションのクエリ（collections.ts）

新規作成です。`src/services/shopify/documents/collections.ts` に、設計書 §5.2 の Q3（カテゴリ別の商品）を置きます。コレクション（Shopify で商品をまとめる単位。このサイトのカテゴリ「トップス」「ボトムス」「雑貨」に当たる）の handle を受け取り、その中の商品を返します。

#### `src/services/shopify/documents/collections.ts`

```ts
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
```

**このファイルの役割**

カテゴリ別の一覧（S-02 の絞り込み）に使うクエリ `COLLECTION_PRODUCTS` を export します。

**ブロックごとの説明**

- `query CollectionProducts($handle: String!, $first: Int!)`：コレクションの handle（`tops` など）と件数を変数で受け取ります。
- `collection(handle: $handle)`：存在しない handle なら `collection: null` が返ります。
- `title` と `products(first: $first) { nodes { ...ProductCardFields } }`：中身の商品は、一覧と同じ `ProductCardFields` で取ります。だから一覧の「すべて」とカテゴリ別で、カードの見た目がそろいます。
- 末尾の `${PRODUCT_CARD_FIELDS}` で fragment の定義を連結します。

**設計書からの変更点：Q2 `COLLECTIONS`（`getCollections`）は作らない**

設計書 §5.2 と §8.3 の Step 3 では、このファイルに Q2 `Collections($first)`（コレクションの一覧）も置き、`server/catalog.ts` に `getCollections()` を作る予定でした。手順書ではこれを**作りません**。

理由は、カテゴリの表示名を Step 2 の `CATEGORY_LABELS`（`tops: "トップス"` などの対応表）を正とする、と決めたからです。設計書 §5.2 の Q2 の備考にも「handle → 表示名の対応は `CATEGORY_LABELS` を正とする」とあります。ナビやカテゴリの絞り込みは `CATEGORY_LABELS` だけで描けるので、Shopify からコレクションの一覧を取ってくる使い道がありません。使わないコードを置くと、読む人が「どこで使っているのか」を探して迷い、テストや保守の手間だけが増えます。そのため作らないことにしました。設計書 §6.1 の表にある `getCollections()` の1時間キャッシュの行も、同じ理由でこの手順書には出てきません。

**つまずきやすい点**

- コレクションの handle は、Shopify の管理画面でコレクションを作ったときに決まります。要件定義書 §7.4 のとおり `tops`・`bottoms`・`goods` にしておかないと、Step 4 でカテゴリを選んだときに `collection: null` になり、404 になります。管理画面で作ったコレクションが Headless チャネルに出版されていない場合も、API からは見えません（要件定義書 §7.9）。

## 3. テスト用の fixture を足す

`server/catalog.ts` のテストで「カテゴリ別の商品」を返すために、コレクションのレスポンスの fixture（テスト用の固定データ）を足します。

### 3.1 コレクションのレスポンス（collection-tops.json）

新規作成です。`src/test/fixtures/shopify/collection-tops.json` に、`CollectionProducts` クエリのレスポンス本文を置きます。Step 2 で決めたとおり、fixture は Storefront API のレスポンス本文そのもの（`{ "data": … }`）の形にします。

#### `src/test/fixtures/shopify/collection-tops.json`

```json
{
  "data": {
    "collection": {
      "title": "トップス",
      "products": {
        "nodes": [
          {
            "id": "gid://shopify/Product/9001000000001",
            "handle": "organic-cotton-tee",
            "title": "オーガニックコットン Tシャツ",
            "availableForSale": true,
            "featuredImage": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
              "altText": "オーガニックコットン Tシャツ ホワイト"
            },
            "priceRange": {
              "minVariantPrice": {
                "amount": "3800.0",
                "currencyCode": "JPY"
              }
            }
          },
          {
            "id": "gid://shopify/Product/9001000000002",
            "handle": "heavyweight-sweatshirt",
            "title": "ヘビーウェイト スウェット",
            "availableForSale": true,
            "featuredImage": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/sweat-gray.jpg?v=1734567890",
              "altText": null
            },
            "priceRange": {
              "minVariantPrice": {
                "amount": "7800.0",
                "currencyCode": "JPY"
              }
            }
          },
          {
            "id": "gid://shopify/Product/9001000000003",
            "handle": "linen-shirt",
            "title": "リネン シャツ",
            "availableForSale": true,
            "featuredImage": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/linen-white.jpg?v=1734567890",
              "altText": null
            },
            "priceRange": {
              "minVariantPrice": {
                "amount": "8800.0",
                "currencyCode": "JPY"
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

「トップス」コレクションに3商品が入っている、という Shopify の答えを再現します。`catalog.test.ts` の「コレクションの商品を ProductSummary[] にする」テストで使います。

**どの値が大事か**

- `data.collection` が `null` ではないこと：「コレクションがある」場合の分岐を通すためです（`null` の場合は、テストの中で `{ data: { collection: null } }` を直接渡して確かめます）。
- 3つの `handle`（`organic-cotton-tee`・`heavyweight-sweatshirt`・`linen-shirt`）とその順番：テストは handle の配列を**この順番どおり**に比べます。mapper が順番を入れ替えたり、件数を落としたりしていないことを確かめるためです。
- `amount` が `"3800.0"` のような文字列、`currencyCode` が `"JPY"`：Step 2 の `mapProductSummary`（金額の変換）がそのまま通る値です。ここを `"USD"` にすると `MappingError` になります。
- `altText` が `null` の商品がある：Step 2 で作った「代わりの文言」の分岐も、このテストの中で一緒に通ります。
- `url` は `https://cdn.shopify.com/…`：本物のレスポンスと同じ形にしてあります。

**つまずきやすい点**

- この JSON は、テストの中で**本物の Zod スキーマ**（`collectionProductsDataSchema`）に通されます（5.2 で説明します）。項目名を1つ打ち間違えるとテストが落ちますが、それは「fixture が本物の形からずれた」ことを教えてくれている、ということです。

### 3.2 fixture の入口に足す（load.ts の変更）

変更です。`src/test/fixtures/shopify/load.ts` に、いま作った JSON を読み込む入口を足します。

**変更点**

- 先頭に `import collectionTops from "./collection-tops.json";` を1行足した（import はファイル名の順に並べているので、いちばん上に入る）
- `fixtures` オブジェクトの最後に `collectionTops: () => structuredClone(collectionTops),` を1行足した

#### `src/test/fixtures/shopify/load.ts`

```ts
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
};
```

**このファイルの役割**

fixture の JSON をテストに渡す、ただ1つの入口です。テストは JSON ファイルを直接 import せず、`fixtures.collectionTops()` のように関数を呼んで受け取ります。

**ブロックごとの説明**

- import の並び：JSON を import できるのは、Step 1 の `tsconfig.json` で `"resolveJsonModule": true` にしてあるからです。
- `collectionTops: () => structuredClone(collectionTops)`：Step 2 で説明したとおり、`structuredClone` で毎回まるごとコピーを返します。あるテストが受け取ったデータを書き換えても、別のテストが受け取るデータには影響しません。追加した行も、既存の行と全く同じ形にそろえています。

**つまずきやすい点**

- import だけ足して `fixtures` に行を足し忘れると、テストで `fixtures.collectionTops` が無いと TypeScript に言われます。逆に、行だけ足して import を忘れると「`collectionTops` が見つからない」になります。2か所をセットで直します。

## 4. コレクションの mapper を作る

### 4.1 コレクション → 一覧カード（mappers/collection.ts）

新規作成です。`src/mappers/collection.ts` に、コレクションの Raw（Zod で検証済みの Shopify の形）を、一覧カード用のドメイン型 `ProductSummary[]` に変える関数を置きます。

#### `src/mappers/collection.ts`

```ts
import type { ProductSummary } from "@/domain/product";
import type { CollectionProductsData } from "@/services/shopify/schemas";
import { mapProductSummary } from "./product";

type RawCollection = NonNullable<CollectionProductsData["collection"]>;

/** コレクション（カテゴリ）の商品 → 一覧カード用の ProductSummary[] */
export function mapCollectionProducts(raw: RawCollection): ProductSummary[] {
  return raw.products.nodes.map(mapProductSummary);
}
```

**このファイルの役割**

`CollectionProducts` クエリの `collection` を受け取り、中の商品を1つずつ `mapProductSummary`（Step 2 で作った、カード1枚分の変換）にかけて配列で返します。

**ブロックごとの説明**

- import：ドメインの `ProductSummary` 型、スキーマから作った `CollectionProductsData` 型、Step 2 の `mapProductSummary` です。`import type` は型だけを読み込む書き方で、実行時のコードには残りません。設計書 §2.1 の R4（mapper は `schemas.ts` の型と `domain/` だけに依存する純粋関数）を守っています。
- `type RawCollection = NonNullable<CollectionProductsData["collection"]>;`：`CollectionProductsData["collection"]` は「コレクションの形 または `null`」です。`NonNullable<…>` は、その型から `null` と `undefined` を取り除く TypeScript の組み込みの型です。この関数は「コレクションがあった場合」だけを受け取る、と型で表しています。`null` の場合の扱い（404 にする）は呼び出し側の `server/catalog.ts` が決めます。
- `mapCollectionProducts(raw)`：`raw.products.nodes.map(mapProductSummary)` の1行です。`map` に関数をそのまま渡しています。

**なぜ1行のために別ファイルにするのか**

中身は1行ですが、「Raw → ドメイン型の変換は mappers に置く」という層の約束（設計書 §2.1）をそろえるために、ファイルを分けています。`server/catalog.ts` の中に `data.collection.products.nodes.map(...)` と直接書くこともできますが、そうすると「Shopify のレスポンスがどういう入れ子になっているか」を server 層が知ることになります。Shopify の形が変わったときに直す場所を mappers に集めておくためです。

**つまずきやすい点**

- `NonNullable` を付けずに `CollectionProductsData["collection"]` をそのまま引数の型にすると、`raw.products` の所で「`raw` は null かもしれない」と TypeScript に止められます。null の判定は呼び出し側で済ませ、この関数には null でないものだけを渡す、という分担です。

## 5. エラーを画面の文言に翻訳する

### 5.1 エラーの分類とログ（server/app-error.ts）

新規作成です。`src/server/app-error.ts` に、どんな例外でも「画面に出してよい `AppError`」に翻訳する関数と、ログから秘密を伏せる関数を置きます。`src/server/` フォルダはエディタで作ってください。

#### `src/server/app-error.ts`

```ts
import "server-only";
import type { AppError, AppErrorCode } from "@/domain/result";
import { MappingError } from "@/mappers/mapping-error";
import { ShopifyEnvError } from "@/services/shopify/env";
import { isShopifyRequestError, type ShopifyError } from "@/services/shopify/errors";

/** 画面に出してよい文言（設計書 §6.6）。生のエラーメッセージは使わない */
export const USER_MESSAGES: Record<AppErrorCode, string> = {
  NETWORK: "読み込みに失敗しました。通信状況を確認して、もう一度お試しください。",
  THROTTLED: "ただいま混み合っています。少し時間をおいて再度お試しください。",
  UNAUTHORIZED: "エラーが発生しました。時間をおいて再度お試しください。",
  INVALID_RESPONSE: "エラーが発生しました。時間をおいて再度お試しください。",
  USER_ERROR: "カートを更新できませんでした。内容を確認して、もう一度お試しください。",
  VALIDATION: "入力の内容を確認してください。",
  CART_EMPTY: "カートに商品がありません。",
  CART_EXPIRED: "カートの有効期限が切れました。お手数ですが、商品を選び直してください。",
  UNKNOWN: "エラーが発生しました。時間をおいて再度お試しください。",
};

const OUT_OF_STOCK_MESSAGE = "在庫切れのため追加できませんでした。";
const OUT_OF_STOCK_CODES = new Set(["MERCHANDISE_OUT_OF_STOCK", "MERCHANDISE_NOT_ENOUGH_STOCK"]);

/**
 * アプリ自身が「この種類の失敗です」と決めて投げるための例外。
 * 例：存在しない行の操作（VALIDATION）、空カートでのチェックアウト（CART_EMPTY）。
 */
export class AppFailure extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, detail?: string) {
    super(detail ?? code);
    this.name = "AppFailure";
    this.code = code;
  }
}

function codeFromShopifyError(error: ShopifyError): AppErrorCode {
  switch (error.kind) {
    case "network":
    case "http":
      return "NETWORK";
    case "throttled":
      return "THROTTLED";
    case "unauthorized":
      return "UNAUTHORIZED";
    case "invalid-response":
      return "INVALID_RESPONSE";
    case "user-error":
      return "USER_ERROR";
  }
}

/** 例外 → AppError（ログは出さない純粋な対応表。テストしやすくするため分けている） */
export function classifyError(error: unknown): AppError {
  if (error instanceof AppFailure) {
    return { code: error.code, userMessage: USER_MESSAGES[error.code] };
  }
  if (isShopifyRequestError(error)) {
    const code = codeFromShopifyError(error.error);
    if (error.error.kind === "user-error" && OUT_OF_STOCK_CODES.has(error.error.code)) {
      return { code, userMessage: OUT_OF_STOCK_MESSAGE };
    }
    return { code, userMessage: USER_MESSAGES[code] };
  }
  if (error instanceof MappingError) {
    return { code: "INVALID_RESPONSE", userMessage: USER_MESSAGES.INVALID_RESPONSE };
  }
  if (error instanceof ShopifyEnvError) {
    // 環境変数の設定ミス。画面には汎用の文言だけを出す
    return { code: "UNAUTHORIZED", userMessage: USER_MESSAGES.UNAUTHORIZED };
  }
  return { code: "UNKNOWN", userMessage: USER_MESSAGES.UNKNOWN };
}

/** ログに出す前に秘密を伏せる（カート ID の ?key= と、カート ID そのもの） */
export function redactSecrets(text: string): string {
  return text
    .replace(/key=[^&\s"']+/g, "key=***")
    .replace(/gid:\/\/shopify\/Cart\/[^\s?"']+/g, "gid://shopify/Cart/***");
}

function describeError(error: unknown): string {
  if (isShopifyRequestError(error)) {
    const shopifyError = error.error;
    if (shopifyError.kind === "network") {
      // cause（元の例外）は JSON にできないので、名前とメッセージだけを出す
      const cause = shopifyError.cause;
      const causeText = cause instanceof Error ? `${cause.name}: ${cause.message}` : "unknown";
      return `ShopifyRequestError network cause=${causeText}`;
    }
    return `ShopifyRequestError ${JSON.stringify(shopifyError)}`;
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}${error.stack ? `\n${error.stack}` : ""}`;
  }
  return String(error);
}

/** サーバーのログに伏せた形で出す（画面には出さない） */
export function logServerError(context: string, appError: AppError, error: unknown): void {
  const hint =
    appError.code === "UNAUTHORIZED"
      ? "（設定ミスの可能性：.env.local のドメイン・トークン・Headless の権限を確認）"
      : "";
  console.error(redactSecrets(`[${context}] ${appError.code}${hint} ${describeError(error)}`));
}

export function logServerWarning(context: string, message: string): void {
  console.warn(redactSecrets(`[${context}] ${message}`));
}

/** 例外を AppError に翻訳し、詳細はサーバーのログにだけ残す */
export function toAppError(error: unknown, context: string): AppError {
  const appError = classifyError(error);
  logServerError(context, appError, error);
  return appError;
}
```

**このファイルの役割**

設計書 §5.4 の方針「どの層の失敗も、最後は `ShopifyError` → `AppError` に畳み、画面には `userMessage` だけを出す」を実装する場所です。`AppError`（Step 2 の `domain/result.ts` で定義した、`code` と `userMessage` だけを持つ型）を作り、詳しいことはサーバーのログにだけ、秘密を伏せた形で残します。

**ブロックごとの説明**

- `import "server-only";`：Step 1 で説明した、「このファイルはサーバーでしか使えない」という印です。もし Client Component からこのファイルを（間接的にでも）import すると、ビルドがエラーで止まります。`server/` のファイルは必ずこれを付ける、と設計書 §2.1 の R6 で決めています。このファイルはログの出し方やエラーの中身を知っているので、ブラウザに送られるコードに混ざってはいけません。テストでは Step 1 の `vitest.config.mts` の設定で、空のファイル（`src/test/server-only-stub.ts`）に差し替わるので、そのまま読み込めます。
- `USER_MESSAGES`：`Record<AppErrorCode, string>` は「`AppErrorCode` のすべての値をキーに持ち、値は文字列」という型です。文言は設計書 §6.6 の表と一字一句同じにしています。`Record` で書くと、将来 `AppErrorCode` に新しいコードを足したとき、ここに文言を足し忘れると型エラーで気づけます。カート用のコード（`USER_ERROR`・`CART_EXPIRED` など）の文言もここで一緒に定義するのは、画面に出す文言の表を1か所にまとめておくためです。使うのは Step 6 からです。
- `OUT_OF_STOCK_MESSAGE` と `OUT_OF_STOCK_CODES`：カート操作の `userErrors` のうち、在庫切れ・在庫不足の2つのコードだけは「在庫切れのため追加できませんでした。」という個別の文言にします（設計書 §6.6 の `USER_ERROR` の行）。これも使うのは Step 6 です。
- `class AppFailure`：アプリ自身が「これは VALIDATION の失敗だ」のように種類を決めて投げるための例外です。`code` を持たせておくと、`classifyError` がそのまま対応する文言に変えられます。Step 6 のカート操作で使います。
- `codeFromShopifyError`：Step 1 の `ShopifyError`（`kind` で種類が1つに決まる判別共用体）を `AppErrorCode` に対応させる `switch` です。`network` と `http` はどちらも利用者から見れば「読み込めなかった」なので `NETWORK` にまとめます。`switch` に `default` を書いていないのは、`kind` の全部の場合を書き切っているからです。`ShopifyError` に新しい `kind` が増えたら、「戻り値を返さない道がある」と TypeScript が教えてくれます。
- `classifyError`：例外を受け取って `AppError` を返す、**ログを出さない純粋な対応表**です。上から順に、`AppFailure` → `ShopifyRequestError`（Step 1 の、`ShopifyError` を包んだ例外）→ `MappingError`（Step 2 の、mapper が意味の違いに気づいた例外。Zod の失敗と同じく `INVALID_RESPONSE`）→ `ShopifyEnvError`（環境変数の不足。設定ミスなので `UNAUTHORIZED`）→ それ以外は `UNKNOWN`、と判定します。どの場合も、`userMessage` には `USER_MESSAGES` の決まった文言しか入れません。**生の例外の `message` は、決して画面用の文言に入れません。** 例外のメッセージにはトークンや内部の事情が入りうるからです（要件定義書 §4.2「エラー表示に内部の情報を出さない」）。
- `redactSecrets`：ログに出す文字列から、カート ID の `?key=` の値と、カート ID（`gid://shopify/Cart/…`）の本体を `***` に置き換えます。カート ID と `key` がそろうと、そのカートを読み書きできてしまうからです。カートを作るのは Step 6 ですが、ログは全部この関数を通すので、伏せる処理を先に入れておきます。正規表現の `[^&\s"']+` は「`&`・空白・引用符が来るまでの文字」です。URL の次のパラメータや、JSON の文字列の終わりで止まるようにしています。
- `describeError`：ログに書く「詳しい説明」を作ります。`network` のときだけ特別扱いしているのは、元の例外（`cause`）が `JSON.stringify` で `{}` になって中身が消えてしまうからです。名前とメッセージだけを取り出して文字にしています。それ以外の `ShopifyError` は判別共用体の中身をそのまま JSON にします。普通の `Error` は名前・メッセージ・スタック（どこで起きたかの履歴）です。
- `logServerError`：`[context] CODE 説明` の形の1行を `console.error` に出します。`UNAUTHORIZED` のときだけ「`.env.local` のドメイン・トークン・Headless の権限を確認」というヒントを付けます。設計書 §6.6 で `UNAUTHORIZED` を「設定ミス」として扱うと決めているので、開発者がログを見てすぐ直せるようにするためです。値（トークンそのもの）は出しません。最後に全体を `redactSecrets` に通します。
- `logServerWarning`：エラーではない注意（例：商品が0件）を `console.warn` に出します。これも `redactSecrets` を通します。
- `toAppError`：`classifyError` で翻訳し、`logServerError` でログを残し、`AppError` を返します。呼び出し側はふつうこれを使います。翻訳（`classifyError`）とログ出し（`toAppError`）を分けているのは、翻訳の対応表を「ログが出ない純粋な関数」としてテストしやすくするためです。

**画面の文言（設計書 §6.6）**

| `code` | 画面の文言 |
| --- | --- |
| `NETWORK` | 読み込みに失敗しました。通信状況を確認して、もう一度お試しください。 |
| `THROTTLED` | ただいま混み合っています。少し時間をおいて再度お試しください。 |
| `UNAUTHORIZED`・`INVALID_RESPONSE`・`UNKNOWN` | エラーが発生しました。時間をおいて再度お試しください。 |
| `USER_ERROR` | カートを更新できませんでした。内容を確認して、もう一度お試しください。 |
| `VALIDATION` | 入力の内容を確認してください。 |
| `CART_EMPTY` | カートに商品がありません。 |
| `CART_EXPIRED` | カートの有効期限が切れました。お手数ですが、商品を選び直してください。 |

`UNAUTHORIZED` を汎用の文言にしているのは、利用者に「トークンの権限が足りない」と伝えても、利用者には直せないからです。直すのは開発者なので、詳しいことはログ（ヒント付き）にだけ出します。

**つまずきやすい点**

- **`classifyError` の判定の順番には意味がある。** `AppFailure`・`ShopifyRequestError`・`MappingError`・`ShopifyEnvError` は、どれも `Error` を継承しています。もし先頭で「`error instanceof Error` なら UNKNOWN」と書くと、全部がそこで捕まってしまいます。具体的なクラスから先に調べ、最後に「その他」を置きます。
- **ログに `JSON.stringify(error)` と書いても中身は出ない。** `Error` の `message` や `stack` は JSON にしたときに出てこない性質の項目なので、結果は `{}` になります。`describeError` が名前とメッセージを自分で取り出しているのはそのためです。
- **伏せるのは「ログに出す直前」に1回。** 文字列を組み立ててから最後にまとめて `redactSecrets` を通しているので、どこから来た文字列にカート ID が混ざっていても伏せられます。途中の部品ごとに伏せようとすると、伏せ忘れる道ができます。

### 5.2 エラー分類のテスト（app-error.test.ts）

新規作成です。`src/server/app-error.test.ts` に、翻訳の対応表とログの秘匿をテストします。

#### `src/server/app-error.test.ts`

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { MappingError } from "@/mappers/mapping-error";
import { ShopifyEnvError } from "@/services/shopify/env";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { AppFailure, USER_MESSAGES, classifyError, redactSecrets, toAppError } from "./app-error";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("classifyError（例外 → 画面用の AppError）", () => {
  it("通信失敗・HTTP エラーは NETWORK", () => {
    expect(classifyError(new ShopifyRequestError({ kind: "network" })).code).toBe("NETWORK");
    expect(classifyError(new ShopifyRequestError({ kind: "http", status: 503 })).code).toBe(
      "NETWORK",
    );
  });

  it("THROTTLED は「混み合っています」の文言", () => {
    const appError = classifyError(
      new ShopifyRequestError({ kind: "throttled", operation: "Products" }),
    );
    expect(appError).toEqual({ code: "THROTTLED", userMessage: USER_MESSAGES.THROTTLED });
    expect(appError.userMessage).toContain("混み合っています");
  });

  it("Zod の失敗（invalid-response）と MappingError は INVALID_RESPONSE", () => {
    expect(
      classifyError(new ShopifyRequestError({ kind: "invalid-response", detail: "x" })).code,
    ).toBe("INVALID_RESPONSE");
    expect(classifyError(new MappingError("USD")).code).toBe("INVALID_RESPONSE");
  });

  it("トークンの権限不足・環境変数の不足は UNAUTHORIZED（画面は汎用の文言）", () => {
    expect(
      classifyError(new ShopifyRequestError({ kind: "unauthorized", code: "ACCESS_DENIED" })),
    ).toEqual({ code: "UNAUTHORIZED", userMessage: USER_MESSAGES.UNAUTHORIZED });
    expect(classifyError(new ShopifyEnvError(["SHOPIFY_STORE_DOMAIN"])).code).toBe("UNAUTHORIZED");
  });

  it("カートの userErrors は USER_ERROR。在庫切れのコードは専用の文言", () => {
    expect(
      classifyError(new ShopifyRequestError({ kind: "user-error", code: "INVALID", message: "x" })),
    ).toEqual({ code: "USER_ERROR", userMessage: USER_MESSAGES.USER_ERROR });
    expect(
      classifyError(
        new ShopifyRequestError({
          kind: "user-error",
          code: "MERCHANDISE_OUT_OF_STOCK",
          message: "x",
        }),
      ).userMessage,
    ).toBe("在庫切れのため追加できませんでした。");
  });

  it("AppFailure はそのコードの文言", () => {
    expect(classifyError(new AppFailure("CART_EXPIRED")).userMessage).toBe(
      USER_MESSAGES.CART_EXPIRED,
    );
  });

  it("知らない例外は UNKNOWN。生の message を画面用の文言に入れない", () => {
    const appError = classifyError(new Error("token=abc を含む内部エラー"));
    expect(appError.code).toBe("UNKNOWN");
    expect(appError.userMessage).not.toContain("token");
  });
});

describe("redactSecrets / toAppError のログ", () => {
  it("カート ID の ?key= と ID 本体を伏せる", () => {
    expect(redactSecrets("cart gid://shopify/Cart/c1-abc?key=secret123 failed")).toBe(
      "cart gid://shopify/Cart/***?key=*** failed",
    );
  });

  it("toAppError はサーバーのログに伏せた詳細を出し、AppError を返す", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    const appError = toAppError(
      new Error("failed for gid://shopify/Cart/c1-abc?key=secret123"),
      "test",
    );

    expect(appError.code).toBe("UNKNOWN");
    const logged = String(spy.mock.calls[0]?.[0]);
    expect(logged).toContain("[test] UNKNOWN");
    expect(logged).not.toContain("secret123");
  });
});
```

**このファイルの役割**

`classifyError` が設計書 §5.4・§6.6 のとおりに翻訳すること、`redactSecrets` と `toAppError` がログから秘密を消すことを確かめます。テストは9件です。

**ブロックごとの説明**

- `afterEach(() => { vi.restoreAllMocks(); })`：各テストのあとで、`vi.spyOn` で差し替えた `console.error` を元に戻します。次のテストに差し替えが残らないようにするためです。
- `classifyError` の7件：設計書 §8.3 の Step 3 の完了条件「`THROTTLED`・ネットワーク失敗・Zod 失敗がそれぞれ `AppError` に変換される」を、1つずつ確かめています。
  - 通信失敗と HTTP 503 が両方 `NETWORK` になること。
  - THROTTLED の文言に「混み合っています」が入ること。
  - Zod の失敗（`invalid-response`）と `MappingError` が両方 `INVALID_RESPONSE` になること。
  - `unauthorized` と `ShopifyEnvError` が `UNAUTHORIZED` で、文言が汎用のものになること。
  - カートの `userErrors` は共通の文言で、在庫切れのコードだけ専用の文言になること。
  - `AppFailure` は、持っているコードの文言になること。
  - 知らない例外は `UNKNOWN` で、元の `message`（ここではわざと `token=abc` を含めている）が画面用の文言に**入らない**こと。これは「入っていない」ことを確かめるテストで、うっかり `userMessage: error.message` と書く間違いを防ぎます。
- ログの2件：
  - `redactSecrets` が `gid://shopify/Cart/c1-abc?key=secret123` を `gid://shopify/Cart/***?key=***` に変えること。
  - `toAppError` が `console.error` を1回呼び、その文字列に `[test] UNKNOWN` が入り、`secret123` が入っていないこと。`vi.spyOn(console, "error").mockImplementation(() => {})` は、`console.error` を「何もしない関数」に差し替えて、呼ばれた引数だけを記録する書き方です。テストの出力にエラーのログが流れて紛らわしくならないようにする役目もあります。

**つまずきやすい点**

- `spy.mock.calls[0]?.[0]` は「1回目の呼び出しの1つ目の引数」です。`?.` を付けているのは、呼ばれなかった場合に `undefined` で止まり、そのあとの `expect` で分かりやすく失敗させるためです。

## 6. 商品を取得するユースケースを作る

### 6.1 カタログの取得（server/catalog.ts）

新規作成です。`src/server/catalog.ts` に、ページから呼ぶ4つの関数を置きます。ここが Step 1〜3 で作ったものを組み合わせる場所です（設計書 §2.1 の `server/` 層＝ユースケース）。

#### `src/server/catalog.ts`

```ts
import "server-only";
import { cache } from "react";
import type { CategorySlug } from "@/domain/category";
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

/** カテゴリ別の商品。コレクションが存在しなければ null（ページで 404 にする） */
export async function getProductsByCategory(slug: CategorySlug): Promise<ProductSummary[] | null> {
  const data = await graphqlFetch({
    operationName: "CollectionProducts",
    document: COLLECTION_PRODUCTS,
    variables: { handle: slug, first: PRODUCT_LIST_LIMIT },
    schema: collectionProductsDataSchema,
    cache: {
      kind: "revalidate",
      seconds: LIST_REVALIDATE_SECONDS,
      tags: ["products", `collection:${slug}`],
    },
    retryOnThrottle: true,
  });
  if (data.collection === null) {
    logServerWarning("getProductsByCategory", `コレクション "${slug}" が見つかりません。`);
    return null;
  }
  return mapCollectionProducts(data.collection);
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
```

**このファイルの役割**

`graphqlFetch`（通信＋Zod の検証）→ mapper（ドメイン型への変換）の流れを、用途ごとの関数にまとめます。ページは「どのクエリを、何秒キャッシュして、失敗したらどうするか」を知らずに、この関数を呼ぶだけで済みます。設計書 §2.5 ① の流れ（`getProduct` → `graphqlFetch` → Zod → `mapProduct`）が、ここでコードになります。

**ブロックごとの説明**

- `import "server-only";`：`app-error.ts` と同じ理由です。このファイルは `graphqlFetch` を通じてアクセストークンを使うので、ブラウザ向けのコードに入ってはいけません。
- import の並び：`react` の `cache`、ドメインの型、mapper、`graphqlFetch`、GraphQL ドキュメント、Zod スキーマ、`app-error` です。`components` からはこのファイルを import しません（設計書 §2.1 の R1）。呼ぶのは Step 4 のページ（`app/`）です。
- 定数：
  - `PRODUCT_LIST_LIMIT = 24`：一覧で取る最大件数です。商品は8点なので、ページネーション（ページ送り）は作らず、余裕を持たせた件数を1回で取ります（設計書 §5.1、要件定義書 §4.2 の S-02）。
  - `LIST_REVALIDATE_SECONDS = 300` と `DETAIL_REVALIDATE_SECONDS = 60`：一覧は5分、詳細は60秒キャッシュします（設計書 §6.1）。詳細だけ短いのは、詳細ページには「在庫あり／なし」の表示があり、古い在庫で「買えそう」に見える時間を短くしたいからです。
- `warnIfEmpty`：商品が0件なら、`logServerWarning` で「商品のステータスが『有効』か、Headless チャネルに出版されているか」を確かめるよう注意を残します。0件はエラーにしません（画面は「このカテゴリの商品はありません」になる）。けれど、開発ストアで「商品が返ってこない」原因のほとんどは Headless チャネルへの出版忘れなので（要件定義書 §7.9）、開発者が気づけるようにします（設計書 §5.4「特別なケースの扱い」）。
- `getProducts()`：一覧の「すべて」です。`graphqlFetch` に渡している項目は次のとおりです。
  - `operationName: "Products"` と `document: PRODUCTS`：問い合わせの名前と文面です。
  - `variables: { first: PRODUCT_LIST_LIMIT }`：件数です。
  - `schema: productsDataSchema`：返ってきた `data` をこのスキーマで検証します。`graphqlFetch` の戻り値の型は、このスキーマから自動で決まります（Step 1 の `GraphqlRequest<T>` の `schema: z.ZodType<T>`）。
  - `cache: { kind: "revalidate", seconds: …, tags: ["products"] }`：Step 1 の `toFetchCacheOptions` が、これを `fetch` の `next: { revalidate, tags }` に変えます。
  - `retryOnThrottle: true`：後で説明します。
- `getProductsByCategory(slug)`：引数の型が `string` ではなく `CategorySlug`（Step 2 の、`"tops" | "bottoms" | "goods"` だけを許す型）になっています。URL から来た文字列は、ページが Step 2 の `isCategorySlug` で確かめてからでないと渡せません。タグは `["products", \`collection:${slug}\`]` で、「商品全体」と「このコレクション」の2つの名札を付けます。`data.collection === null` のときは、警告を残して `null` を返します。null でなければ `mapCollectionProducts` に渡します。
- `getProduct(handle)`：`cache(async (handle) => { … })` で包んでいます（後で説明します）。最初の `if (handle.length === 0 || handle.length > 255) return null;` が handle の長さチェックです。タグは `[\`product:${handle}\`, "products"]` です。`data.product === null` なら `null`、そうでなければ `mapProduct` で `Product` にします。
- `getRecommendedProducts(limit)`：トップのおすすめです。中身は `getProducts` とほぼ同じクエリですが、全体を `try/catch` で囲み、結果を `FetchState`（Step 2 の `domain/result.ts` の、`loading`・`success`・`error` のどれか1つになる型）で返します。

**React の `cache()` と、`fetch` のデータキャッシュの違い**

名前はどちらも「キャッシュ」ですが、働く範囲がまったく違います。

| | React の `cache()` | `fetch` のデータキャッシュ（`next: { revalidate, tags }`） |
| --- | --- | --- |
| 何を覚えるか | 関数の呼び出し結果（引数ごと） | Shopify への `fetch` の応答 |
| 覚えている期間 | **1つのリクエスト（ページ表示1回）の間だけ**。次のリクエストでは空になる | **リクエストをまたいで**、`revalidate` の秒数が過ぎるまで |
| 目的 | 同じページ表示の中で同じ関数が2回呼ばれても、問い合わせを1回にする | 別々の人が同じ商品を見ても、Shopify に毎回問い合わせない |
| このファイルで使う所 | `getProduct` だけ | 4つの関数すべて |

`getProduct` だけを `cache()` で包むのは、Step 4 の商品詳細ページで、`generateMetadata`（タブのタイトルなどを作る関数）とページ本体の**両方**が同じ handle で `getProduct` を呼ぶからです。`cache()` が無いと、1回のページ表示で同じ問い合わせが2回走ります。

「`fetch` のデータキャッシュがあるなら、2回目はキャッシュから返るのでは」と思うかもしれません。けれど、データキャッシュは秒数が切れた直後やキャッシュが空のときには働きません。また、Next.js には「同じページ表示の中の同じ `fetch` を1回にまとめる」仕組みもありますが、これは GET の `fetch` だけが対象です。Shopify の Storefront API は POST で問い合わせるので、この仕組みは効きません。そこで、関数の層で `cache()` を使って確実に1回にしています。

`revalidate` は「この秒数が過ぎたら、次のアクセスのときに取り直す」という指定です。`tags` は、キャッシュに付ける名札です。Next.js には名札を指定してキャッシュを消す仕組み（`revalidateTag`）があり、将来「Shopify で商品を変えたらすぐ反映する」ようにしたいときに、`product:organic-cotton-tee` のように狙って消せます。いまは Webhook（Shopify から変更を知らせてもらう仕組み）を使わないと決めているので（要件定義書 §5、設計書 §6.1）、反映は時間だけで決まります。詳細は最大60秒、一覧は最大5分遅れて反映されます。

カートは、このどちらのキャッシュにも乗せません（`cache: "no-store"`）。カートは人ごとに違い、すぐ書き換わるデータだからです。Step 6 で扱います（要件定義書 §6.3「カートとチェックアウト直前は常に最新」）。

**`retryOnThrottle: true`（読み取りだけ）の理由**

Shopify が「混み合っています」（THROTTLED）と返したとき、Step 1 の `graphqlFetch` は `retryOnThrottle: true` のときだけ、300ミリ秒待って1回だけやり直します。このファイルの4つの関数はどれも**読み取り**なので、全部 `true` にしています。読み取りは何回やり直しても結果が変わらない（同じ商品が返るだけ）ので、1回の再試行で表示できる可能性を上げる方が得だからです。

逆に、Step 6 のカート操作（ミューテーション＝書き込み）では `true` にしません。「カートに追加」の1回目が実は Shopify に届いていたのに応答だけ失敗した場合、自動でやり直すと2個入ってしまうからです（設計書 §5.4「再試行の方針」）。

**handle の長さチェックの理由**

`getProduct` の handle は、URL の `/products/[handle]` の部分、つまり**利用者が自由に書き換えられる文字列**から来ます。空文字や極端に長い文字列は、Shopify に聞くまでもなく存在しない商品です。それなのに問い合わせると、Shopify への無駄なリクエストが増えるうえ、長いでたらめな handle ごとにデータキャッシュの項目が作られていきます。そこで、長さがおかしいものは問い合わせずに `null`（＝存在しない）を返します。255文字を上限にしています。

**コレクションが null なら null を返す理由**

「コレクションが見つからない」と「コレクションはあるが、商品が0件」は、別のことです。

- コレクションが無い → `null` を返す → Step 4 のページが `notFound()`（404 の画面）にする。
- コレクションはあるが中身が0件 → `[]` を返す → 画面は「このカテゴリの商品はありません」（要件定義書 §4.2 の S-02）。

ここで例外を投げると、ページ側では「通信の失敗」と「存在しない」を見分けにくくなります。また、`notFound()` を呼ぶのはページ（`app/` 層）の役目と決めています（設計書 §2.1 の図、§5.4「存在しないカテゴリ」）。そこで、取得の層は「無かった」ことを `null` という値で伝えるだけにしています。`getProduct` が存在しない handle で `null` を返すのも同じ考え方です（設計書 §2.5 ①）。

**`getRecommendedProducts` が `FetchState` を返し、例外を投げない理由**

要件定義書 §4.2 の S-01 に「商品の取得に失敗しても、ヒーローとカテゴリは表示する（ページ全体をエラーにしない）」とあります。Server Component の中で例外が投げられると、そのページ全体が `error.tsx`（Step 4 で作るエラー画面）に置き換わってしまいます。おすすめはトップページの一部分にすぎないので、失敗を例外ではなく**値**（`{ status: "error", error }`）として返し、ページ側で「おすすめの欄だけエラーの文言を出す」ことができるようにします。`catch` の中では `toAppError` を使うので、画面に渡るのは `userMessage` だけ、詳細はサーバーのログにだけ残ります。

一方、`getProducts`・`getProductsByCategory`・`getProduct` は例外をそのまま投げます。一覧や詳細のページでは、商品が取れなければページ全体が成り立たないので、`error.tsx` の「もう一度試す」に任せるのが自然だからです（設計書 §5.4 の①の行）。

**つまずきやすい点**

- **`cache()` で包んだ関数は `export const` で書く。** `cache(...)` は「包んだ新しい関数」を返すので、`export async function getProduct` ではなく、`export const getProduct = cache(async (...) => { … })` の形になります。
- **`cache()` は、ファイルの一番外側で1回だけ包む。** 関数の中で毎回 `cache(...)` を呼ぶと、そのたびに新しい入れ物ができて、まとめる効果がなくなります。
- **`cache()` は「引数が同じ」ときだけまとめる。** `getProduct("a")` と `getProduct("b")` は別々に問い合わせます。
- **`tags` の配列は読み取り専用（`readonly`）で受け取っている。** Step 1 の `ShopifyCachePolicy` の `tags` は `readonly string[]` で、`fetch` に渡す直前に `[...cache.tags]` でコピーしています。こちらで配列を書き換える心配はありません。

### 6.2 カタログ取得のテスト（catalog.test.ts）

新規作成です。`src/server/catalog.test.ts` に、4つの関数のうち `getProduct`・`getProductsByCategory`・`getRecommendedProducts` の動きをテストします。テストは6件です。

#### `src/server/catalog.test.ts`

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphqlFetch, type GraphqlRequest } from "@/services/shopify/client";
import { ShopifyRequestError } from "@/services/shopify/errors";
import { fixtures } from "@/test/fixtures/shopify/load";
import { getProduct, getProductsByCategory, getRecommendedProducts } from "./catalog";

// 通信部分だけを差し替える。スキーマの検証（request.schema.parse）は本物を通す
vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }));
const graphqlFetchMock = vi.mocked(graphqlFetch);

/** 次の graphqlFetch 呼び出しに、fixture の data をスキーマで検証して返させる */
function respondWith(body: { data: unknown }) {
  graphqlFetchMock.mockImplementationOnce(async (request: GraphqlRequest<unknown>) =>
    request.schema.parse(body.data),
  );
}

beforeEach(() => {
  graphqlFetchMock.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getProduct", () => {
  it("handle で商品を取り、ドメインの Product にして返す（60秒キャッシュ・再試行あり）", async () => {
    respondWith(fixtures.productTshirt());

    const product = await getProduct("organic-cotton-tee");

    expect(product?.title).toBe("オーガニックコットン Tシャツ");
    expect(graphqlFetchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        operationName: "ProductByHandle",
        variables: { handle: "organic-cotton-tee" },
        cache: {
          kind: "revalidate",
          seconds: 60,
          tags: ["product:organic-cotton-tee", "products"],
        },
        retryOnThrottle: true,
      }),
    );
  });

  it("存在しない handle（product が null）なら null", async () => {
    respondWith({ data: { product: null } });
    await expect(getProduct("no-such-item")).resolves.toBeNull();
  });
});

describe("getProductsByCategory", () => {
  it("コレクションの商品を ProductSummary[] にする", async () => {
    respondWith(fixtures.collectionTops());

    const products = await getProductsByCategory("tops");

    expect(products?.map((product) => product.handle)).toEqual([
      "organic-cotton-tee",
      "heavyweight-sweatshirt",
      "linen-shirt",
    ]);
  });

  it("コレクションが無ければ null（ページで 404）", async () => {
    respondWith({ data: { collection: null } });
    await expect(getProductsByCategory("goods")).resolves.toBeNull();
  });
});

describe("getRecommendedProducts", () => {
  it("成功したら success の FetchState", async () => {
    respondWith(fixtures.products());

    const state = await getRecommendedProducts(4);

    expect(state.status).toBe("success");
    expect(graphqlFetchMock).toHaveBeenCalledWith(
      expect.objectContaining({ variables: { first: 4 } }),
    );
  });

  it("失敗しても例外にせず、error の FetchState で返す（ページ全体を落とさない）", async () => {
    graphqlFetchMock.mockRejectedValueOnce(
      new ShopifyRequestError({ kind: "throttled", operation: "Products" }),
    );

    const state = await getRecommendedProducts(4);

    expect(state).toEqual({
      status: "error",
      error: {
        code: "THROTTLED",
        userMessage: "ただいま混み合っています。少し時間をおいて再度お試しください。",
      },
    });
  });
});
```

**このファイルの役割**

本物の Shopify にもネットワークにもつながずに、「正しいクエリとキャッシュ指定で `graphqlFetch` を呼んでいるか」「null や失敗を設計どおりに返すか」を確かめます。

**ブロックごとの説明**

- `vi.mock("@/services/shopify/client", () => ({ graphqlFetch: vi.fn() }));`：`client.ts` モジュールを丸ごと差し替え、`graphqlFetch` を「中身のない偽物の関数（モック）」にします。`vi.mock` は、ファイルの中のどこに書いても import より先に実行される特別な書き方です。そのため `catalog.ts` が読み込む `graphqlFetch` も偽物になります。これで環境変数（トークン）もネットワークも要らなくなります。
- `const graphqlFetchMock = vi.mocked(graphqlFetch);`：`vi.mocked` は、型の上で「これはモックです」と TypeScript に教える関数です。これがあると `mockImplementationOnce` などを型エラーなしで呼べます。
- `respondWith(body)`：「次の1回の `graphqlFetch` 呼び出しで、渡された `request.schema` を使って `body.data` を検証して返す」ようにモックを設定します。
- `beforeEach`：毎回 `mockReset()` でモックの設定と呼び出し記録を消します。`console.warn` と `console.error` は何もしない関数に差し替えて、0件や null の警告・エラーのログでテストの出力が埋まらないようにします。
- `getProduct` の2件：
  - Tシャツの fixture を返すと、タイトルが「オーガニックコットン Tシャツ」の `Product` になること。そして `graphqlFetch` が `operationName: "ProductByHandle"`、60秒・`["product:organic-cotton-tee", "products"]` のキャッシュ指定、`retryOnThrottle: true` で呼ばれたこと。`expect.objectContaining` は「少なくともこの項目を含む」という比べ方で、`document` や `schema` のような長い値まで書かずに済みます。
  - `{ data: { product: null } }` を返すと `null` になること。
- `getProductsByCategory` の2件：コレクションの fixture から3つの handle が順番どおりに取れること。`collection: null` なら `null` になること。
- `getRecommendedProducts` の2件：成功したら `status: "success"` で、`first: 4` で呼ばれたこと。`mockRejectedValueOnce` で THROTTLED の例外を投げさせると、例外にならずに `status: "error"` と「ただいま混み合っています。…」の `AppError` が返ること。

**通信をモックしても、`request.schema.parse` で fixture を検証している理由**

`respondWith` は、fixture の `data` をそのまま返すのではなく、`request.schema.parse(body.data)` に通してから返しています。`request.schema` は、`catalog.ts` が `graphqlFetch` に渡した**本物の Zod スキーマ**（`productByHandleDataSchema` など）です。

こうするのは、モックが「本物の `graphqlFetch` が返しうるもの」以外を返さないようにするためです。もし fixture をそのまま返すと、fixture の項目名がスキーマとずれていてもテストは通ってしまい、「テストでは動くのに本物では Zod で落ちる」状態に気づけません。本物の `graphqlFetch` は必ずスキーマで検証した値を返すので、モックでも同じ検証を通すことで、

- fixture が Step 2 のスキーマの形に合っていること
- `catalog.ts` が、クエリに合った正しいスキーマを渡していること（`getProduct` に一覧用のスキーマを渡す、といった取り違えがあれば parse で落ちる）

の2つも、ついでに確かめられます。差し替えるのは「通信」だけで、検証は本物、という線引きです。

**つまずきやすい点**

- **`mockImplementationOnce` は「次の1回だけ」。** 1つのテストの中で `graphqlFetch` が2回呼ばれると、2回目はモックの設定がなく `undefined` が返ります。各テストで呼ぶ回数だけ `respondWith` を書きます。
- **`getProduct` は `cache()` で包まれているが、テストでは毎回問い合わせる。** React の `cache()` がまとめるのは、Server Component を描いている最中（リクエストの中）だけです。テストのように React の描画の外から呼ぶと、まとめずにそのまま関数を実行します。だから、テストごとにモックの応答を用意すれば期待どおりに動きます。
- **`vi.mock` のパスは、`catalog.ts` が import しているパス（`@/services/shopify/client`）と同じ書き方にそろえる。** パスを打ち間違えて別のファイルを指すと、差し替えが効かず本物の `graphqlFetch` が動き、「Shopify の環境変数が不足しているか…」のエラーでテストが落ちます。そのエラーが出たら、まず `vi.mock` のパスを疑ってください。

## 7. 動作確認

このステップは**画面が変わりません。テストで確かめます。** 取得の関数を作っただけで、まだどのページからも呼んでいないからです。ページから呼ぶのは Step 4 です。だから `npm run dev` でトップを開いても、Step 1 のときと同じ表示のままです。

型の検査をします。Step 1 で説明したとおり、`next typegen` で Next.js の型を作ってから `tsc --noEmit` で検査します。

```powershell
npm run typecheck
```

エラーが1行も出ずに終われば成功です。`collectionTops` が無いと言われたら `load.ts` の2か所（import と `fixtures` の行）を、`raw.products` が null かもしれないと言われたら `mappers/collection.ts` の `NonNullable` を確かめてください。

ESLint で書き方を検査します。

```powershell
npm run lint
```

何も出ずに終われば成功です。

テストを実行します。

```powershell
npm run test
```

最後に「Test Files 10 passed (10)」「Tests 67 passed (67)」と出れば成功です。Step 2 の 8 ファイル・52 件に、`app-error.test.ts`（9件）と `catalog.test.ts`（6件）の 2 ファイル・15 件が加わりました。`catalog.test.ts` が `ZodError` で落ちたら、`collection-tops.json` の項目名や値の型（`amount` が文字列か、など）を疑ってください。「環境変数が不足している」と出たら、`vi.mock` のパスが違っていて本物の `graphqlFetch` が動いています。

本番用にビルドします。

```powershell
npm run build
```

最後のルートの一覧で、`/` に `○`（Static＝静的）が付いていれば成功です。`.env.local` が無くてもビルドは通ります。`catalog.ts` を作っても、まだどのページからも呼んでいないので、ビルド中に Shopify へ問い合わせることはありません。`getShopifyEnv()` も呼ばれません。

**任意：Shopify への疎通をもう一度確かめる**

Step 1 で作った疎通確認のスクリプトを再実行して、`.env.local` の設定がまだ有効か確かめてもかまいません。

```powershell
npm run shopify:ping
```

Step 1 のときと同じくストア名が表示されれば、ドメインとトークンは有効です。このスクリプトが確かめるのはストアへの接続だけで、このステップで作った商品のクエリそのものではありません。商品のクエリが実際のストアで動くことは、Step 4 でページから呼んだときに画面で確かめます。

**要件定義書 §4.3 との関係**

- 要件定義書 §4.3「TypeScript のエラー 0、lint・テスト・ビルドが CI で通る」のうち、このステップで足した取得の層とエラー分類の部分が、ここで確認できます。
- 要件定義書 §4.3「存在しない商品 URL で 404 が出る。API を止めたときにエラー画面が出る」のうち、「存在しない handle で `null` を返す」部分と「失敗を画面用の文言に翻訳する」部分が、ここのテストで確認できます。画面（404 とエラー画面）での確認は Step 4 で行います。

## 8. コミットとプルリクエスト

3つのコミットに分けます。どのコミットの時点でも型の検査が通る順番にしています（使う側を、使われる側より後にコミットする）。

まず、変更したファイルを確かめます。

```powershell
git status
```

`modified:` に `src/test/fixtures/shopify/load.ts`、`Untracked files:` に `src/mappers/collection.ts`・`src/server/`・`src/services/shopify/documents/`・`src/test/fixtures/shopify/collection-tops.json` が出ていれば、そろっています。

### 8.1 コミット①：GraphQL ドキュメントと fixture

GraphQL ドキュメントのフォルダを追加します。

```powershell
git add src/services/shopify/documents
```

fixture のフォルダ（新しい JSON と、変更した `load.ts`）を追加します。

```powershell
git add src/test/fixtures/shopify
```

コミットします。

```powershell
git commit -m "feat: 商品とコレクションの GraphQL ドキュメントと fixture を追加"
```

`5 files changed` と出て、`create mode` の行が4つ（新規の4ファイル）並べば成功です。変更した `load.ts` は `create mode` には出ません。

### 8.2 コミット②：エラー分類

エラーの翻訳を追加します。

```powershell
git add src/server/app-error.ts
```

そのテストを追加します。

```powershell
git add src/server/app-error.test.ts
```

コミットします。

```powershell
git commit -m "feat: Shopify のエラーを画面用の文言に分類する層を追加"
```

`2 files changed` と出れば成功です。

### 8.3 コミット③：商品取得のユースケースとテスト

コレクションの mapper を追加します。

```powershell
git add src/mappers/collection.ts
```

残りの `src/server` フォルダ（`catalog.ts` とテスト）を追加します。

```powershell
git add src/server
```

コミットします。

```powershell
git commit -m "feat: 商品一覧・カテゴリ別・詳細を取得するカタログ層を追加"
```

`3 files changed` と出れば成功です。最後に `git status` で `nothing to commit, working tree clean` になっていることを確かめてください。

### 8.4 プッシュとプルリクエスト

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-03-catalog
```

`Branch 'feat/step-03-catalog' set up to track remote branch …` と出れば成功です。

ブラウザで GitHub のリポジトリ `shopify-headless-storefront` を開くと、黄色い帯に「Compare & pull request」ボタンが出ます。押して、ベースが `main`、比較が `feat/step-03-catalog` になっていることを確かめ、次のタイトルと本文を入れて「Create pull request」を押します。

PR タイトル：

```
feat: キャッシュとエラー分類つきのカタログ取得層を追加
```

PR 本文：

```markdown
## 変更内容

- GraphQL ドキュメントを追加（fragment `ProductCardFields` / `VariantFields`、Q1 `Products`、Q3 `CollectionProducts`、Q4 `ProductByHandle`）。全クエリに `@inContext(country: JP, language: JA)` を付けた
- `server/catalog.ts` に `getProducts` / `getProductsByCategory` / `getProduct` / `getRecommendedProducts` を追加
  - キャッシュは一覧 300 秒・詳細 60 秒（`next: { revalidate, tags }`）。読み取りなので `retryOnThrottle: true`
  - `getProduct` は React の `cache()` で同じリクエスト内の問い合わせを1回にまとめる
  - 存在しない商品・コレクションは `null`、おすすめは失敗しても `FetchState` で返す
- `server/app-error.ts` に例外 → `AppError` の分類（設計書 §6.6 の文言）と、ログの秘匿（`key=***`、`gid://shopify/Cart/***`）を追加
- `mappers/collection.ts` と fixture `collection-tops.json` を追加

## 確認したこと

- `npm run typecheck` / `npm run lint` がエラーなし
- `npm run test`：Test Files 10 passed (10)、Tests 67 passed (67)
- `npm run build` が環境変数なしで通り、`/` は静的（○）のまま
- 画面はまだ変わらない（取得の関数をページから呼ぶのは Step 4）

## 対応する設計書の節

- §2.1（server 層・R5・R6）、§2.5 ①
- §5.1〜§5.4（接続の基本・オペレーション・GraphQL ドキュメント・エラー設計）
- §6.1（キャッシュ方針）、§6.6（エラーコードと画面の文言）
- §8.3 Step 3
- 設計書からの変更点：§5.2 の Q2 `COLLECTIONS`（`getCollections`）は作らない。カテゴリ名は `CATEGORY_LABELS` を正とするため使い道がない

## レビューで見てほしい点

- `classifyError` が生の例外メッセージを `userMessage` に入れていないか
- ログに出す文字列が必ず `redactSecrets` を通っているか
- 読み取りだけが `retryOnThrottle: true` になっているか、キャッシュの秒数とタグが設計書 §6.1 と一致しているか
- テストのモックが fixture を本物のスキーマで検証しているか
```

PR の画面の下で CI（GitHub Actions）が動きます。すべての項目に緑のチェックが付くまで待ちます。赤くなったら「Details」を開き、どのコマンド（typecheck・lint・test・build）で落ちたかを確かめて、手元で同じコマンドを実行して直します。

緑になったら、「Merge pull request」の横の矢印で「Create a merge commit」を選んでマージします。

手元の `main` に戻ります。

```powershell
git switch main
```

`Switched to branch 'main'` と出れば成功です。

マージした内容を取り込みます。

```powershell
git pull
```

`Fast-forward` と、このステップの10ファイルが並べば成功です。次の Step 4 のブランチは、この `main` から作ります。

## このステップのまとめ

- GraphQL ドキュメントは `services/shopify/documents/` に置いた。カードとバリエーションの項目は fragment にまとめ、使う fragment だけをクエリの末尾に連結する。`/* GraphQL */` はエディタ用の目印で、実行には関係しない。
- 全クエリに `@inContext(country: JP, language: JA)` を付け、価格を JPY・表示を日本語に固定した。connection には件数が必須なので、詳細は `images(first: 10)`・`variants(first: 100)` と明示した。
- `server/catalog.ts` は「通信＋検証」と「変換」を組み合わせるユースケースの層。キャッシュは `fetch` のデータキャッシュ（一覧 300 秒・詳細 60 秒、`tags` 付き）でリクエストをまたいで使い回し、`getProduct` だけは React の `cache()` で同じリクエスト内の重複もまとめる。
- 読み取りだけ THROTTLED を1回再試行する。書き込み（カート）は Step 6 で、再試行しない形で作る。
- 「無い」は `null` で返し、404 にするかはページが決める。トップのおすすめは `FetchState` で返して、失敗してもページ全体を落とさない。
- `server/app-error.ts` で、どんな例外も設計書 §6.6 の決まった文言だけを持つ `AppError` に翻訳し、詳細は `redactSecrets` で秘密を伏せてサーバーのログにだけ残す。
- テストは通信だけをモックし、fixture は本物の Zod スキーマに通して、fixture とスキーマのずれにも気づけるようにした。
- 設計書から1点変えた：Q2 `COLLECTIONS`（`getCollections`）は作らない（カテゴリ名は `CATEGORY_LABELS` が正）。

次の Step 4 では、ここで作った関数をトップ・一覧・詳細のページから呼び、画面に商品を表示します。
