# Step 5：バリエーション選択と在庫切れ表示

> ブランチ：`feat/step-05-variant-selection`
> 対応する設計書：§4.1, §4.6, §7.2, §7.3, §7.4, §8.3（Step 5） ／ 要件定義書：§4.2（S-03）, §4.3, §6.2

## このステップの目的

商品詳細ページ（S-03）に「カラーとサイズを選ぶ」部分を作ります。ここで作るのは次の3つです。

- 選択のルール（どの選択肢が在庫なしか・いま追加できるか・できないなら何と案内するか）を、画面から切り離した**純粋関数**として `src/domain/selection.ts` に置き、単体テストで固める。
- そのルールの結果を「描くだけ」の部品（`VariantSelector`・`AvailabilityMessage`・`AddToCartButton`）と、選択状態を持つ入口の部品（`ProductPurchasePanel`）を作る。
- 詳細ページに `ProductPurchasePanel` を組み込む。

このステップの時点では、**「カートに追加」ボタンは押しても何も起きません**。ボタンが有効・無効に切り替わるところまでを作り、カートへの追加は Step 6 で Server Action につなぎます。カートそのもの（Cookie・Shopify のカート API）がまだ無いので、押したときにすることがまだ無いからです。

## 学べること

- **判別共用体**（共通のプロパティ＝目印の値によって、どの形のオブジェクトかが1つに決まる union 型）で、「在庫切れなのに追加できる」のような起きてはいけない状態を、型の段階で作れなくする方法（設計書 §4.1・§4.6）。
- UI からルールを**純粋関数**（同じ入力なら必ず同じ出力を返し、外の状態を変えない関数）に出すと、テストしやすく、画面とロジックが分かれる理由（設計書 §7.3 の 3・§7.4）。
- 「その値を選んだとしたら、在庫のある組み合わせが残るか」で選択肢の状態を決める考え方。
- `useState(() => …)` の**遅延初期化**。
- `'use client'` を境界の入口（`ProductPurchasePanel`）だけに書き、サーバーからはシリアライズできる値（ドメインのプレーンなオブジェクト）だけを props で渡すこと。
- 在庫なしのボタンを `disabled` にしない理由、`aria-pressed`・読み上げ用の `aria-label`・`role="status"`＋`aria-live="polite"`・`fieldset`/`legend`、色だけに頼らない表示（要件定義書 §6.2）。
- Testing Library を使ったコンポーネントのテストの書き方（`// @vitest-environment jsdom`・`afterEach(cleanup)`・`userEvent.setup()`・`getByRole`）。このリポジトリで初めてのコンポーネントテストです。

## なぜこの順番なのか

設計書 §8.1 の順番は「通信と型（1〜3）→ 画面（4）→ **ルール（5）** → セキュリティ境界（6）→ UI（7）→ 仕上げ（8）」です。Step 4 で詳細ページの「見るだけ」の部分ができたので、次は「選ぶ」部分のルールを入れます。カート（Step 6・7）より先にするのは、「どのバリエーションをカートに入れてよいか」が決まらないと、カートに渡す `variantId` が決まらないからです。

ステップの中では、次の順で作ります。

1. **ルール（`domain/selection.ts`）とそのテスト**：ブラウザを使わずに、関数を呼ぶだけで全パターンを確かめられます。ここが正しいことを先に確定させておけば、あとで画面の見た目が崩れても、原因はルールではなく描き方の側だと切り分けられます。
2. **ルールの結果を描く部品**：`VariantSelector` などは、ルールの関数が返した値を受け取って描くだけなので、ルールが先にできている必要があります（「依存される側が先」）。
3. **入口の部品（`ProductPurchasePanel`）とそのテスト**：部品を組み合わせて、選択状態を持たせます。
4. **詳細ページへの組み込み**：最後に1行足すだけで画面に出ます。

## 完了チェックリスト

- [ ] `feat/step-05-variant-selection` ブランチを、Step 4 をマージした `main` から作った
- [ ] `src/domain/selection.ts` と `src/domain/selection.test.ts`、`src/test/products.ts` を作った
- [ ] `VariantSelector`・`AvailabilityMessage`・`AddToCartButton`・`ProductPurchasePanel`（CSS とテストを含む）を作った
- [ ] `src/app/products/[handle]/page.tsx` に `ProductPurchasePanel` を組み込んだ
- [ ] `npm run typecheck` がエラーなしで終わる
- [ ] `npm run lint` がエラーなしで終わる
- [ ] `npm run test` が「Test Files 12 passed (12)」「Tests 85 passed (85)」になる
- [ ] `npm run build` が成功し、`/` `/products` `/products/[handle]` が動的（ƒ）になっている
- [ ] ブラウザで、Tシャツのホワイト→M に「在庫なし」が付き、押せること・選ぶと「この組み合わせは在庫切れです」＋追加ボタン無効になることを確かめた
- [ ] 未選択で「カラーとサイズを選んでください」、ONE SIZE の商品はサイズが最初から選ばれている、カラーだけの商品は「カラーを選んでください」と出ることを確かめた
- [ ] キーボードだけ（Tab・Space/Enter）で選べることを確かめた
- [ ] 3つのコミットに分けて push し、PR を作った
- [ ] CI が緑になってから「Create a merge commit」でマージし、`main` に戻って `git pull` した

## 1. ブランチを作る

Step 4 のプルリクエストがマージ済みの `main` から始めます。まず `main` に切り替えます。

```powershell
git switch main
```

「Switched to branch 'main'」または「Already on 'main'」と出れば成功です。「Your local changes … would be overwritten」と出たら、コミットしていない変更が残っています。`git status` で何が残っているかを確かめてください。

GitHub 上の `main`（Step 4 のマージが入ったもの）を手元に取り込みます。

```powershell
git pull
```

「Fast-forward」や「Already up to date.」と出れば成功です。Step 4 のファイル（`src/app/products/[handle]/page.tsx` など）が手元にあることを確かめてください。

このステップ用のブランチを作って切り替えます。

```powershell
git switch -c feat/step-05-variant-selection
```

「Switched to a new branch 'feat/step-05-variant-selection'」と出れば成功です。

## 2. 選択のルールを純粋関数で作る（`domain/selection.ts`）

### 2.1 `src/domain/selection.ts` を作る

**新規作成**です。`src/domain/` に置きます。商品（`Product`）と、いま選んでいる値（`Selection`）から、「各選択肢の状態」「どのバリエーションに決まったか」「カートに追加できるか」を計算する関数をまとめたファイルです。設計書 §4.6（型）と §7.4（関数の動き）をそのまま形にしたものです。

#### `src/domain/selection.ts`

```ts
import type { VariantId } from "./ids";
import type { Product, ProductVariant } from "./product";

/** 選択中の値（オプション名 → 値）。未選択のオプションはキー自体を持たない */
export type Selection = Readonly<Record<string, string>>;

export type OptionChoiceKind =
  | "available" // 選べる（在庫ありの組み合わせが1つ以上ある）
  | "sold-out" // 組み合わせは存在するが、在庫ありのバリエーションが無い
  | "unavailable"; // その値を持つバリエーションがそもそも存在しない

export interface OptionChoice {
  readonly value: string;
  readonly kind: OptionChoiceKind;
  readonly selected: boolean;
}

export interface OptionChoiceGroup {
  readonly name: string;
  readonly choices: readonly OptionChoice[];
}

/** 選んだ結果。「variant が undefined かもしれない」を作らず、種類（kind）で分ける */
export type SelectionResult =
  | { readonly kind: "incomplete"; readonly missingOptionNames: readonly string[] }
  | { readonly kind: "ready"; readonly variant: ProductVariant }
  | { readonly kind: "sold-out"; readonly variant: ProductVariant }
  | { readonly kind: "no-variant" };

/** 追加ボタンの状態。押せるときだけ variantId を持つ（押せないときは理由と文言を持つ） */
export type Addability =
  | { readonly canAdd: true; readonly variantId: VariantId }
  | {
      readonly canAdd: false;
      readonly reason: "incomplete" | "sold-out" | "no-variant";
      readonly userMessage: string;
    };

export const SOLD_OUT_MESSAGE = "この組み合わせは在庫切れです";
export const NO_VARIANT_MESSAGE = "この組み合わせは選べません";

/** バリエーションが、選択中の値をすべて持っているか */
function matchesSelection(variant: ProductVariant, selection: Selection): boolean {
  return Object.entries(selection).every(([name, value]) =>
    variant.selectedOptions.some((option) => option.name === name && option.value === value),
  );
}

/**
 * 最初の選択状態。値が1つしかないオプション（ONE SIZE など）は最初から選んでおく。
 * 値が2つ以上あるオプションは未選択（キーを持たない）。
 */
export function initialSelection(product: Product): Selection {
  const entries = product.options.flatMap((option) => {
    const [onlyValue] = option.values;
    return option.values.length === 1 && onlyValue !== undefined
      ? [[option.name, onlyValue] as const]
      : [];
  });
  return Object.fromEntries(entries);
}

/** 1つのオプションの値を選び直した、新しい Selection を返す（元のオブジェクトは変えない） */
export function selectOption(selection: Selection, name: string, value: string): Selection {
  return { ...selection, [name]: value };
}

/**
 * 各オプションの各値が「選べるか・在庫なしか・存在しないか」を計算する。
 * 判定は「他のオプションの選択はそのままに、その値を選んだとしたら」で行う。
 */
export function getOptionChoiceGroups(product: Product, selection: Selection): OptionChoiceGroup[] {
  return product.options.map((option) => ({
    name: option.name,
    choices: option.values.map((value): OptionChoice => {
      const candidate = selectOption(selection, option.name, value);
      const matching = product.variants.filter((variant) => matchesSelection(variant, candidate));
      const kind: OptionChoiceKind =
        matching.length === 0
          ? "unavailable"
          : matching.some((variant) => variant.availableForSale)
            ? "available"
            : "sold-out";
      return { value, kind, selected: selection[option.name] === value };
    }),
  }));
}

/** 選択状態から、どのバリエーションに決まったか（決まっていないか）を返す */
export function resolveSelection(product: Product, selection: Selection): SelectionResult {
  const missingOptionNames = product.options
    .filter((option) => selection[option.name] === undefined)
    .map((option) => option.name);
  if (missingOptionNames.length > 0) {
    return { kind: "incomplete", missingOptionNames };
  }

  const variant = product.variants.find((candidate) => matchesSelection(candidate, selection));
  if (variant === undefined) {
    return { kind: "no-variant" };
  }
  return variant.availableForSale ? { kind: "ready", variant } : { kind: "sold-out", variant };
}

/** 選択の結果 → 追加ボタンの状態と、画面に出す案内文 */
export function toAddability(result: SelectionResult): Addability {
  switch (result.kind) {
    case "ready":
      return { canAdd: true, variantId: result.variant.id };
    case "incomplete":
      return {
        canAdd: false,
        reason: "incomplete",
        userMessage: `${result.missingOptionNames.join("と")}を選んでください`,
      };
    case "sold-out":
      return { canAdd: false, reason: "sold-out", userMessage: SOLD_OUT_MESSAGE };
    case "no-variant":
      return { canAdd: false, reason: "no-variant", userMessage: NO_VARIANT_MESSAGE };
  }
}
```

**このファイルの役割**

バリエーション選択に関する**ルールのすべて**を、このファイルだけに置きます。設計書 §7.3 の 3 は「『追加できるか』『在庫なしはどれか』をコンポーネントの中に `if` で書かない」と決めています。理由は2つあります。

- **テストしやすい**：関数に `Product` と `Selection` を渡して戻り値を見るだけなので、ブラウザも React も要りません。「カラー2 × サイズ3・在庫0が1つ」のような組み合わせを、表のとおりに全部確かめられます（設計書 §7.4 の表）。
- **画面とロジックが分かれる**：同じ判定を画面のあちこちに書くと、1か所だけ直し忘れたときに「在庫なしと表示されたのに追加できる」といった矛盾が起きます。判定を1か所にまとめれば、画面は結果を描くだけになり、矛盾の起きようがありません（設計書 §7.4 の「なぜ？」）。

`domain/` は Step 2 で説明したとおり「依存ゼロ」の層なので、このファイルも React や Next.js を import しません。`import type` で同じ `domain/` の型（`VariantId`・`Product`・`ProductVariant`）を読むだけです。

### 2.2 型：`Selection`・`OptionChoice`・`OptionChoiceGroup`

- `Selection` は `Readonly<Record<string, string>>`、つまり「オプション名 → 選んだ値」の読み取り専用のオブジェクトです（例：`{ カラー: "ホワイト", サイズ: "M" }`）。**未選択のオプションはキー自体を持ちません**。`{ カラー: undefined }` のような形を許すと、「キーが無い」と「キーはあるが値が undefined」の2通りの未選択ができてしまい、判定が複雑になるからです。キーの名前は Shopify のオプション名（「カラー」「サイズ」）をそのまま使います（要件定義書 §4.2 S-03「選択肢の名前は Shopify のオプション名をそのまま使う」）。
- `OptionChoiceKind` は選択肢1つの状態で、3種類です。
  - `"available"`：その値を選んでも、在庫ありの組み合わせが1つ以上ある。
  - `"sold-out"`：その値を使う組み合わせ（バリエーション）は存在するが、どれも売れない。
  - `"unavailable"`：その値を使うバリエーションがそもそも存在しない（Shopify でバリエーションを消した場合など。設計書 §7.4 では「通常のデータでは出ない【仮】」）。
- `OptionChoice` は「値・状態・選択中か」の3つ、`OptionChoiceGroup` は「オプション名＋その選択肢の配列」です。`VariantSelector` はこの配列をそのまま描くので、画面側では何も計算しなくて済みます。

### 2.3 型：判別共用体 `SelectionResult` と `Addability`

このステップでいちばん大事な型です。

`SelectionResult` は「選んだ結果」を4種類に分けます。

```ts
export type SelectionResult =
  | { readonly kind: "incomplete"; readonly missingOptionNames: readonly string[] }
  | { readonly kind: "ready"; readonly variant: ProductVariant }
  | { readonly kind: "sold-out"; readonly variant: ProductVariant }
  | { readonly kind: "no-variant" };
```

`kind` が目印です。`kind` が `"ready"` か `"sold-out"` のときだけ `variant` を持ち、`"incomplete"` のときだけ `missingOptionNames` を持ちます。もし `{ variant?: ProductVariant; soldOut?: boolean; missing?: string[] }` のような「全部省略可能」の形にすると、「`variant` が無いのに `soldOut` が true」のような、意味の通らない組み合わせも型の上では作れてしまいます。判別共用体なら、そもそもその形のオブジェクトを書いた時点で型エラーになります。設計書 §4.1 の表「存在しない色×サイズの組み合わせを選ぶ → `SelectionResult` は `no-variant` を含み、`variant` が `undefined` になる経路がない」がこれです。

`Addability` は「カートに追加ボタンの状態」です。

```ts
export type Addability =
  | { readonly canAdd: true; readonly variantId: VariantId }
  | {
      readonly canAdd: false;
      readonly reason: "incomplete" | "sold-out" | "no-variant";
      readonly userMessage: string;
    };
```

`canAdd` が目印です。**`canAdd: true` のときだけ `variantId` を持ちます**。だから、ボタンを押したときの処理で `addability.variantId` を読むには、先に `if (addability.canAdd)` で確かめないと型エラーになります。「在庫切れなのに追加できる」状態は、`canAdd: false` に `variantId` が無いので、コードとして書けません（設計書 §4.1 の表の1行目）。押せない側には、理由（`reason`）と画面に出す文言（`userMessage`）が必ず付きます。

文言のうち固定のもの（`SOLD_OUT_MESSAGE`・`NO_VARIANT_MESSAGE`）は `export const` にしてあります。テストで同じ定数を使って比べられるようにするためです。

### 2.4 `matchesSelection`（内部の関数）

```ts
function matchesSelection(variant: ProductVariant, selection: Selection): boolean {
  return Object.entries(selection).every(([name, value]) =>
    variant.selectedOptions.some((option) => option.name === name && option.value === value),
  );
}
```

「このバリエーションは、選択中の値をすべて持っているか」を返します。`export` していないのは、ほかのファイルから使う必要がない、このファイルの中だけの部品だからです。

大事な性質が1つあります。`selection` が空（`{}`）のとき、`Object.entries` は空配列になり、空配列の `every` は常に `true` です。つまり**何も選んでいなければ、すべてのバリエーションが一致します**。この性質が、あとの `getOptionChoiceGroups` の「未選択のときの判定」を自然に作ってくれます。

### 2.5 `initialSelection`：最初の選択状態（ONE SIZE の自動選択）

```ts
export function initialSelection(product: Product): Selection {
  const entries = product.options.flatMap((option) => {
    const [onlyValue] = option.values;
    return option.values.length === 1 && onlyValue !== undefined
      ? [[option.name, onlyValue] as const]
      : [];
  });
  return Object.fromEntries(entries);
}
```

要件定義書 §4.2 S-03 の「選択肢が1つしかないオプション（例：サイズが『ONE SIZE』だけ）は、最初から選んだ状態にする」を実装しています。値が1つしかないのに「サイズを選んでください」と出すのは、選ぶ余地が無いのに手間だけ増えるからです。

- `flatMap` で「値が1つなら `[[名前, 値]]`、そうでなければ `[]`」を返すと、「絞り込み」と「形の変換」を1回で書けます。
- `const [onlyValue] = option.values;` のあとで `onlyValue !== undefined` を確かめているのは、tsconfig の `noUncheckedIndexedAccess`（配列の要素を取り出すと `undefined` かもしれない型になる設定。Step 1 で有効にしたもの）のためです。`length === 1` を確かめていても、TypeScript はそこから「1番目は必ずある」とは推論しないので、`undefined` でないことを明示します。
- `as const` は `[名前, 値]` を「長さ2の組（タプル）」として扱わせるためです。これが無いと `string[]` と推論され、`Object.fromEntries` に渡せる形になりません。

カラーだけの商品（トートバッグ）はカラーの値が2つあるので、結果は `{}`（何も選んでいない）になります。キャップ（カラー2・サイズ ONE SIZE）は `{ サイズ: "ONE SIZE" }` になります。

### 2.6 `selectOption`：1つ選び直した新しい `Selection` を返す

```ts
export function selectOption(selection: Selection, name: string, value: string): Selection {
  return { ...selection, [name]: value };
}
```

元のオブジェクトを書き換えず、スプレッド構文で**新しいオブジェクトを返します**。React の `useState` は「前と違うオブジェクトか」で再描画するかを決めるので、元のオブジェクトを書き換えると変化に気づけません。`Selection` を `Readonly` にしてあるので、書き換えようとすると型エラーにもなります。

### 2.7 `getOptionChoiceGroups`：選択肢ごとの状態

```ts
const candidate = selectOption(selection, option.name, value);
const matching = product.variants.filter((variant) => matchesSelection(variant, candidate));
```

各オプションの各値について、「**他のオプションの選択はそのままに、その値を選んだとしたら**」の選択状態（`candidate`）を作り、それに一致するバリエーションを集めます（設計書 §7.4）。

- 一致するものが0件 → `"unavailable"`（そんな組み合わせは無い）
- 一致するもののどれかが `availableForSale` → `"available"`
- 一致するものはあるが、どれも売れない → `"sold-out"`

Tシャツ（ホワイト/M だけ在庫0）で確かめてみます。

- **何も選んでいないとき**：サイズ M の `candidate` は `{ サイズ: "M" }`。一致するのはホワイト/M（在庫0）とブラック/M（在庫あり）なので `"available"` です。設計書 §7.4 の「初期状態では、各値の在庫表示は『その値を使うバリエーションのどれかに在庫があるか』で判定する」がこれで、2.4 で見た「空の選択はすべてに一致する」性質のおかげで、特別な分岐なしにそうなります。
- **ホワイトを選んだとき**：サイズ M の `candidate` は `{ カラー: "ホワイト", サイズ: "M" }`。一致するのはホワイト/M だけで、売れないので `"sold-out"` です。
- **サイズ M を先に選んだとき**：今度はカラーのホワイトの `candidate` が `{ サイズ: "M", カラー: "ホワイト" }` になり、ホワイトが `"sold-out"` になります。どちらの順で選んでも、在庫切れの組み合わせに近づいた時点で教えてくれます。

`candidate` を作るときに、**そのオプション自身の今の選択は上書きします**。たとえばサイズ S を選んでいる状態でサイズ M の状態を計算するとき、`{ サイズ: "S" }` と `{ サイズ: "M" }` の両方を満たすバリエーションはありえないので、上書きしないと同じオプションの他の値がすべて `"unavailable"` になってしまいます。

`selected` は `selection[option.name] === value` で付けます。ボタンの `aria-pressed` に使います。

### 2.8 `resolveSelection`：どのバリエーションに決まったか

1. まず、`selection` にキーが無いオプション名を集めます。1つでもあれば `{ kind: "incomplete", missingOptionNames }` を返します。
2. 全部選んであれば、一致するバリエーションを `find` で探します。無ければ `{ kind: "no-variant" }` です。
3. あれば、`availableForSale` で `"ready"` か `"sold-out"` に分けます。

`missingOptionNames` は `product.options` の順に並ぶので、「カラー」「サイズ」の順は Shopify で登録したオプションの順と同じになります。在庫は `availableForSale`（売れるか・売れないか）だけで判断し、残り数は使いません（要件定義書 §4.2 S-03・§5）。

### 2.9 `toAddability`：追加ボタンの状態と案内文

`SelectionResult` の4種類を、`switch` で `Addability` に変換します。

- `ready` → `{ canAdd: true, variantId }`
- `incomplete` → 足りないオプション名を「と」でつないで「カラーとサイズを選んでください」。カラーだけの商品やキャップでは「カラーを選んでください」になります。
- `sold-out` → 「この組み合わせは在庫切れです」
- `no-variant` → 「この組み合わせは選べません」

文言は設計書 §7.4 の表と同じです。`switch` に `default` が無いのには理由があります。関数の戻り値の型を `Addability` と書いてあるので、`SelectionResult` に5つ目の種類を足したのにここに `case` を足し忘れると、「最後まで来たときに何も返さない道がある」として TypeScript がエラーにします。`default` を書くと、この「足し忘れの検出」が効かなくなります。

### 2.10 つまずきやすい点

- **`selection[name]` が `string | undefined` になる**：`Record<string, string>` でも、`noUncheckedIndexedAccess` が有効なので、キーで取り出した値は `undefined` かもしれない型になります。`resolveSelection` で `=== undefined` と比べているのはそのためで、これは「未選択」を判定するのにちょうどよい性質です。
- **`OptionChoiceKind` の `"sold-out"` と `SelectionResult` の `"sold-out"` は別物**：前者は「選択肢のボタン1つ」の状態、後者は「選び終わった組み合わせ」の状態です。名前が同じなのは、意味（在庫ありのバリエーションが無い）が同じだからです。
- **判定をボタンの数だけくり返して重くならないか**：`getOptionChoiceGroups` は「値の数 × バリエーションの数」だけ回ります。この店の商品は多くてもバリエーション6つ（カラー2 × サイズ3）なので、選ぶたびに計算し直しても問題になりません。

## 3. テストで選択のルールを固める

### 3.1 `src/test/products.ts` を作る

**新規作成**です。`src/test/` に置きます。Step 2 で作った fixture（Storefront API のレスポンス本文そのものの JSON）から、テスト用の `Product` を作るヘルパーです。`selection.test.ts` と `ProductPurchasePanel.test.tsx` の両方から使います。

#### `src/test/products.ts`

```ts
import type { Product } from "@/domain/product";
import { mapProduct } from "@/mappers/product";
import { productByHandleDataSchema } from "@/services/shopify/schemas";
import { fixtures } from "./fixtures/shopify/load";

/**
 * テスト用：fixture JSON → Zod → mapper を通した「本物と同じ道を通った」Product を作る。
 * edit で fixture を書き換えてから変換できる（在庫を変えたケースなどに使う）。
 */
function toProduct<T extends { data: unknown }>(body: T, edit?: (body: T) => void): Product {
  edit?.(body);
  const data = productByHandleDataSchema.parse(body.data);
  if (data.product === null) throw new Error("fixture に product がありません");
  return mapProduct(data.product);
}

type TshirtBody = ReturnType<typeof fixtures.productTshirt>;

/** Tシャツ：カラー（ホワイト/ブラック）×サイズ（S/M/L）、ホワイト/M だけ在庫0 */
export const tshirtProduct = (edit?: (body: TshirtBody) => void) =>
  toProduct(fixtures.productTshirt(), edit);

/** トートバッグ：カラーだけ（ナチュラル/ブラック） */
export const toteProduct = () => toProduct(fixtures.productTote());

/** キャップ：カラー（ベージュ/ブラック）×サイズ（ONE SIZE だけ） */
export const capProduct = () => toProduct(fixtures.productCap());
```

**このファイルの役割**

fixture の JSON を、**本番と同じ道**（Zod の `productByHandleDataSchema.parse` → `mapProduct`）に通して `Product` を作ります。テストのために `Product` のオブジェクトを手で書くこともできますが、そうすると「mapper の出力とテスト用のデータの形が少しずつズレる」ことが起きます。本番と同じ道を通せば、テストに使う `Product` は画面に届く `Product` と同じ形だと保証できます。

**ブロックごとの説明**

- `toProduct(body, edit?)`：`edit` を渡すと、**Zod に通す前に** fixture を書き換えられます。「全部在庫切れにした Tシャツ」「ブラック/L を消した Tシャツ」のような、fixture を増やさずに作りたいケースに使います。書き換えた後も Zod と mapper を通るので、ありえない形に書き換えてしまったらそこで例外になって気づけます。
- `fixtures.productTshirt()` などは、Step 2 で説明したとおり `structuredClone` で毎回コピーを返します。だから `edit` で書き換えても、ほかのテストの fixture には影響しません。
- `TshirtBody = ReturnType<typeof fixtures.productTshirt>`：JSON を import したときの型（Step 1 で有効にした `resolveJsonModule` による）をそのまま使っています。`edit` の中で `body.data.product.variants.nodes` のように書いても型が効くので、プロパティ名を打ち間違えると型エラーになります。
- 3つの export（`tshirtProduct`・`toteProduct`・`capProduct`）は、設計書 §7.4 のテスト表に出てくる3種類の商品の形に対応します。

**fixture のどの値が大事か**（Step 2 で作った JSON のうち、このステップのテストが頼っている値）

| fixture | 大事な値 | 使うテスト |
| --- | --- | --- |
| `product-tshirt.json`（handle `organic-cotton-tee`） | カラー（ホワイト/ブラック）× サイズ（S/M/L）の6バリエーション。ホワイト/M（`…9101000000002`）だけ `availableForSale: false`。ブラック/M の ID は `gid://shopify/ProductVariant/9101000000005` | #1〜#4・#7・#8 と、追加の5件、コンポーネントテスト |
| `product-tote.json`（handle `canvas-tote-bag`） | オプションがカラー（ナチュラル/ブラック）だけ | #5 |
| `product-cap.json`（handle `cotton-cap`） | カラー（ベージュ/ブラック）× サイズ（ONE SIZE だけ） | #6、コンポーネントテスト |

**つまずきやすい点**

- **`src/test/` のファイルは `components` の層のルールの外**：このファイルは `mappers` と `services/shopify/schemas` を import しています。設計書 §2.1 のルール（components は services・mappers を import しない）は本番のコードの約束で、テスト用のヘルパーは対象外です。コンポーネントのテストから使うときも、コンポーネント本体が import するわけではないので、ルールは崩れません。
- **`edit` の中で `variant.availableForSale = false` と書けるのに、`Product` は `readonly` では？**：書き換えているのは JSON（Raw の形）で、`Product` ではありません。`readonly` が付いているのは mapper を通した後の `Product` の型です。

### 3.2 `src/domain/selection.test.ts` を作る

**新規作成**です。`src/domain/selection.ts` の隣に置きます。設計書 §7.4 の「単体テストで固める表」を、ほぼそのまま `it` にしたファイルです。環境は Vitest の既定の `node`（Step 1 の `vitest.config.mts`）のままです。純粋関数なので DOM は要りません。

#### `src/domain/selection.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { capProduct, toteProduct, tshirtProduct } from "@/test/products";
import { isSoldOut } from "./product";
import {
  NO_VARIANT_MESSAGE,
  SOLD_OUT_MESSAGE,
  getOptionChoiceGroups,
  initialSelection,
  resolveSelection,
  selectOption,
  toAddability,
  type OptionChoiceGroup,
  type Selection,
} from "./selection";

/** groups から「オプション名 → { 値: kind }」の表を作る（期待値を読みやすくするため） */
function kinds(groups: readonly OptionChoiceGroup[], name: string): Record<string, string> {
  const group = groups.find((candidate) => candidate.name === name);
  return Object.fromEntries(group?.choices.map((choice) => [choice.value, choice.kind]) ?? []);
}

describe("selection（Tシャツ：カラー2×サイズ3、ホワイト/Mだけ在庫0）", () => {
  const product = tshirtProduct();

  it("#1 ホワイトを選ぶと、サイズ M が sold-out、S・L は available", () => {
    const groups = getOptionChoiceGroups(product, { カラー: "ホワイト" });
    expect(kinds(groups, "サイズ")).toEqual({ S: "available", M: "sold-out", L: "available" });
  });

  it("#2 ホワイト＋M は sold-out。「この組み合わせは在庫切れです」で追加できない", () => {
    const result = resolveSelection(product, { カラー: "ホワイト", サイズ: "M" });
    expect(result.kind).toBe("sold-out");
    expect(toAddability(result)).toEqual({
      canAdd: false,
      reason: "sold-out",
      userMessage: "この組み合わせは在庫切れです",
    });
  });

  it("#3 ブラック＋M は ready。追加でき、variantId はブラック/M のもの", () => {
    const addability = toAddability(resolveSelection(product, { カラー: "ブラック", サイズ: "M" }));
    expect(addability).toEqual({
      canAdd: true,
      variantId: "gid://shopify/ProductVariant/9101000000005",
    });
  });

  it("#4 何も選んでいないと incomplete。「カラーとサイズを選んでください」", () => {
    const selection = initialSelection(product);
    expect(selection).toEqual({});

    const result = resolveSelection(product, selection);
    expect(result).toEqual({ kind: "incomplete", missingOptionNames: ["カラー", "サイズ"] });
    expect(toAddability(result)).toMatchObject({
      canAdd: false,
      reason: "incomplete",
      userMessage: "カラーとサイズを選んでください",
    });
  });

  it("未選択のときの在庫表示は「その値を使う組み合わせのどれかに在庫があるか」で決まる", () => {
    const groups = getOptionChoiceGroups(product, {});
    expect(kinds(groups, "カラー")).toEqual({ ホワイト: "available", ブラック: "available" });
    expect(kinds(groups, "サイズ")).toEqual({ S: "available", M: "available", L: "available" });
  });

  it("サイズ M を先に選ぶと、カラーのホワイトが sold-out になる（逆向きの判定）", () => {
    const groups = getOptionChoiceGroups(product, { サイズ: "M" });
    expect(kinds(groups, "カラー")).toEqual({ ホワイト: "sold-out", ブラック: "available" });
  });

  it("selected は選択中の値だけ true", () => {
    const groups = getOptionChoiceGroups(product, { カラー: "ブラック" });
    const colors = groups.find((group) => group.name === "カラー")?.choices ?? [];
    expect(colors.map((choice) => [choice.value, choice.selected])).toEqual([
      ["ホワイト", false],
      ["ブラック", true],
    ]);
  });

  it("selectOption は元の Selection を変えず、新しい Selection を返す", () => {
    const before: Selection = { カラー: "ホワイト", サイズ: "M" };
    const after = selectOption(before, "カラー", "ブラック");
    expect(after).toEqual({ カラー: "ブラック", サイズ: "M" });
    expect(before).toEqual({ カラー: "ホワイト", サイズ: "M" });
    expect(resolveSelection(product, after).kind).toBe("ready");
  });
});

describe("selection（いろいろな商品の形）", () => {
  it("#5 カラーだけの商品：最初は未選択、カラーを選べば ready", () => {
    const tote = toteProduct();
    expect(initialSelection(tote)).toEqual({});
    expect(toAddability(resolveSelection(tote, {}))).toMatchObject({
      reason: "incomplete",
      userMessage: "カラーを選んでください",
    });
    expect(resolveSelection(tote, { カラー: "ナチュラル" }).kind).toBe("ready");
  });

  it("#6 サイズが ONE SIZE だけ：サイズは最初から選択済み。カラーを選べば ready", () => {
    const cap = capProduct();
    const selection = initialSelection(cap);
    expect(selection).toEqual({ サイズ: "ONE SIZE" });

    const groups = getOptionChoiceGroups(cap, selection);
    expect(groups[1]?.choices).toEqual([{ value: "ONE SIZE", kind: "available", selected: true }]);
    expect(toAddability(resolveSelection(cap, selection))).toMatchObject({
      userMessage: "カラーを選んでください",
    });
    expect(resolveSelection(cap, selectOption(selection, "カラー", "ブラック")).kind).toBe("ready");
  });

  it("#7 全バリエーション在庫切れ：すべての値が sold-out、どの組み合わせも追加できない", () => {
    const soldOut = tshirtProduct((body) => {
      for (const variant of body.data.product.variants.nodes) variant.availableForSale = false;
    });

    const groups = getOptionChoiceGroups(soldOut, {});
    expect(Object.values(kinds(groups, "カラー"))).toEqual(["sold-out", "sold-out"]);
    expect(Object.values(kinds(groups, "サイズ"))).toEqual(["sold-out", "sold-out", "sold-out"]);
    expect(toAddability(resolveSelection(soldOut, { カラー: "ブラック", サイズ: "S" }))).toEqual({
      canAdd: false,
      reason: "sold-out",
      userMessage: SOLD_OUT_MESSAGE,
    });
  });

  it("#8 isSoldOut は「全バリエーションが売れない」ときだけ true", () => {
    const soldOut = tshirtProduct((body) => {
      for (const variant of body.data.product.variants.nodes) variant.availableForSale = false;
    });
    expect(isSoldOut(soldOut)).toBe(true);
    expect(isSoldOut(tshirtProduct())).toBe(false);
  });

  it("バリエーションが存在しない組み合わせは unavailable、選ぶと no-variant", () => {
    // ブラック/L のバリエーションを消した商品
    const missingBlackL = tshirtProduct((body) => {
      body.data.product.variants.nodes = body.data.product.variants.nodes.filter(
        (variant) => variant.title !== "ブラック / L",
      );
    });

    const groups = getOptionChoiceGroups(missingBlackL, { カラー: "ブラック" });
    expect(kinds(groups, "サイズ")).toEqual({ S: "available", M: "available", L: "unavailable" });

    const result = resolveSelection(missingBlackL, { カラー: "ブラック", サイズ: "L" });
    expect(result).toEqual({ kind: "no-variant" });
    expect(toAddability(result)).toEqual({
      canAdd: false,
      reason: "no-variant",
      userMessage: NO_VARIANT_MESSAGE,
    });
  });
});
```

**このファイルの役割**

選択のルールを、設計書 §7.4 の表のケースと、それを補うケースで固めます。テスト名の先頭の `#1` などは設計書の表の番号です。

**設計書 §7.4 の表とテストの対応**

| 設計書の # | ケース | このファイルのテスト |
| --- | --- | --- |
| 1 | ホワイト選択後、サイズ M が `sold-out`、S・L が `available` | `#1 ホワイトを選ぶと、サイズ M が sold-out、S・L は available` |
| 2 | ホワイト＋M は `sold-out`、「この組み合わせは在庫切れです」、`canAdd: false` | `#2 ホワイト＋M は sold-out。…` |
| 3 | ブラック＋M は `ready`、`canAdd: true`、`variantId` がブラック/M | `#3 ブラック＋M は ready。…` |
| 4 | 未選択は `incomplete`、missing は `["カラー","サイズ"]`、「カラーとサイズを選んでください」 | `#4 何も選んでいないと incomplete。…` |
| 5 | カラーだけの商品：`initialSelection` が空、カラー選択で `ready` | `#5 カラーだけの商品：…` |
| 6 | ONE SIZE だけ・カラー2色：サイズが最初から選択済み、カラーを選べば `ready` | `#6 サイズが ONE SIZE だけ：…` |
| 7 | 全バリエーション在庫切れ：全値 `sold-out`、全組み合わせで `sold-out` | `#7 全バリエーション在庫切れ：…` |
| 8 | `isSoldOut(product)` が 7 で true、1 で false | `#8 isSoldOut は「全バリエーションが売れない」ときだけ true` |
| 9 | `canIncrement` / `canDecrement` | このステップには無い。カートの数量のルール（`domain/cart.ts`）なので Step 6 で書く |
| 10 | `buildCart(lines)` | このステップには無い。Step 6 で書く |
| （追加） | 設計書 §7.4「初期状態の在庫表示」の文章 | `未選択のときの在庫表示は「その値を使う組み合わせのどれかに在庫があるか」で決まる` |
| （追加） | 逆向き（サイズを先に選ぶ）の判定 | `サイズ M を先に選ぶと、カラーのホワイトが sold-out になる（逆向きの判定）` |
| （追加） | `selected` の付き方 | `selected は選択中の値だけ true` |
| （追加） | `selectOption` が元を変えないこと | `selectOption は元の Selection を変えず、新しい Selection を返す` |
| （追加） | 設計書 §7.4「`unavailable` の選択肢は押しても `no-variant`」 | `バリエーションが存在しない組み合わせは unavailable、選ぶと no-variant` |

#9 と #10 はカートのルールで、カートの型（`domain/cart.ts`）が Step 6 で初めてできるので、ここでは書きません。それ以外の8ケースに5件を足して、このファイルは13件です。

**ブロックごとの説明**

- **`kinds` ヘルパー**：`getOptionChoiceGroups` の戻り値は「グループの配列 → 選択肢の配列」と入れ子なので、そのまま `toEqual` で比べると期待値が長くなります。`{ S: "available", M: "sold-out", L: "available" }` の形に直すと、設計書の表と見比べやすくなります。
- **1つ目の `describe`（Tシャツ）**：`const product = tshirtProduct();` を `describe` の中で1回だけ作り、全テストで使い回しています。どのテストも `product` を書き換えない（関数はすべて新しい値を返す）ので、共有して問題ありません。
- **#2・#3 の `toEqual` と #4 の `toMatchObject`**：`toEqual` はオブジェクトの全プロパティが一致することを、`toMatchObject` は書いたプロパティだけが一致することを確かめます。#3 は「`canAdd: true` のときに余計なプロパティが無い」ことも確かめたいので `toEqual`、#5・#6 のように文言だけ見たいところは `toMatchObject` を使っています。
- **#3 の `variantId`**：fixture のブラック/M の ID（`…9101000000005`）と比べます。「追加できる」だけでなく「**正しいバリエーションの ID を**追加しようとしている」ことまで確かめるためです。カートに違うサイズが入るのは、在庫切れより気づきにくい不具合です。
- **#7・#8 と最後のテスト**：`tshirtProduct((body) => { … })` で fixture を書き換えてから変換しています（3.1 の `edit`）。
- **最後のテスト（`unavailable` と `no-variant`）**：ブラック/L を消すと、ブラックを選んだときのサイズ L は「組み合わせ自体が無い」ので `"unavailable"`、選び切ると `no-variant` と「この組み合わせは選べません」になります。

このファイルだけを実行して確かめるには、次のコマンドを使います（`--` の後ろはそのまま Vitest に渡され、パスで絞り込まれます）。

```powershell
npm run test -- src/domain/selection.test.ts
```

「Test Files 1 passed (1)」「Tests 13 passed (13)」と出れば成功です。`Cannot find module '@/test/products'` と出たら、3.1 のファイルの置き場所（`src/test/products.ts`）を確かめてください。

**つまずきやすい点**

- **テスト名に日本語のオプション名を使ってよいのか**：`{ カラー: "ホワイト" }` のように、オブジェクトのキーに日本語を書けます（JavaScript の識別子として有効な文字なので、引用符も要りません）。Shopify のオプション名がそのままキーになるので、テストでもそのまま書いた方が読みやすくなります。
- **`describe` の外で `tshirtProduct()` を呼ばない**：ファイルの読み込み時に例外が起きると、どのテストが失敗したのか分かりにくくなります。`describe` の中か `it` の中で作ります。

## 4. 選択 UI の部品を作る

ここからは `src/components/product/` に部品を作ります。どの部品も **ルールの計算はしません**。2章の関数の結果を props で受け取って描くだけです（設計書 §7.2 の「知らないこと」の列）。

### 4.1 `src/components/product/VariantSelector.tsx` を作る

**新規作成**です。オプション（カラー・サイズ）ごとに、選択肢のボタンを並べる部品です。

#### `src/components/product/VariantSelector.tsx`

```tsx
import type { OptionChoiceGroup } from "@/domain/selection";
import styles from "./VariantSelector.module.css";

interface VariantSelectorProps {
  readonly groups: readonly OptionChoiceGroup[];
  readonly onSelect: (name: string, value: string) => void;
  /** カートに追加している最中だけ true（選択を変えさせない） */
  readonly disabled?: boolean;
}

/**
 * オプション（カラー・サイズ）ごとの選択肢ボタン。
 * 在庫の判定はしない。getOptionChoiceGroups の結果（kind）を描くだけ。
 * 在庫なしの選択肢も押せる（disabled にしない）。文字と読み上げで「在庫なし」を伝える。
 */
export function VariantSelector({ groups, onSelect, disabled = false }: VariantSelectorProps) {
  return (
    <div className={styles.groups}>
      {groups.map((group) => {
        const selectedValue = group.choices.find((choice) => choice.selected)?.value;
        return (
          <fieldset key={group.name} className={styles.group}>
            <legend className={styles.legend}>
              {group.name}
              {selectedValue ? <span className={styles.current}>：{selectedValue}</span> : null}
            </legend>
            <div className={styles.choices}>
              {group.choices.map((choice) => {
                const outOfStock = choice.kind !== "available";
                return (
                  <button
                    key={choice.value}
                    type="button"
                    className={styles.choice}
                    aria-pressed={choice.selected}
                    aria-label={`${group.name} ${choice.value}${outOfStock ? " 在庫なし" : ""}`}
                    data-out-of-stock={outOfStock ? "true" : undefined}
                    disabled={disabled}
                    onClick={() => onSelect(group.name, choice.value)}
                  >
                    <span>{choice.value}</span>
                    {outOfStock ? <span className={styles.stock}>在庫なし</span> : null}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
```

**このファイルの役割**

`getOptionChoiceGroups` の結果（`OptionChoiceGroup[]`）を受け取り、グループごとに `fieldset`、選択肢ごとに `button` を描きます。ボタンが押されたら、`onSelect(オプション名, 値)` で親に知らせるだけです。どの値を選択状態にするか・在庫なしかは、すべて props の `choice.selected` と `choice.kind` で決まっています。

**ブロックごとの説明**

- **props**：`groups`・`onSelect`・`disabled`（省略可、既定 `false`）。`disabled` は「カートに追加している最中に選択を変えさせない」ためのもので、このステップではまだ使いません（`ProductPurchasePanel` は渡していません）。props はドメインの型（`OptionChoiceGroup`）と関数だけです（設計書 §7.3 の 1）。
- **`'use client'` が無い**：このファイルは `onClick` を使いますが、先頭に `'use client'` を書いていません。Step 4 で説明したとおり、`'use client'` は「境界の入口のファイル」にだけ書き、入口から import された部品は書かなくてもクライアントの部品になります。この部品を import するのは入口の `ProductPurchasePanel`（4.6）だけなので、クライアントで動きます（設計書 §7.3 の 4。入口は6つと決めてある）。
- **`fieldset` と `legend`**：`fieldset` は「関係のある入力をひとまとまりにする」要素、`legend` はそのまとまりの名前です。スクリーンリーダーは、まとまりの中のボタンにフォーカスが来たときに「カラー」のような名前も伝えるので、「ホワイト」がどのオプションの選択肢かが分かります。`legend` の中に `：{selectedValue}`（例：「カラー：ホワイト」）を出しているのは、いま何を選んでいるかを**ボタンの色以外でも**示すためです（要件定義書 §6.2「色だけで状態を伝えない」）。
- **`selectedValue` の計算**：`group.choices.find((choice) => choice.selected)?.value` で選択中の値を探しています。これは「どれが選ばれているか」をルールに従って判定しているのではなく、ルールが付けた `selected` を読んでいるだけです。
- **`outOfStock`**：`choice.kind !== "available"` なので、`"sold-out"` と `"unavailable"` の両方が「在庫なし」の表示になります。設計書 §7.4「`unavailable` の選択肢は…出た場合は同じく『在庫なし』と表示し、押しても `no-variant` になる」のとおりです。
- **`aria-pressed={choice.selected}`**：`aria-pressed` は「押された状態を持つボタン（トグルボタン）」であることと、いま押されているか（`true`/`false`）を支援技術に伝える属性です。スクリーンリーダーでは「カラー ホワイト、トグルボタン、押されています」のように読まれます。CSS でもこの属性を見て選択中の見た目を付けています（4.2）。
- **`aria-label`**：`` `${group.name} ${choice.value}${outOfStock ? " 在庫なし" : ""}` `` で、読み上げ用の名前を「サイズ M 在庫なし」のように作ります。ボタンの中身の文字は「M」と「在庫なし」ですが、ボタンだけを聞いても「何の M か」が分かるように、オプション名も前に付けています。設計書 §7.4 の例（`サイズ M 在庫なし`）と同じ形です。
- **ボタン内の `<span className={styles.stock}>在庫なし</span>`**：画面にも文字で「在庫なし」を出します。`aria-label` は読み上げにしか効かないので、目で見る人にも文字で伝えるためです。斜線や薄い色だけでは、色の見分けにくい人や画面が見づらい環境では伝わりません（要件定義書 §4.2 S-03「取り消し線などの見た目だけでなく、テキストや読み上げでも伝える」）。
- **`data-out-of-stock`**：CSS で在庫なしの見た目を付けるための目印です。在庫ありのときは `undefined` を渡すので、属性そのものが出力されません。クラス名を2つ用意して付け替えるより、「状態」を属性で表して CSS がそれを見る形にした方が、`aria-pressed` と組み合わせた指定（4.2 の最後のルール）も素直に書けます。
- **`type="button"`**：`button` の `type` の既定は `"submit"` で、`form` の中に置くとフォームを送信してしまいます。今は `form` の中にありませんが、置き場所が変わっても事故が起きないように、明示しておきます。

**在庫なしのボタンを `disabled` にしない理由**

このコードでいちばん大事な判断です。`disabled={disabled}` は「追加処理中」のためのもので、**在庫なしかどうかでは無効にしません**（設計書 §0.4 ②・§7.4）。

- **押せないと理由が伝わらない**：在庫切れの組み合わせを選んだときに「この組み合わせは在庫切れです」と案内する（要件定義書 §4.2 S-03）には、その組み合わせを選べる必要があります。ボタンを無効にすると、この案内に到達する道がなくなります。
- **フォーカスが当たらず、読み上げで気づけない**：`disabled` のボタンは Tab キーでフォーカスが移らないので、キーボードやスクリーンリーダーで操作している人には、ボタンがあること自体が伝わりにくくなります。「M が無い？」と迷わせるより、「M、在庫なし」と聞こえる方が親切です。

代わりに、在庫切れの組み合わせを選び切ったら「カートに追加」の方を無効にします（4.5）。「選べる・文字で在庫なしと分かる・追加はできない」の3つで、要件を満たします。

**つまずきやすい点**

- **`getByRole` で探すときの名前は `aria-label` の方**：`aria-label` があると、ボタンの名前は中身の文字（「M在庫なし」）ではなく `aria-label` の値（「サイズ M 在庫なし」）になります。テスト（4.8）でもこの名前で探します。
- **`key` に `choice.value` を使う**：同じオプションの中で値は重複しないので、`key` に使えます。配列の添字（`index`）を `key` にすると、選択肢の順番が変わったときに React が別のボタンを同じものと勘違いすることがあります。
- **この部品をサーバーの page から直接 import しない**：`'use client'` が無いので、サーバーの `page.tsx` から直接 import すると Server Component として描かれ、`onClick` に関数を渡せずエラーになります。必ず入口の `ProductPurchasePanel` を通して使います。

### 4.2 `src/components/product/VariantSelector.module.css` を作る

**新規作成**です。`VariantSelector` の見た目です。色や余白は Step 4 の `globals.css` で決めたデザイントークン（`--space-*`・`--color-*` など）を使います。

#### `src/components/product/VariantSelector.module.css`

```css
.groups {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.group {
  margin: 0;
  padding: 0;
  border: 0;
}

.legend {
  margin-bottom: var(--space-2);
  padding: 0;
  font-size: var(--font-size-sm);
  font-weight: 700;
}

.current {
  font-weight: 400;
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.choice {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  min-height: var(--tap-min);
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg);
  line-height: 1.3;
  cursor: pointer;
}

.choice:hover:not(:disabled) {
  border-color: var(--color-text);
}

.choice:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

/* 選択中：枠を太く＋塗り（色だけに頼らない） */
.choice[aria-pressed="true"] {
  border: 2px solid var(--color-text);
  background: var(--color-text);
  color: var(--color-bg);
}

/* 在庫なし：薄い背景と斜線。それに加えてボタン内に「在庫なし」の文字を出す */
.choice[data-out-of-stock="true"] {
  background-image: linear-gradient(
    to top right,
    transparent calc(50% - 1px),
    var(--color-border) 50%,
    transparent calc(50% + 1px)
  );
  color: var(--color-text-muted);
}

.choice[data-out-of-stock="true"][aria-pressed="true"] {
  background-color: var(--color-text-muted);
  color: var(--color-bg);
}

.stock {
  font-size: 0.75rem;
}
```

**このファイルの役割**

選択肢のボタンを、タップしやすく、選択中・在庫なしが**色以外でも**分かる見た目にします。

**ブロックごとの説明**

- **`.groups`**：オプションのまとまりを縦に並べ、間を `--space-4` 空けます。
- **`.group`**：`fieldset` には、ブラウザの既定で枠線と内側の余白が付きます。それを `margin: 0; padding: 0; border: 0;` で消しています。`fieldset` を使うのは見た目のためではなく、意味（まとまり）を伝えるためだからです。
- **`.legend`**：オプション名を太字、小さめの文字にします。`.current`（選択中の値）だけ普通の太さに戻して、「カラー」と「ホワイト」の区別を付けています。
- **`.choices`**：`flex-wrap: wrap` で、ボタンが画面幅（375px）に収まらないときは次の行に折り返します。折り返さないと、横にはみ出して横スクロールが出ます。
- **`.choice`**：
  - `min-height: var(--tap-min)`（44px）と `min-width: 64px`：要件定義書 §6.2・設計書 §8.3 Step 8 のタップの目安（44×44px 以上）を満たすためです。指で押す画面で小さいボタンは押し間違いの元になります。
  - `flex-direction: column`：値（「M」）の下に「在庫なし」を縦に並べるためです。
  - `cursor: pointer`：押せることをマウスでも分かるようにします。
- **`.choice:hover:not(:disabled)`**：無効のときに hover の反応を出さないためです。
- **`.choice:disabled`**：追加処理中（`disabled` prop）だけに効きます。在庫なしでは `disabled` にしないので、在庫なしのボタンにこの見た目は付きません。
- **`.choice[aria-pressed="true"]`**：選択中は**枠を 2px に太くし、背景を塗りつぶし、文字色を反転**します。色の違いだけでなく、枠の太さと塗りの有無でも区別できるようにしています（コメントの「色だけに頼らない」）。`aria-pressed` を CSS の目印にしているので、「読み上げで押されている」と「見た目で選択中」が必ず一致します。クラス名を別に付けると、片方だけ付け忘れる可能性が出ます。
- **`.choice[data-out-of-stock="true"]`**：`linear-gradient` で右上がりの細い斜線を背景に描き、文字を `--color-text-muted` にします。斜線は「線を引いた見た目」ですが、それだけに頼らず、ボタンの中に「在庫なし」の文字も出しています（4.1）。`--color-text-muted` は Step 4 の `globals.css` で白背景に対して 4.5:1 以上のコントラストになるように決めた色なので、薄くしても読めます。
- **`.choice[data-out-of-stock="true"][aria-pressed="true"]`**：在庫なしの選択肢を選んだときは、背景を `--color-text-muted` で塗り、文字を白にします。在庫ありの選択中（黒の塗り）と区別しつつ、「選んでいる」ことは塗りで分かるようにしています。
- **`.stock`**：「在庫なし」の文字を少し小さく（0.75rem）します。

**つまずきやすい点**

- **フォーカスリングを消さない**：このファイルでは `outline` を触っていません。Step 4 の `globals.css` の `:focus-visible`（青い 3px の枠）がそのまま効くので、キーボードで移動したときにどのボタンにいるかが見えます。ボタンの見た目を整えるときに `outline: none` を書くと、キーボードで操作する人がどこにいるか分からなくなります。
- **CSS Modules の属性セレクタ**：`.choice[aria-pressed="true"]` の `.choice` の部分だけがファイルごとの名前に変換され、`[aria-pressed="true"]` はそのまま残ります。属性の名前と値は変換されないので、JSX 側で `aria-pressed={true}`（出力は `aria-pressed="true"`）と書けば一致します。

### 4.3 `src/components/product/AvailabilityMessage.tsx` を作る

**新規作成**です。選択肢の下に出す「在庫あり」「カラーとサイズを選んでください」「この組み合わせは在庫切れです」などの案内文です。

#### `src/components/product/AvailabilityMessage.tsx`

```tsx
import type { Addability } from "@/domain/selection";
import styles from "./AvailabilityMessage.module.css";

interface AvailabilityMessageProps {
  readonly addability: Addability;
}

/**
 * 追加できるか・できない理由の案内。
 * aria-live="polite" なので、選択を変えて文言が変わると読み上げにも伝わる。
 */
export function AvailabilityMessage({ addability }: AvailabilityMessageProps) {
  const tone = addability.canAdd
    ? styles.available
    : addability.reason === "incomplete"
      ? styles.hint
      : styles.unavailable;

  return (
    <p className={`${styles.message} ${tone}`} role="status" aria-live="polite">
      {addability.canAdd ? "在庫あり" : addability.userMessage}
    </p>
  );
}
```

**このファイルの役割**

`Addability` を受け取って、案内文を1行描きます。文言は `toAddability` が作った `userMessage` をそのまま出すので、この部品は文言を持ちません（追加できるときの「在庫あり」だけはこの部品が出します）。

**ブロックごとの説明**

- **`tone` の決め方**：追加できる → `available`（通常の文字色）、未選択 → `hint`（薄い文字色。まだ選んでいないだけで、問題ではないため）、在庫切れ・組み合わせなし → `unavailable`（赤）。色はあくまで補助で、文言そのものが違うので、色が見分けられなくても内容は伝わります。
- **`addability.canAdd ? "在庫あり" : addability.userMessage`**：`canAdd` が `false` の側にしか `userMessage` が無いので、`canAdd` で分けてから読みます（判別共用体の絞り込み。2.3）。`addability.reason === "incomplete"` も `canAdd` が `false` だと分かってから読んでいます。
- **`role="status"` と `aria-live="polite"`**：この `<p>` を**ライブリージョン**（中身が変わったときに、スクリーンリーダーがフォーカスを動かさずに読み上げてくれる領域）にします。ボタンを押してフォーカスがボタンにあるまま、「この組み合わせは在庫切れです」に変わったことが耳で伝わります。`polite` は「いま読んでいるものを読み終えてから読む」という意味で、選択のたびに読み上げを割り込ませないためです。`role="status"` には `aria-live="polite"` と同じ意味が含まれていますが、両方書いておくと、読み手にも「ここは読み上げのための領域だ」と意図が伝わります。

**つまずきやすい点**

- **ライブリージョンは最初から画面にある必要がある**：`aria-live` は「すでにある領域の中身が変わった」ときに読み上げます。メッセージがあるときだけ要素ごと出し入れすると、読み上げられないことがあります。この部品は常に1行描いて、中身の文字だけを変える形にしています。
- **テストでは `getByRole("status")` で探せる**：`role="status"` を付けたので、テスト（4.8）で「案内文の領域」を役割で探せます。

### 4.4 `src/components/product/AvailabilityMessage.module.css` を作る

**新規作成**です。案内文の文字の大きさと色です。

#### `src/components/product/AvailabilityMessage.module.css`

```css
.message {
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.available {
  color: var(--color-text);
}

.hint {
  color: var(--color-text-muted);
}

.unavailable {
  color: var(--color-danger);
}
```

**このファイルの役割と説明**

- `.message`：小さめの文字（`--font-size-sm`）で、少し太く（600）します。選択肢のボタンの下に置く補足なので、見出しより小さく、本文より目立つ程度にしています。
- `.available` / `.hint` / `.unavailable`：4.3 の `tone` に対応する3つの色です。`--color-danger`（#b91c1c）と `--color-text-muted` は、Step 4 の `globals.css` で白背景に対して 4.5:1 以上のコントラストになる色として決めたものです。

**つまずきやすい点**

- **赤い文字だけで「エラー」と伝えない**：このファイルは色しか決めていませんが、文言が「この組み合わせは在庫切れです」と内容を言っているので、色が分からなくても意味は通じます（要件定義書 §6.2）。色を変えるときも、文言を「×」などの記号だけにしないでください。

### 4.5 `src/components/product/AddToCartButton.tsx` を作る

**新規作成**です。「カートに追加」ボタンです。Step 4 で作った共通の `Button`（`src/components/ui/Button.tsx`）を使います。

#### `src/components/product/AddToCartButton.tsx`

```tsx
import { Button } from "@/components/ui/Button";
import type { VariantId } from "@/domain/ids";
import type { Addability } from "@/domain/selection";

interface AddToCartButtonProps {
  readonly addability: Addability;
  /** サーバーに追加を頼んでいる最中 */
  readonly pending: boolean;
  readonly onAdd: (variantId: VariantId) => void;
}

/** 「カートに追加」。追加できないとき・処理中は無効にする（二重送信を防ぐ） */
export function AddToCartButton({ addability, pending, onAdd }: AddToCartButtonProps) {
  return (
    <Button
      fullWidth
      disabled={!addability.canAdd || pending}
      onClick={() => {
        // canAdd が true のときだけ variantId がある（判別共用体なので型が教えてくれる）
        if (addability.canAdd) onAdd(addability.variantId);
      }}
    >
      {pending ? "追加中…" : "カートに追加"}
    </Button>
  );
}
```

**このファイルの役割**

`Addability` と `pending`（処理中か）から、ボタンを有効にするか・何と書くかを決め、押されたら `onAdd(variantId)` を呼びます。

**ブロックごとの説明**

- **props**：`addability`・`pending`・`onAdd`（設計書 §7.2 の表のとおり）。`onAdd` の引数が `VariantId`（ブランド型。Step 2 で説明した、中身は string だが「バリエーションの ID」と型で区別したもの）なので、商品 ID やただの文字列を間違えて渡すことができません。
- **`disabled={!addability.canAdd || pending}`**：追加できないとき（未選択・在庫切れ・組み合わせなし）と、処理中のときに無効にします。処理中に無効にするのは、二重送信（同じ商品が2回追加される）を防ぐためです（設計書 §4.1 の表「二重送信される」）。このステップでは `pending` は常に `false` です。
- **`onClick` の中の `if (addability.canAdd)`**：ボタンは `canAdd` が `false` なら無効なので、実際にはこの `if` に来るのは `canAdd` が `true` のときだけです。それでも `if` を書くのは、**`addability.variantId` を読むには型の上で絞り込みが必要だから**です。`if` を外して `onAdd(addability.variantId)` と書くと、「`canAdd: false` の側には `variantId` が無い」と型エラーになります。判別共用体が「在庫切れの組み合わせの ID を追加しようとする」コードを書かせないのは、ここです。
- **`{pending ? "追加中…" : "カートに追加"}`**：処理中は文言でも伝えます（要件定義書 §4.2 S-03「処理中はボタンをローディング状態にして二重送信を防ぐ」）。

**つまずきやすい点**

- **ボタンの名前は「カートに追加」で固定**：在庫切れのときにボタンの文字を「在庫切れ」に変える作り方もありますが、ここでは変えません。ボタンの名前が変わると、スクリーンリーダーの利用者が同じボタンを探しにくくなるからです。理由は `AvailabilityMessage` が文章で伝えます。
- **`fullWidth`**：共通の `Button` の prop で、横幅いっぱいに広げます。モバイルで押しやすくするためです。

### 4.6 `src/components/product/ProductPurchasePanel.tsx` を作る

**新規作成**です。詳細ページの「選んで、カートに入れる」部分の入口です。**`'use client'` を書くのは、このステップではこのファイルだけ**です。

#### `src/components/product/ProductPurchasePanel.tsx`

```tsx
"use client";

import { useState } from "react";
import type { Product } from "@/domain/product";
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

  const groups = getOptionChoiceGroups(product, selection);
  const addability = toAddability(resolveSelection(product, selection));

  function handleSelect(name: string, value: string) {
    setSelection((current) => selectOption(current, name, value));
  }

  return (
    <div className={styles.panel}>
      <VariantSelector groups={groups} onSelect={handleSelect} />
      <AvailabilityMessage addability={addability} />
      <AddToCartButton
        addability={addability}
        pending={false}
        onAdd={() => {
          // Step 6 で、Server Action の addToCart に接続する
        }}
      />
    </div>
  );
}
```

**このファイルの役割**

選択状態（`Selection`）を `useState` で持ち、2章の関数で `groups`（選択肢の状態）と `addability`（追加できるか）を計算して、3つの部品に配ります。ルールの計算は関数に任せ、この部品は「状態を持つ」「関数を呼ぶ」「配る」の3つだけをします。

**ブロックごとの説明**

- **`"use client"`**：このファイルがクライアント境界の入口であることを示します。`useState` とクリックの処理はブラウザでしか動かないので、ここから先はクライアントで描く必要があります。設計書 §7.3 の 4 で、入口は `CartUiProvider`・`CartButton`・`CartDrawer`・`ProductPurchasePanel`・`ProductGallery`・`app/error.tsx` の6つと決めています。`VariantSelector`・`AvailabilityMessage`・`AddToCartButton` はこのファイルから import されるので、書かなくてもクライアントの部品になります（4.1）。
- **import**：`domain/product` の型と `domain/selection` の関数、同じフォルダの部品だけです。`services`・`mappers`・`server` は import しません（設計書 §7.3 の 2）。
- **`useState<Selection>(() => initialSelection(product))`**：これが**遅延初期化**です。`useState` に関数を渡すと、React はその関数を**最初の描画のときだけ**呼び、戻り値を初期値にします。`useState(initialSelection(product))` と書くと、`initialSelection` は描画のたびに呼ばれ（2回目以降の結果は捨てられる）、無駄な計算になります。`initialSelection` は軽い計算ですが、「初期値を作る関数の呼び出し」は遅延初期化で書く、と覚えておくと、重い計算のときに困りません。
- **`groups` と `addability` を state にしない**：この2つは `product` と `selection` から毎回計算できる値です。これを別の state にすると、「`selection` は変わったのに `addability` を更新し忘れた」というズレが起きえます。計算で出せる値は state にせず、描画のたびに計算します。
- **`setSelection((current) => selectOption(current, name, value))`**：関数を渡す書き方（更新関数）です。React は「いま最新の state」を `current` に入れて呼ぶので、続けて素早く押した場合でも、古い `selection` をもとに上書きする心配がありません。
- **`<AddToCartButton … pending={false} onAdd={() => { … }} />`**：このステップでは、**押しても何も起きません**。`onAdd` は空の関数です。中のコメントのとおり、Step 6 で Server Action の `addToCart` につなぎます（設計書 §8.3 の予定は Step 7 ですが、Step 6 の確認に追加の入口が要るため早めます。理由は Step 6 の「設計書からの変更点」で説明します）。`pending` も、つなぐときに本物の処理中の状態に置き換えます。

**つまずきやすい点**

- **`'use client'` は必ずファイルの先頭**：import より前、1行目に書きます。途中に書いても効きません。
- **開発中（`npm run dev`）は初期化の関数が2回呼ばれることがある**：Step 1 の `next.config.ts` で `reactStrictMode: true` にしているので、開発中の React は、副作用の混入を見つけるために初期化の関数をわざと2回呼ぶことがあります。`initialSelection` は純粋関数（外の状態を変えない）なので、何回呼ばれても結果は同じで、問題になりません。純粋関数にしておく利点の1つです。
- **選択状態は URL に残さない**：要件定義書でカテゴリの絞り込みは「URL に残す」と決めていますが、バリエーションの選択にはその要件はありません。このステップでは `useState` だけで持ちます。

### 4.7 `src/components/product/ProductPurchasePanel.module.css` を作る

**新規作成**です。購入パネル全体の並べ方です。

#### `src/components/product/ProductPurchasePanel.module.css`

```css
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}
```

**このファイルの役割と説明**

- `display: flex; flex-direction: column; gap: var(--space-4);`：選択肢・案内文・追加ボタンを縦に並べ、同じ間隔を空けます。部品の側に `margin` を付けず、並べる親が `gap` で間隔を決めると、部品を別の場所で使っても余白が崩れません。
- `padding-top` と `border-top`：価格の行と購入パネルの間に区切り線を引きます。Step 4 の詳細ページの「商品説明」の区切り（`page.module.css` の `.description`）と同じ線の色（`--color-border`）を使い、見た目をそろえています。

**つまずきやすい点**

- **ページの CSS に書かない理由**：このパネルの並べ方はパネル自身の都合なので、パネルの CSS Module に置きます。ページの `page.module.css` に書くと、パネルを別のページで使うときに見た目が変わってしまいます。

### 4.8 `src/components/product/ProductPurchasePanel.test.tsx` を作る

**新規作成**です。このリポジトリで初めての**コンポーネントのテスト**です。部品を実際に描いて、ボタンを押し、画面に出るものを確かめます。

#### `src/components/product/ProductPurchasePanel.test.tsx`

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { capProduct, tshirtProduct } from "@/test/products";
import { ProductPurchasePanel } from "./ProductPurchasePanel";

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

ルールそのもの（どれが在庫なしか）は `selection.test.ts` で固めてあります。このファイルが確かめるのは、**ルールの結果が画面に正しく出ているか**です。「在庫なし」が文字と読み上げの名前の両方に付いているか、在庫なしのボタンが押せるか、案内文と追加ボタンの有効・無効が選択に合わせて変わるか、を見ます。

**ブロックごとの説明**

- **`// @vitest-environment jsdom`**：Step 1 の `vitest.config.mts` で、テストの環境の既定は `node`（DOM が無い）にしてあります。この1行目のコメントで、**このファイルだけ** jsdom（Node.js の中で動く、ブラウザの DOM のまねをするライブラリ）で動かします。すべてのテストを jsdom にすると、DOM が要らないテストまで遅くなるので、必要なファイルだけ切り替えます（設計書 §8.3 Step 1「コンポーネントテスト用に `jsdom` をファイル単位で指定」）。**ファイルの1行目**に書く必要があります。
- **`afterEach(cleanup)`**：`cleanup` は、`render` で描いたものを DOM から片付ける関数です。Testing Library は、Vitest の `globals: true`（`afterEach` などをグローバルに置く設定）が有効なら自動で片付けますが、このリポジトリの Vitest の設定では有効にしていないので、自分で登録します。片付けないと、前のテストで描いた「カートに追加」ボタンが残り、次のテストで `getByRole` が「同じ名前のボタンが2つある」とエラーになります。
- **`userEvent.setup()`**：`user-event` は、人が操作したときにブラウザで起きる一連のイベント（ポインタ・フォーカス・クリックなど）を順に起こしてくれるライブラリです。`setup()` で操作する「人」を1人作り、`await user.click(…)` で押します。操作は非同期なので `await` が必要です。`fireEvent.click` のように click イベントだけを直接起こす方法より、実際の操作に近い形で確かめられます。
- **`screen.getByRole("button", { name: "カラー ホワイト" })`**：`getByRole` は、**支援技術から見える役割（role）と名前**で要素を探します。名前は、スクリーンリーダーが読み上げる名前（ここでは `aria-label`）と同じです。クラス名や `data-testid` で探すと、「見た目は正しいが読み上げの名前が間違っている」ことに気づけません。読み上げと同じ名前で探せば、**そのテストが通ること自体が、読み上げで正しく聞こえることの確認**になります。
- **名前は完全一致**：`name` に文字列を渡すと、名前全体が一致するものだけを探します。だから `{ name: "サイズ S" }` は「サイズ S」のボタンには一致しますが、「サイズ M 在庫なし」には一致しません。2つ目のテストで `getByRole("button", { name: "サイズ M 在庫なし" })` が見つかることは、「在庫なし」が読み上げの名前に入っていることの確認になります。
- **`toHaveTextContent`・`toBeDisabled`・`toBeEnabled`・`toHaveAttribute`**：Step 1 の `src/test/setup.ts` で読み込んだ `@testing-library/jest-dom` のマッチャー（DOM 用の比べ方）です。`toHaveTextContent` は文字の**一部が含まれていれば**通ります。
- **テストごとに `render` し直す**：どのテストも `render(<ProductPurchasePanel product={tshirtProduct()} />)` から始めます。前のテストの選択状態を引き継がないようにするためです。

**テストの中身**

1. 最初は「カラーとサイズを選んでください」と出て、追加ボタンは無効。
2. ホワイトを押すと、M のボタンの名前が「サイズ M 在庫なし」になり、中身の文字にも「在庫なし」が入り、**押せるまま**（`toBeEnabled`）。S は在庫なしにならない。
3. ホワイト＋M を押すと、M が `aria-pressed="true"` になり、「この組み合わせは在庫切れです」と出て、追加ボタンが無効。
4. ブラック＋M を押すと「在庫あり」と出て、追加ボタンが有効。
5. キャップでは、ONE SIZE が最初から `aria-pressed="true"` で、「カラーを選んでください」と出る。ベージュを押すだけで追加ボタンが有効になる。

このファイルだけを実行するには、次のコマンドを使います。

```powershell
npm run test -- src/components/product/ProductPurchasePanel.test.tsx
```

「Test Files 1 passed (1)」「Tests 5 passed (5)」と出れば成功です。`document is not defined` と出たら、1行目の `// @vitest-environment jsdom` が抜けているか、1行目以外に書かれています。`Found multiple elements with the role "button" and name "カートに追加"` と出たら、`afterEach(cleanup)` が抜けています。

**つまずきやすい点**

- **`getByRole` が見つからないときのエラーは読める**：見つからないと、Testing Library はその時点の画面にある役割と名前の一覧をエラーに出します。名前が「カラー ホワイト」なのか「カラーホワイト」なのか（空白の有無）を、その一覧で確かめられます。
- **`await` を忘れる**：`user.click(…)` の前の `await` を忘れると、クリックが終わる前に次の `expect` が走り、たまに失敗する不安定なテストになります。

## 5. 商品詳細ページに組み込む

### 5.1 `src/app/products/[handle]/page.tsx` を変更する

**変更**です。Step 4 で作った商品詳細ページに、購入パネルを差し込みます。

**変更点**

- `import { ProductPurchasePanel } from "@/components/product/ProductPurchasePanel";` を足した。
- 価格の行（`priceRow`）と「商品説明」の `section` の間に、`<ProductPurchasePanel product={product} />` を足した（コメント「ここから先がクライアント境界。Product（ドメイン型）だけを props で渡す」つき）。
- それ以外（`generateMetadata`・`await params`・`notFound()`・SOLD OUT バッジ・ギャラリー・商品説明）は Step 4 のまま。

#### `src/app/products/[handle]/page.tsx`

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDescription } from "@/components/product/ProductDescription";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchasePanel } from "@/components/product/ProductPurchasePanel";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";
import { formatMoney } from "@/domain/money";
import { isSoldOut } from "@/domain/product";
import { getProduct } from "@/server/catalog";
import styles from "./page.module.css";

interface ProductPageProps {
  /** Next.js 15 以降、params は Promise で渡される */
  readonly params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { handle } = await params;
  const product = await getProduct(handle);
  // メタデータの段階でも 404 扱いにする（タブのタイトルが商品名や「商品一覧」のまま残らないように）
  if (product === null) notFound();

  const description = `${product.title}（${formatMoney(product.price)}・税込）。MONO & CO. のオンラインストア。`;
  const image = product.images[0];
  return {
    title: product.title,
    description,
    openGraph: {
      title: product.title,
      description,
      images: image ? [{ url: image.url, alt: image.alt }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: product.title,
      description,
      images: image ? [image.url] : [],
    },
  };
}

/** S-03 商品詳細 */
export default async function ProductPage({ params }: ProductPageProps) {
  const { handle } = await params;
  const product = await getProduct(handle);
  if (product === null) notFound();

  const soldOut = isSoldOut(product);

  return (
    <div className={styles.layout}>
      <ProductGallery images={product.images} title={product.title} />

      <div className={styles.info}>
        <h1 className={styles.title}>{product.title}</h1>
        <div className={styles.priceRow}>
          <Price money={product.price} size="lg" />
          {soldOut ? <Badge tone="inverse">SOLD OUT</Badge> : null}
        </div>

        {/* ここから先がクライアント境界。Product（ドメイン型）だけを props で渡す */}
        <ProductPurchasePanel product={product} />

        <section aria-labelledby="description-heading" className={styles.description}>
          <h2 id="description-heading" className={styles.sectionTitle}>
            商品説明
          </h2>
          <ProductDescription html={product.descriptionHtml} />
        </section>
      </div>
    </div>
  );
}
```

**このファイルの役割**

Step 4 から変わらず、サーバーで商品を取得して詳細ページを描く Server Component です。このステップでは、取得した `Product` を、クライアント境界の入口（`ProductPurchasePanel`）にそのまま渡すところだけが増えました。

**ブロックごとの説明（変わったところ）**

- **ページ自体は Server Component のまま**：`page.tsx` には `'use client'` を書きません。商品の取得（`getProduct`）・メタデータ・SOLD OUT バッジ・商品説明はサーバーで描き、クライアントに送る JavaScript は、選択が必要な `ProductPurchasePanel` の分だけになります。
- **サーバーからクライアントへ渡す props は、シリアライズできる値だけ**：Server Component から Client Component に渡す props は、サーバーで一度データの形（文字列）に変換されてブラウザに送られます（この変換を**シリアライズ**と言います）。だから、関数（Server Action を除く）やクラスのインスタンスのような、データの形にできない値は渡せません。`Product` は、Step 2 の mapper が作った**ドメインのプレーンなオブジェクト**（文字列・数値・真偽値・配列・ただのオブジェクトだけでできている）なので、そのまま渡せます。`Money` も `{ amount, currencyCode }` のただのオブジェクトで、`VariantId` などのブランド型も中身はただの文字列です。
- **`Product` を渡すのはここだけ**：設計書 §7.3 の 5 のとおり、バリエーションまで含む `Product` を渡すのは詳細画面の `ProductPurchasePanel` だけです。一覧やトップでは Step 4 の `ProductSummary`（variants を持たない軽い形）を使います。
- **置く場所**：価格のすぐ下に置いたのは、「値段を見て → 選んで → 追加する」の順に、上から下へ目が流れるようにするためです。商品説明はその後ろに残しています。

**つまずきやすい点**

- **`ProductPurchasePanel` の代わりに `VariantSelector` を直接置かない**：4.1 で説明したとおり、`VariantSelector` には `'use client'` が無いので、ここから直接使うと Server Component として描かれ、`onSelect` に関数を渡せずエラーになります。クライアントの部品は入口を通して使います。
- **`Product` から必要なものだけを抜き出して渡したくなるが、しない**：`ProductPurchasePanel` の props は設計書 §7.2 で `{ product: Product }` と決めています。ページで `options` と `variants` だけを渡す形にすると、ページがルールの入力を組み立てることになり、ルールの置き場所が2か所に分かれます。

**設計書の Step 5 の欄との関係**

設計書 §8.3 の Step 5 の「やること」には `ProductGallery` もありますが、サムネイルの切り替えを含めて Step 4 で作り済みです（設計書 §8.3 Step 4「サムネ切替はここで入れてよい」）。このステップでは変えません。

## 6. 動作確認

### 6.1 型チェック

TypeScript の型エラーが無いことを確かめます。判別共用体の絞り込み（`if (addability.canAdd)`）を外すなどの間違いがあれば、ここで見つかります。

```powershell
npm run typecheck
```

エラーが1つも出ずに終われば成功です。`Property 'variantId' does not exist on type …` と出たら、`canAdd` で絞り込む前に `variantId` を読んでいます（4.5）。`Function lacks ending return statement` と出たら、`toAddability` の `switch` に足りない `case` があります（2.9）。

### 6.2 lint

ESLint のルール違反が無いことを確かめます。

```powershell
npm run lint
```

何も出力されずに終われば成功です。`react-hooks` に関する警告が出たら、`useState` を `if` の中や関数の途中で呼んでいないかを確かめてください。

### 6.3 テスト

すべてのテストを実行します。Step 4 までの 10 ファイル・67 件に、このステップの 2 ファイル・18 件（`selection.test.ts` の13件と `ProductPurchasePanel.test.tsx` の5件）が加わります。

```powershell
npm run test
```

期待する結果：

- 「Test Files 12 passed (12)」
- 「Tests 85 passed (85)」

数が合わないときは、テストファイルの置き場所（`src/**/*.test.{ts,tsx}` に一致するか）と、ファイル名の綴りを確かめてください。

### 6.4 ビルド

本番用のビルドが通ることを確かめます。Client Component に渡せない値を渡している、サーバー専用のものを Client Component から import している、といった境界の間違いはここで見つかります。

```powershell
npm run build
```

期待する結果：ビルドが成功し、ルートの一覧で `/`・`/products`・`/products/[handle]` が動的（ƒ）、`/_not-found` が静的（○）になっています（Step 4 と同じ）。「`useState` は Client Component でしか使えない」という意味のエラー（`You're importing a component that needs` で始まるもの）が出たら、`ProductPurchasePanel.tsx` の1行目の `"use client"` を確かめてください。

### 6.5 ブラウザで確かめる

開発サーバーを起動します。Step 1 で作った `.env.local` に実ストアの値が入っている必要があります。

```powershell
npm run dev
```

「Ready」と出たら、ブラウザで http://localhost:3000 を開きます。止めるときは、このターミナルで Ctrl + C を押します。

以下の URL の handle（`organic-cotton-tee` など）は fixture の値です。**自分のストアの商品の handle に読み替えてください**（商品一覧のカードから詳細に移ると、アドレスバーで handle が分かります）。

**Tシャツ（カラー × サイズ、ホワイト/M だけ在庫0）**：http://localhost:3000/products/organic-cotton-tee

1. 開いた直後：カラー・サイズのどのボタンにも「在庫なし」は付いておらず、ボタンの下に「カラーとサイズを選んでください」、「カートに追加」は無効（薄く、押せない）。
2. 「ホワイト」を押す：ホワイトが塗りつぶしの見た目になり、「カラー：ホワイト」と表示される。サイズの M に斜線と「在庫なし」の文字が付く。M は押せる。
3. 「M」を押す：M が選択中の見た目になり、「この組み合わせは在庫切れです」（赤い文字）、「カートに追加」は無効のまま。
4. 「ブラック」を押す：「在庫あり」と出て、「カートに追加」が有効になる。M を選んだままなので、今度はカラーのホワイトに「在庫なし」が付く（逆向きの判定）。
5. 「カートに追加」を押す：**何も起きません**。このステップでは追加処理をつないでいないためで、正しい動きです（Step 6 でつなぎます）。

**キャップ（サイズが ONE SIZE だけ）**：http://localhost:3000/products/cotton-cap

- 開いた直後から、サイズの「ONE SIZE」が選択中の見た目で、「サイズ：ONE SIZE」と表示されている。案内は「カラーを選んでください」。
- カラーを1つ押すと「在庫あり」になり、「カートに追加」が有効になる。

**カラーだけの商品**：http://localhost:3000/products/canvas-tote-bag

- 「サイズ」のまとまりが無く、案内は「カラーを選んでください」。
- カラーを押すと「在庫あり」になり、「カートに追加」が有効になる。

**キーボードだけで選ぶ**（Tシャツのページで）

1. アドレスバーをクリックしてから Tab キーを何回か押し、カラーのボタンまでフォーカスを移す。フォーカスのあるボタンに青い枠が出る。
2. Space キーか Enter キーで押す。マウスで押したときと同じように選択される。
3. Tab で M まで進む。在庫なしの M にもフォーカスが止まり、Space/Enter で選べる（`disabled` にしていないため）。

読み上げの名前を確かめたいときは、Chrome の開発者ツール（F12）の「Elements」でボタンを選び、右側の「Accessibility」タブを開くと、Name に「サイズ M 在庫なし」、Pressed の状態が表示されます。

**実ストアで在庫0のバリエーションを作る方法**

自分のストアに在庫0のバリエーションが無いと、手順 2・3 が確かめられません。Shopify の管理画面で商品を開き、対象のバリエーション（例：Tシャツのホワイト/M）の**在庫数を 0** にし、**「在庫切れの場合も販売を続ける」をオフ**にします（「在庫を追跡する」はオン）。こうすると、そのバリエーションは Storefront API で `availableForSale: false` になります（要件定義書 §7.3）。Step 3 で設定したとおり、商品詳細のデータは 60 秒キャッシュされるので、管理画面で変えてからページに反映されるまで最大 1 分ほどかかります。

### 6.6 要件定義書 §4.3 の受け入れ条件との関係

要件定義書 §4.3「**在庫切れの組み合わせは選べない／『在庫なし』と分かる（テキストでも）**」が、このステップで確認できます。

- 「『在庫なし』と分かる（テキストでも）」：6.5 の手順 2 で、M のボタンに「在庫なし」の**文字**が出ること、読み上げの名前にも「在庫なし」が入ること（6.5 の開発者ツール、4.8 のテスト）で確かめられます。
- 「選べない」：設計書 §0.4 ② で、「ボタンとしては押せるが、その組み合わせでは**カートに追加できない**」と具体化しています。ボタンを無効にすると「この組み合わせは在庫切れです」の案内（要件定義書 §4.2 S-03）に到達できなくなるためです。6.5 の手順 3 で、在庫切れの組み合わせでは「カートに追加」が無効になる（＝買う対象として選べない）ことを確かめます。

あわせて、§4.3「キーボードだけで『商品選択 → カート追加 → …』まで到達できる」のうち、**商品選択**の部分（6.5 のキーボードの手順）がここで確認できます。カート追加から先は Step 6・7 で確かめます。

## 7. コミットとプルリクエスト

このステップは3つのコミットに分けます。「ルール」「部品」「ページへの組み込み」の順にすると、レビューする人が「ルールが正しいか」「描き方が正しいか」「どこに置いたか」を別々に見られるからです。

| 順番 | コミット | 入れるファイル |
| --- | --- | --- |
| ① | `feat: バリエーション選択ロジックとテストを追加` | `src/domain/selection.ts`、`src/domain/selection.test.ts`、`src/test/products.ts` |
| ② | `feat: バリエーション選択 UI の部品とテストを追加` | `src/components/product/` の8ファイル（`VariantSelector`・`AvailabilityMessage`・`AddToCartButton`・`ProductPurchasePanel` の tsx・css・テスト） |
| ③ | `feat: 商品詳細ページに購入パネルを組み込む` | `src/app/products/[handle]/page.tsx` |

まず、変更したファイルを確かめます。

```powershell
git status
```

「Untracked files」に `src/domain/selection.ts`・`src/domain/selection.test.ts`・`src/test/products.ts`・`src/components/product/` の新しいファイル、「Changes not staged for commit」に `src/app/products/[handle]/page.tsx` が出ていれば想定どおりです。`src/components/product/` は、フォルダの中に Step 4 のファイルもあるので、新しいファイルだけが個別に一覧に出ます。`.env.local` が出ていたら、`.gitignore` を確かめてください（Git に入れてはいけません）。

**① 選択のロジックとテスト**

```powershell
git add src/domain/selection.ts src/domain/selection.test.ts src/test/products.ts
```

何も出力されなければ成功です。

```powershell
git commit -m "feat: バリエーション選択ロジックとテストを追加"
```

「3 files changed」と出れば成功です。

**② 選択 UI の部品とテスト**

`src/components/product/` の中で変わったのはこのステップの新しいファイルだけなので、フォルダ単位で追加します。

```powershell
git add src/components/product
```

何も出力されなければ成功です。

```powershell
git commit -m "feat: バリエーション選択 UI の部品とテストを追加"
```

「8 files changed」と出れば成功です。数が違うときは、`git status` で Step 4 のファイルを書き換えていないか確かめてください。

**③ 詳細ページへの組み込み**

パスに `[` `]` が含まれるので、引用符で囲みます。

```powershell
git add "src/app/products/[handle]/page.tsx"
```

何も出力されなければ成功です。

```powershell
git commit -m "feat: 商品詳細ページに購入パネルを組み込む"
```

「1 file changed」と出れば成功です。最後に `git status` で「nothing to commit, working tree clean」になっていることを確かめます。

```powershell
git status
```

**push とプルリクエスト**

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-05-variant-selection
```

最後に「branch 'feat/step-05-variant-selection' set up to track 'origin/feat/step-05-variant-selection'」と出れば成功です。

GitHub のリポジトリのページを開くと「feat/step-05-variant-selection had recent pushes」と出るので、「Compare & pull request」を押します。base が `main`、compare が `feat/step-05-variant-selection` になっていることを確かめて、タイトルと本文を入れ、「Create pull request」を押します。

PR タイトル：

```
feat: バリエーション選択と在庫切れ表示を追加
```

PR 本文：

```markdown
## 変更内容

- `src/domain/selection.ts`：バリエーション選択のルールを純粋関数にした（`initialSelection`・`selectOption`・`getOptionChoiceGroups`・`resolveSelection`・`toAddability`）。結果は判別共用体 `SelectionResult`・`Addability` で返し、`canAdd: true` のときだけ `variantId` を持つ
- `src/test/products.ts`：fixture → Zod → mapper を通したテスト用の `Product` を作るヘルパー
- `VariantSelector`・`AvailabilityMessage`・`AddToCartButton`・`ProductPurchasePanel`（`'use client'` はこれだけ）を追加
- 商品詳細ページに `ProductPurchasePanel` を組み込んだ
- 「カートに追加」はまだ何もしない（Step 6 で Server Action につなぐ）

## 確認したこと

- `npm run typecheck` / `npm run lint` が通る
- `npm run test`：Test Files 12 passed (12)、Tests 85 passed (85)
- `npm run build` が通る（`/` `/products` `/products/[handle]` は動的）
- Tシャツ：ホワイト→M に「在庫なし」（文字・読み上げ）、押せる。ホワイト＋M で「この組み合わせは在庫切れです」＋追加ボタン無効。ブラック＋M で追加ボタン有効
- 未選択で「カラーとサイズを選んでください」
- キャップ：ONE SIZE が最初から選択済み。トートバッグ：「カラーを選んでください」
- キーボード（Tab・Space/Enter）だけで選べる

## 対応する設計書の節

- §4.1（起きてはいけない状態を型で作れなくする）
- §4.6（`domain/selection.ts` の型）
- §7.2・§7.3（コンポーネントの責務と props 境界、`'use client'` の入口）
- §7.4（ロジックの位置・在庫なしの見せ方・テストの表 #1〜#8）
- §8.3 Step 5

## レビューで見てほしい点

- 在庫なしの選択肢を `disabled` にせず、文字と `aria-label` で「在庫なし」を伝えている判断（設計書 §0.4 ②）
- `getOptionChoiceGroups` の「他のオプションの選択はそのままに、その値を選んだとしたら」の判定が、未選択・逆向き（サイズを先に選ぶ）でも期待どおりか
- コンポーネントの中にルールの `if` が入り込んでいないか（設計書 §7.3 の 3）
```

PR を作ると GitHub Actions の CI（Step 1 の `ci.yml`）が動きます。PR の画面の下の方のチェックがすべて緑（✓）になるまで待ちます。赤（×）になったら「Details」からログを開き、手元で同じコマンド（`npm run typecheck` など）を実行して直し、コミットして push し直します。

緑になったら、「Merge pull request」の横の ▼ で「**Create a merge commit**」を選び、「Merge pull request」→「Confirm merge」を押します。

マージしたら、手元を `main` に戻します。

```powershell
git switch main
```

「Switched to branch 'main'」と出れば成功です。

GitHub でマージした内容を手元の `main` に取り込みます。

```powershell
git pull
```

「Fast-forward」と出て、このステップのファイルが取り込まれれば成功です。次の Step 6 のブランチは、この `main` から作ります。

## このステップのまとめ

- バリエーション選択のルールは `src/domain/selection.ts` の純粋関数だけに置きました。コンポーネントは結果を描くだけなので、ルールはブラウザなしの単体テスト（設計書 §7.4 の表 #1〜#8 と追加の5件）で固められます。
- `SelectionResult` と `Addability` を判別共用体にしたことで、「在庫切れなのに追加できる」「選択途中なのに追加できる」状態は型の上で書けなくなりました。`AddToCartButton` で `variantId` を読むには `canAdd` の確認が必須です。
- 選択肢の状態は「他のオプションの選択はそのままに、その値を選んだとしたら在庫のある組み合わせが残るか」で決めます。未選択のとき・どちらの順で選んだときも、同じ1つの関数で正しく出ます。値が1つのオプション（ONE SIZE）は最初から選び、カラーだけの商品はカラーだけを選ばせます。
- `'use client'` は入口の `ProductPurchasePanel` だけに書き、サーバーの page からはシリアライズできるドメインのオブジェクト（`Product`）だけを渡しました。選択状態は `useState(() => initialSelection(product))` の遅延初期化で作ります。
- 在庫なしのボタンは押せるまま、文字と `aria-label` で「在庫なし」を伝え、選んだ組み合わせが在庫切れなら「この組み合わせは在庫切れです」（`role="status"`＋`aria-live="polite"`）と追加ボタンの無効で知らせます。`fieldset`/`legend`・`aria-pressed`・枠の太さと塗りで、色だけに頼らない表示にしました。
- 「カートに追加」は、まだ押しても何も起きません。次の Step 6 では、カートの Cookie と Shopify のカート API、Server Action を作り、このボタンをつなぎます。
