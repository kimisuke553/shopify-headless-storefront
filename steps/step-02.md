# Step 2：ドメイン型と変換層（mappers）

> ブランチ：`feat/step-02-domain-mappers`
> 対応する設計書：§2.1〜§2.3, §4.1〜§4.5, §4.8, §4.9, §5.3, §6.5, §8.3（Step 2） ／ 要件定義書：§4.2（S-03）, §6.4

## このステップの目的

Shopify から返ってくる JSON を、アプリの言葉（円・在庫あり／なし・商品）に「検証してから翻訳する」仕組みを作ります。具体的には次の3つです。

- **ドメイン型**（`src/domain/`）：アプリの中で使う型と、それを扱う純粋関数（同じ入力なら必ず同じ出力を返し、外の世界に何も影響しない関数）。商品・金額・カテゴリ・ID・結果の状態・チェックアウト URL を置きます。
- **Raw スキーマ**（`src/services/shopify/schemas.ts`）：Shopify のレスポンスの「形」を Zod で書いたもの。Raw 型（Shopify の形そのままの型）もここから作ります。
- **変換層 mappers**（`src/mappers/`）：Raw 型を受け取り、意味を確かめてドメイン型を返す純粋関数。

そして、ネットワークにつながずに「fixture（テスト用に用意した、決まった中身のデータ。ここでは Storefront API のレスポンス本文そのものの JSON）→ Zod → mapper → ドメイン型」が正しく動くことを単体テストで確かめます。設計書 §8.3 の Step 2 の完了条件は「fixture を検証して `mapProduct` に通すと `Product` ができる単体テストが通る」ことです。

このステップでは画面は変わりません。作ったものを画面から使い始めるのは Step 3（取得）と Step 4（表示）です。

## 学べること

- **ブランド型**（中身はただの `string` なのに、型の上で「何の ID か」を区別できる型）の作り方と、`declare const brand: unique symbol` の意味。
- 「起きてはいけない状態を型で作れなくする」設計（設計書 §4.1）。`SafeHtml`・`CheckoutUrl` のように「決まった関数を通らないと手に入らない型」。
- **判別共用体**（Step 1 の `ShopifyError` で使った、`status` や `ok` のような共通の項目の値で「どの形か」が1つに決まる union 型）で、画面の状態や Server Action の返り値を表す方法。
- TypeScript の型は実行時に消えるので、外から来るデータは Zod で実行時に検証する、ということ。`z.infer` でスキーマから型を作り、スキーマと型を1か所にまとめる方法。
- mapper を純粋関数にして、fixture JSON でテストする形（設計書 §2.3 の理由 4）。
- `sanitize-html` の許可リストと `transformTags` で、商品説明の HTML を無害化する方法。

## なぜこの順番なのか

アプリ全体の順番は「通信と型（Step 1〜3）→ 画面（Step 4）→ …」です（設計書 §8.1）。Step 1 で通信の土台（`graphqlFetch`）ができたので、Step 2 では「受け取ったデータをどう信用するか」を決めます。Step 3 で商品を取得する関数（`server/catalog.ts`）を書くときには、ここで作るスキーマと mapper をそのまま使います。先に変換の部分をネットワークなしでテストしておけば、Step 3 で実ストアにつないだときに何か失敗しても、「変換が悪いのか、通信が悪いのか」を切り分けやすくなります。

このステップの中の順番は、依存の向き（設計書 §2.1）に合わせて「依存される側が先」にしています。

1. `domain/`：何も import しない（R3）。いちばん下の土台なので最初に作る。
2. `services/shopify/schemas.ts`：Shopify の形を書く。`domain/` とは無関係に作れる。
3. fixture：スキーマに通る JSON を用意する（テストの材料）。
4. `mappers/`：`schemas.ts` の Raw 型と `domain/` の型の両方を使う（R4）ので最後。テストは fixture を使う。

## 完了チェックリスト

- [ ] `main` から `feat/step-02-domain-mappers` ブランチを作った
- [ ] `src/domain/` に 6 つの型ファイルと 3 つのテストを作った
- [ ] `src/services/shopify/schemas.ts` を作った
- [ ] `src/test/fixtures/shopify/` に JSON 4 つと `load.ts` を作った
- [ ] `src/mappers/` に 5 つのファイルと 3 つのテストを作った
- [ ] Step 1 で作ったファイル（`env.ts`・`client.ts`・`errors.ts` など）は変更していない
- [ ] `npm run typecheck` がエラーなしで終わる
- [ ] `npm run lint` がエラーなしで終わる
- [ ] `npm run test` で「Test Files 8 passed (8)」「Tests 52 passed (52)」になる
- [ ] `npm run build` が成功し、`/` が静的（○）のまま
- [ ] 4 つのコミットに分けて push した
- [ ] プルリクエストを作り、CI が緑になった
- [ ] 「Create a merge commit」でマージし、ローカルの `main` を最新にした

## 1. ブランチを作る

Step 1 をマージしたあとの `main` から始めます。まず、いまどのブランチにいて、手元に未保存の変更が無いかを確かめます。

```powershell
git status
```

「On branch main」と「nothing to commit, working tree clean」が出れば準備ができています。別のブランチにいる場合は、次のコマンドで `main` に戻ります。

```powershell
git switch main
```

GitHub 上の `main`（Step 1 のマージを含む）を手元に取り込みます。

```powershell
git pull
```

「Already up to date.」または取り込んだファイルの一覧が出れば成功です。エラーが出たら、Step 1 のプルリクエストがマージ済みかを GitHub で確かめてください。

Step 2 のブランチを作って移ります。

```powershell
git switch -c feat/step-02-domain-mappers
```

「Switched to a new branch 'feat/step-02-domain-mappers'」と出れば成功です。

このステップで作るフォルダは `src/domain/`、`src/mappers/`、`src/test/fixtures/shopify/` の3つです。VS Code などのエディタで作ってください（`src/test/` は Step 1 で作ってあります）。

## 2. ドメイン型を作る（`src/domain/`）

`domain/` は「アプリの言葉」を置く場所です。設計書 §2.1 の R3 のとおり、ここは**何も import しない**純粋な TypeScript にします（React も Next.js も Shopify も知らない）。import してよいのは `domain/` の中の別ファイルだけです。こうしておくと、テストが速く（ブラウザもネットワークもいらない）、ルールが UI に散らばりません。

### 2.1 ID とブランド型（`ids.ts`）

新規作成。`src/domain/ids.ts` に置きます。商品・バリエーション・カートの行などの ID と、無害化済み HTML を表す型を「ブランド型」で定義するファイルです（設計書 §4.2）。

#### `src/domain/ids.ts`

```ts
/**
 * ブランド型：中身はただの string だが、型の上で「何の ID か」を区別するための目印を付ける。
 * 目印（brand）は型の世界にだけ存在し、実行時の値には何も足さない。
 */
declare const brand: unique symbol;
export type Brand<T, B extends string> = T & { readonly [brand]: B };

/** gid://shopify/Product/... */
export type ProductId = Brand<string, "ProductId">;
/** gid://shopify/ProductVariant/... */
export type VariantId = Brand<string, "VariantId">;
/** gid://shopify/CartLine/... */
export type LineId = Brand<string, "LineId">;
/**
 * gid://shopify/Cart/...?key=... ← サーバー専用・秘密。
 * 作る関数はここには置かない（mappers/cart.ts の parseCartId だけが作れる）。
 */
export type CartId = Brand<string, "CartId">;
/** 許可したタグだけを通した HTML（mappers/sanitize.ts の sanitizeDescription だけが作れる） */
export type SafeHtml = Brand<string, "SafeHtml">;

/** ブランド型を付ける関数。中身の正しさは呼び出し側（Zod・mapper）で確認してから使う */
export const asProductId = (raw: string): ProductId => raw as ProductId;
export const asVariantId = (raw: string): VariantId => raw as VariantId;
export const asLineId = (raw: string): LineId => raw as LineId;
```

**このファイルの役割**

Shopify の ID はどれも `gid://shopify/Product/...` のような文字列です。ただの `string` のままだと、商品 ID を入れるべき所にバリエーション ID を渡しても TypeScript は何も言いません。カートに追加する関数（Step 6）に間違った種類の ID を渡すと、Shopify からエラーが返るまで気づけません。ブランド型は、この取り違えを**コンパイル時**に止めるための仕組みです。

**ブロックごとの説明**

- `declare const brand: unique symbol;`
  - `unique symbol` は「この宣言だけの、ほかと決して一致しないシンボルの型」です。
  - `declare` は「この値は実行時にどこかにある、と型だけを宣言する」書き方で、JavaScript には何も出力されません。つまり `brand` という変数は実行時には存在せず、型の世界にだけある目印です。
  - `export` していないので、ほかのファイルからこの目印を書くことはできません。外から `{ [brand]: "ProductId" }` のような値を組み立てて、ブランド型を「偽造」できないようにするためです。
- `export type Brand<T, B extends string> = T & { readonly [brand]: B };`
  - 元の型 `T`（ここでは `string`）に、「`brand` というキーに `B` という名前が入っている」という目印を `&`（交差型：両方の性質を持つ型）で足しています。
  - `ProductId` は `string` でもあるので、`string` を受け取る関数（`startsWith` やテンプレート文字列など）にはそのまま渡せます。逆に、ただの `string` には目印が無いので `ProductId` の場所には渡せません。
  - `B` が違えば目印の中身が違うので、`ProductId` と `VariantId` は互いに代入できません。
- `ProductId`・`VariantId`・`LineId`・`CartId`・`SafeHtml`：ID ごと・用途ごとのブランド型です。コメントに、それぞれ「何の文字列か」と「どこで作れるか」を書いています。
  - `CartId` は `?key=...` を含む秘密の値です（要件定義書 §6.4「カートID の秘密部分はパスワード同等」）。作る関数をここには置かず、Step 6 で作る `mappers/cart.ts` の `parseCartId` だけが作れるようにします。`domain/` に作る関数を置くと、どこからでも作れてしまうからです。
  - `SafeHtml` も作る関数をここに置きません。5.5 節 の `sanitizeDescription` だけが作れます。
- `asProductId`・`asVariantId`・`asLineId`：`string` に目印を付けて返す関数です。中身は `raw as ProductId` という型の付け替え（`as`：型アサーション。実行時には何もせず、「この値はこの型だ」とコンパイラに言い切る構文）だけです。
  - `as` はコンパイラのチェックを黙らせる強い道具なので、あちこちに書くと型の守りが崩れます。そこで、**ブランド型を作る `as` は決まった関数の中だけ**に閉じ込めます。このステップでは `asProductId` などの3つ、`sanitizeDescription`（5.5 節）、`parseCheckoutUrl`（2.8 節）の中だけです。
  - コメントにあるとおり、中身が本当に正しいか（`gid://shopify/ProductVariant/` で始まるか、など）は呼び出し側の Zod と mapper が確かめてから使います（5.1 節 の `expectGid`）。設計書 §4.2 の「ブランド型はコンパイル時の目印。実行時の正しさは Zod と Mapper が守る」の役割分担です。

**つまずきやすい点**

- **ブランド型を付けても、実行時の値は普通の文字列のまま**です。`console.log` しても目印は見えませんし、JSON にしても何も足されません。目印は型チェックのときにだけ働き、ビルド後の JavaScript からは消えます。だから「この文字列は本当に正しい ID か」を確かめる仕事は、型ではなく実行時のコード（Zod・mapper）が受け持ちます。
- テストなどで `const id: VariantId = "gid://shopify/ProductVariant/1";` と書くと型エラーになります。文字列リテラルには目印が無いからです。`asVariantId("gid://shopify/ProductVariant/1")` のように、作る関数を通してください。

### 2.2 金額（`money.ts`）

新規作成。`src/domain/money.ts` に置きます。金額の型と、表示用の整形・合計の関数です（設計書 §4.3）。

#### `src/domain/money.ts`

```ts
/** このストアは日本円だけを扱う（多通貨はやらない：要件定義書 §5 #3） */
export type CurrencyCode = "JPY";

export interface Money {
  /** 円。整数（最小通貨単位 = 1円） */
  readonly amount: number;
  readonly currency: CurrencyCode;
}

export const ZERO_YEN: Money = { amount: 0, currency: "JPY" };

/** ¥3,800 の形にする */
export function formatMoney(money: Money): string {
  return `¥${money.amount.toLocaleString("ja-JP")}`;
}

/** 金額を足し合わせる（空なら ¥0） */
export function sumMoney(items: readonly Money[]): Money {
  return items.reduce<Money>(
    (total, item) => ({ amount: total.amount + item.amount, currency: total.currency }),
    ZERO_YEN,
  );
}
```

**このファイルの役割**

アプリの中の金額を「円の整数」に統一します。Shopify は金額を `"3800.0"` のような**文字列**で返しますが、それを数値に直す仕事は mapper（5.2 節）がします。ここではドメインの側の約束だけを決めます。

**ブロックごとの説明**

- `export type CurrencyCode = "JPY";`：通貨は `"JPY"` の1つの値しか取れない型です。多通貨はやらない（要件定義書 §5 #3）ので、ほかの通貨はそもそも型として存在しません。円以外が混ざる状態を型で作れなくしています（設計書 §4.1）。
- `interface Money`：`amount`（円。整数）と `currency` の組です。全部の項目に `readonly` を付けているのは、受け取った側が金額を書き換えて、表示と計算がズレるのを防ぐためです。ドメイン型はこのあとも全部 `readonly` で作ります。
- `ZERO_YEN`：0 円。空のカートの小計や、`sumMoney` の初期値に使います。
- `formatMoney`：`¥3,800` の形の文字列にします。`toLocaleString("ja-JP")` で3桁ごとにカンマを入れています。設計書 §4.3 のとおり、`Intl.NumberFormat` の通貨表示ではなく `¥` ＋ `toLocaleString("ja-JP")` の単純な形にしています。環境の差が出ないようにするためです（たとえば `ja-JP` の通貨表示では、記号が全角の「￥」になります）。
- `sumMoney`：金額の配列を合計します。`reduce<Money>` と型引数を明示しているのは、「途中の合計（アキュムレータ）も `Money` 型だ」と TypeScript に伝えるためです。初期値 `ZERO_YEN` があるので、空の配列なら ¥0 を返します。Step 6 のカートの小計計算で使います。

**つまずきやすい点**

- 金額を `number` にしたからといって、`3800.5` のような小数が入らないことまでは型で保証できません（TypeScript の `number` に「整数だけ」という型は無い）。整数であることは mapper の `toMoney` が実行時に確かめます。型で守れる所は型で、守れない所は変換の入口で守る、という分担です。

### 2.3 金額のテスト（`money.test.ts`）

新規作成。`src/domain/money.test.ts` に置きます。`formatMoney` と `sumMoney` の単体テストです（設計書 §8.3 の Step 2 の完了条件「`formatMoney` のテスト」）。

#### `src/domain/money.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { ZERO_YEN, formatMoney, sumMoney } from "./money";

describe("formatMoney", () => {
  it("¥ と3桁区切りで表示する", () => {
    expect(formatMoney({ amount: 3800, currency: "JPY" })).toBe("¥3,800");
    expect(formatMoney({ amount: 12800, currency: "JPY" })).toBe("¥12,800");
  });

  it("0円は ¥0", () => {
    expect(formatMoney(ZERO_YEN)).toBe("¥0");
  });
});

describe("sumMoney", () => {
  it("金額を合計する", () => {
    expect(
      sumMoney([
        { amount: 3800, currency: "JPY" },
        { amount: 7600, currency: "JPY" },
      ]),
    ).toEqual({ amount: 11400, currency: "JPY" });
  });

  it("空の配列なら ¥0", () => {
    expect(sumMoney([])).toEqual(ZERO_YEN);
  });
});
```

**このファイルの役割**

金額の表示と合計が期待どおりかを、4 件のテストで確かめます。

**ブロックごとの説明**

- `describe("formatMoney")`：3桁区切り（`¥3,800`・`¥12,800`）と、0 円が `¥0` になることを確かめます。0 円は空カートの小計で必ず出る値なので、別のテストにしています。
- `describe("sumMoney")`：2つの金額の合計と、空の配列が `ZERO_YEN` になることを確かめます。オブジェクトの比較なので `toBe`（同じものか）ではなく `toEqual`（中身が同じか）を使っています。

**つまずきやすい点**

- `toBe` でオブジェクトを比べると、中身が同じでも別のオブジェクトなので失敗します。`sumMoney([])` は `ZERO_YEN` そのものを返すので `toBe` でも通りますが、実装を変えて新しいオブジェクトを返すようにした途端に落ちます。「値として同じか」を見たいときは `toEqual` を使います。

### 2.4 商品（`product.ts`）

新規作成。`src/domain/product.ts` に置きます。商品詳細・一覧カードで使う型と、在庫切れの判定です（設計書 §4.4）。

#### `src/domain/product.ts`

```ts
import type { ProductId, SafeHtml, VariantId } from "./ids";
import type { Money } from "./money";

export interface ProductImage {
  readonly url: string;
  /** 空にしない。API の altText が null なら mapper で商品名などに置き換える */
  readonly alt: string;
}

export interface ProductOption {
  /** "カラー" / "サイズ"（Shopify のオプション名をそのまま使う） */
  readonly name: string;
  /** ["ホワイト", "ブラック"] */
  readonly values: readonly string[];
}

export interface SelectedOption {
  readonly name: string;
  readonly value: string;
}

export interface ProductVariant {
  readonly id: VariantId;
  /** 例: "ホワイト / M" */
  readonly title: string;
  readonly availableForSale: boolean;
  readonly selectedOptions: readonly SelectedOption[];
  readonly price: Money;
  /** バリエーション画像が無ければ null（表示は商品画像に任せる） */
  readonly image: ProductImage | null;
}

export interface Product {
  readonly id: ProductId;
  readonly handle: string;
  readonly title: string;
  /** 無害化済みの HTML だけが入る */
  readonly descriptionHtml: SafeHtml;
  /** 全バリエーション同一価格の前提（priceRange.minVariantPrice） */
  readonly price: Money;
  readonly images: readonly ProductImage[];
  /** 1〜2個（カラー×サイズ、カラーだけ、ONE SIZE など） */
  readonly options: readonly ProductOption[];
  readonly variants: readonly ProductVariant[];
}

/**
 * 全バリエーションが売れないときだけ true。
 * Product に availableForSale を持たせず、毎回 variants から導出する（表示のズレを作らない）。
 */
export function isSoldOut(product: Pick<Product, "variants">): boolean {
  return product.variants.every((variant) => !variant.availableForSale);
}

/** 一覧カード・トップのおすすめ用の軽い形（一覧に variants を運ばない） */
export interface ProductSummary {
  readonly handle: string;
  readonly title: string;
  readonly price: Money;
  readonly image: ProductImage | null;
  readonly soldOut: boolean;
}
```

**このファイルの役割**

商品詳細ページ（要件定義書 §4.2 S-03）と一覧カード（S-02）が必要とする情報を、アプリの言葉で定義します。`edges`・`node`・`priceRange.minVariantPrice` のような Shopify の言葉はここに出てきません（設計書 §2.3 の理由 2）。

**ブロックごとの説明**

- `import type`：ほかのファイルから**型だけ**を読み込む書き方です。実行時のコードには何も残りません。`domain/` の中のファイルどうしの import なので R3 に反しません。
- `ProductImage`：`url` と `alt`。`alt` は `string | null` ではなく `string` です。Shopify の `altText` は管理画面で未入力だと `null` になりますが、画像の代わりの文言が空だと、画面の読み上げ（スクリーンリーダー）で何の画像か伝わりません。だから「空にしない」をドメインの約束にし、`null` のときは mapper が商品名などで補います（5.4 節）。
- `ProductOption`：オプション名（「カラー」「サイズ」）と、選べる値の配列。要件定義書 S-03 の「選択肢の名前は Shopify のオプション名をそのまま使う」に合わせて、名前は Shopify から来たものを使います。
- `SelectedOption`：バリエーションが「どのオプションでどの値か」の1組。
- `ProductVariant`：バリエーション（カラー×サイズの組み合わせ1つ）。`availableForSale` は「売れるか／売れないか」だけです。在庫数は持ちません（要件定義書 S-03「残り○点の実数表示はしない」）。`image` はバリエーション専用の画像が無ければ `null` で、そのときの表示は商品画像に任せます。
- `Product`：
  - `descriptionHtml` の型は `string` ではなく `SafeHtml` です。無害化していない HTML はこの項目に入れられません。
  - `price` は商品の価格1つです。要件定義書 S-03 の「価格は全バリエーション同一」を前提に、`priceRange.minVariantPrice` から作ります。
  - `options` は1〜2個です。「カラー×サイズ」「カラーだけ」「サイズが ONE SIZE だけ」を、特別な項目を足さずに、`options` と `values` の長さだけで表します（設計書 §4.4）。その扱いは Step 5 の選択ロジックに閉じ込めます。
  - `Product` には `availableForSale` を**持たせていません**。理由は次の `isSoldOut` です。
- `isSoldOut`：全バリエーションが売れないときだけ `true`。
  - 「SOLD OUT かどうか」を項目として持つと、バリエーションの在庫と食い違った値を持つ状態が作れてしまいます。毎回 `variants` から計算すれば、食い違いは起きません（設計書 §4.1「商品の SOLD OUT 表示とバリエーション在庫がズレる」）。
  - 引数の型を `Product` ではなく `Pick<Product, "variants">`（`Product` から `variants` だけを取り出した型）にしているのは、この関数が `variants` しか使わないことを型で示すためです。テストで最小の値を渡せる利点もあります。
- `ProductSummary`：一覧カード・トップのおすすめ用の軽い形です。一覧のクエリはバリエーションを取らない（設計書 §5.3 の `ProductCardFields`）ので、`soldOut` は Shopify の `Product.availableForSale` を反転して入れます（5.7 節）。

**つまずきやすい点**

- `Array.prototype.every` は、**空の配列に対しては `true`** を返します。だからバリエーションが1つも無い商品は `isSoldOut` が `true`（売れない）になります。売れるバリエーションが無い以上、これは期待どおりの結果です。逆に `some` を使って書き換えるときは、空の配列で結果が変わらないか気をつけてください。

### 2.5 カテゴリ（`category.ts`）

新規作成。`src/domain/category.ts` に置きます。カテゴリの一覧・表示名と、URL から来た文字列を確かめる関数です（設計書 §4.5）。

#### `src/domain/category.ts`

```ts
/** カテゴリの正体は Shopify のコレクション。handle をこの3つに固定する */
export const CATEGORY_SLUGS = ["tops", "bottoms", "goods"] as const;

/** "tops" | "bottoms" | "goods" */
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

/** 表示名はここを正とする（管理画面のコレクション名は参考にしない） */
export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  tops: "トップス",
  bottoms: "ボトムス",
  goods: "雑貨",
};

/** URL から来た文字列が、知っているカテゴリかを確かめる（型ガード） */
export function isCategorySlug(value: string): value is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}
```

**このファイルの役割**

カテゴリの正体は Shopify のコレクションで、handle を `tops`・`bottoms`・`goods` の3つに固定します（要件定義書 §7.4）。一覧ページの URL は `/products?category=tops` の形になる（Step 4）ので、URL から来た文字列が知っているカテゴリかどうかを確かめる必要があります。

**ブロックごとの説明**

- `CATEGORY_SLUGS = [...] as const`：`as const` は「この配列は書き換えない。中の値も `string` ではなく、`"tops"` という値そのものの型として扱う」という指定です。これが無いと型が `string[]` に広がって、次の行で3つの値を取り出せません。
- `type CategorySlug = (typeof CATEGORY_SLUGS)[number];`：配列の要素の型を取り出して `"tops" | "bottoms" | "goods"` を作ります。値の配列から型を作るので、カテゴリを増やすときは配列に1つ足すだけで型も増えます（値と型の二重管理にならない）。
- `CATEGORY_LABELS: Record<CategorySlug, string>`：表示名。`Record<CategorySlug, string>` にしておくと、どれか1つでもキーが欠けると型エラーになります。コメントのとおり、表示名は管理画面のコレクション名ではなく、ここを正とします。
- `isCategorySlug(value: string): value is CategorySlug`：**型ガード**（`true` を返したとき、引数の型を絞り込める関数）です。`if (isCategorySlug(category))` の中では、`category` を `CategorySlug` として扱えます。知らない値なら、ページで 404 にします（要件定義書 §4.2 E-01「存在しないカテゴリ」、設計書 §5.4）。

**つまずきやすい点**

- `CATEGORY_SLUGS.includes(value)` と素直に書くと型エラーになります。`as const` の配列の `includes` は「`"tops" | "bottoms" | "goods"` しか受け取らない」と型が決まっていて、ただの `string` を渡せないからです。そこで `(CATEGORY_SLUGS as readonly string[])` と、いったん「文字列の配列」として見てから `includes` を呼んでいます。この `as` は型を**広げる**方向（より大まかな型として見る）なので安全です。

### 2.6 カテゴリのテスト（`category.test.ts`）

新規作成。`src/domain/category.test.ts` に置きます。

#### `src/domain/category.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS, CATEGORY_SLUGS, isCategorySlug } from "./category";

describe("isCategorySlug", () => {
  it("知っているカテゴリなら true", () => {
    for (const slug of CATEGORY_SLUGS) {
      expect(isCategorySlug(slug)).toBe(true);
    }
  });

  it("知らない値・大文字違い・空文字は false（ページでは 404 にする）", () => {
    expect(isCategorySlug("shoes")).toBe(false);
    expect(isCategorySlug("Tops")).toBe(false);
    expect(isCategorySlug("")).toBe(false);
  });

  it("すべてのカテゴリに表示名がある", () => {
    expect(CATEGORY_LABELS).toEqual({ tops: "トップス", bottoms: "ボトムス", goods: "雑貨" });
  });
});
```

**このファイルの役割**

`isCategorySlug` と `CATEGORY_LABELS` を 3 件のテストで確かめます。

**ブロックごとの説明**

- 知っているカテゴリ：`CATEGORY_SLUGS` を `for` で回して、全部 `true` になることを確かめます。カテゴリを増やしてもテストを直す必要がありません。
- 知らない値：`"shoes"`（無いカテゴリ）、`"Tops"`（大文字違い）、`""`（空文字）が `false` になることを確かめます。URL は利用者が自由に書き換えられるので、「ちょっと違う値」を通さないことが大事です。
- 表示名：3つのカテゴリと日本語名の対応をまるごと比べます。

**つまずきやすい点**

- 大文字違いを通さないのは意図した動きです。`?category=Tops` は 404 になります。大文字を許したくなったら、`isCategorySlug` を変えるのではなく、ページの側で小文字に直してから渡すかを検討します（ここは判定だけの関数にしておく）。

### 2.7 結果と状態（`result.ts`）

新規作成。`src/domain/result.ts` に置きます。エラーの種類と、画面・Server Action で使う状態の型です（設計書 §4.8）。

#### `src/domain/result.ts`

```ts
export type AppErrorCode =
  | "NETWORK" // 通信失敗・タイムアウト
  | "THROTTLED" // 混み合い（429 相当）
  | "UNAUTHORIZED" // トークン・権限の問題（設定ミス）
  | "INVALID_RESPONSE" // Zod 失敗・Shopify の想定外の応答
  | "USER_ERROR" // カート操作の userErrors（入力・在庫など）
  | "VALIDATION" // クライアントから来た入力が不正
  | "CART_EMPTY" // 空カートでチェックアウトしようとした
  | "CART_EXPIRED" // カート失効（チェックアウト時）
  | "UNKNOWN";

/** 画面に渡してよいエラー。生の例外メッセージ・スタック・トークンは入れない */
export interface AppError {
  readonly code: AppErrorCode;
  /** 画面に出してよい日本語だけ */
  readonly userMessage: string;
}

/** 画面の一部分で使う状態（例：トップのおすすめは失敗しても他を出す） */
export type FetchState<T> =
  | { readonly status: "loading" }
  | { readonly status: "success"; readonly data: T }
  | { readonly status: "error"; readonly error: AppError };

/** Server Action の返り値は必ずこれに畳む（例外を投げっぱなしにしない） */
export type ActionResult<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: AppError };

/** ボタンの処理中状態（idle / submitting / error が同時に成立しない） */
export type SubmitState =
  | { readonly status: "idle" }
  | { readonly status: "submitting" }
  | { readonly status: "error"; readonly error: AppError };
```

**このファイルの役割**

「失敗したとき画面に何を渡してよいか」と「処理の状態」を型で決めます。このステップではまだ使う場所がありませんが、型だけの依存ゼロのファイルなので、ドメイン型のまとまりとしてここで作っておきます（設計書 §8.3 の Step 2「やること」に `result.ts` が入っています）。使い始めるのは、`FetchState` が Step 4、`ActionResult` が Step 6、`SubmitState` が Step 7 です。

**ブロックごとの説明**

- `AppErrorCode`：画面の側から見たエラーの種類です。Step 1 の `ShopifyError`（通信の層の失敗）とは別物で、Step 3 で作る `server/app-error.ts` が `ShopifyError` などを `AppErrorCode` に変換します。`USER_ERROR`・`VALIDATION`・`CART_EMPTY`・`CART_EXPIRED` はカート（Step 6・7）で使います。
- `AppError`：`code` と `userMessage` の2つだけです。生の例外メッセージ・スタックトレース・トークンを入れる項目を**最初から作らない**ことで、それらが画面に出る状態を型で作れなくしています（要件定義書 §6.4「エラー表示：内部のエラー内容を画面に出さない」、設計書 §4.1）。
- `FetchState<T>`：`status` の値で3つの形に分かれる判別共用体です。`"success"` のときだけ `data` が、`"error"` のときだけ `error` があります。「読み込み中なのにデータがある」「成功なのにエラーもある」といった、ありえない組み合わせを作れません。トップの「おすすめ商品」のように、一部分だけ失敗してもページ全体はエラーにしない場所で使います（要件定義書 §4.2 S-01）。
- `ActionResult<T>`：Server Action（Step 6 で作る、ブラウザから呼べるサーバーの関数）の返り値です。`ok: true` なら `data`、`ok: false` なら `error`。Server Action が例外を投げっぱなしにすると、ブラウザ側で中身の分からない失敗になるので、必ずこの形に畳みます。
- `SubmitState`：ボタンの処理中の状態。`idle`・`submitting`・`error` が同時に成り立たないので、「処理中でボタンを無効にしつつエラーも出す」といった矛盾が起きません。

**つまずきやすい点**

- 判別共用体の値から `data` を読むときは、先に `status` を確かめる必要があります。`state.data` といきなり書くと、`loading` や `error` の形には `data` が無いので型エラーになります。`if (state.status === "success") { state.data … }` と書くと、`if` の中では TypeScript が型を `success` の形に絞り込んでくれます。この「確かめないと読めない」性質が、確認漏れを防ぐ仕組みそのものです。

### 2.8 チェックアウト URL（`checkout.ts`）

新規作成。`src/domain/checkout.ts` に置きます。Shopify のチェックアウトへ移る前に、その URL が安全かを確かめる関数です（設計書 §4.9）。

#### `src/domain/checkout.ts`

```ts
import type { Brand } from "./ids";

/** parseCheckoutUrl を通った URL だけが持てる型 */
export type CheckoutUrl = Brand<string, "CheckoutUrl">;

function isShopifyHost(hostname: string): boolean {
  return (
    hostname.endsWith(".myshopify.com") ||
    hostname === "shopify.com" ||
    hostname.endsWith(".shopify.com")
  );
}

/**
 * 遷移してよいチェックアウト URL かを確かめる。
 * https かつ Shopify のホスト（*.myshopify.com / shopify.com）だけを許可し、ダメなら null。
 */
export function parseCheckoutUrl(raw: string): CheckoutUrl | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username !== "" || url.password !== "") return null;
  if (!isShopifyHost(url.hostname)) return null;
  return url.toString() as CheckoutUrl;
}
```

**このファイルの役割**

「購入に進む」を押すと、Shopify が返した `checkoutUrl` に移ります（要件定義書 §4.2 S-05）。要件定義書 §6.4 の「遷移してよいのは Shopify が返した `checkoutUrl` だけ」を守るため、移る前に URL を検証し、通ったものだけを `CheckoutUrl` 型にします。実際に使うのは Step 6（`mappers/cart.ts` と `beginCheckout()`）ですが、`domain/` の純粋関数なのでここで作ってテストしておきます。

**ブロックごとの説明**

- `export type CheckoutUrl = Brand<string, "CheckoutUrl">;`：2.1 節 の `Brand` を使ったブランド型です。`parseCheckoutUrl` の中の `as` だけが作れるので、`CheckoutUrl` 型の値を持っていれば「検証を通った URL だ」と言えます。設計書 §4.9 では `string & { readonly __brand: "CheckoutUrl" }` と書かれていますが、意味は同じ「型の上だけの目印」で、ここでは ID と同じ `Brand` の仕組みにそろえています。
- `isShopifyHost`：ホスト名が Shopify のものかを確かめます。許可するのは `*.myshopify.com`・`shopify.com`・`*.shopify.com` です。`endsWith(".myshopify.com")` と、**先頭に `.` を付けて**比べているのがポイントです。`.` が無いと、`evilmyshopify.com` のような「名前の末尾が似ているだけの別のドメイン」まで通ってしまいます。
- `parseCheckoutUrl` の検証の規則（上から順に、1つでも当てはまれば `null`）：
  1. `new URL(raw)` が例外を投げる（URL として壊れている）。`new URL` は解釈できない文字列で例外を投げるので、`try/catch` で受けて `null` にします。
  2. `url.protocol !== "https:"`：`http:` も `javascript:` も拒否します。`javascript:` の URL に移ると、その文字列がスクリプトとして動いてしまうからです。
  3. `url.username` か `url.password` が空でない：`https://user:pass@...` のような、ユーザー情報付きの URL を拒否します。正規のチェックアウト URL にはユーザー情報は付かないので、付いているのは怪しい URL です。
  4. ホストが Shopify でない。
- 最後に `url.toString()` を返します。`URL` が解釈し直した文字列なので、ホスト名の大文字は小文字にそろえられます。

**つまずきやすい点**

- 文字列のまま `raw.includes("myshopify.com")` のように調べると、`https://mono-and-co.myshopify.com.evil.example/` のような URL を通してしまいます。`new URL` で分解して、`hostname`（ホスト名の部分だけ）を比べるのが安全な方法です。
- `url.toString()` は元の文字列と一字一句同じとは限りません。たとえば `https://shopify.com` は末尾に `/` が付いて `https://shopify.com/` になります。`?key=...` のようなクエリは残ります。

### 2.9 チェックアウト URL のテスト（`checkout.test.ts`）

新規作成。`src/domain/checkout.test.ts` に置きます（設計書 §8.3 の Step 2 の完了条件「`parseCheckoutUrl` のテスト」）。

#### `src/domain/checkout.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { parseCheckoutUrl } from "./checkout";

describe("parseCheckoutUrl", () => {
  it("https の *.myshopify.com は許可する（?key= もそのまま残す）", () => {
    const raw = "https://mono-and-co.myshopify.com/cart/c/abc123?key=secret";
    expect(parseCheckoutUrl(raw)).toBe(raw);
  });

  it("https の shopify.com / *.shopify.com も許可する", () => {
    expect(parseCheckoutUrl("https://shopify.com/checkout/1")).not.toBeNull();
    expect(parseCheckoutUrl("https://checkout.shopify.com/1")).not.toBeNull();
  });

  it("http は拒否する", () => {
    expect(parseCheckoutUrl("http://mono-and-co.myshopify.com/cart/c/abc")).toBeNull();
  });

  it("Shopify 以外のホストは拒否する（よく似た名前も含む）", () => {
    expect(parseCheckoutUrl("https://example.com/checkout")).toBeNull();
    expect(parseCheckoutUrl("https://evilmyshopify.com/checkout")).toBeNull();
    expect(parseCheckoutUrl("https://mono-and-co.myshopify.com.evil.example/checkout")).toBeNull();
  });

  it("javascript: や壊れた URL、ユーザー情報付きの URL は拒否する", () => {
    expect(parseCheckoutUrl("javascript:alert(1)")).toBeNull();
    expect(parseCheckoutUrl("not a url")).toBeNull();
    expect(parseCheckoutUrl("https://user:pass@mono-and-co.myshopify.com/cart")).toBeNull();
  });
});
```

**このファイルの役割**

`parseCheckoutUrl` の許可と拒否を 5 件のテストで確かめます。

**ブロックごとの説明**

- 許可：`https` の `*.myshopify.com` は、`?key=secret` も含めてそのまま返ること（`toBe(raw)`）。チェックアウト URL の `?key=` を落とすとカートにたどり着けなくなるので、残ることを確かめています。`shopify.com` と `checkout.shopify.com` も許可されること。
- `http` の拒否。
- Shopify 以外のホスト：`example.com`、`evilmyshopify.com`（`.` の無い似た名前）、`mono-and-co.myshopify.com.evil.example`（Shopify の名前を前に付けた別ドメイン）を拒否します。2.8 節 の `isShopifyHost` の書き方が、この2つの「似ている名前」を正しく弾けるかを見ています。
- `javascript:alert(1)`、URL でない文字列、ユーザー情報付きの URL を拒否します。

**つまずきやすい点**

- テストのストア名 `mono-and-co` は例です。あなたの開発ストアのドメインに合わせる必要はありません。`parseCheckoutUrl` はストア名ではなく「Shopify のホストかどうか」だけを見ているからです。

## 3. Shopify のレスポンスの形を Zod で書く（`schemas.ts`）

### 3.1 Raw スキーマ（`schemas.ts`）

新規作成。`src/services/shopify/schemas.ts` に置きます。Storefront API の商品系のレスポンスの「形」を Zod で書き、そこから Raw 型を作るファイルです（設計書 §5.3、§8.3 の Step 2）。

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

export type RawMoney = z.infer<typeof rawMoneySchema>;
export type RawImage = z.infer<typeof rawImageSchema>;
export type RawProductCard = z.infer<typeof rawProductCardSchema>;
export type RawVariant = z.infer<typeof rawVariantSchema>;
export type RawProduct = z.infer<typeof rawProductSchema>;
export type ProductsData = z.infer<typeof productsDataSchema>;
export type ProductByHandleData = z.infer<typeof productByHandleDataSchema>;
export type CollectionProductsData = z.infer<typeof collectionProductsDataSchema>;
```

**このファイルの役割**

Step 1 で環境変数の検証に使った Zod を、ここでは API のレスポンスの検証に使います。TypeScript の型は**実行時には消えます**。`fetch` の結果に `as RawProduct` と型を付けても、それは「そうだと信じる」と書いただけで、実際の JSON が違う形でもコンパイラは気づけません。Shopify のレスポンスは外から来るデータで、API バージョンの違いや想定外の `null` で形が変わることがあります。だから実行時に Zod で形を確かめ、合わなければ「黙って通さず止める」（設計書 §2.3 の理由 1、§5.4 の ⑥）ようにします。

Step 1 の `client.ts` の `graphqlFetch` は、`schema` に渡したスキーマでレスポンスの `data` を検証します。Step 3 では、このファイルの `productsDataSchema` などをそこに渡します。

**ブロックごとの説明**

- ファイルの先頭のコメント：ここで作る Raw 型は「Shopify の形そのもの」で、UI には渡さず mappers でドメイン型に直す、という約束です（設計書 §2.1 の R2「components の props は domain の型だけ」）。
- 共通（`rawMoneySchema`・`rawImageSchema`・`rawSelectedOptionSchema`）
  - `rawMoneySchema`：`amount` は `z.string()` です。Shopify の MoneyV2 は金額を `"3800.0"` のような文字列で返すので、形の検証では文字列として受け、数値への変換と「整数か」の確認は mapper（5.2 節）に任せます。`currencyCode` も、ここでは `"JPY"` に絞らず `z.string()` で受けます。「JPY 以外は扱わない」は形ではなく意味の話なので、mapper が `MappingError` にします。
  - `rawImageSchema`：`url` は `z.url()` で URL の形を確かめます（Zod 4 では、文字列の形式のチェックは `z.url()` のようにトップレベルの関数で書きます）。`altText` は `.nullable()`（`null` も受け入れる）です。管理画面で未入力なら `null` が返るからです。
  - `rawSelectedOptionSchema` は `rawVariantSchema` の中でだけ使うので `export` していません。
- 商品（`rawProductCardSchema`・`rawVariantSchema`・`rawProductSchema`）
  - 設計書 §5.3 の fragment（`ProductCardFields`・`VariantFields`）と、商品詳細のクエリ `ProductByHandle` の項目に1対1で対応させています。GraphQL のクエリそのものは Step 3 で書きます。
  - `featuredImage` と `image` は `.nullable()`。画像が1枚も無い商品や、バリエーション画像の無いバリエーションがあるからです。
  - `images`・`variants` は `{ nodes: [...] }` の形です。Shopify の一覧（connection）は `nodes` で中身を取り出せるので、`edges { node }` より1段浅くなります。
  - `options` の値は `optionValues: [{ name }]` の形で返ります。これを `["ホワイト", "ブラック"]` のような文字列の配列に直すのは mapper の仕事です。
- オペレーションごとの data（`productsDataSchema`・`productByHandleDataSchema`・`collectionProductsDataSchema`）
  - GraphQL のレスポンス本文は `{ "data": { … } }` の形で、外枠（`data` と `errors`）は Step 1 の `client.ts` が検証します。ここで書くのは `data` の中身です。
  - `product` と `collection` は `.nullable()` です。存在しない handle を問い合わせると、Shopify はエラーではなく `null` を返します。`null` は「見つからない」という正常な答えなので、ページで 404 にします（設計書 §5.4「存在しない handle」）。
- 最後の `export type … = z.infer<typeof …>`：`z.infer` は、スキーマから TypeScript の型を取り出す仕組みです。型を手で別に書くと、スキーマを直したのに型を直し忘れる、といった食い違いが起きます。スキーマを1か所の正にして型をそこから作れば、検証の内容と型が必ず一致します。

**つまずきやすい点**

- Zod の `z.object` は、スキーマに書いていない項目を**取り除いて**返します（エラーにはなりません）。Shopify が項目を増やしても壊れない一方で、スキーマに書き忘れた項目は mapper に届きません。「fixture には値があるのに mapper で `undefined` になる」ときは、まずスキーマにその項目があるかを確かめてください。
- `.nullable()` と `.optional()` は別物です。`.nullable()` は「項目はあるが値が `null`」、`.optional()` は「項目そのものが無い」を許します。GraphQL はクエリで頼んだ項目を必ず返す（値が無ければ `null`）ので、ここでは `.nullable()` を使います。

## 4. テスト用の fixture を用意する（`src/test/fixtures/shopify/`）

fixture は、Storefront API のレスポンス本文そのもの（`{ "data": … }` の形）の JSON です。要件定義書 §7.3 の商品ラインナップ（Tシャツ・トートバッグ・キャップなど8点）に合わせた値で書いてあります。設計書 §3.1 では「開発ストアの実レスポンスから作った fixture」としているので、あなたの開発ストアの実レスポンスに置き換えてもかまいません。ただし、その場合は各ファイルの説明にある「テストが頼っている値」を残してください（テストは商品名や在庫の組み合わせを具体的に確かめています）。

JSON はコメントを書けないので、どの値が大事かはここで説明します。

### 4.1 Tシャツ（`product-tshirt.json`）

新規作成。`src/test/fixtures/shopify/product-tshirt.json` に置きます。商品詳細のクエリ `ProductByHandle` のレスポンスで、カラー2×サイズ3の基本形の商品です。

#### `src/test/fixtures/shopify/product-tshirt.json`

```json
{
  "data": {
    "product": {
      "id": "gid://shopify/Product/9001000000001",
      "handle": "organic-cotton-tee",
      "title": "オーガニックコットン Tシャツ",
      "descriptionHtml": "<p>肌ざわりのやわらかい<strong>オーガニックコットン</strong>を使った、ユニセックスの定番Tシャツです。</p>\n<h3>素材とお手入れ</h3>\n<ul>\n<li>綿100%（オーガニックコットン）</li>\n<li>洗濯機で洗えます</li>\n</ul>",
      "availableForSale": true,
      "featuredImage": {
        "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
        "altText": "オーガニックコットン Tシャツ ホワイト"
      },
      "priceRange": {
        "minVariantPrice": { "amount": "3800.0", "currencyCode": "JPY" }
      },
      "images": {
        "nodes": [
          {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
            "altText": "オーガニックコットン Tシャツ ホワイト"
          },
          {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-black.jpg?v=1734567890",
            "altText": null
          }
        ]
      },
      "options": [
        {
          "name": "カラー",
          "optionValues": [{ "name": "ホワイト" }, { "name": "ブラック" }]
        },
        {
          "name": "サイズ",
          "optionValues": [{ "name": "S" }, { "name": "M" }, { "name": "L" }]
        }
      ],
      "variants": {
        "nodes": [
          {
            "id": "gid://shopify/ProductVariant/9101000000001",
            "title": "ホワイト / S",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ホワイト" },
              { "name": "サイズ", "value": "S" }
            ],
            "price": { "amount": "3800.0", "currencyCode": "JPY" },
            "image": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
              "altText": null
            }
          },
          {
            "id": "gid://shopify/ProductVariant/9101000000002",
            "title": "ホワイト / M",
            "availableForSale": false,
            "selectedOptions": [
              { "name": "カラー", "value": "ホワイト" },
              { "name": "サイズ", "value": "M" }
            ],
            "price": { "amount": "3800.0", "currencyCode": "JPY" },
            "image": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
              "altText": null
            }
          },
          {
            "id": "gid://shopify/ProductVariant/9101000000003",
            "title": "ホワイト / L",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ホワイト" },
              { "name": "サイズ", "value": "L" }
            ],
            "price": { "amount": "3800.0", "currencyCode": "JPY" },
            "image": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
              "altText": null
            }
          },
          {
            "id": "gid://shopify/ProductVariant/9101000000004",
            "title": "ブラック / S",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ブラック" },
              { "name": "サイズ", "value": "S" }
            ],
            "price": { "amount": "3800.0", "currencyCode": "JPY" },
            "image": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-black.jpg?v=1734567890",
              "altText": "オーガニックコットン Tシャツ ブラック"
            }
          },
          {
            "id": "gid://shopify/ProductVariant/9101000000005",
            "title": "ブラック / M",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ブラック" },
              { "name": "サイズ", "value": "M" }
            ],
            "price": { "amount": "3800.0", "currencyCode": "JPY" },
            "image": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-black.jpg?v=1734567890",
              "altText": "オーガニックコットン Tシャツ ブラック"
            }
          },
          {
            "id": "gid://shopify/ProductVariant/9101000000006",
            "title": "ブラック / L",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ブラック" },
              { "name": "サイズ", "value": "L" }
            ],
            "price": { "amount": "3800.0", "currencyCode": "JPY" },
            "image": {
              "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-black.jpg?v=1734567890",
              "altText": "オーガニックコットン Tシャツ ブラック"
            }
          }
        ]
      }
    }
  }
}
```

**このファイルの役割**

いちばん標準的な「カラー × サイズ」の商品で、`mapProduct` のテストの大部分（5.8 節）がこの fixture を使います。

**大事な値（どのテストのためか）**

- `priceRange.minVariantPrice.amount` と各バリエーションの `price.amount` が `"3800.0"`：文字列の金額が整数の `3800` になるかのテスト。
- `options`：「カラー」（ホワイト・ブラック）と「サイズ」（S・M・L）。`optionValues` から名前の配列への変換と、順番が保たれるかのテスト。
- **ホワイト / M だけ `availableForSale: false`**：要件定義書 §7.3 の「M×ホワイトを在庫0に」と同じ組み合わせです。`availableForSale: false` が変換で失われないか、売れるバリエーションが 5 つになるかのテスト。全部が売れないわけではないので `isSoldOut` が `false` になるかのテストにも使います。
- `images.nodes` の2枚目の `altText` が `null`：商品画像の2枚目以降の代わりの文言（`（画像2）`）のテスト。
- ホワイトのバリエーションの `image.altText` が `null`、ブラックは文字が入っている：バリエーション画像の alt が `null` なら「商品名 ＋ バリエーション名」で補い、入っていればそのまま使うかのテスト。
- `descriptionHtml`：`<p>`・`<strong>`・`<h3>`・`<ul>`/`<li>` を含みます。許可したタグが無害化のあとも残るかのテスト。
- 全部の `id` が `gid://shopify/Product/...`・`gid://shopify/ProductVariant/...` の形：テストの中でこの ID をわざと壊して、`MappingError` になるかを確かめます。

**つまずきやすい点**

- 実ストアのレスポンスに置き換えるときに、在庫0の組み合わせが変わると「ホワイト / M」を探すテストが落ちます。テストが落ちたら、まず fixture の値とテストの期待値のどちらが変わったのかを確かめてください。

### 4.2 トートバッグ（`product-tote.json`）

新規作成。`src/test/fixtures/shopify/product-tote.json` に置きます。オプションが「カラー」だけの商品です。

#### `src/test/fixtures/shopify/product-tote.json`

```json
{
  "data": {
    "product": {
      "id": "gid://shopify/Product/9001000000006",
      "handle": "canvas-tote-bag",
      "title": "キャンバス トートバッグ",
      "descriptionHtml": "<p>厚手のキャンバス地で、A4 サイズがすっぽり入るトートバッグです。</p>",
      "availableForSale": true,
      "featuredImage": {
        "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tote-natural.jpg?v=1734567890",
        "altText": null
      },
      "priceRange": {
        "minVariantPrice": { "amount": "3200.0", "currencyCode": "JPY" }
      },
      "images": {
        "nodes": [
          {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tote-natural.jpg?v=1734567890",
            "altText": null
          }
        ]
      },
      "options": [
        {
          "name": "カラー",
          "optionValues": [{ "name": "ナチュラル" }, { "name": "ブラック" }]
        }
      ],
      "variants": {
        "nodes": [
          {
            "id": "gid://shopify/ProductVariant/9106000000001",
            "title": "ナチュラル",
            "availableForSale": true,
            "selectedOptions": [{ "name": "カラー", "value": "ナチュラル" }],
            "price": { "amount": "3200.0", "currencyCode": "JPY" },
            "image": null
          },
          {
            "id": "gid://shopify/ProductVariant/9106000000002",
            "title": "ブラック",
            "availableForSale": true,
            "selectedOptions": [{ "name": "カラー", "value": "ブラック" }],
            "price": { "amount": "3200.0", "currencyCode": "JPY" },
            "image": null
          }
        ]
      }
    }
  }
}
```

**このファイルの役割**

要件定義書 S-03 の「商品によってオプションが1つ（カラーだけ）しかない場合」を表す fixture です。

**大事な値（どのテストのためか）**

- `options` が「カラー」の1つだけ：`options` の長さが 1 のまま変換されるかのテスト。
- 全バリエーションの `image` が `null`：バリエーション画像が無いときに `null` のまま（勝手に何かで埋めない）になるかのテスト。
- `images.nodes[0].altText` が `null`：1枚目の画像の alt が商品名（`キャンバス トートバッグ`）になるかのテスト。
- バリエーションの `title` が `"ナチュラル"` のように「/」を含まない：オプションが1つの商品では、バリエーション名も1語になります。

**つまずきやすい点**

- `"image": null` は「項目が無い」のではなく「項目はあって値が `null`」です。JSON からこの行を消すと、`rawVariantSchema` の `image` は `.nullable()`（`null` は許す）であって `.optional()`（項目が無いのを許す）ではないので、Zod の検証で失敗します。GraphQL は頼んだ項目を必ず返すので、fixture もその形に合わせます。

### 4.3 キャップ（`product-cap.json`）

新規作成。`src/test/fixtures/shopify/product-cap.json` に置きます。サイズが「ONE SIZE」だけの商品です。

#### `src/test/fixtures/shopify/product-cap.json`

```json
{
  "data": {
    "product": {
      "id": "gid://shopify/Product/9001000000008",
      "handle": "cotton-cap",
      "title": "コットン キャップ",
      "descriptionHtml": "<p>サイズ調整ができる、コットンツイルのキャップです。</p>",
      "availableForSale": true,
      "featuredImage": {
        "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/cap-beige.jpg?v=1734567890",
        "altText": "コットン キャップ ベージュ"
      },
      "priceRange": {
        "minVariantPrice": { "amount": "3500.0", "currencyCode": "JPY" }
      },
      "images": { "nodes": [] },
      "options": [
        {
          "name": "カラー",
          "optionValues": [{ "name": "ベージュ" }, { "name": "ブラック" }]
        },
        {
          "name": "サイズ",
          "optionValues": [{ "name": "ONE SIZE" }]
        }
      ],
      "variants": {
        "nodes": [
          {
            "id": "gid://shopify/ProductVariant/9108000000001",
            "title": "ベージュ / ONE SIZE",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ベージュ" },
              { "name": "サイズ", "value": "ONE SIZE" }
            ],
            "price": { "amount": "3500.0", "currencyCode": "JPY" },
            "image": null
          },
          {
            "id": "gid://shopify/ProductVariant/9108000000002",
            "title": "ブラック / ONE SIZE",
            "availableForSale": true,
            "selectedOptions": [
              { "name": "カラー", "value": "ブラック" },
              { "name": "サイズ", "value": "ONE SIZE" }
            ],
            "price": { "amount": "3500.0", "currencyCode": "JPY" },
            "image": null
          }
        ]
      }
    }
  }
}
```

**このファイルの役割**

要件定義書 S-03 の「選択肢が1つしかないオプション（サイズが ONE SIZE だけ）」と、画像が `images` に無い商品を表す fixture です。

**大事な値（どのテストのためか）**

- 「サイズ」の `optionValues` が `ONE SIZE` の1つだけ：値が1つのオプションがそのまま変換されるかのテスト。Step 5 の「最初から選んだ状態にする」の材料にもなります。
- **`images.nodes` が空の配列 `[]`**、`featuredImage` はある：`images` が空でも、`featuredImage` を1枚目の画像として使うかのテスト（5.7 節）。
- `featuredImage.altText` が `"コットン キャップ ベージュ"`：文字が入っていれば、それがそのまま alt になるかのテスト。

**つまずきやすい点**

- `"images": { "nodes": [] }` の行を `"images": null` に変えると、Zod の検証で失敗します。`rawProductSchema` の `images` は `null` を許していないからです。「画像が無い」は、Shopify では空の配列で返ってきます。

### 4.4 商品一覧（`products.json`）

新規作成。`src/test/fixtures/shopify/products.json` に置きます。一覧のクエリ `Products` のレスポンスで、8 点の一覧カード用データです。

#### `src/test/fixtures/shopify/products.json`

```json
{
  "data": {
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
        },
        {
          "id": "gid://shopify/Product/9001000000004",
          "handle": "straight-denim-pants",
          "title": "ストレート デニムパンツ",
          "availableForSale": true,
          "featuredImage": {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/denim-indigo.jpg?v=1734567890",
            "altText": null
          },
          "priceRange": {
            "minVariantPrice": {
              "amount": "9800.0",
              "currencyCode": "JPY"
            }
          }
        },
        {
          "id": "gid://shopify/Product/9001000000005",
          "handle": "wide-cargo-pants",
          "title": "ワイド カーゴパンツ",
          "availableForSale": true,
          "featuredImage": {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/cargo-beige.jpg?v=1734567890",
            "altText": null
          },
          "priceRange": {
            "minVariantPrice": {
              "amount": "8800.0",
              "currencyCode": "JPY"
            }
          }
        },
        {
          "id": "gid://shopify/Product/9001000000006",
          "handle": "canvas-tote-bag",
          "title": "キャンバス トートバッグ",
          "availableForSale": true,
          "featuredImage": {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tote-natural.jpg?v=1734567890",
            "altText": null
          },
          "priceRange": {
            "minVariantPrice": {
              "amount": "3200.0",
              "currencyCode": "JPY"
            }
          }
        },
        {
          "id": "gid://shopify/Product/9001000000007",
          "handle": "stainless-bottle",
          "title": "ステンレス ボトル",
          "availableForSale": false,
          "featuredImage": {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/bottle-silver.jpg?v=1734567890",
            "altText": null
          },
          "priceRange": {
            "minVariantPrice": {
              "amount": "2800.0",
              "currencyCode": "JPY"
            }
          }
        },
        {
          "id": "gid://shopify/Product/9001000000008",
          "handle": "cotton-cap",
          "title": "コットン キャップ",
          "availableForSale": true,
          "featuredImage": {
            "url": "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/cap-beige.jpg?v=1734567890",
            "altText": "コットン キャップ ベージュ"
          },
          "priceRange": {
            "minVariantPrice": {
              "amount": "3500.0",
              "currencyCode": "JPY"
            }
          }
        }
      ]
    }
  }
}
```

**このファイルの役割**

`mapProductSummary`（一覧カードへの変換）のテストに使います。一覧のクエリは `ProductCardFields`（設計書 §5.3）だけを取るので、`variants` や `descriptionHtml` はありません。

**大事な値（どのテストのためか）**

- `nodes` が 8 件：要件定義書 §7.3 の 8 点。全部が変換されて 8 件のカードになるかのテスト。
- 1件目の Tシャツ：変換後の形をまるごと比べるテストに使います（`handle`・`title`・`price`・`image`・`soldOut`）。
- **ステンレス ボトルだけ `availableForSale: false`**：一覧のカードで SOLD OUT（`soldOut: true`）になるかのテスト（要件定義書 S-02「全バリエーションが在庫切れの商品は、カードに SOLD OUT と表示する」）。
- ヘビーウェイト スウェットの `featuredImage.altText` が `null`：alt が商品名になるかのテスト。

**つまずきやすい点**

- 一覧の `availableForSale` は商品全体の値（1つでも売れるバリエーションがあれば `true`）です。Tシャツはホワイト / M が在庫0でも、ほかが売れるので `true` のままです。一覧で SOLD OUT になるのは、ボトルのように全バリエーションが売れない商品だけです。

### 4.5 fixture の読み込み口（`load.ts`）

新規作成。`src/test/fixtures/shopify/load.ts` に置きます。テストが fixture を受け取るための入口です。

#### `src/test/fixtures/shopify/load.ts`

```ts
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
};
```

**このファイルの役割**

4 つの JSON を import して、テストに「毎回新しいコピー」を返します。テストは JSON ファイルを直接 import せず、必ずこの `fixtures` を通します。

**ブロックごとの説明**

- `import productCap from "./product-cap.json";`：JSON をモジュールとして読み込みます。Step 1 の `tsconfig.json` で `"resolveJsonModule": true` にしてあるので、TypeScript は JSON の中身から型を推論します（たとえば `body.data.product.variants.nodes` の型が分かる）。Vitest（の土台の Vite）も JSON の import にそのまま対応しています。
- `fixtures` の各関数は `structuredClone(…)`（値を深いところまで丸ごとコピーする、ブラウザと Node.js に組み込みの関数）を返します。
  - import した JSON は、同じテストファイルの中では**1つのオブジェクトを共有**しています。テストの中で「全部のバリエーションを在庫切れにする」「通貨を USD にする」と書き換えると、そのあとのテストも書き換わった値を受け取ってしまい、テストの順番で結果が変わります。
  - 毎回コピーを返せば、どのテストがどう書き換えても、ほかのテストには影響しません。
- コメントのとおり、実ストアのレスポンスに差し替えるときは JSON を置き換えるだけで、テストのコードは変えずに済みます。

**つまずきやすい点**

- `fixtures.productTshirt` は関数です。`fixtures.productTshirt()` と**呼び出して**使います。`()` を付け忘れると、関数そのものを渡すことになり、型エラーになります。
- コピーの方法を `{ ...productTshirt }`（スプレッド構文）にすると、1段目しかコピーされません。`data.product.variants` のような深い所は元と共有のままなので、書き換えが漏れます。深い所までコピーするために `structuredClone` を使っています。

## 5. 変換層（mappers）を作る（`src/mappers/`）

mappers は「Zod で形を確かめた Raw 型を受け取り、意味を確かめてドメイン型を返す」純粋関数の置き場です。設計書 §2.3 に、この層を挟む理由が5つ書かれています。

1. 外部の不確実性を1か所に閉じ込める（文字列の金額、`null` の画像や説明、API バージョンで変わる項目名）。失敗したら黙って通さず止める。
2. UI の言葉が安定する（`edges`・`node`・`gid://shopify/...`・`priceRange.minVariantPrice` が画面のコードから消える）。
3. ビジネスルールの置き場所になる（金額の整数化、SOLD OUT の判定、説明の無害化、チェックアウト URL の検証）。
4. テストが速く安定する（fixture を入れて、ネットワークなしで確かめられる）。
5. 変更の影響が閉じる（API の更新があっても、直すのは `services/` と `mappers/` だけ）。

設計書 §2.1 の R4 のとおり、mappers は `services/shopify/schemas.ts` の型と `domain/` だけに依存し、`fetch` も環境変数も持ちません。

### 5.1 変換の失敗（`mapping-error.ts`）

新規作成。`src/mappers/mapping-error.ts` に置きます。mapper が「意味が想定と違う」と判断したときに投げる例外と、ID の形の簡単な確認です。

#### `src/mappers/mapping-error.ts`

```ts
/**
 * Zod の形チェックは通ったが、意味が想定と違う（JPY 以外・円が小数・ID の種類違い など）。
 * server/app-error.ts で INVALID_RESPONSE として扱う。
 */
export class MappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MappingError";
  }
}

/** Shopify の GID（gid://shopify/{type}/...）であることを軽く確かめる */
export function expectGid(raw: string, type: string): string {
  if (!raw.startsWith(`gid://shopify/${type}/`)) {
    throw new MappingError(`${type} の ID の形式が想定と違います`);
  }
  return raw;
}
```

**このファイルの役割**

Zod は「形」（文字列か、配列か、`null` か）を確かめます。けれども「`currencyCode` が文字列である」ことと「`currencyCode` が JPY である」ことは別の話です。形は正しいが意味が想定と違う、というときに投げるのが `MappingError` です。Step 3 で作る `server/app-error.ts` が、これを `INVALID_RESPONSE`（Shopify の想定外の応答）として扱います（設計書 §4.3「`MappingError`（→ `invalid-response`）」）。

**ブロックごとの説明**

- `class MappingError extends Error`：`Error` を継承した独自の例外です。`this.name = "MappingError"` を設定しているのは、ログに出たときに普通の `Error` と見分けられるようにするためです。テストでは `toThrow(MappingError)` で「この種類の例外か」を確かめられます。
- `expectGid(raw, type)`：ID が `gid://shopify/{type}/` で始まるかを確かめ、違えば `MappingError` を投げます。設計書 §4.2 の「mapper 内で `gid://` の接頭辞を軽く確認する程度。厳密な正規表現は書かない」のとおり、接頭辞だけを見ます。目的は、商品 ID の場所にバリエーション ID が来るような**種類の取り違え**を、ブランド型を付ける前に止めることです。

**つまずきやすい点**

- エラーメッセージに ID の値そのものを入れていません（`${type} の ID の形式が想定と違います`）。メッセージはサーバーのログに出るので、外から来た値をそのまま入れないようにしています。画面には、Step 3 の対応表で決めた日本語の文言だけが出ます。

### 5.2 金額の変換（`money.ts`）

新規作成。`src/mappers/money.ts` に置きます。Shopify の MoneyV2 をドメインの `Money` に変換します。

#### `src/mappers/money.ts`

```ts
import type { Money } from "@/domain/money";
import type { RawMoney } from "@/services/shopify/schemas";
import { MappingError } from "./mapping-error";

/** { amount: "3800.0", currencyCode: "JPY" } → { amount: 3800, currency: "JPY" } */
export function toMoney(raw: RawMoney): Money {
  if (raw.currencyCode !== "JPY") {
    throw new MappingError(`想定外の通貨です: ${raw.currencyCode}`);
  }
  const amount = Number(raw.amount);
  if (!Number.isInteger(amount)) {
    throw new MappingError(`円の金額が整数ではありません: ${raw.amount}`);
  }
  return { amount, currency: "JPY" };
}
```

**このファイルの役割**

`{ amount: "3800.0", currencyCode: "JPY" }` を `{ amount: 3800, currency: "JPY" }` にします。アプリの中で金額が文字列のまま使われることは、この関数を通った時点で無くなります。

**ブロックごとの説明**

- `import type { Money } from "@/domain/money";` と `import type { RawMoney } from "@/services/shopify/schemas";`：入力は Raw 型、出力はドメイン型。mapper の依存はこの2つ（と同じフォルダの `mapping-error`）だけです（R4）。
- `raw.currencyCode !== "JPY"` なら `MappingError`：多通貨はやらない（要件定義書 §5 #3）ので、ドル建ての `"38.0"` を黙って 38 円として表示するような事故を起こさず、止めます（設計書 §4.3「静かに通さず止める」）。
- `Number(raw.amount)`：`"3800.0"` を数値 `3800` にします。
- `Number.isInteger(amount)` でなければ `MappingError`：円の最小単位は1円なので、`3800.5` のような小数は想定外です。`"abc"` のように数値にならない文字列は `Number` が `NaN` を返し、`Number.isInteger(NaN)` は `false` なので、ここで一緒に止まります。
- 最後に `{ amount, currency: "JPY" }` を返します。`currency` に `raw.currencyCode` ではなく `"JPY"` と書いているのは、`raw.currencyCode` の型が `string` なので、そのままでは `CurrencyCode`（`"JPY"` だけ）の項目に入れられないからです。直前の `if` で JPY だと確かめてあるので、`"JPY"` と書くのが正しく、`as` もいりません。

**つまずきやすい点**

- `parseInt("3800.5")` を使うと `3800` になり、小数を黙って切り捨ててしまいます。ここでは小数を「想定外」として検出したいので、文字列全体を数値にする `Number` を使っています。

### 5.3 金額の変換のテスト（`money.test.ts`）

新規作成。`src/mappers/money.test.ts` に置きます。

#### `src/mappers/money.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { MappingError } from "./mapping-error";
import { toMoney } from "./money";

describe("toMoney", () => {
  it('文字列の "3800.0" を整数の 3800 にする', () => {
    expect(toMoney({ amount: "3800.0", currencyCode: "JPY" })).toEqual({
      amount: 3800,
      currency: "JPY",
    });
  });

  it("JPY 以外は MappingError（多通貨はやらないので黙って通さない）", () => {
    expect(() => toMoney({ amount: "38.0", currencyCode: "USD" })).toThrow(MappingError);
  });

  it("円が小数・数値でない場合は MappingError", () => {
    expect(() => toMoney({ amount: "3800.5", currencyCode: "JPY" })).toThrow(MappingError);
    expect(() => toMoney({ amount: "abc", currencyCode: "JPY" })).toThrow(MappingError);
  });
});
```

**このファイルの役割**

`toMoney` を 3 件のテストで確かめます。

**ブロックごとの説明**

- `"3800.0"` が `{ amount: 3800, currency: "JPY" }` になること（設計書 §8.3 の完了条件「金額 `"3800.0"` → `3800`」）。
- `USD` は `MappingError`（完了条件「通貨 JPY 以外で例外」）。
- `"3800.5"`（小数）と `"abc"`（数値でない）は `MappingError`。

**つまずきやすい点**

- 例外を確かめるときは、`expect(() => toMoney(…))` と**関数で包んで**渡します。`expect(toMoney(…)).toThrow()` と書くと、`expect` に渡す前に `toMoney` が実行されて例外が飛び、テストそのものが失敗します。

### 5.4 画像の変換（`image.ts`）

新規作成。`src/mappers/image.ts` に置きます。Shopify の Image を `ProductImage` に変換し、alt を空にしないようにします。

#### `src/mappers/image.ts`

```ts
import type { ProductImage } from "@/domain/product";
import type { RawImage } from "@/services/shopify/schemas";

/** altText が null・空なら fallbackAlt（商品名など）を使い、alt を空にしない */
export function mapImage(raw: RawImage, fallbackAlt: string): ProductImage {
  const alt = raw.altText?.trim();
  return { url: raw.url, alt: alt ? alt : fallbackAlt };
}

export function mapOptionalImage(raw: RawImage | null, fallbackAlt: string): ProductImage | null {
  return raw === null ? null : mapImage(raw, fallbackAlt);
}
```

**このファイルの役割**

2.4 節の `ProductImage.alt` は「空にしない」約束でした。その約束を守るのがこの関数です。`altText` が `null` や空のときは、呼び出し側が渡した代わりの文言（`fallbackAlt`：商品名など）を使います。

**ブロックごとの説明**

- `mapImage(raw, fallbackAlt)`
  - `raw.altText?.trim()`：`?.`（オプショナルチェーン：左が `null` か `undefined` なら、そこで止めて `undefined` を返す）で、`null` のときも安全に `trim()` を呼べます。前後の空白を取るのは、空白だけの alt（`" "`）も「空」として扱うためです。
  - `alt ? alt : fallbackAlt`：`alt` が `undefined` でも空文字 `""` でも、偽として扱われて `fallbackAlt` になります。
- `mapOptionalImage(raw, fallbackAlt)`：画像そのものが `null`（`featuredImage` やバリエーションの `image`）のときは `null` を返し、あれば `mapImage` に任せます。「画像が無い」ことを勝手に何かで埋めず、表示の側（Step 4）に任せます。

**つまずきやすい点**

- 代わりの文言を決めるのは呼び出し側（5.7 節 の `mapProduct` など）です。この関数は「商品名」を知りません。何を代わりにするかは場所によって違う（1枚目は商品名、2枚目以降は「（画像2）」付き、バリエーションは「商品名 ＋ バリエーション名」）ので、引数で受け取る形にしています。

### 5.5 商品説明の無害化（`sanitize.ts`）

新規作成。`src/mappers/sanitize.ts` に置きます。商品説明の HTML を、許可したタグと属性だけに絞ります（設計書 §6.5）。

#### `src/mappers/sanitize.ts`

```ts
import sanitizeHtml from "sanitize-html";
import type { SafeHtml } from "@/domain/ids";

/** 商品説明で許可するタグ（Shopify のエディタでよく使う見出し・箇条書き・リンク・太字） */
const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "ul",
  "ol",
  "li",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "a",
];

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: { a: ["href", "title", "target", "rel"] },
  // href に使えるスキームは https だけ（http:・javascript:・data: は落とす）
  allowedSchemes: ["https"],
  allowedSchemesAppliedToAttributes: ["href"],
  allowProtocolRelative: false,
  transformTags: {
    // a は https の href だけ残し、rel="noopener noreferrer" を必ず付ける（相対 URL も落とす）
    a: (tagName, attribs) => {
      const href = attribs.href?.trim();
      const next: sanitizeHtml.Attributes = { rel: "noopener noreferrer" };
      if (href !== undefined && /^https:\/\//i.test(href)) next.href = href;
      if (attribs.title !== undefined) next.title = attribs.title;
      if (attribs.target === "_blank") next.target = "_blank";
      return { tagName, attribs: next };
    },
  },
};

/**
 * Shopify の descriptionHtml を、許可したタグ・属性だけに絞って無害化する。
 * SafeHtml を作れるのはこの関数だけ（ProductDescription はこれしか受け取らない）。
 */
export function sanitizeDescription(rawHtml: string): SafeHtml {
  return sanitizeHtml(rawHtml, SANITIZE_OPTIONS) as SafeHtml;
}
```

**このファイルの役割**

商品説明は Shopify のリッチテキスト（HTML）で、それを画面に出すには、React の通常の表示（文字をエスケープする）ではなく、HTML として埋め込む必要があります。もし説明に `<script>` や `onclick="…"` が入っていたら、そのまま埋め込むとブラウザで動いてしまいます（XSS：他人のスクリプトをページの中で動かされる攻撃）。要件定義書 §6.4 のとおり、許可するタグを絞ってから表示します。

無害化した結果は `SafeHtml` 型で返します。Step 4 で作る `ProductDescription` は `SafeHtml` しか受け取らず、`dangerouslySetInnerHTML`（React で HTML を文字列のまま埋め込む属性）を使うのはその1か所だけにします。つまり「無害化していない HTML を描画する」状態を、型で作れなくしています（設計書 §4.1）。

**ブロックごとの説明**

- `ALLOWED_TAGS`：段落・改行・太字・強調・箇条書き・見出し（h2〜h4）・引用・リンク。Shopify のエディタでよく使うものだけです（設計書 §6.5）。`img`・`iframe`・`script`・`style` などは入っていないので落ちます。
- `SANITIZE_OPTIONS`（`sanitize-html` の設定）
  - `allowedTags`：上の許可リスト。
  - `allowedAttributes: { a: ["href", "title", "target", "rel"] }`：属性は `a` の4つだけ。ほかのタグの属性（`style`・`class`・`onclick` など）は全部落ちます。
  - `allowedSchemes: ["https"]` と `allowedSchemesAppliedToAttributes: ["href"]`：`href` に使えるスキーム（`https:` や `javascript:` のような、URL の先頭の種類）を `https` だけにします。
  - `allowProtocolRelative: false`：`//evil.example/` のような、スキームを省いた URL も許しません。
  - `transformTags.a`：`a` タグを作り直す関数です。
    - 新しい属性のオブジェクト `next` を `{ rel: "noopener noreferrer" }` から始めます。元の `rel` は使わず、必ずこの値にします。`noopener` はリンク先のページから元のページ（`window.opener`）を操作させないため、`noreferrer` はリンク先に元のページの URL を送らないためです。
    - `href` は、`/^https:\/\//i`（`https://` で始まる。大文字小文字は問わない）に合うときだけ残します。
    - `title` はあれば残し、`target` は `_blank` のときだけ残します。
- `sanitizeDescription(rawHtml)`：設定を使って無害化し、`as SafeHtml` で目印を付けて返します。`SafeHtml` を作る `as` は、このプロジェクトでここだけです。

**なぜ `allowedSchemes` だけでなく `transformTags` も使うのか**

`sanitize-html` のスキームのチェックは、`https:` や `javascript:` のように**スキームが書いてある** URL にだけ働きます。`/admin` のような相対パス（スキームが無い URL）は、`allowedSchemes: ["https"]` にしても通ってしまいます。相対パスのリンクは、このアプリの中の別のページを指してしまうので、商品説明からは出したくありません。そこで `transformTags` で「`https://` で始まるものだけ残す」と、もう一段しぼっています。

また、`transformTags` が作り直した属性も、そのあと `allowedAttributes` の許可リストで絞られます。`rel` を `allowedAttributes` に入れてあるのは、`transformTags` で付けた `rel` が落とされないようにするためです。

**設計書からの変更点**

設計書 §6.5 には「`a[href]` は `http:` / `https:` のみ許可」と書かれていますが、ここでは **`https` だけ**を許可し、`http:` のリンクは `href` を落とします。要件定義書 §6.4 のセキュリティの方針と、依頼者の確認に合わせたためです。`http:` のリンクは通信が暗号化されず、途中で中身を書き換えられるおそれがあるので、商品説明から外へ出るリンクも `https` にそろえます。`rel="noopener noreferrer"` を付ける点は設計書のとおりです。

**つまずきやすい点**

- `<script>` は、タグだけでなく**中身ごと**消えます（`<p>OK</p><script>alert(1)</script>` → `<p>OK</p>`）。`sanitize-html` は `script` や `style` の中身を「文字として残すと危ないもの」として捨てるからです。一方、`<span>` のような許可していないだけのタグは、タグが消えて中の文字は残ります。
- 出力の属性の順番は `rel` が先になります（`<a rel="noopener noreferrer" href="…">`）。`transformTags` で `next` を `rel` から作っているからです。テスト（5.6 節）はこの順番で比べているので、`next` の作り方を変えるとテストも直す必要があります。

### 5.6 無害化のテスト（`sanitize.test.ts`）

新規作成。`src/mappers/sanitize.test.ts` に置きます（設計書 §8.3 の Step 2「`sanitizeDescription` の関数とテストだけ」）。

#### `src/mappers/sanitize.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { sanitizeDescription } from "./sanitize";

describe("sanitizeDescription", () => {
  it("許可したタグ（段落・太字・見出し・箇条書き）は残す", () => {
    const html = "<h3>素材</h3><p><strong>綿</strong>100%</p><ul><li>洗える</li></ul>";
    expect(sanitizeDescription(html)).toBe(html);
  });

  it("script タグは中身ごと消す", () => {
    expect(sanitizeDescription("<p>OK</p><script>alert(1)</script>")).toBe("<p>OK</p>");
  });

  it("onclick や style などの属性は消す", () => {
    expect(sanitizeDescription('<p onclick="alert(1)" style="color:red">文</p>')).toBe("<p>文</p>");
  });

  it("img や iframe など許可していないタグは消す", () => {
    expect(sanitizeDescription('<p>文</p><img src="x" onerror="alert(1)"><iframe></iframe>')).toBe(
      "<p>文</p>",
    );
  });

  it('https のリンクは残し、rel="noopener noreferrer" を付ける', () => {
    expect(sanitizeDescription('<a href="https://example.com" target="_blank">見る</a>')).toBe(
      '<a rel="noopener noreferrer" href="https://example.com" target="_blank">見る</a>',
    );
  });

  it("http・javascript:・相対パスのリンクは href を落とす", () => {
    expect(sanitizeDescription('<a href="http://example.com">x</a>')).toBe(
      '<a rel="noopener noreferrer">x</a>',
    );
    expect(sanitizeDescription('<a href="javascript:alert(1)">x</a>')).toBe(
      '<a rel="noopener noreferrer">x</a>',
    );
    expect(sanitizeDescription('<a href="/admin">x</a>')).toBe(
      '<a rel="noopener noreferrer">x</a>',
    );
  });
});
```

**このファイルの役割**

`sanitizeDescription` を 6 件のテストで確かめます。何を残し、何を落とすかの仕様書の役割も持っています。

**ブロックごとの説明**

- 許可したタグ（`h3`・`p`・`strong`・`ul`・`li`）は、入力と一字一句同じまま残ること。
- `script` は中身ごと消えること。
- `onclick` や `style` の属性は消え、タグ（`p`）と文字は残ること。
- `img`（`onerror` 付き）や `iframe` は消えること。`<img onerror="…">` は、画像の読み込みに失敗したときにスクリプトを動かす典型的な攻撃の形です。
- `https` のリンクは残り、`rel="noopener noreferrer"` が付き、`target="_blank"` も残ること。
- `http`・`javascript:`・相対パス（`/admin`）のリンクは `href` だけが落ち、`rel` は付いたまま、リンクの文字も残ること。`http` が落ちることが、5.5 節 の「設計書からの変更点」の確認です。

**つまずきやすい点**

- `href` を落とした `<a>` はリンクとして働かない（押しても移動しない）だけで、タグと文字は残ります。説明文の文章が途中で消えることはありません。

### 5.7 商品の変換（`product.ts`）

新規作成。`src/mappers/product.ts` に置きます。商品詳細の Raw 型を `Product` に、一覧カードの Raw 型を `ProductSummary` に変換します。

#### `src/mappers/product.ts`

```ts
import { asProductId, asVariantId } from "@/domain/ids";
import type { Product, ProductSummary, ProductVariant } from "@/domain/product";
import type { RawProduct, RawProductCard, RawVariant } from "@/services/shopify/schemas";
import { mapImage, mapOptionalImage } from "./image";
import { expectGid } from "./mapping-error";
import { toMoney } from "./money";
import { sanitizeDescription } from "./sanitize";

/** 商品詳細（query ProductByHandle の product）→ Product */
export function mapProduct(raw: RawProduct): Product {
  const title = raw.title;

  // images が空でも featuredImage があればそれを1枚目にする
  const rawImages =
    raw.images.nodes.length > 0 ? raw.images.nodes : raw.featuredImage ? [raw.featuredImage] : [];

  return {
    id: asProductId(expectGid(raw.id, "Product")),
    handle: raw.handle,
    title,
    descriptionHtml: sanitizeDescription(raw.descriptionHtml),
    price: toMoney(raw.priceRange.minVariantPrice),
    images: rawImages.map((image, index) =>
      mapImage(image, index === 0 ? title : `${title}（画像${index + 1}）`),
    ),
    options: raw.options.map((option) => ({
      name: option.name,
      values: option.optionValues.map((value) => value.name),
    })),
    variants: raw.variants.nodes.map((variant) => mapVariant(variant, title)),
  };
}

function mapVariant(raw: RawVariant, productTitle: string): ProductVariant {
  return {
    id: asVariantId(expectGid(raw.id, "ProductVariant")),
    title: raw.title,
    availableForSale: raw.availableForSale,
    selectedOptions: raw.selectedOptions.map(({ name, value }) => ({ name, value })),
    price: toMoney(raw.price),
    image: mapOptionalImage(raw.image, `${productTitle} ${raw.title}`),
  };
}

/** 一覧カード（fragment ProductCardFields）→ ProductSummary */
export function mapProductSummary(raw: RawProductCard): ProductSummary {
  return {
    handle: raw.handle,
    title: raw.title,
    price: toMoney(raw.priceRange.minVariantPrice),
    image: mapOptionalImage(raw.featuredImage, raw.title),
    // Product.availableForSale は「1つでも売れるバリエーションがあれば true」。その反転が SOLD OUT
    soldOut: !raw.availableForSale,
  };
}
```

**このファイルの役割**

これまでに作った部品（`toMoney`・`mapImage`・`sanitizeDescription`・`expectGid`・ブランド型を作る関数）を組み合わせて、商品1つ分を変換します。Step 3 の `server/catalog.ts` は、Shopify から受け取って Zod で検証した値を、この関数に通してから画面に渡します。

**ブロックごとの説明**

- import：`domain/` の型と作る関数、`schemas.ts` の Raw 型、同じフォルダの mapper だけです（R4）。
- `mapProduct(raw)`
  - `rawImages`：`images.nodes` が1枚以上あればそれを、空なら `featuredImage` を1枚だけの配列にし、それも無ければ空の配列にします。`images` が空でも代表画像だけは設定されている商品（キャップの fixture）でも、画像を出せるようにするためです。
  - `id: asProductId(expectGid(raw.id, "Product"))`：`gid://shopify/Product/` で始まるかを確かめてから、`ProductId` の目印を付けます。「確かめる → 目印を付ける」の順番が、2.1 節 で説明した役割分担そのものです。
  - `descriptionHtml: sanitizeDescription(raw.descriptionHtml)`：無害化して `SafeHtml` にします。ここを通さないと `Product` 型が作れません。
  - `price: toMoney(raw.priceRange.minVariantPrice)`：商品の価格は、全バリエーション同一の前提で `minVariantPrice` から作ります（設計書 §4.4）。
  - `images`：1枚目の代わりの文言は商品名、2枚目以降は `商品名（画像2）` のように番号を付けます。全部の画像の alt が同じ商品名だと、読み上げで「どれも同じ画像」に聞こえてしまうので、番号で区別しています。
  - `options`：`optionValues: [{ name }]` を `values: ["ホワイト", …]` に直します。`map` なので順番は Shopify の順番のままです。
  - `variants`：1つずつ `mapVariant` に通します。
  - `raw.availableForSale` は使いません。2.4 節 のとおり、商品の SOLD OUT は `isSoldOut` で毎回 `variants` から導くからです。
- `mapVariant(raw, productTitle)`（`export` しない内部の関数）
  - `id`：`gid://shopify/ProductVariant/` で始まるかを確かめてから `VariantId` にします。
  - `availableForSale` はそのまま写します。ここで値を変えると在庫切れの表示が狂うので、テストで「`false` を保ったまま」を確かめます。
  - `selectedOptions`：`({ name, value }) => ({ name, value })` と、必要な2つの項目だけを取り出して新しいオブジェクトにします。
  - `price: toMoney(raw.price)`：バリエーションの価格も同じ規則で変換し、JPY 以外や小数ならここでも止まります。
  - `image`：代わりの文言は `${productTitle} ${raw.title}`（例：`オーガニックコットン Tシャツ ホワイト / S`）。どの色・サイズの画像かが読み上げで分かるようにしています。
- `mapProductSummary(raw)`：一覧カード用です。`soldOut: !raw.availableForSale`。一覧のクエリにはバリエーションが無いので、Shopify の `Product.availableForSale`（1つでも売れるバリエーションがあれば `true`）を反転して入れます（設計書 §4.4）。

**つまずきやすい点**

- `mapProduct` の中で `MappingError` が投げられると、商品1つ分の変換が丸ごと失敗します。「バリエーションのうち1つだけ通貨がおかしいから、それだけ飛ばす」といった部分的な救済はしません。中途半端なデータを画面に出すより、「Shopify の応答が想定と違う」と止めてログで気づける方が安全だからです（設計書 §2.3 の理由 1「黙って通さず止める」）。
- 存在しない handle で `product` が `null` のときは、`mapProduct` を**呼びません**（引数の型 `RawProduct` は `null` を含まない）。`null` の扱い（404）は Step 3 の `server/catalog.ts` と Step 4 のページが受け持ちます（設計書 §5.4）。

### 5.8 商品の変換のテスト（`product.test.ts`）

新規作成。`src/mappers/product.test.ts` に置きます。fixture → Zod → mapper → ドメイン型の流れをまとめて確かめます。

#### `src/mappers/product.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { isSoldOut } from "@/domain/product";
import { productByHandleDataSchema, productsDataSchema } from "@/services/shopify/schemas";
import { fixtures } from "@/test/fixtures/shopify/load";
import { MappingError } from "./mapping-error";
import { mapProduct, mapProductSummary } from "./product";

/** fixture（レスポンス本文）→ Zod で検証 → product を取り出す */
function parseProduct(body: { data: unknown }) {
  const data = productByHandleDataSchema.parse(body.data);
  if (data.product === null) throw new Error("fixture に product がない");
  return data.product;
}

describe("mapProduct（Tシャツ：カラー2×サイズ3、ホワイト/Mだけ在庫0）", () => {
  const product = mapProduct(parseProduct(fixtures.productTshirt()));

  it('金額の文字列 "3800.0" を円の整数 3800 にする', () => {
    expect(product.price).toEqual({ amount: 3800, currency: "JPY" });
    expect(product.variants[0]?.price.amount).toBe(3800);
  });

  it("オプションは optionValues から名前の配列にする（順番も保つ）", () => {
    expect(product.options).toEqual([
      { name: "カラー", values: ["ホワイト", "ブラック"] },
      { name: "サイズ", values: ["S", "M", "L"] },
    ]);
  });

  it("availableForSale: false を保ったまま変換する", () => {
    const whiteM = product.variants.find((variant) => variant.title === "ホワイト / M");
    expect(whiteM?.availableForSale).toBe(false);
    expect(product.variants.filter((variant) => variant.availableForSale)).toHaveLength(5);
  });

  it("altText が null の画像は、商品名などで alt を補う", () => {
    expect(product.images[1]?.alt).toBe("オーガニックコットン Tシャツ（画像2）");
    expect(product.variants[0]?.image?.alt).toBe("オーガニックコットン Tシャツ ホワイト / S");
    expect(product.variants[3]?.image?.alt).toBe("オーガニックコットン Tシャツ ブラック");
  });

  it("isSoldOut は在庫ありのバリエーションがあるので false", () => {
    expect(isSoldOut(product)).toBe(false);
  });

  it("説明文 HTML は無害化して残す", () => {
    expect(product.descriptionHtml).toContain("<strong>オーガニックコットン</strong>");
    expect(product.descriptionHtml).toContain("<h3>素材とお手入れ</h3>");
  });
});

describe("mapProduct（いろいろな商品の形）", () => {
  it("カラーだけの商品（トートバッグ）はオプションが1つ、バリエーション画像は null", () => {
    const product = mapProduct(parseProduct(fixtures.productTote()));
    expect(product.options).toEqual([{ name: "カラー", values: ["ナチュラル", "ブラック"] }]);
    expect(product.variants.every((variant) => variant.image === null)).toBe(true);
    expect(product.images[0]?.alt).toBe("キャンバス トートバッグ");
  });

  it("ONE SIZE の商品（キャップ）。images が空なら featuredImage を1枚目にする", () => {
    const product = mapProduct(parseProduct(fixtures.productCap()));
    expect(product.options[1]).toEqual({ name: "サイズ", values: ["ONE SIZE"] });
    expect(product.images).toEqual([
      {
        url: "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/cap-beige.jpg?v=1734567890",
        alt: "コットン キャップ ベージュ",
      },
    ]);
  });

  it("全バリエーションが在庫切れなら isSoldOut は true", () => {
    const body = fixtures.productTshirt();
    for (const variant of body.data.product.variants.nodes) variant.availableForSale = false;
    expect(isSoldOut(mapProduct(parseProduct(body)))).toBe(true);
  });

  it("JPY 以外の通貨が来たら MappingError", () => {
    const body = fixtures.productTshirt();
    body.data.product.priceRange.minVariantPrice.currencyCode = "USD";
    expect(() => mapProduct(parseProduct(body))).toThrow(MappingError);
  });

  it("バリエーション ID が ProductVariant の GID でなければ MappingError", () => {
    const body = fixtures.productTshirt();
    const first = body.data.product.variants.nodes[0];
    if (first) first.id = "gid://shopify/Product/1";
    expect(() => mapProduct(parseProduct(body))).toThrow(MappingError);
  });

  it("必須の項目が欠けていたら Zod の検証で失敗する（mapper まで来ない）", () => {
    const body = fixtures.productTshirt() as { data: { product: Record<string, unknown> } };
    delete body.data.product.variants;
    expect(productByHandleDataSchema.safeParse(body.data).success).toBe(false);
  });
});

describe("mapProductSummary（一覧カード）", () => {
  const summaries = productsDataSchema
    .parse(fixtures.products().data)
    .products.nodes.map(mapProductSummary);

  it("8件をカード用の形にする", () => {
    expect(summaries).toHaveLength(8);
    expect(summaries[0]).toEqual({
      handle: "organic-cotton-tee",
      title: "オーガニックコットン Tシャツ",
      price: { amount: 3800, currency: "JPY" },
      image: {
        url: "https://cdn.shopify.com/s/files/1/0912/3456/7890/files/tee-white.jpg?v=1734567890",
        alt: "オーガニックコットン Tシャツ ホワイト",
      },
      soldOut: false,
    });
  });

  it("availableForSale: false の商品は soldOut: true", () => {
    const bottle = summaries.find((summary) => summary.handle === "stainless-bottle");
    expect(bottle?.soldOut).toBe(true);
  });

  it("altText が null なら商品名を alt にする", () => {
    const sweat = summaries.find((summary) => summary.handle === "heavyweight-sweatshirt");
    expect(sweat?.image?.alt).toBe("ヘビーウェイト スウェット");
  });
});
```

**このファイルの役割**

このステップの完了条件（設計書 §8.3）の中心になるテストです。15 件のテストで、fixture のレスポンス本文を Zod で検証し、`mapProduct`・`mapProductSummary` に通した結果を確かめます。本番と同じ「Zod → mapper」の順に通すので、スキーマと mapper の食い違いもここで見つかります。

**ブロックごとの説明**

- `parseProduct(body)`：fixture（`{ data: … }`）の `data` を `productByHandleDataSchema.parse` で検証し、`product` を取り出す補助の関数です。`parse` は形が違えば例外を投げます。`product` が `null` なら fixture の作りが間違っているので、そこで止めます。
- `describe("mapProduct（Tシャツ…）")`（6 件）：
  - 最初に `const product = mapProduct(…)` で1回だけ変換し、6 つのテストで同じ結果を見ます。このブロックの中では書き換えないので共有して問題ありません。
  - 金額の整数化、オプションの変換と順番、ホワイト / M の `availableForSale: false` と売れるバリエーションが 5 つ、画像の alt の補い方（2枚目は `（画像2）`、ホワイト / S は「商品名 ＋ バリエーション名」、ブラックは元の `altText` のまま）、`isSoldOut` が `false`、説明の HTML が無害化のあとも残ることを確かめます。
  - `product.variants[0]?.price.amount` の `?.` は、Step 1 の `tsconfig.json` の `"noUncheckedIndexedAccess": true` のためです。配列を番号で読むと「`undefined` かもしれない」型になるので、`?.` で受けます。
- `describe("mapProduct（いろいろな商品の形）")`（6 件）：
  - トートバッグ：オプションが1つ、バリエーション画像が全部 `null`、1枚目の alt が商品名。
  - キャップ：サイズが `ONE SIZE` だけ、`images` が空でも `featuredImage` が1枚目になる。
  - 全バリエーションを在庫切れにすると `isSoldOut` が `true`。`fixtures.productTshirt()` のコピーを書き換えているので、ほかのテストに影響しません（4.5 節）。
  - 通貨を `USD` に書き換えると `MappingError`。
  - バリエーションの ID を商品の GID（`gid://shopify/Product/1`）に書き換えると `MappingError`。`expectGid` が種類の取り違えを止めることの確認です。
  - `variants` を消すと、Zod の検証で失敗する（`safeParse` の `success` が `false`）。形が壊れたデータは mapper まで来ない、という役割分担の確認です。
- `describe("mapProductSummary（一覧カード）")`（3 件）：
  - 8 件が変換され、1件目の形がまるごと期待どおり。
  - ボトルが `soldOut: true`。
  - スウェットの alt が商品名。

**つまずきやすい点**

- `delete body.data.product.variants` を、型を変えずに書くと型エラーになります。TypeScript は、必須の項目を `delete` することを禁止しているからです（「delete できるのは省略可能な項目だけ」）。そこで `fixtures.productTshirt() as { data: { product: Record<string, unknown> } }` と、「`product` は何が入っているか分からないオブジェクト」として見直してから消しています。テストでわざと壊れたデータを作るための、ここだけの書き方です。
- `parse` と `safeParse` の違い：`parse` は失敗すると例外を投げ、`safeParse` は `{ success: false, error }` を返します。「失敗すること」を確かめたいテストでは、例外で止まらない `safeParse` が書きやすいです。

## 6. 動作確認

このステップは**画面が変わりません**。作ったのは型・スキーマ・純粋関数で、まだどのページからも呼ばれていないからです（`src/app/page.tsx` は Step 1 のまま）。Shopify から商品を取ってきてこれらに通すのは Step 3、画面に出すのは Step 4 です。だから確認はテストで行います。

まず、型のエラーが無いかを確かめます。

```powershell
npm run typecheck
```

`next typegen` のあと `tsc --noEmit` が動き、エラーの行が1つも出ずに終われば成功です。`error TS…` が出たら、表示されたファイルと行を見てください。このステップでよくある原因は、ブランド型にただの文字列を入れている（2.1 節）、`noUncheckedIndexedAccess` で `?.` が無い（5.8 節）、JSON の import が読めない（ファイル名や置き場所の間違い）です。

次に、ESLint のルール違反が無いかを確かめます。

```powershell
npm run lint
```

何も出ずに終われば成功です。警告やエラーが出たら、表示されたルール名とファイルを確かめてください。

単体テストを実行します。このステップのいちばん大事な確認です。

```powershell
npm run test
```

最後に次の2行が出れば成功です。

- `Test Files  8 passed (8)`
- `Tests  52 passed (52)`

内訳は、Step 1 の 2 ファイル 16 件に、このステップの 6 ファイル 36 件（`domain/money.test.ts` 4 件、`domain/category.test.ts` 3 件、`domain/checkout.test.ts` 5 件、`mappers/money.test.ts` 3 件、`mappers/sanitize.test.ts` 6 件、`mappers/product.test.ts` 15 件）を足した数です。ファイル数が足りないときは、テストファイルの名前が `.test.ts` で終わっているか、`src/` の下にあるかを確かめてください（Step 1 の `vitest.config.mts` は `src/**/*.test.{ts,tsx}` だけを探します）。

本番用のビルドが通るかを確かめます。

```powershell
npm run build
```

「Compiled successfully」のあとにルートの一覧が出て、`/` が `○`（Static：ビルド時に作る静的なページ）のままなら成功です。Step 1 と同じ結果で、このステップの追加で画面の作り方が変わっていないことを確かめています。環境変数（`.env.local`）が無くてもビルドは通ります（Step 1 で説明した遅延検証のため）。

ブラウザでの確認：このステップは画面が変わらないので、ブラウザで新しく見るものはありません。`npm run dev` で http://localhost:3000 を開いても、Step 1 と同じトップページが出るだけです。

要件定義書 §4.3 との関係：

- 「TypeScript のエラー 0、lint・テスト・ビルドが CI で通る」のうち、このステップで足した型・テストの部分がここで確認できます（CI での確認はプルリクエストで行います）。
- 「在庫切れの組み合わせは選べない／『在庫なし』と分かる」の土台として、`availableForSale: false` が変換で失われないことがテストで確認できます。画面での確認は Step 5 です。

## 7. コミットとプルリクエスト

このステップは4つのコミットに分けます。依存される側から順に積むので、どのコミットの時点でも「まだ使われていないファイルが増えた」だけの状態になります。

1. ドメイン型（`src/domain/` の全部。型と、その振る舞いを決めるテストを一緒に入れる）
2. Zod スキーマと fixture
3. mapper の本体
4. mapper のテスト

まず、変更されたファイルを確かめます。

```powershell
git status
```

「Untracked files」に `src/domain/`、`src/mappers/`、`src/services/shopify/schemas.ts`、`src/test/fixtures/` が出ていれば想定どおりです。「modified」に Step 1 のファイル（`env.ts`・`client.ts` など）が出ていたら、意図せず変えていないか確かめてください（このステップでは変更しません）。

1つ目のコミット。ドメイン型をまとめて入れます。

```powershell
git add src/domain
```

```powershell
git commit -m "feat: 商品・金額・カテゴリ・結果・チェックアウト URL のドメイン型を追加"
```

「9 files changed」のように出れば成功です。

2つ目のコミット。Raw スキーマと、テスト用の fixture を入れます。

```powershell
git add src/services/shopify/schemas.ts src/test/fixtures
```

```powershell
git commit -m "feat: 商品の Zod スキーマとテスト用の fixture を追加"
```

「6 files changed」と出れば成功です。

3つ目のコミット。mapper の本体を入れます。

```powershell
git add src/mappers/mapping-error.ts src/mappers/money.ts src/mappers/image.ts src/mappers/sanitize.ts src/mappers/product.ts
```

```powershell
git commit -m "feat: Shopify の Raw 型をドメイン型に変換する mapper を追加"
```

「5 files changed」と出れば成功です。

4つ目のコミット。mapper のテストを入れます。

```powershell
git add src/mappers
```

```powershell
git commit -m "test: fixture を使った mapper の単体テストを追加"
```

「3 files changed」と出れば成功です（本体は3つ目で入れてあるので、残りのテスト3つだけが入ります）。

もう一度 `git status` を実行し、「nothing to commit, working tree clean」になっていれば全部入っています。

```powershell
git status
```

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-02-domain-mappers
```

最後に GitHub の URL が出れば成功です。`-u` は、このブランチと GitHub 側のブランチを結びつける指定で、次からは `git push` だけで送れます。

GitHub のリポジトリのページを開くと、「Compare & pull request」のボタンが出ています。押して、ベースが `main`、比較が `feat/step-02-domain-mappers` になっていることを確かめ、次のタイトルと本文で作ります。

PR タイトル：

```
feat: 商品のドメイン型・Zod スキーマ・mapper を追加
```

PR 本文：

```markdown
## 変更内容

- `src/domain/`：ID のブランド型（`ids.ts`）、金額（`money.ts`）、商品（`product.ts`・`isSoldOut`）、カテゴリ（`category.ts`）、結果と状態の判別共用体（`result.ts`）、チェックアウト URL の検証（`checkout.ts`）
- `src/services/shopify/schemas.ts`：商品系の Raw スキーマ（Zod）と `z.infer` による Raw 型
- `src/test/fixtures/shopify/`：Storefront API のレスポンス本文の fixture（Tシャツ・トート・キャップ・一覧）と `structuredClone` で返す読み込み口
- `src/mappers/`：`toMoney`・`mapImage`・`sanitizeDescription`・`mapProduct`・`mapProductSummary` と `MappingError`
- 画面の変更はなし（使い始めるのは Step 3・4）

## 確認したこと

- `npm run typecheck`：エラーなし
- `npm run lint`：エラーなし
- `npm run test`：Test Files 8 passed (8)、Tests 52 passed (52)
- `npm run build`：成功。`/` は静的（○）のまま

## 対応する設計書の節

- §2.1〜§2.3（層と依存の向き・mappers を挟む理由）
- §4.1〜§4.5、§4.8、§4.9（ドメイン型）
- §5.3（fragment に対応する Raw スキーマ）
- §6.5（商品説明の無害化）
- §8.3 Step 2
- 設計書からの変更点：`a[href]` は https だけ許可（§6.5 は http/https）。要件定義書 §6.4 に合わせた

## レビューで見てほしい点

- ブランド型を作る `as` が、決まった関数（`asProductId` など・`sanitizeDescription`・`parseCheckoutUrl`）の中だけにあるか
- `domain/` が `domain/` の外を import していないか（R3）、`mappers/` が `schemas.ts` と `domain/` 以外に依存していないか（R4）
- `sanitize-html` の許可リストと `transformTags` で、`http`・`javascript:`・相対パスのリンクが落ちているか
- fixture の値（Tシャツのホワイト/M が在庫0、altText が null の画像、キャップの images が空 など）がテストの意図と合っているか
```

作ったら、プルリクエストのページの下の方で CI（Step 1 で作った GitHub Actions）が動き始めます。Lint・型チェック・テスト・ビルドの全部に緑のチェックが付くまで待ちます。赤くなったら「Details」からログを開き、手元で同じ `npm run …` を実行して直し、コミットして `git push` すると CI がもう一度動きます。

緑になったら、「Merge pull request」の横の三角から「Create a merge commit」を選んでマージします。マージコミットにするのは、ステップごとのまとまりを `main` の履歴に残すためです（設計書 §8.1）。

手元を `main` に戻します。

```powershell
git switch main
```

「Switched to branch 'main'」と出れば成功です。

マージした内容を手元の `main` に取り込みます。

```powershell
git pull
```

取り込んだファイルの一覧（`src/domain/…` など）が出れば成功です。Step 3 のブランチは、この `main` から作ります。

## このステップのまとめ

- Shopify から来るデータは「Zod で形を確かめる → mapper で意味を確かめてドメイン型に翻訳する」の2段で受け取ります。TypeScript の型は実行時に消えるので、外から来るデータは実行時に検証します。Raw 型は `z.infer` でスキーマから作り、検証と型を1か所にまとめました。
- ブランド型（`declare const brand: unique symbol`）で、ID の取り違えや、無害化していない HTML（`SafeHtml`）・検証していない URL（`CheckoutUrl`）の受け渡しを、コンパイル時に止めます。ブランド型を作る `as` は決まった関数の中だけです。
- 金額は `"3800.0"` → `3800`。JPY 以外や整数でない金額は `MappingError` で止め、黙って通しません。
- alt は空にせず、`null` なら商品名などで補います。SOLD OUT は項目として持たず、`isSoldOut` で毎回導きます。
- `FetchState`・`ActionResult`・`SubmitState` は判別共用体で、ありえない状態の組み合わせを作れません。
- 商品説明は `sanitize-html` の許可リストと `transformTags` で無害化し、`a[href]` は https だけ、`rel="noopener noreferrer"` を必ず付けます（設計書からの変更点）。
- fixture は Storefront API のレスポンス本文そのもので、`structuredClone` で毎回コピーを返すので、テストどうしが影響し合いません。

次の Step 3 では、GraphQL のクエリを書いて実際に Shopify から商品を取得し、このステップのスキーマと mapper に通します。
