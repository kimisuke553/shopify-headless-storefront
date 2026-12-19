# Step 7：カートの画面とチェックアウトへの受け渡し

> ブランチ：`feat/step-07-cart-ui`
> 対応する設計書：§2.5 ②, §3.1, §6.1, §6.2, §7.1, §7.2, §7.3, §8.3（Step 7） ／ 要件定義書：§4.2（S-04・S-05）, §4.3, §6.2, §7.6

## このステップの目的

Step 6 で、カートの読み書きはすべてサーバー側（Server Action と HttpOnly Cookie）で動くようになりました。ただし画面は「カートに追加しました（カートの中身：N点）」という文字が出るだけの仮のものでした。

このステップでは、カートの**画面側**を作ります。

- ヘッダーにカートボタン（件数バッジ付き）を置く。
- 画面の右から開くカートのドロワー（引き出しのように横から出てくるパネル）と、`/cart` ページを作る。中身の表示は1つの部品を共有する。
- 数量の −／＋、行の削除、空のときの表示を作る。
- 「購入に進む」で Shopify のチェックアウトへ同じタブで移り、テスト決済で注文を完了させる。
- 商品詳細の「カートに追加」をドロワーにつなぐ（追加したらドロワーが開き、バッジが増える）。

これで、要件定義書 §4.3 の「トップ → 一覧 → 詳細 → カート追加 → ドロワー → `/cart` → チェックアウト → テスト決済で注文完了」が端から端まで通ります。

## 学べること

- **provider＋スロット**：クライアントの状態を持つ部品でアプリ全体を包んでも、`children` として渡したページの中身はサーバーのまま描かれる、という App Router の組み立て方。
- **React の Context の作法**：値を `useMemo`、関数を `useCallback` でまとめる理由。provider の外で使われたら例外にする `useCart()`。
- **`'use client'` を書く場所**：境界の入口のファイルにだけ書き、内側の部品には書かない理由。
- **`useTransition` の pending**で処理中を表し、二重送信を防ぐ。
- **Server Action の返り値で画面を丸ごと置き換える**（楽観的更新をしない・`revalidatePath` を呼ばない）。
- **`<dialog>`＋`showModal()`** に任せられるアクセシビリティ（フォーカス・Esc・背景の不活性化・フォーカスの戻り）と、React の state との同期。
- **`aria-live`** で、目に見えない読み上げ用の知らせを出す。
- **ルートレイアウトの `try/catch` と `unstable_rethrow`**：Next.js の内部の例外を握りつぶさない。
- **外部サイトへの移動は `window.location.assign`**。

## なぜこの順番なのか

1. **CartUiProvider（状態の入れ物）が最初**です。カートの部品はどれも `useCart()` で状態を読むので、入れ物が無いと何も作れません。
2. 次に**小さな部品**（CartNotice・CartEmpty・QuantityStepper・RemoveLineButton）。状態を持たず、props を受けて描くだけなので、単体で作ってテストできます。
3. それを組み合わせて**行（CartLineItem）→ 購入ボタン（CheckoutButton）→ 中身（CartContents）**。使われる側（依存される側）から順に作ります。
4. 中身ができたら、それを入れる**2つの器（CartView と CartDrawer）**。
5. 器を開く**入口（CartButton → Header）**と、全体を包む **layout**。ここで初めて画面にカートが現れます。
6. layout の provider があってはじめて `/cart` ページが動くので、**`app/cart/page.tsx`** はその後。
7. 最後に、Step 6 の仮の表示を外して**「カートに追加」をドロワーにつなぐ**。ここは provider・ドロワー・カートボタンがすべてそろっていないと確かめられません。

## 完了チェックリスト

- [ ] `feat/step-07-cart-ui` ブランチを main から作った
- [ ] `CartUiProvider` と小さな部品（`CartNotice`・`CartEmpty`・`QuantityStepper`＋テスト・`RemoveLineButton`）を作った
- [ ] `CartLineItem`・`CheckoutButton`・`CartContents`・`CartView`・`CartDrawer` を作った
- [ ] `CartButton` を作り、`Header` に置いた
- [ ] `layout.tsx` で `getCart()` を読み、`CartUiProvider` と `CartDrawer` を置いた（`try/catch`＋`unstable_rethrow`）
- [ ] `app/cart/page.tsx` を作った（`robots: { index: false }`）
- [ ] `ProductPurchasePanel` の成功時の処理を `applyCart`・`announce`・`openCart` に置き換え、CSS とテストを直した
- [ ] `npm run typecheck` がエラーなし
- [ ] `npm run lint` がエラーなし
- [ ] `npm run test` が Test Files 18 passed (18)・Tests 142 passed (142)
- [ ] `npm run build` が成功し、`/cart` を含む全ルートが ƒ（動的）
- [ ] ブラウザで、追加 → ドロワー → Esc → カートボタン → `/cart` → リロード → 数量 −／＋ → 削除 → 空の表示 → 購入に進む → テストカード `1` で注文完了、まで確かめた
- [ ] 管理画面の注文一覧にテスト注文が入っているのを確かめた
- [ ] キーボードだけ（Tab・Enter・Space・Esc）で一周できた
- [ ] 幅 375px で横スクロールが出ないことを確かめた
- [ ] 3つのコミットに分けて push し、PR を作った
- [ ] CI が緑になり、「Create a merge commit」でマージした
- [ ] `main` に戻って `git pull` した

## 1. ブランチを作る

Step 6 をマージした最新の main から、このステップのブランチを作ります。まず main に移ります。

```powershell
git switch main
```

`Switched to branch 'main'`（すでに main なら `Already on 'main'`）と出れば成功です。

GitHub 上の最新（Step 6 のマージ）を取り込みます。

```powershell
git pull
```

`Fast-forward` か `Already up to date.` と出れば成功です。コンフリクトが出たら、main で直接ファイルを書き換えていないかを疑ってください。

このステップのブランチを作って移ります。

```powershell
git switch -c feat/step-07-cart-ui
```

`Switched to a new branch 'feat/step-07-cart-ui'` と出れば成功です。

## 2. カートの画面側の状態（CartUiProvider）

### 2.1 状態の入れ物を作る

新規作成です。`src/components/cart/CartUiProvider.tsx` に置きます。カートの「画面に出すコピー」・ドロワーの開閉・Shopify からの知らせ・読み上げ用の一言を、アプリ全体で共有するための入れ物（provider）です。

#### `src/components/cart/CartUiProvider.tsx`

```tsx
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { Cart, CartNotice } from "@/domain/cart";
import { VisuallyHidden } from "@/components/ui/VisuallyHidden";

interface CartUiContextValue {
  /** 画面に出すカート（カート ID は含まない） */
  readonly cart: Cart;
  /** 直近の操作で Shopify が自動調整したことの知らせ */
  readonly notices: readonly CartNotice[];
  /** ドロワーが開いているか */
  readonly isOpen: boolean;
  readonly openCart: () => void;
  readonly closeCart: () => void;
  /** Server Action の返り値（最新のカート）で、画面のカートを丸ごと置き換える */
  readonly applyCart: (cart: Cart, notices: readonly CartNotice[]) => void;
  /** 読み上げ（スクリーンリーダー）にだけ伝える一言 */
  readonly announcement: string;
  readonly announce: (message: string) => void;
  /** ヘッダーのカートボタン。ドロワーを閉じたあとのフォーカスの戻り先に使う */
  readonly cartButtonRef: RefObject<HTMLButtonElement | null>;
}

const CartUiContext = createContext<CartUiContextValue | null>(null);

interface CartUiProviderProps {
  /** layout（サーバー）が Cookie から読んだカート。最初の表示に使う */
  readonly initialCart: Cart;
  readonly children: ReactNode;
}

/**
 * カートの「画面側の状態」を持つ入れ物（クライアント境界の入口）。
 * - 持つのは表示用のコピーだけ。本物のカートは Shopify にあり、操作は必ず Server Action を通す。
 * - children は layout から渡される「スロット」。ここを通っても、ページの中身はサーバーのまま描かれる。
 */
export function CartUiProvider({ initialCart, children }: CartUiProviderProps) {
  const [cart, setCart] = useState<Cart>(initialCart);
  const [notices, setNotices] = useState<readonly CartNotice[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const cartButtonRef = useRef<HTMLButtonElement>(null);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const applyCart = useCallback((nextCart: Cart, nextNotices: readonly CartNotice[]) => {
    setCart(nextCart);
    setNotices(nextNotices);
  }, []);
  const announce = useCallback((message: string) => setAnnouncement(message), []);

  // 毎回新しいオブジェクトを作ると、使っている部品がすべて描き直されるので useMemo でまとめる
  const value = useMemo(
    () => ({
      cart,
      notices,
      isOpen,
      openCart,
      closeCart,
      applyCart,
      announcement,
      announce,
      cartButtonRef,
    }),
    [cart, notices, isOpen, openCart, closeCart, applyCart, announcement, announce],
  );

  return (
    <CartUiContext value={value}>
      {children}
      {/* ドロワーが開いている間は、読み上げの枠をドロワーの中（CartDrawer）に置く */}
      {isOpen ? null : <CartAnnouncer />}
    </CartUiContext>
  );
}

/**
 * 「カートに追加しました」などを読み上げで伝える枠（画面には見えない）。
 * showModal() で開いたドロワーの外側は不活性になり、そこにある枠の読み上げは届かない。
 * だから、ドロワーが閉じている間は provider が、開いている間は CartDrawer が、この枠を置く。
 */
export function CartAnnouncer() {
  const { announcement } = useCart();
  return (
    <div role="status" aria-live="polite">
      <VisuallyHidden>{announcement}</VisuallyHidden>
    </div>
  );
}

/** カートの状態と操作を読む。CartUiProvider の内側でだけ使える */
export function useCart(): CartUiContextValue {
  const context = useContext(CartUiContext);
  if (context === null) {
    throw new Error("useCart は CartUiProvider の内側で使ってください");
  }
  return context;
}
```

**このファイルの役割**

設計書 §6.2「状態の持ち主マップ」のうち、React（クライアント）が持つと決めた「カートドロワーの開閉」と「カートの表示コピー（行・件数・小計）」をここに集めます。**カートの真実（正しい中身）は Shopify にあり**、ここにあるのは表示のためのコピーだけです。コピーを書き換えるのは、Server Action が返してきた最新のカートを受け取ったときだけです。

**`"use client"` と import**

- 先頭の `"use client"` は、「このファイルから先はブラウザでも動く部品（Client Component）になる」という境界の宣言です。`useState` や Context はブラウザで動く仕組みなので、Server Component では使えません。このファイルはサーバーの `layout.tsx` から直接 import されるので、ここが**境界の入口**になります（設計書 §7.3 ルール4）。
- import しているのは React と、`@/domain/cart` の**型だけ**（`import type`）と、Step 4 で作った `VisuallyHidden` です。`services/`・`server/` は import しません（設計書 §2.1・§7.3 ルール2）。カート ID はそもそも `Cart` 型に無い（Step 6 で説明した設計）ので、ここにうっかり入ることもありません。

**`CartUiContextValue`（Context で配る値の型）**

Context（React の、親から深い子へ props を手渡しせずに値を届ける仕組み）で配る中身の型です。

- `cart`・`notices`・`isOpen` は読むための値、`openCart`・`closeCart`・`applyCart`・`announce` は操作するための関数です。
- すべて `readonly` にしているのは、使う側が `context.cart = …` のように直接書き換えるのを型で防ぐためです。書き換えは必ず `applyCart` を通します。
- `cartButtonRef` はヘッダーのカートボタンの DOM 要素への参照です。ドロワーを閉じたとき、フォーカスの戻り先が無ければここへ戻すために使います（後の 5.2 で説明する「設計書からの変更点」#16）。

**`createContext<CartUiContextValue | null>(null)`**

初期値を `null` にしています。provider の外では本物の値が無いので、「無い」ことを `null` ではっきり表すためです。ここに仮の値（空のカートと何もしない関数）を入れる書き方もありますが、それだと provider の外で使ったときにエラーにならず、「ボタンを押しても何も起きない」という気づきにくいバグになります。これを防ぐのが、下の `useCart()` です。

**`CartUiProvider` の中身**

- `useState<Cart>(initialCart)`：最初の表示は、layout（サーバー）が Cookie から読んだカートです。リロードしたときにカートが残って見えるのは、layout が毎回 Shopify から取り直してここに渡すからです（設計書 §2.5 ③）。
- `useState<readonly CartNotice[]>([])`：Shopify が在庫の都合で数量を変えた、などの知らせ（Step 6 で説明した `warnings` を日本語にしたもの）。最初は空です。
- `announcement`：読み上げにだけ伝える一言（「〜をカートに追加しました」など）。
- `useRef<HTMLButtonElement>(null)`：カートボタンの参照。ref（再描画しても同じ箱が保たれる入れ物）なので、中身が変わっても再描画は起きません。

**`useCallback` と `useMemo` でまとめる理由**

```tsx
  const openCart = useCallback(() => setIsOpen(true), []);
```

関数コンポーネントは描き直されるたびに中の関数を作り直します。関数は作り直すと「別のもの」として扱われるので、そのまま Context の値に入れると、値の中身が何も変わっていなくても「変わった」と判定されます。`useCallback`（関数を、依存する値が変わらない限り同じものとして使い回すフック）で包むと、同じ関数を使い回せます。ここではどの関数も `setState` しか使わず、`setState` は React が同じものを保証しているので、依存の配列は `[]` で足ります。

```tsx
  const value = useMemo(
    () => ({
      cart,
      notices,
      isOpen,
      openCart,
      closeCart,
      applyCart,
      announcement,
      announce,
      cartButtonRef,
    }),
    [cart, notices, isOpen, openCart, closeCart, applyCart, announcement, announce],
  );
```

Context は、渡した値が前回と「別のオブジェクト」なら、`useCart()` を使っている部品をすべて描き直します。`{ … }` を毎回そのまま書くと、毎回新しいオブジェクトになるので、関係ない描き直しのたびにヘッダーのボタンやドロワーまで描き直されます。`useMemo`（計算結果を、依存する値が変わらない限り使い回すフック）で包むと、`cart`・`notices`・`isOpen`・`announcement` のどれかが変わったときだけ新しい値になります。`cartButtonRef` は ref で、いつも同じオブジェクトなので依存の配列に入れていません。

**JSX：`<CartUiContext value={value}>` とスロット**

- React 19 では、Context そのものを `<CartUiContext value={…}>` と書いて provider にできます（以前の `<CartUiContext.Provider>` の書き方も動きます）。
- `{children}` がこの設計の中心の**スロット**です。layout はページの中身（Server Component）を `children` としてここに渡します。Client Component の中に置かれても、`children` として**外から渡されたもの**は、サーバーで描き終わった結果がそのまま入るだけなので、ページの中身はサーバーのまま描かれます（設計書 §7.1「`children` はスロットとして渡すので、ページの中身はサーバーのまま」）。もし provider の中で `import` して `<ProductPage />` と書いていたら、そのページはクライアントの部品になってしまいます。「import して書く」と「children で受け取る」の違いが、サーバーかクライアントかを分けます。
- `{isOpen ? null : <CartAnnouncer />}`：ドロワーが閉じている間だけ、読み上げの枠（下の `CartAnnouncer`）をここに置きます。開いている間は `CartDrawer` がドロワーの中に置きます。理由は下の `CartAnnouncer` の説明で。

**`CartAnnouncer`：読み上げの枠**

- `<div role="status" aria-live="polite">` は**ライブリージョン**（中の文字が変わったとき、スクリーンリーダーが読み上げてくれる領域）です。`polite` は「いま読んでいるものが終わってから読む」という意味です。中身は `VisuallyHidden` で画面からは隠し、読み上げにだけ伝えます。要件定義書 §6.2「カート追加・削除の結果がスクリーンリーダーにも伝わる（ライブリージョン）」に対応します。
- 文言は provider の `announcement`（state）に1つだけ持ち、枠はそれを表示するだけです。「追加しました」と言いたい部品（商品詳細のパネル、ドロワーの中身、`/cart` の中身）はばらばらの場所にあるので、どこからでも `announce()` で同じ文言に書き込めるようにしています。
- **枠を置く場所を、ドロワーの開閉で切り替える理由**：`showModal()` で開いたドロワーの外側は**不活性**（操作も読み上げもできない状態）になります。外側に枠を置いたままだと、ドロワーの中で数量を変えても「数量を 3 にしました」が読み上げに届きません。そこで、閉じている間は provider（ページ側）、開いている間はドロワーの内側に置きます。
- ドロワーが開いた直後に新しく現れた枠は、まだ「後から文字が変わった」状態ではないので、追加の直後の「〜を追加しました」は読まれないことがあります。そのときは、開いたドロワーの名前「カート（N点）」が読み上げられるので、それで追加が伝わります。

**`useCart()`：provider の外で使われたら例外にする**

```tsx
  if (context === null) {
    throw new Error("useCart は CartUiProvider の内側で使ってください");
  }
```

理由は2つです。

1. **間違いにすぐ気づける**：provider の外で使うのは配線のミスです。黙って動かないより、開発中に画面が落ちて理由が出るほうが早く直せます。
2. **型が楽になる**：ここで `null` を取り除くので、`useCart()` の返り値の型は `CartUiContextValue`（`null` を含まない）になります。使う側で毎回 `if (context === null)` を書かずに済みます。

**つまずきやすい点**

- **「provider が `'use client'` だから、アプリ全体がクライアントになってしまうのでは」**と心配になりますが、なりません。境界の内側になるのは、このファイルが **import しているもの**だけです。`children` で受け取ったものは含まれません。
- **`useMemo` を外しても動きます**。ただ、カートの状態と関係ない描き直しのたびに、`useCart()` を使う部品がすべて描き直されます。いまは部品が少ないので体感できませんが、「Context の値は `useMemo` でまとめる」は習慣にしておくほうが安全です。
- **`announce` に同じ文を続けて渡すと、2回目は読み上げられないことがあります**。state が同じ文字列のままだと React は描き直さず、ライブリージョンの文字も変わらないからです。このステップの文言は商品名や数量を含むので、たいていは変わります。

## 3. カートの小さな部品

### 3.1 Shopify からの知らせ（CartNotice）

新規作成です。`src/components/cart/CartNotice.tsx` に置きます。Shopify が在庫の都合で数量を減らした、追加できなかった、などの知らせを出す部品です。

#### `src/components/cart/CartNotice.tsx`

```tsx
import type { CartNotice as CartNoticeData } from "@/domain/cart";
import styles from "./CartNotice.module.css";

interface CartNoticeProps {
  readonly notices: readonly CartNoticeData[];
}

/**
 * Shopify が在庫の都合で数量を変えた・追加できなかった、などの知らせ（エラーではない）。
 * 中身が空でも枠（aria-live）は置いておく。後から文字が入ったときに読み上げられるようにするため。
 */
export function CartNotice({ notices }: CartNoticeProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={notices.length > 0 ? styles.notice : undefined}
    >
      {notices.length > 0 ? (
        <ul className={styles.list}>
          {notices.map((notice, index) => (
            <li key={`${notice.code}-${notice.targetLineId ?? "cart"}-${index}`}>
              {notice.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
```

**このファイルの役割**

Step 6 で、Shopify の `warnings`（操作は成功したが、Shopify が自動で調整したこと）を、画面に出してよい日本語の `CartNotice` に変換しました。それをリストで見せるだけの部品です。エラーではないので、赤い文字ではなく、目立つ枠の「お知らせ」として出します。

**import：`CartNotice as CartNoticeData`（設計書からの変更点 #14）**

```tsx
import type { CartNotice as CartNoticeData } from "@/domain/cart";
```

設計書では、ドメインの型（`domain/cart.ts` の `CartNotice`）と、この部品（`CartNotice.tsx` の `CartNotice`）が**同じ名前**です。1つのファイルの中で同じ名前を2つ使うことはできないので、型のほうを `CartNoticeData` という別名で読み込みます。設計書のファイル名・型名のどちらも変えずに済ませるための工夫で、設計書 §7.2 の表と矛盾しないようにしています。

**props と JSX**

- `notices: readonly CartNoticeData[]`：domain の型だけを受けます（設計書 §7.3 ルール1）。
- `role="status" aria-live="polite"` の `<div>` は、**中身が空でも必ず置きます**。ライブリージョンは「先にあって、後から中身が変わる」ときに読み上げられるので、知らせが来たときに初めて枠ごと現れる作りだと、読み上げられないことがあります。
- 枠の見た目（`styles.notice`）は、知らせがあるときだけ付けます。空のときに余白だけの枠が見えないようにするためです。
- `key` は `code`・`targetLineId`・番号を組み合わせています。同じ行に同じ種類の知らせが2つ来ることは考えにくいですが、`key` の重複は React の警告になるので、番号まで入れて必ずばらばらにしています。

#### `src/components/cart/CartNotice.module.css`

```css
.notice {
  padding: var(--space-3);
  border-left: 4px solid var(--color-accent);
  background: var(--color-surface);
  font-size: var(--font-size-sm);
}

.list {
  margin: 0;
  padding-left: var(--space-4);
}
```

**CSS のポイント**

- `border-left: 4px solid var(--color-accent)`：左に太い線を入れて「お知らせ」だと分かるようにします。色だけで伝えないよう、文字そのもので内容を言っています（要件定義書 §6.2「色だけで状態を伝えない」）。
- `.list` の `padding-left` は、リストの「・」が枠からはみ出さないための余白です。

**つまずきやすい点**

- **`CartNotice` を同じ名前のまま `import type { CartNotice }` と書くと**、`export function CartNotice` と名前がぶつかり、TypeScript が「重複した識別子」のエラーを出します。`as` で別名にするのが解決です。

### 3.2 空のカート（CartEmpty）

新規作成です。`src/components/cart/CartEmpty.tsx` に置きます。カートに何も入っていないときの表示です。

#### `src/components/cart/CartEmpty.tsx`

```tsx
import Link from "next/link";
import styles from "./CartEmpty.module.css";

interface CartEmptyProps {
  /** ドロワーの中で使うとき、リンクを押したらドロワーを閉じる */
  readonly onNavigate?: () => void;
}

/** 空のカート。「購入に進む」は出さない */
export function CartEmpty({ onNavigate }: CartEmptyProps) {
  return (
    <div className={styles.empty}>
      <p className={styles.message}>カートは空です</p>
      <Link href="/products" className={styles.link} onClick={onNavigate}>
        商品を見る
      </Link>
    </div>
  );
}
```

**このファイルの役割**

要件定義書 §4.2 S-04「空のとき：『カートは空です』と『商品を見る』リンクを出す。『購入に進む』は出さない」をそのまま形にします。「購入に進む」を**出さない**のは、空のカートでは押しても意味が無く、押せないボタンを見せるより「次にすること（商品を見る）」を見せるほうが迷わないからです。

**ブロックごとの説明**

- `onNavigate?: () => void`：省略できる props です。ドロワーの中で使うときは「リンクを押したらドロワーを閉じる」関数を渡し、`/cart` ページでは渡しません。ドロワーを開いたまま一覧へ移ると、新しいページの上にドロワーがかぶったままになるからです。
- `<Link href="/products" … onClick={onNavigate}>`：`next/link` の `Link` はページを読み直さずに移動します。`onClick` は移動の前に呼ばれるので、ここでドロワーを閉じられます。`onNavigate` が `undefined` なら何も起きません。
- このファイルには `'use client'` が**ありません**。`onClick` に関数を渡しているので、クライアントで動く必要はあります。それでも書かないのは、このファイルを使うのが `CartDrawer` と `CartView`（どちらも `'use client'` の入口）だけで、入口から import された部品は自動でクライアントになるからです（設計書 §7.3 ルール4）。この考え方は、このあとの `QuantityStepper`・`RemoveLineButton`・`CartLineItem`・`CheckoutButton`・`CartContents` でも変わりません。

#### `src/components/cart/CartEmpty.module.css`

```css
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-7) var(--space-4);
  text-align: center;
}

.message {
  font-size: var(--font-size-lg);
}

.link {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-min);
  padding: 0 var(--space-5);
  border: 1px solid var(--color-text);
  border-radius: var(--radius-sm);
  text-decoration: none;
}
```

**CSS のポイント**

- `.empty` は縦に並べて中央寄せにし、上下に大きめの余白（`--space-7`）を取ります。空のときに画面がスカスカに見えすぎないためです。
- `.link` の `min-height: var(--tap-min)` は 44px です。指で押しやすい大きさ（要件定義書 §6.1「タップで操作する要素は 44×44px 以上」）を、リンクにも確保します。枠線を付けてボタンのように見せ、「ここを押す」と分かるようにしています。

**つまずきやすい点**

- **ここに `'use client'` を書いても動きます**が、書く必要はありません。書く場所を入口だけにしておくと、「どこからがクライアントか」がファイルの先頭を見て回るだけで分かります。

### 3.3 数量の −／＋（QuantityStepper）

新規作成です。`src/components/cart/QuantityStepper.tsx` に置きます。カートの行の数量を1つずつ増やす・減らすボタンです。

#### `src/components/cart/QuantityStepper.tsx`

```tsx
import { canDecrement, canIncrement } from "@/domain/cart";
import styles from "./QuantityStepper.module.css";

interface QuantityStepperProps {
  readonly value: number;
  /** 読み上げ用。どの商品の数量か（例: "オーガニックコットン Tシャツ ブラック / M"） */
  readonly label: string;
  /** 処理中は両方のボタンを無効にする */
  readonly disabled: boolean;
  readonly onChange: (next: number) => void;
}

/**
 * 数量の −／＋。端（1 と 10）で押せなくするルールは domain の canDecrement / canIncrement に任せる。
 * ここでは「押せるか」を聞いて描くだけ。
 */
export function QuantityStepper({ value, label, disabled, onChange }: QuantityStepperProps) {
  return (
    <div className={styles.stepper} role="group" aria-label={`${label} の数量`}>
      <button
        type="button"
        className={styles.button}
        aria-label="数量を1つ減らす"
        disabled={disabled || !canDecrement(value)}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <span className={styles.value} aria-label={`数量 ${value}`}>
        {value}
      </span>
      <button
        type="button"
        className={styles.button}
        aria-label="数量を1つ増やす"
        disabled={disabled || !canIncrement(value)}
        onClick={() => onChange(value + 1)}
      >
        ＋
      </button>
    </div>
  );
}
```

**このファイルの役割**

数量を表示し、−／＋が押されたら「次の数」を親に知らせます。**自分では Server Action を呼びません**。呼ぶのは親の `CartContents` です（理由は 4.3 で説明します）。

**import：ルールは domain に任せる**

`canDecrement` / `canIncrement` は Step 6 で `domain/cart.ts` に作った純粋関数です。「1 より大きければ − が押せる」「10 より小さければ ＋ が押せる」というルールを、部品の中に `if` で書かずに domain に任せます（設計書 §7.3 ルール3）。

**props（設計書からの変更点 #13）**

設計書 §7.2 では、props を `{ value, min, max, disabled, onChange }` としていました。実物は `{ value, label, disabled, onChange }` です。

- **`min`・`max` を受けない理由**：端の判定は `canDecrement` / `canIncrement` に一本化しました。部品が `min`・`max` を受け取ると、「1〜10」というルールが domain と、部品を呼ぶ側の2か所に書かれることになり、片方だけ直してずれる心配が出ます。ルールを2か所に持たないための変更です。
- **`label` を足した理由**：読み上げのためです。カートに行が3つあると、−／＋ボタンも3組あります。どの商品の数量なのかを伝えないと、スクリーンリーダーでは「数量を1つ増やす」が3回聞こえるだけで区別できません。

**JSX のブロック**

- `role="group" aria-label={`${label} の数量`}`：−・数・＋をひとまとまりの「グループ」として、「Tシャツ ブラック / M の数量」と名前を付けます。
- ボタンの `aria-label="数量を1つ減らす"`：見た目は「−」という記号だけなので、読み上げ用に「何をするボタンか」を言葉で付けます（要件定義書 §6.2）。
- `disabled={disabled || !canDecrement(value)}`：処理中（親から `disabled` が来る）か、端で押せないときに無効にします。要件定義書 §4.2 S-04「上限・下限ではボタンを無効にする」です。
- `type="button"`：`<button>` の既定は `type="submit"` なので、フォームの中に置かれたときに勝手に送信しないよう明示します。
- 中央の `<span>` は数を見せるだけです。

#### `src/components/cart/QuantityStepper.module.css`

```css
.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.button {
  width: var(--tap-min);
  height: var(--tap-min);
  border: 0;
  background: transparent;
  font-size: var(--font-size-lg);
  cursor: pointer;
}

.button:disabled {
  color: var(--color-text-muted);
  cursor: not-allowed;
  opacity: 0.5;
}

.value {
  min-width: 2.5em;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
```

**CSS のポイント**

- `.button` は幅も高さも `var(--tap-min)`（44px）。−／＋は小さな記号なので、押せる範囲を記号の大きさではなくボタンの大きさで確保します。
- `.button:disabled` は色を薄くして `cursor: not-allowed` にします。無効なのが見た目でも分かるようにするためです。押せないこと自体は `disabled` 属性が読み上げにも伝えます。
- `.value` の `font-variant-numeric: tabular-nums` は、数字の幅をそろえる指定です。「1」と「10」で幅が変わってボタンの位置がずれるのを防ぎます。`min-width: 2.5em` も同じ目的です。

#### `src/components/cart/QuantityStepper.test.tsx`

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuantityStepper } from "./QuantityStepper";

afterEach(cleanup);

function renderStepper(value: number, disabled = false) {
  const onChange = vi.fn();
  render(
    <QuantityStepper
      value={value}
      label="Tシャツ ブラック / M"
      disabled={disabled}
      onChange={onChange}
    />,
  );
  return {
    onChange,
    minus: screen.getByRole("button", { name: "数量を1つ減らす" }),
    plus: screen.getByRole("button", { name: "数量を1つ増やす" }),
  };
}

describe("QuantityStepper", () => {
  it("数量 1 では − が無効、＋ は押せる", () => {
    const { minus, plus } = renderStepper(1);
    expect(minus).toBeDisabled();
    expect(plus).toBeEnabled();
  });

  it("数量 10 では ＋ が無効、− は押せる", () => {
    const { minus, plus } = renderStepper(10);
    expect(minus).toBeEnabled();
    expect(plus).toBeDisabled();
  });

  it("押すと、ひとつ増やした・減らした数で onChange を呼ぶ", async () => {
    const user = userEvent.setup();
    const { minus, plus, onChange } = renderStepper(3);

    await user.click(plus);
    await user.click(minus);

    expect(onChange.mock.calls).toEqual([[4], [2]]);
  });

  it("処理中（disabled）は両方とも押せない", () => {
    const { minus, plus } = renderStepper(5, true);
    expect(minus).toBeDisabled();
    expect(plus).toBeDisabled();
  });

  it("どの商品の数量かを group の名前で伝える", () => {
    renderStepper(2);
    expect(screen.getByRole("group", { name: "Tシャツ ブラック / M の数量" })).toBeInTheDocument();
  });
});
```

**このテストの役割**

`QuantityStepper` の5つの約束を確かめます。このステップで増えるテストはこのファイルの5件で、Step 6 の 137 件と合わせて 142 件になります。

- **1行目の `// @vitest-environment jsdom`**：このファイルだけ、ブラウザのまねをする jsdom の上で動かす、という指定です（Step 5 で説明済み）。
- **`renderStepper`**：毎回同じ準備（`vi.fn()` で呼ばれたかを記録する偽の関数を作り、部品を描き、2つのボタンを名前で探す）をまとめた関数です。ボタンを `getByRole("button", { name: "数量を1つ減らす" })` で探しているので、`aria-label` が正しく付いていることも同時に確かめています。
- **「数量 1 では − が無効」「数量 10 では ＋ が無効」**：端の扱いです。domain の `canDecrement` / `canIncrement` は Step 6 でテスト済みなので、ここでは「部品がその結果を `disabled` に反映しているか」を見ています。
- **「押すと、ひとつ増やした・減らした数で onChange を呼ぶ」**：3 から ＋ で 4、− で 2。部品は state を持たず、`value` は 3 のままなので、2回目の − は 3 − 1 = 2 になります。`onChange.mock.calls` で、呼ばれた順番と引数をまとめて確かめます。
- **「処理中（disabled）は両方とも押せない」**：二重送信を防ぐ約束です。数量 5 は端ではないので、無効になる理由は `disabled` だけです。
- **「どの商品の数量かを group の名前で伝える」**：`label` が読み上げ用の名前に入っていることを確かめます。

**つまずきやすい点**

- **「押すと〜」のテストで `[[4], [4]]` を期待してしまう**のはよくある間違いです。部品は自分で数を覚えないので、`value` は渡したまま（3）です。親が新しい `value` を渡して初めて表示が変わります。
- **`afterEach(cleanup)`** を忘れると、前のテストで描いた部品が残り、同じ名前のボタンが2つ見つかってエラーになります。

### 3.4 行の削除（RemoveLineButton）

新規作成です。`src/components/cart/RemoveLineButton.tsx` に置きます。カートの行を削除するボタンです。

#### `src/components/cart/RemoveLineButton.tsx`

```tsx
import styles from "./RemoveLineButton.module.css";

interface RemoveLineButtonProps {
  /** 読み上げ用。どの商品を削除するか */
  readonly label: string;
  readonly disabled: boolean;
  readonly onRemove: () => void;
}

/** 行の削除。見た目は「削除」だけだが、読み上げでは商品名まで伝える */
export function RemoveLineButton({ label, disabled, onRemove }: RemoveLineButtonProps) {
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={`${label} をカートから削除`}
      disabled={disabled}
      onClick={onRemove}
    >
      削除
    </button>
  );
}
```

**このファイルの役割**

見た目は「削除」の2文字だけですが、読み上げでは `aria-label` で「Tシャツ ブラック / M をカートから削除」と、どの商品を消すのかまで伝えます。−／＋と同じく、行が複数あると「削除」が何個も並ぶからです。

**ブロックごとの説明**

- props は `label`（読み上げ用）、`disabled`（処理中）、`onRemove`（押されたことを親に知らせる）の3つ。削除そのもの（Server Action）は親の `CartContents` が行います。
- 削除の前に「本当に消しますか」と確認しないのは、消してもまた追加すれば戻せる、取り返しのつく操作だからです。確認ダイアログを挟むと、操作が1つ増えます。

#### `src/components/cart/RemoveLineButton.module.css`

```css
.button {
  min-height: var(--tap-min);
  padding: 0 var(--space-2);
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  text-decoration: underline;
  cursor: pointer;
}

.button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
```

**CSS のポイント**

- `min-height: var(--tap-min)`：文字だけのボタンでも高さを 44px にします。
- 色を薄く（`--color-text-muted`）して下線を付け、「購入に進む」のような主ボタンより目立たないようにしています。消すのは主な操作ではないからです。
- `:disabled` は処理中に薄くします。

**つまずきやすい点**

- **`aria-label` は見た目の文字を上書きします**。読み上げでは「削除」ではなく `aria-label` の文が読まれます。見た目の文字（「削除」）が `aria-label` の文の中に含まれていると、音声入力（「削除を押す」と話して操作する）でも見つけやすくなります。

## 4. 行・購入ボタン・カートの中身

### 4.1 カートの1行（CartLineItem）

新規作成です。`src/components/cart/CartLineItem.tsx` に置きます。カートの1行（画像・商品名・色とサイズ・単価・数量・行の小計）を描きます。

#### `src/components/cart/CartLineItem.tsx`

```tsx
import Image from "next/image";
import Link from "next/link";
import type { CartLine } from "@/domain/cart";
import { Price } from "@/components/ui/Price";
import { QuantityStepper } from "./QuantityStepper";
import { RemoveLineButton } from "./RemoveLineButton";
import styles from "./CartLineItem.module.css";

interface CartLineItemProps {
  readonly line: CartLine;
  /** カートの操作中は、すべての行のボタンを無効にする */
  readonly pending: boolean;
  readonly onQuantityChange: (line: CartLine, quantity: number) => void;
  readonly onRemove: (line: CartLine) => void;
  /** 商品名のリンクを押したとき（ドロワーなら閉じる） */
  readonly onNavigate?: () => void;
}

/** カートの1行。表示と、操作の「お願い」を親に伝えるだけ（Server Action は呼ばない） */
export function CartLineItem({
  line,
  pending,
  onQuantityChange,
  onRemove,
  onNavigate,
}: CartLineItemProps) {
  const label = `${line.title} ${line.variantTitle}`;
  return (
    <li className={styles.line}>
      <div className={styles.imageFrame}>
        {line.image ? (
          <Image
            src={line.image.url}
            alt={line.image.alt}
            fill
            sizes="80px"
            className={styles.image}
          />
        ) : (
          <span className={styles.noImage}>画像なし</span>
        )}
      </div>

      <div className={styles.body}>
        <p className={styles.title}>
          {line.productHandle ? (
            <Link href={`/products/${line.productHandle}`} onClick={onNavigate}>
              {line.title}
            </Link>
          ) : (
            line.title
          )}
        </p>
        <p className={styles.options}>
          {line.selectedOptions.map((option) => `${option.name}：${option.value}`).join(" / ")}
        </p>
        <p className={styles.unitPrice}>
          単価 <Price money={line.unitPrice} />
        </p>
        {line.availableForSale ? null : (
          <p className={styles.unavailable}>
            この商品は在庫切れ、または販売終了です。購入手続きで最終確認されます。
          </p>
        )}

        <div className={styles.controls}>
          <QuantityStepper
            value={line.quantity}
            label={label}
            disabled={pending}
            onChange={(quantity) => onQuantityChange(line, quantity)}
          />
          <RemoveLineButton label={label} disabled={pending} onRemove={() => onRemove(line)} />
        </div>
      </div>

      <p className={styles.lineTotal}>
        <Price money={line.lineTotal} />
      </p>
    </li>
  );
}
```

**このファイルの役割**

要件定義書 §4.2 S-04「行ごと：画像、商品名、カラー・サイズ、単価（税込）、数量、行の小計」を1行ぶん描きます。コメントのとおり「表示と、操作の『お願い』を親に伝えるだけ」で、Server Action は呼びません。

**props**

- `line: CartLine`：domain の型（設計書 §7.3 ルール1）。
- `pending`：カートの操作中か。親が1つだけ持っている値で、すべての行に同じものが渡ります。
- `onQuantityChange(line, quantity)` と `onRemove(line)`：押されたことを親に伝える関数。`line` ごと渡すのは、親が「どの行か（`line.id`）」と「読み上げの文（`line.title`）」の両方を使うからです。
- `onNavigate?`：商品名のリンクを押したとき（ドロワーなら閉じる）。`CartEmpty` と同じ考え方です。

**`label` の組み立て**

`` `${line.title} ${line.variantTitle}` `` で「オーガニックコットン Tシャツ ブラック / M」のような名前を作り、`QuantityStepper` と `RemoveLineButton` に読み上げ用として渡します。

**画像**

- `next/image` の `fill`＋`sizes`（Step 4 で説明済み）。`sizes="80px"` は、この画像が常に幅 80px で表示されることをブラウザに伝え、必要以上に大きい画像を読まないようにする指定です（CSS の `grid-template-columns: 80px 1fr` と合わせています）。
- `alt` は domain の `line.image.alt`（Step 2 で、altText が空なら代わりの文言を入れるようにした値）を使います。
- 画像が無い商品もあるので、`null` のときは「画像なし」と文字を出します。

**商品名・オプション・単価**

- `productHandle` があれば商品詳細へのリンクにし、無ければ文字だけにします。`productHandle` は `string | null` なので、リンク先が作れないときに壊れたリンクを出さないためです。
- オプションは `selectedOptions` を「カラー：ブラック / サイズ：M」の形につなげます。色を色見本ではなく文字で出すのは、要件定義書 §6.2「色だけで状態を伝えない」のためです。
- 単価・行の小計は `Price`（Step 4 の共通部品。「（税込）」付き）で出します。金額の整形を部品ごとに書かないためです。

**在庫切れの行**

`availableForSale` が `false` の行には「この商品は在庫切れ、または販売終了です。購入手続きで最終確認されます。」と出します。要件定義書 §4.2 S-04「カート内の商品が在庫切れ・販売終了になっていたら、その行にメッセージを出して気づけるようにする（フロントは表示まで。最終確認は Shopify のチェックアウトが行う）」のとおり、表示までに留めます。

**操作**

`QuantityStepper` と `RemoveLineButton` に `disabled={pending}` を渡し、押されたら親の関数を呼びます。

#### `src/components/cart/CartLineItem.module.css`

```css
.line {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: var(--space-2) var(--space-3);
  padding: var(--space-4) 0;
  border-bottom: 1px solid var(--color-border);
}

.imageFrame {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--color-surface);
}

.image {
  object-fit: cover;
}

.noImage {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--color-text-muted);
  font-size: 0.75rem;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.title {
  font-weight: 700;
}

.options,
.unitPrice {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.unavailable {
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.lineTotal {
  grid-column: 2;
  justify-self: end;
  font-weight: 700;
}
```

**CSS のポイント**

- `.line` は2列のグリッド（左 80px の画像、右が残り）。スマホの幅 375px でも横に並び、はみ出しません。
- `.imageFrame` は `position: relative`（`fill` の画像の基準）と `aspect-ratio: 4 / 5` で、画像を読み込む前から場所を確保し、レイアウトが飛び跳ねないようにします（要件定義書 §6.1 の CLS 対策）。
- `.body` の `min-width: 0` は、グリッドやフレックスの子が長い商品名で横に広がって横スクロールを起こすのを防ぐ指定です。グリッドの子は既定で「中身より小さくならない」ので、これが無いと長い文字に押し広げられます。
- `.controls` の `flex-wrap: wrap` は、幅が足りないときに −／＋と「削除」を折り返させます。
- `.lineTotal` は `grid-column: 2` と `justify-self: end` で、右の列の右端に行の小計を置きます。
- `.unavailable` は `--color-danger` の色に加えて太字の文で伝えます。

**つまずきやすい点**

- **`CartLineItem` が自分で Server Action を呼ぶ作りにしたくなります**が、そうすると行ごとに処理中の状態がばらばらになり、行 A の数量を変えている最中に行 B を削除する、といった操作が同時に走れます。親の `CartContents` で1つにまとめる理由は 4.3 で説明します。
- **`sizes` を書き忘れると**、`fill` の画像は「画面幅いっぱい」の大きさで読まれます。80px の枠には大きすぎる画像になり、通信が無駄になります。

### 4.2 「購入に進む」（CheckoutButton）

新規作成です。`src/components/cart/CheckoutButton.tsx` に置きます。Shopify のチェックアウト（支払いの画面）へ移るボタンです。

#### `src/components/cart/CheckoutButton.tsx`

```tsx
import { useState, useTransition } from "react";
import { beginCheckout } from "@/app/actions/cart";
import { Button } from "@/components/ui/Button";
import styles from "./CheckoutButton.module.css";

interface CheckoutButtonProps {
  /** カートの操作中など、押せないとき */
  readonly disabled: boolean;
}

/**
 * 「購入に進む」。URL は自分で組み立てず、サーバーが最新のカートから取り直して検証したものだけを使う。
 * 成功したら同じタブで Shopify のチェックアウトへ移る。
 */
export function CheckoutButton({ disabled }: CheckoutButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleClick() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await beginCheckout();
      if (result.ok) {
        // 外部サイトへの移動なので next/navigation ではなくブラウザの遷移を使う
        window.location.assign(result.data.url);
      } else {
        setErrorMessage(result.error.userMessage);
      }
    });
  }

  return (
    <div className={styles.wrapper}>
      <Button fullWidth disabled={disabled || isPending} onClick={handleClick}>
        {isPending ? "移動中…" : "購入に進む"}
      </Button>
      {errorMessage !== null ? (
        <p className={styles.error} role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
```

**このファイルの役割**

要件定義書 §4.2 S-05 の「購入に進む」です。設計書 §7.2 の「知らないこと：URL の組み立て」のとおり、チェックアウトの URL を自分で作らず、Step 6 で作った Server Action `beginCheckout()` に「最新のカートから取り直して、`parseCheckoutUrl` で検証した URL」をもらいます。

**import**

`@/app/actions/cart` は `"use server"` のファイルです。components から import してよいのは、この Server Action だけです（設計書 §7.3 ルール2）。Client Component から Server Action を呼ぶと、ブラウザからサーバーへの呼び出し（同じオリジンへの POST）になります。

**`useTransition` で処理中を表す**

`useTransition`（React の、時間のかかる更新を「処理中」として扱うフック）は、`[isPending, startTransition]` を返します。`startTransition` に async 関数を渡すと、その関数が終わるまで `isPending` が `true` になります（Step 6 で `ProductPurchasePanel` に使ったものと同じ仕組み）。

- `isPending` の間はボタンを `disabled` にし、文字を「移動中…」に変えます。二重送信を防ぐためです（要件定義書 §4.2 S-05「処理中は二重送信を防ぐ」）。
- 親から来る `disabled`（カートの数量を変えている最中など）でも押せなくします。数量を変えている途中で購入に進むと、変更前のカートで支払いに進むおそれがあるからです。

**成功と失敗**

```tsx
        window.location.assign(result.data.url);
```

- **成功**：`window.location.assign(url)` で、**同じタブ**のまま Shopify のドメインへ移ります（要件定義書 §4.2 S-05「同じタブで遷移」）。`next/navigation` の `router.push` を使わないのは、router は**自分のアプリの中のページ**を読み直さずに切り替えるための仕組みで、外部のサイトへの移動には向かないからです。外部へはブラウザ本来の移動を使います。
- `result.data.url` の型は `CheckoutUrl`（Step 2 で作ったブランド型）です。`parseCheckoutUrl` を通った「https の Shopify のドメイン」の URL しか入らないので、偽の URL へ移ることを型が防ぎます。
- **失敗**：`result.error.userMessage`（画面に出してよい日本語だけ。Step 6 の `beginCheckout` が、通信・混雑などをまとめて「チェックアウトに進めませんでした。時間をおいて再度お試しください。」にそろえています）を `role="alert"` で出します。`alert` は、出た瞬間に読み上げられるライブリージョンです。エラーはすぐ伝えたいので `status`（polite）ではなく `alert` を使います。
- 押すたびに最初に `setErrorMessage(null)` で前回のエラーを消します。押し直して成功したのに、古いエラーが残らないようにするためです。

**JSX**

`Button`（Step 4 の共通部品。`type` の既定が `"button"`）に `fullWidth` を付け、横幅いっぱいの主ボタンにします。

#### `src/components/cart/CheckoutButton.module.css`

```css
.wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.error {
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  font-weight: 600;
}
```

**CSS のポイント**

- `.wrapper` は縦に並べ、ボタンとエラー文の間に少し間を空けます。
- `.error` は `--color-danger` の色＋太字。色だけでなく文で伝えています。

**つまずきやすい点**

- **成功したのに、移動するまで少し「移動中…」のままになります**。`window.location.assign` は次のページを読み込み始めるだけで、読み込みが終わるまでは今のページが見えているからです。不具合ではありません。
- **`useRouter().push(url)` で外部 URL に移ろうとすると**、App Router の中の移動として扱われ、思ったとおりに動かないことがあります。外部へはブラウザの移動（`window.location.assign`）を使う、と覚えておきます。
- **`isPending` は「Server Action が返ってくるまで」**です。`assign` を呼んだあともページが残っている間に、Transition が終わると `isPending` が `false` に戻ることがあります。その間に押し直されても、`beginCheckout()` は最新のカートから同じ URL を返すだけなので、カートが二重に変わる心配はありません（カートの書き込みはしない処理です）。

### 4.3 カートの中身（CartContents）

新規作成です。`src/components/cart/CartContents.tsx` に置きます。行の一覧・合計・「購入に進む」・「買い物を続ける」をまとめた、ドロワーと `/cart` ページで**共通**の中身です。

#### `src/components/cart/CartContents.tsx`

```tsx
import Link from "next/link";
import { useState, useTransition } from "react";
import { removeCartLine, updateCartLineQuantity } from "@/app/actions/cart";
import type { CartLine, CartMutationPayload } from "@/domain/cart";
import type { ActionResult } from "@/domain/result";
import { Price } from "@/components/ui/Price";
import { CartLineItem } from "./CartLineItem";
import { CheckoutButton } from "./CheckoutButton";
import { useCart } from "./CartUiProvider";
import styles from "./CartContents.module.css";

interface CartContentsProps {
  /** ドロワーとページで同じ表示を使う。ドロワーではリンクを押したら閉じる */
  readonly variant: "page" | "drawer";
}

/** カートの中身（行一覧・合計・購入に進む・買い物を続ける）。ドロワーと /cart で共通 */
export function CartContents({ variant }: CartContentsProps) {
  const { cart, applyCart, announce, closeCart } = useCart();
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const onNavigate = variant === "drawer" ? closeCart : undefined;

  /** Server Action を呼び、成功なら返ってきた最新のカートで画面を置き換える */
  function run(action: () => Promise<ActionResult<CartMutationPayload>>, doneMessage: string) {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        applyCart(result.data.cart, result.data.notices);
        announce(doneMessage);
      } else {
        setErrorMessage(result.error.userMessage);
      }
    });
  }

  function handleQuantityChange(line: CartLine, quantity: number) {
    run(
      () => updateCartLineQuantity({ lineId: line.id, quantity }),
      `${line.title} の数量を ${quantity} にしました`,
    );
  }

  function handleRemove(line: CartLine) {
    run(() => removeCartLine({ lineId: line.id }), `${line.title} をカートから削除しました`);
  }

  return (
    <div className={styles.contents} aria-busy={isPending}>
      <ul className={styles.lines}>
        {cart.lines.map((line) => (
          <CartLineItem
            key={line.id}
            line={line}
            pending={isPending}
            onQuantityChange={handleQuantityChange}
            onRemove={handleRemove}
            onNavigate={onNavigate}
          />
        ))}
      </ul>

      {errorMessage !== null ? (
        <p className={styles.error} role="alert">
          {errorMessage}
        </p>
      ) : null}

      <dl className={styles.summary}>
        <div className={styles.row}>
          <dt>合計点数</dt>
          <dd>{cart.totalQuantity}点</dd>
        </div>
        <div className={styles.row}>
          <dt>小計</dt>
          <dd>
            <Price money={cart.subtotal} size="lg" />
          </dd>
        </div>
      </dl>
      <p className={styles.note}>送料・決済方法は購入手続きの画面で確認できます。</p>

      <CheckoutButton disabled={isPending} />
      <Link href="/products" className={styles.continue} onClick={onNavigate}>
        買い物を続ける
      </Link>
    </div>
  );
}
```

**このファイルの役割**

要件定義書 §4.2 S-04「ドロワー：中身は `/cart` ページと同じ表示を使う」を実現する部品です。同じものを2か所で使うので、ドロワーとページで表示や動きが食い違うことがありません。直すときも1か所で済みます。違いは `variant` で受け取ります。

**`'use client'` を書かない理由**

`useCart()` や `useTransition` を使うので、クライアントで動く必要があります。それでも書かないのは、このファイルを import するのが `CartDrawer` と `CartView` だけで、どちらも `'use client'` の入口だからです（設計書 §7.2 で `CartContents` は「Client（内側）」）。入口から import された部品は、自動でクライアント側に入ります。

**props：`variant: "page" | "drawer"`**

文字列のどちらかだけを受け付ける型（ユニオン型）です。`"drawer"` のときだけ `onNavigate` に `closeCart` を入れ、リンクを押したらドロワーを閉じます。`/cart` ではページごと移動するので閉じる必要がありません。

**`useCart()` と `useTransition`**

- `cart`・`applyCart`・`announce`・`closeCart` を provider から読みます。
- `isPending` は**この部品に1つだけ**です。これを全部の行（`pending={isPending}`）と `CheckoutButton`（`disabled={isPending}`）に配ります。どれか1つの操作が走っている間は、ほかの操作も押せなくなります。こうしている理由は、操作が同時に2つ走ると、返ってくるカートの順番が入れ替わり、古いほうの結果で画面を上書きしてしまうおそれがあるからです。1度に1つだけにすれば、「最後に返ってきたカート＝最新」が保証されます。
- `aria-busy={isPending}` は、「この範囲はいま更新中」と支援技術に伝える属性です。

**`run()`：Server Action を呼んで、返り値で丸ごと置き換える**

```tsx
      if (result.ok) {
        applyCart(result.data.cart, result.data.notices);
        announce(doneMessage);
```

- 数量変更と削除はどちらも「Server Action を呼ぶ → 成功ならカートを置き換えて読み上げる → 失敗なら文言を出す」なので、`run()` にまとめています。引数の `action` は「呼ぶと `ActionResult<CartMutationPayload>` の Promise を返す関数」です。Step 6 の Server Action はどれも必ず `ActionResult` に畳んで返すので、成功・失敗を `result.ok` で分けられます。
- **楽観的更新（サーバーの返事を待たずに、先に画面だけ変えておく方法）はしません**。押したらすぐ数が変わって見えるので体感は速くなりますが、Shopify が在庫の都合で数量を減らした（`warnings`）ときや失敗したときに、画面を元に戻す処理が必要になり、画面とカートの真実がずれる時間ができます。このステップでは、**Shopify が返した最新のカートで画面を丸ごと置き換える**だけにしています（設計書 §6.1「Server Action の返り値の `Cart` をクライアントの `CartUiProvider` に反映し、画面はそれを見る」）。
- **`revalidatePath` も呼びません**（設計書 §6.1）。`revalidatePath`（サーバー側のキャッシュを捨てて、ページを描き直させる関数）を呼ぶと、返り値で更新した画面と、描き直されたページの2つの更新が起き、二重管理になります。カートは `no-store`（Step 6）でそもそもキャッシュしていないので、捨てるものもありません。リロードすれば layout が取り直します。
- 成功時の読み上げは「〜の数量を 3 にしました」「〜をカートから削除しました」。画面ではバッジや数が変わるのが見えますが、目で見えない人にも結果が伝わるようにします（要件定義書 §6.2）。

**JSX**

- 行は `<ul>` の中に `CartLineItem`（`<li>`）を並べます。`key={line.id}` は Shopify の行 ID で、行が消えたり増えたりしても React が正しく対応づけられます。
- エラーは `role="alert"` で出します。
- 合計は `<dl>`（説明リスト。見出しと値の組を表すタグ）で「合計点数」「小計」を並べます。`totalQuantity` と `subtotal` は domain の `buildCart` が行から計算した値（Step 6）です。
- 「送料・決済方法は購入手続きの画面で確認できます。」は、送料や決済を自前で計算しない（チェックアウトは Shopify に任せる）ことを、利用者に先に伝える一文です。
- 「買い物を続ける」は一覧（`/products`）へのリンク（要件定義書 §4.2 S-04）。

#### `src/components/cart/CartContents.module.css`

```css
.contents {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.lines {
  margin: 0;
  padding: 0;
  list-style: none;
}

.error {
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  font-weight: 600;
}

.summary {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
}

.row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.row dd {
  margin: 0;
}

.note {
  color: var(--color-text-muted);
  font-size: var(--font-size-sm);
}

.continue {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--tap-min);
}
```

**CSS のポイント**

- `.lines` は `list-style: none` と余白 0 で、リストの「・」を消します。行の区切りは `CartLineItem` の下線で見せます。
- `.row` は `justify-content: space-between` で、「小計」と金額を左右の端に置きます。`align-items: baseline` は、大きさの違う文字（小計の金額は `size="lg"`）の下のラインをそろえる指定です。
- `.row dd { margin: 0 }` は、`<dd>` にブラウザが付ける左の余白を消します。
- `.continue` は `min-height: var(--tap-min)` でリンクも 44px にし、中央に置きます。

**つまずきやすい点**

- **`run()` の中で `await` したあとに `setState` しても大丈夫か**：大丈夫です。`startTransition` に渡した async 関数の中で `applyCart`（中で `setState`）を呼べば、その結果で画面が描き直されます。
- **ドロワーとページの両方に `CartContents` があるとき（`/cart` を開いた状態でドロワーも開いたとき）**、それぞれが自分の `isPending` を持ちます。ドロワー側で操作中でもページ側のボタンは押せますが、ドロワーは `showModal()` で開いているので、その間ページ側は操作できません（5.2 で説明する「背景の不活性化」）。

## 5. ドロワーとカートページ

### 5.1 `/cart` ページの中身（CartView）

新規作成です。`src/components/cart/CartView.tsx` に置きます。`/cart` ページの中身（見出し・知らせ・中身か空の表示）です。

#### `src/components/cart/CartView.tsx`

```tsx
"use client";

import { CartContents } from "./CartContents";
import { CartEmpty } from "./CartEmpty";
import { CartNotice } from "./CartNotice";
import { useCart } from "./CartUiProvider";
import styles from "./CartView.module.css";

/**
 * /cart ページの中身。useCart()（React の Context）を読むのでクライアントで動く必要がある。
 * サーバーの page.tsx から直接 import されるため、このファイルにも 'use client' を書く。
 */
export function CartView() {
  const { cart, notices } = useCart();
  return (
    <div className={styles.view}>
      <h1 className={styles.heading}>カート</h1>
      <CartNotice notices={notices} />
      {cart.lines.length > 0 ? <CartContents variant="page" /> : <CartEmpty />}
    </div>
  );
}
```

**このファイルの役割**

`useCart()` でカートを読み、行があれば `CartContents`（`variant="page"`）、無ければ `CartEmpty` を出します。ページの `<h1>`「カート」もここに置き、見出しの順序（h1 → h2…）を守ります（要件定義書 §6.2）。

**`'use client'` を書く理由（設計書からの変更点 #12）**

設計書 §7.3 ルール4 では、`'use client'` を書く入口は `CartUiProvider` `CartButton` `CartDrawer` `ProductPurchasePanel` `ProductGallery` `app/error.tsx` の6つで、`CartView` は入っていません。§7.2 の表でも `CartView` は「Client（内側）」です。

しかし実際には、`CartView` は**サーバーの `app/cart/page.tsx` から直接 import されます**。サーバーのファイルから import されるクライアントの部品は、それ自体が境界の入口なので、`'use client'` が要ります。書かないと、`CartView` は Server Component として扱われ、中の `useCart()`（`useContext`）で「Server Component では使えない」というエラーになります。設計書 §3.1 のツリーでは `CartView.tsx # 'use client' /cart ページ用` と書かれているので、こちらに合わせました。これで入口は `CartView` を足した7つになります。

**ブロックごとの説明**

- `notices` を `CartNotice` に渡します。ドロワーでもページでも、Shopify の知らせは中身の上に出ます。
- `cart.lines.length > 0` で中身と空を切り替えます。`CartEmpty` には `onNavigate` を渡しません（ページなので閉じるものが無い）。

#### `src/components/cart/CartView.module.css`

```css
.view {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  max-width: 720px;
  margin: 0 auto;
}

.heading {
  font-size: var(--font-size-2xl);
}
```

**CSS のポイント**

- `max-width: 720px` と `margin: 0 auto`：PC の広い画面で行が横に間延びしないよう、読みやすい幅に収めて中央に置きます（要件定義書 §6.1「PC では本文を中央寄せにし、最大幅を決める」）。
- `.heading` は `--font-size-2xl` でページの見出しらしい大きさにします。

**つまずきやすい点**

- **「入口から import されたものはクライアントになる」のに、なぜ `CartView` には書くのか**：`CartView` を import しているのは**サーバー**の `page.tsx` だからです。「誰に import されているか」で決まる、と覚えておきます。`CartContents` は `CartView`（クライアント）に import されているので書かない、`CartView` はサーバーに import されているので書く、という違いです。

### 5.2 右から開くドロワー（CartDrawer）

新規作成です。`src/components/cart/CartDrawer.tsx` に置きます。ブラウザ標準の `<dialog>` を使った、画面の右から開くカートです。

#### `src/components/cart/CartDrawer.tsx`

```tsx
"use client";

import { useEffect, useRef } from "react";
import { CartContents } from "./CartContents";
import { CartEmpty } from "./CartEmpty";
import { CartNotice } from "./CartNotice";
import { CartAnnouncer, useCart } from "./CartUiProvider";
import styles from "./CartDrawer.module.css";

/**
 * 画面の右から開くカート。ブラウザ標準の <dialog> を showModal() で開く。
 * showModal() に任せられること：フォーカスを中へ移す・背景を操作できなくする・Esc で閉じる・
 * 閉じたら開く前にフォーカスがあったボタンへ戻す。背景のスクロール停止は globals.css の :has(dialog[open])。
 *
 * ただし「カートに追加」から開いたときは、そのボタンが処理中に無効（disabled）になっていて、
 * ブラウザが戻す先を失う（フォーカスがページの先頭に落ちる）。そのときだけヘッダーのカートボタンへ戻す。
 */
export function CartDrawer() {
  const { cart, notices, isOpen, closeCart, cartButtonRef } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // React の state（isOpen）と、ブラウザの <dialog> の開閉をそろえる
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      aria-labelledby="cart-drawer-heading"
      // Esc や dialog.close() で閉じたとき、React の state も「閉じた」にする
      onClose={() => {
        closeCart();
        if (document.activeElement === null || document.activeElement === document.body) {
          cartButtonRef.current?.focus();
        }
      }}
      // 背景（::backdrop）をクリックしたときは dialog 自身がクリックされたことになる
      onClick={(event) => {
        if (event.target === event.currentTarget) closeCart();
      }}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id="cart-drawer-heading" className={styles.heading}>
            カート（{cart.totalQuantity}点）
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={closeCart}
            aria-label="カートを閉じる"
          >
            ×
          </button>
        </div>
        <div className={styles.body}>
          {/* ドロワーの中で数量を変えたときの読み上げは、ここ（ドロワーの内側）の枠で伝える */}
          {isOpen ? <CartAnnouncer /> : null}
          <CartNotice notices={notices} />
          {cart.lines.length > 0 ? (
            <CartContents variant="drawer" />
          ) : (
            <CartEmpty onNavigate={closeCart} />
          )}
        </div>
      </div>
    </dialog>
  );
}
```

**このファイルの役割**

layout（サーバー）に1つだけ置かれ、どのページからでも開けるカートのドロワーです。layout から直接 import されるので、ここも `'use client'` の入口です。

**`<dialog>`＋`showModal()` に任せられること**

`<dialog>` はブラウザ標準の「ダイアログ」の要素で、`showModal()` で開くと**モーダル**（開いている間は背景を操作できない状態）になります。自分で作ると大変な次のことを、ブラウザが引き受けてくれます（要件定義書 §6.2 のカートドロワーの項目）。

1. **フォーカスを中へ移す**：開いた瞬間、ダイアログの中の操作できる要素（このドロワーでは先頭の「カートを閉じる」ボタン）にフォーカスが移ります。
2. **Esc で閉じる**：キーボードの Esc で閉じます。
3. **背景の不活性化**：ダイアログの外のページはクリックもフォーカスもできなくなり、Tab を押してもダイアログの中だけを回ります。読み上げでも背景は見えなくなります。
4. **閉じたらフォーカスを戻す**：閉じると、開く前にフォーカスがあった要素（たとえばヘッダーのカートボタン）にフォーカスが戻ります。

**背景のスクロール止め**

開いている間に背景のページがスクロールしないようにするのは、Step 4 で `globals.css` に入れておいた次の指定です。

```css
body:has(dialog[open]) {
  overflow: hidden;
}
```

`:has()` は「中にこういう要素を持つ」という CSS の条件です。「開いている `<dialog>` を中に持つ `body`」だけスクロールを止めます。JavaScript で `body` の style を書き換えずに済むので、閉じ忘れて止まりっぱなしになる心配がありません。

**React の state とブラウザの開閉をそろえる `useEffect`**

```tsx
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
```

開いているかどうかを、2つの場所が持っています。React の `isOpen`（provider の state）と、ブラウザの `dialog.open` です。`<dialog>` の `open` 属性を JSX で `open={isOpen}` と書くと、`showModal()` を通らないので、モーダルにならず、上の4つの働きが得られません。そこで、`isOpen` が変わったら `useEffect`（描き終わったあとに、画面の外のこと＝ここではブラウザの API を呼ぶためのフック）で `showModal()` / `close()` を呼びます。

- `!dialog.open` を確かめてから `showModal()` するのは、すでに開いているダイアログに `showModal()` を呼ぶと、ブラウザによっては例外（`InvalidStateError`）になるからです。反対に、開いていないダイアログには `close()` を呼びません（`dialog.open` が `true` のときだけ呼ぶ）。状態がすでにそろっているときは何もしない、という形にそろえています。
- `dialogRef.current === null` のときは何もしません。ref は描き終わるまで `null` なので、その間に呼ばれても壊れないようにしています。

**`onClose`：ブラウザ側で閉じたことを React に伝える**

Esc で閉じたとき、React は何も知りません。ブラウザが閉じたことを `close` イベントで受け取り、`closeCart()` で `isOpen` を `false` にします。これで2つの状態がそろいます。

×ボタンで閉じる場合は、逆の順番です。`closeCart()` → `isOpen` が `false` → `useEffect` が `dialog.close()` → `close` イベント → `onClose` → `closeCart()`（すでに `false` なので何も変わらない）。どちらから閉じても、ぐるぐる回り続けることはありません。

**フォーカスの戻り先（設計書からの変更点 #16）**

```tsx
        if (document.activeElement === null || document.activeElement === document.body) {
          cartButtonRef.current?.focus();
        }
```

設計書 §8.3 は「閉じたらフォーカスを `CartButton` に戻す」です。ヘッダーのカートボタンから開いたときは、ブラウザが自動でカートボタンに戻してくれます。

問題は**「カートに追加」から開いたとき**です。追加の処理中、「カートに追加」ボタンは二重送信を防ぐために `disabled` になります。無効になったボタンからはフォーカスが外れるので、ドロワーが開く時点で「開く前にフォーカスがあった要素」が無くなり、閉じたときにブラウザが戻す先を失います（フォーカスがページの先頭、つまり `body` に落ちる）。キーボードで操作している人は、また Tab でページの頭から進み直すことになります。

そこで、閉じたあとにフォーカスが `body`（または無し）になっているときだけ、ヘッダーのカートボタンへ戻します。ブラウザがちゃんと戻せたときは、その結果を尊重して何もしません。戻し先をカートボタンにしたのは、設計書 §8.3 の「CartButton に戻す」に合わせつつ、「カートの中身をもう一度見る」入口のすぐ近くに戻すのが自然だからです。

**背景クリックで閉じる**

```tsx
        if (event.target === event.currentTarget) closeCart();
```

`::backdrop`（モーダルの後ろに敷かれる半透明の幕）をクリックすると、クリックされた要素は `<dialog>` 自身として届きます。中のボタンや文字をクリックしたときは、`event.target` がその中の要素になるので、`event.target === event.currentTarget`（クリックされたのがダイアログ自身か）で区別できます。これが成り立つのは、CSS で `<dialog>` の `padding` を 0 にし、中の `.inner` がダイアログいっぱいに広がっているからです。

**中身**

- `aria-labelledby="cart-drawer-heading"`：ダイアログの名前を、中の見出し「カート（N点）」から取ります。開いたときに読み上げで「カート（2点）、ダイアログ」のように伝わります。
- ×ボタンは記号だけなので `aria-label="カートを閉じる"` を付けます。
- `{isOpen ? <CartAnnouncer /> : null}`：開いている間だけ、読み上げの枠をドロワーの内側に置きます（`CartUiProvider` の `CartAnnouncer` の説明のとおり、外側の枠は不活性になって読み上げが届かないため）。
- 中身は `CartView` と同じく、`CartNotice` と、行があれば `CartContents`（`variant="drawer"`）、無ければ `CartEmpty`（`onNavigate={closeCart}`）です。

#### `src/components/cart/CartDrawer.module.css`

```css
/* <dialog> は既定で中央に出るので、右端に寄せて全高にする */
.drawer {
  width: min(420px, 100vw);
  max-width: 100vw;
  height: 100dvh;
  max-height: 100dvh;
  margin: 0 0 0 auto;
  padding: 0;
  border: 0;
  border-left: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
}

.drawer::backdrop {
  background: rgb(0 0 0 / 40%);
}

.inner {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-2) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.heading {
  font-size: var(--font-size-lg);
}

.close {
  width: var(--tap-min);
  height: var(--tap-min);
  border: 0;
  background: transparent;
  font-size: var(--font-size-xl);
  cursor: pointer;
}

.body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-4);
  overflow-y: auto;
}
```

**CSS のポイント**

- `<dialog>` はブラウザの既定で画面の中央に出て、上下左右に余白が付き、最大の幅・高さも決められています。それを右端に寄せた全高のパネルにするための指定です。
  - `width: min(420px, 100vw)`：PC では 420px、スマホでは画面幅いっぱい。幅 375px でもはみ出しません。
  - `max-width: 100vw` と `max-height: 100dvh`：ブラウザ既定の最大幅・最大高さの制限を外します。
  - `height: 100dvh`：`dvh` はスマホのアドレスバーの出入りに合わせて変わる画面の高さの単位です。`100vh` だと、スマホでアドレスバーの分だけ下がはみ出すことがあります。
  - `margin: 0 0 0 auto`：左の余白を `auto` にして右端に寄せます。
- `.drawer::backdrop`：後ろの幕を半透明の黒にして、背景が操作できないことを見た目でも伝えます。
- `.inner` は縦のフレックスで高さ 100%。`.body` に `flex: 1` と `overflow-y: auto` を付け、行が多いときはドロワーの中だけがスクロールするようにします（背景は止めてあるので、ここがスクロールの場所になります）。
- `.close` は 44px 四方。×は小さな記号なので、押せる範囲をボタンの大きさで取ります。

**つまずきやすい点**

- **`<dialog open={isOpen}>` と書きたくなります**が、これだと `showModal()` を通らないので、モーダルにならず、フォーカスの移動・Esc・背景の不活性化がどれも効きません。開閉は必ず `showModal()` / `close()` で行います。
- **`onClose` を書き忘れると**、Esc で閉じたあとも React の `isOpen` が `true` のまま残ります。すると、カートボタンを押しても `openCart()` で `isOpen` が `true` → `true` と変わらないので `useEffect` が動かず、**2回目から開かなくなります**。
- **`onClick` で `event.target` を比べずに `closeCart()` すると**、ドロワーの中のどこをクリックしても閉じてしまいます。
- **開いたまま別のページへ移ると**ドロワーがかぶったままになります。中のリンク（商品名・買い物を続ける・商品を見る）で `onNavigate={closeCart}` を渡しているのはこのためです。

## 6. ヘッダーのカートボタン・layout・カートページ

### 6.1 カートボタン（CartButton）

新規作成です。`src/components/layout/CartButton.tsx` に置きます。ヘッダーに置く、件数バッジ付きのカートボタンです。

#### `src/components/layout/CartButton.tsx`

```tsx
"use client";

import { useCart } from "@/components/cart/CartUiProvider";
import styles from "./CartButton.module.css";

/** ヘッダーのカートボタン（クライアント境界の入口）。件数バッジは 0 のとき出さない */
export function CartButton() {
  const { cart, openCart, cartButtonRef } = useCart();
  const count = cart.totalQuantity;

  return (
    <button
      ref={cartButtonRef}
      type="button"
      className={styles.button}
      onClick={openCart}
      aria-haspopup="dialog"
      aria-label={`カートを開く（${count}点）`}
    >
      <svg
        className={styles.icon}
        viewBox="0 0 24 24"
        width="24"
        height="24"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M6 7h12l-1 13H7L6 7Zm3 0V6a3 3 0 0 1 6 0v1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
      {count > 0 ? (
        <span className={styles.badge} aria-hidden="true">
          {count}
        </span>
      ) : null}
    </button>
  );
}
```

**このファイルの役割**

`useCart()` の `cart.totalQuantity` をバッジで見せ、押したら `openCart()` でドロワーを開きます。サーバーの `Header` から import されるので、`'use client'` の入口です（設計書 §7.3 ルール4）。

**ブロックごとの説明**

- `ref={cartButtonRef}`：provider の ref をこのボタンにつなぎます。ドロワーを閉じたときの戻り先（5.2）になります。
- `aria-haspopup="dialog"`：押すとダイアログが開くボタンだ、と支援技術に伝えます。
- **`aria-label={`カートを開く（${count}点）`}`**：アイコンだけのボタンなので、名前を言葉で付けます。ここに**点数を入れる**ことで、読み上げでも「カートを開く（2点）」と中身の数が伝わります。
- **バッジは `aria-hidden="true"`**：バッジの数字は `aria-label` にすでに入っています。バッジも読ませると「2」が二重に読まれるか、`aria-label` に上書きされて意味が無いので、読み上げからは隠します。
- アイコンの `<svg>` も `aria-hidden="true"` と `focusable="false"` で、飾りとして扱います（`focusable="false"` は、古いブラウザで SVG 自体に Tab で止まってしまうのを防ぐ指定です）。
- **バッジは 0 のとき出しません**（設計書 §8.3「0 のときは非表示【仮】」）。空のカートに「0」が出ていても情報にならないからです。

#### `src/components/layout/CartButton.module.css`

```css
.button {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: var(--tap-min);
  height: var(--tap-min);
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}

.icon {
  display: block;
}

.badge {
  position: absolute;
  top: 2px;
  right: 0;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 10px;
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 20px;
  text-align: center;
}
```

**CSS のポイント**

- `.button` は 44px 四方（`--tap-min`）。`position: relative` はバッジの位置の基準です。
- `.badge` は `position: absolute` でボタンの右上に重ねます。`min-width: 20px` と `padding: 0 5px` で、2桁になっても丸が伸びて数字が収まります。
- 色は `--color-accent` の背景に `--color-accent-contrast` の文字。この組み合わせは Step 4 でコントラストを確かめたトークンです。

**つまずきやすい点**

- **テストや読み上げで「カートを開く」だけで探そうとすると見つかりません**。名前は「カートを開く（0点）」のように点数込みです。`ProductPurchasePanel` のテスト（7.3）はこの名前でバッジの増加を確かめています。

### 6.2 ヘッダーにカートボタンを置く

変更です。`src/components/layout/Header.tsx`（Step 4 で作成）にカートボタンを足します。

**変更点**

- `import { CartButton } from "./CartButton";` を足した。
- JSX の `<SiteNav />` のあとに `<div className={styles.actions}><CartButton /></div>` を足した。
- 先頭のコメントを「ロゴ・ナビ・カートボタン（Header 自体は Server Component。CartButton だけがクライアント）」に変えた。

#### `src/components/layout/Header.tsx`

```tsx
import Link from "next/link";
import { CartButton } from "./CartButton";
import styles from "./Header.module.css";
import { SiteNav } from "./SiteNav";

/** ロゴ・ナビ・カートボタン（Header 自体は Server Component。CartButton だけがクライアント） */
export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          MONO &amp; CO.
        </Link>
        <SiteNav />
        {/* スマホではナビが2行目に回り、カートボタンはロゴと同じ1行目の右端に来る（SiteNav.module.css の order） */}
        <div className={styles.actions}>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
```

**このファイルの役割**

ロゴ・ナビ・カートボタンを並べるヘッダーです。`Header` 自体は `'use client'` を書かない Server Component のままです。カートの中身を読む `CartButton` だけがクライアントです（設計書 §7.2「Header：Server。知らないこと：カートの中身」）。こうすると、ロゴやナビの HTML はサーバーで作られ、ブラウザに送る JavaScript はカートボタンの分だけで済みます。

**スマホでの並び（ナビが2行目に回る）**

`.actions`（`margin-left: auto` で右に寄せる）と、`SiteNav.module.css` の `order` の指定は、Step 4 で用意してあります。

- スマホ（〜767px）：`.inner` は `flex-wrap: wrap`。ナビ（`.nav`）は `order: 3` と `width: 100%` なので、いちばん後ろに回って**2行目**を丸ごと使います。1行目にはロゴと `.actions`（カートボタン）が残り、カートボタンは `margin-left: auto` で**1行目の右端**に来ます。幅 375px でもカートボタンが押しやすい位置に常にあり、ナビは2行目で横スクロールできます。
- タブレット以上（768px〜）：ナビは `order: 0`・`width: auto`、`.inner` は折り返さない（`nowrap`）ので、ロゴ・ナビ・カートボタンが1行に並びます。

HTML の順番（ロゴ → ナビ → カートボタン）はそのままで、見た目の順番だけを CSS の `order` で変えています。キーボードの Tab の順番は HTML の順番なので、スマホでも「ロゴ → ナビ → カートボタン」の順に進みます。

**つまずきやすい点**

- **`Header` に `'use client'` を書いてしまう**と、ヘッダー全体（ナビのリンクも含めて）がクライアントの部品になります。動きはしますが、送る JavaScript が増え、`Header` から import している部品もすべてクライアントになります。クライアントにするのは、状態を読む `CartButton` だけで足ります。

### 6.3 layout で全体を包む

変更です。`src/app/layout.tsx`（Step 1 で作成、Step 4 で変更）で、カートを読み、`CartUiProvider` で全体を包み、`CartDrawer` を置きます。

**変更点**

- `unstable_rethrow`（`next/navigation`）、`CartDrawer`、`CartUiProvider`、`EMPTY_CART` と `Cart` 型、`toAppError`、`getCart` の import を足した。
- `loadInitialCart()` を足した：`getCart()` を `try/catch` で呼び、失敗したら `unstable_rethrow` → ログ → 空のカートを返す。
- `RootLayout` を `async` にし、`await loadInitialCart()` でカートを読むようにした。
- `<body>` の中身を `<CartUiProvider initialCart={initialCart}>` で包み、`<Footer />` のあとに `<CartDrawer />` を置いた。

#### `src/app/layout.tsx`

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartUiProvider } from "@/components/cart/CartUiProvider";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { EMPTY_CART, type Cart } from "@/domain/cart";
import { toAppError } from "@/server/app-error";
import { getCart } from "@/server/cart";
import "./globals.css";

// next/font はビルド時にフォントを取り込み、自前のサーバーから配信する（外部への読み込みが増えない）
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "MONO & CO.",
    template: "%s | MONO & CO.",
  },
  description: "ミニマルでユニセックスなアパレルと雑貨のお店（学習用のヘッドレスEC）",
  openGraph: {
    siteName: "MONO & CO.",
    locale: "ja_JP",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

/**
 * ヘッダーのバッジ用にカートを読む。
 * ルートレイアウトで起きた例外は error.tsx では受け止められない（error.tsx 自体がこの layout の内側にある）。
 * カートが読めなくてもサイト全体を止めないよう、ここで受け止めて空のカートで表示する。
 */
async function loadInitialCart(): Promise<Cart> {
  try {
    return await getCart();
  } catch (error) {
    // cookies() などは「このページは動的に描く」と Next.js に知らせるために内部の例外を投げる。
    // それまで握りつぶすと Next.js が正しく動かないので、Next.js の内部の例外だけは投げ直す
    unstable_rethrow(error);
    toAppError(error, "layout:getCart");
    return EMPTY_CART;
  }
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const initialCart = await loadInitialCart();

  return (
    <html lang="ja" className={inter.variable}>
      <body>
        {/* children（各ページ）は「スロット」として渡すので、ページの中身はサーバーのまま描かれる */}
        <CartUiProvider initialCart={initialCart}>
          <a href="#main" className="skip-link">
            本文へスキップ
          </a>
          <Header />
          <main id="main" className="site-main">
            {children}
          </main>
          <Footer />
          <CartDrawer />
        </CartUiProvider>
      </body>
    </html>
  );
}
```

**このファイルの役割**

全ページに共通の外枠です。設計書 §2.5 ③・§7.1 のとおり、ここで `getCart()` を呼んでカートを読み（Cookie が無ければ Shopify を呼ばずに空のカート、Step 6 で作成）、`CartUiProvider` の初期値にします。どのページを開いても、リロードしても、ヘッダーのバッジとドロワーには Shopify にある最新のカートが出ます。

**`RootLayout` を `async` にする**

Server Component は `async` 関数にでき、中で `await` できます。カートを読み終わってから HTML を作るので、最初の表示からバッジに正しい点数が出ます。

**provider とスロットの組み立て**

```tsx
        <CartUiProvider initialCart={initialCart}>
```

- `CartUiProvider`（クライアント）の `children` として、スキップリンク・`Header`・`<main>{children}</main>`・`Footer`・`CartDrawer` を渡しています。`Header` や各ページ（`children`）はサーバーで描かれた結果がスロットに入るだけなので、Server Component のままです（2.1 で説明した provider＋スロット）。
- `CartDrawer` を provider の**内側**に置くのは、`useCart()` を使うからです。外に置くと `useCart()` が例外を投げます。
- `CartDrawer` を layout に1つだけ置くことで、どのページからでも同じドロワーが開けます。

**`loadInitialCart()`：layout の `try/catch`（設計書からの変更点 #15）**

設計書は、layout で `getCart()` を呼ぶところまでで、失敗したときの扱いは決めていませんでした。実物では `try/catch` で受け止め、空のカートで表示を続けます。

理由は、**ルートレイアウトで起きた例外は、`error.tsx` では受け止められない**からです。`app/error.tsx`（Step 4 で作成）は、layout の**内側**（ページの部分）を包むエラーの境界です。自分を包んでいる layout の例外は、内側にいる `error.tsx` には届きません。カートの読み込みが Shopify の一時的な不調で失敗しただけで、ヘッダーもページもすべて表示できなくなる（サイト全体が落ちる）のは困ります。カートが読めなくても、商品は見られるべきです。そこで、ここで受け止めて `EMPTY_CART` を返します。

`toAppError(error, "layout:getCart")` は、Step 3 で作った「例外を分類して、秘密（カート ID など）を伏せてサーバーのログに残す」関数です。返り値（画面用の `AppError`）はここでは使わず、**ログを残すために**呼んでいます。

**`unstable_rethrow`：Next.js の内部の例外だけは投げ直す**

```tsx
    unstable_rethrow(error);
```

`getCart()` の中では `cookies()` を呼んでいます（Step 6 の `readCartId()`）。Next.js は、ページを作るときに `cookies()` のような「リクエストごとに違う値」を読む関数が呼ばれると、**内部の例外を投げて「このページは動的に描く（リクエストのたびに作る）」と自分に合図します**。Next.js のドキュメント（`messages/dynamic-server-error`）には、「静的なページを作っている間に動的な関数が使われたことを見つけると `DynamicServerError` を投げ、それを自分で受け止めて、ページを自動で動的な描き方に切り替える」と書かれています。`notFound()` や `redirect()` も、同じように内部の例外を投げて動く関数です。

ここで `catch` がこの合図まで受け止めて握りつぶすと、合図が Next.js に届きません。実際に `unstable_rethrow` を書かずに `npm run build` を実行すると、ページごとに `[layout:getCart] UNKNOWN Error: Dynamic server usage: Route / couldn't be rendered statically because it used `cookies`` のようなログが出ます。Next.js が「このページは静的に作れるか」を試したときの合図を、アプリが「想定外のエラー」としてログに残してしまったのです。本物の障害と見分けがつかないログが毎回出るうえ、合図に頼る Next.js の判断（静的にするか動的にするか）を、アプリのコードが邪魔している状態です。

`unstable_rethrow(error)` は、「受け取った例外が Next.js の内部の例外なら投げ直し、そうでなければ何もしない」関数です。Next.js のドキュメント（`unstable_rethrow`）のとおり、**`catch` の先頭**で呼びます。投げ直されなかった（＝ふつうのエラーだった）ときだけ、ログを残して空のカートを返します。名前に `unstable_` が付いているのは、API の形が今後変わる可能性がある、という Next.js の印です。

**全ページが動的になる**

layout が Cookie を読むので、layout の下にあるすべてのページが動的レンダリングになります。Step 6 まで静的（○）だった `/_not-found` も、このステップから ƒ になります。設計書 §6.1「ルートレイアウトが `getCart()` で Cookie を読むため、全ページが動的レンダリングになる。これは許容する」のとおりです。商品のデータは `fetch` のデータキャッシュ（Step 3）に乗っているので、リクエストのたびに Shopify に問い合わせるのはカートだけです。

**つまずきやすい点**

- **`try/catch` を書いたら、`npm run build` のときに `layout:getCart` のエラーがログに出る**：`unstable_rethrow` を書き忘れているか、`catch` の先頭以外（ログのあと）に書いている可能性が高いです。ログを出す前に投げ直さないと、合図までエラーとして記録されます。
- **`catch` の中で `console.error(error)` を直接呼ばない**：カート ID（`?key=` を含む秘密）がエラーの文に含まれることがあります。秘密を伏せる `toAppError` を通します（Step 3）。
- **「`/_not-found` まで ƒ になったのは不具合？」**：layout がすべてのページを包んでいるので、404 のページも Cookie を読む layout の下にあります。不具合ではありません。

### 6.4 カートページ（`/cart`）

新規作成です。`src/app/cart/page.tsx` に置きます。要件定義書 §4.2 S-04 の `/cart` ページです。

#### `src/app/cart/page.tsx`

```tsx
import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "カート",
  description: "カートに入れた商品の確認と、購入手続きへの移動",
  // 人ごとに中身が違うページなので、検索結果には出さない
  robots: { index: false },
};

/**
 * S-04 /cart。中身は layout の CartUiProvider が持っているので、ここは CartView を置くだけ。
 * 直接開いても・リロードしても、layout が Cookie から最新のカートを読み直して初期値にする。
 */
export default function CartPage() {
  return <CartView />;
}
```

**このファイルの役割**

設計書 §3.1「CartView を描くだけの薄い RSC」です。カートの中身は layout の `CartUiProvider` が持っているので、ここではカートを読みません。`<CartView />` を置くだけです。`/cart` を直接開いても、リロードしても、layout が Cookie から最新のカートを読み直して provider の初期値にするので、同じ内容が出ます（設計書 §7.1）。

**ブロックごとの説明**

- `metadata`：Step 4 で説明した静的なメタデータです。`title: "カート"` は layout の `template: "%s | MONO & CO."` に入って「カート | MONO & CO.」になります。
- **`robots: { index: false }`**：`<meta name="robots" content="noindex">` を出し、検索エンジンに「このページは検索結果に載せない」と伝えます。カートは人ごとに中身が違うページで、検索から来た人に見せる意味が無いからです。
- ページ自体は Server Component（`'use client'` なし）で、`CartView`（`'use client'` の入口）を置くだけです。

**つまずきやすい点**

- **ここで `getCart()` を呼んで `CartView` に props で渡したくなります**が、不要です。layout がすでに読んでいて、`getCart()` は React の `cache()`（Step 6）で同じリクエストの中では1回にまとまるとはいえ、2か所でカートを持つと「どちらが正しいか」が分からなくなります。カートの表示コピーは provider の1つだけにします（設計書 §6.2）。

## 7. 「カートに追加」をドロワーにつなぐ

### 7.1 追加の成功でドロワーを開く

変更です。`src/components/product/ProductPurchasePanel.tsx`（Step 5 で作成、Step 6 で変更）の、追加に成功したときの処理を置き換えます。

**変更点**

- `import { useCart } from "@/components/cart/CartUiProvider";` を足した。
- Step 6 の確認用の state `addedMessage`（「カートに追加しました（カートの中身：N点）」）と、それを出す JSX を消した（設計書からの変更点 #11 で「Step 7 でドロワーに置き換える」とした部分）。
- 代わりに `const { applyCart, openCart, announce } = useCart();` を足した。
- 成功したとき、`applyCart(result.data.cart, result.data.notices)` → `announce(`${product.title} をカートに追加しました`)` → `openCart()` を呼ぶようにした。
- `handleSelect` と `handleAdd` から `setAddedMessage(null)` を消した。

#### `src/components/product/ProductPurchasePanel.tsx`

```tsx
"use client";

import { useState, useTransition } from "react";
import { addToCart } from "@/app/actions/cart";
import { useCart } from "@/components/cart/CartUiProvider";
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
  const { applyCart, openCart, announce } = useCart();

  const groups = getOptionChoiceGroups(product, selection);
  const addability = toAddability(resolveSelection(product, selection));

  function handleSelect(name: string, value: string) {
    setSelection((current) => selectOption(current, name, value));
    setSubmitState({ status: "idle" });
  }

  function handleAdd(variantId: VariantId) {
    setSubmitState({ status: "submitting" });
    // Server Action の完了を待つ間、isPending が true になる（ボタンを無効にして二重送信を防ぐ）
    startTransition(async () => {
      const result = await addToCart({ variantId });
      if (result.ok) {
        setSubmitState({ status: "idle" });
        applyCart(result.data.cart, result.data.notices);
        announce(`${product.title} をカートに追加しました`);
        openCart();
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
    </div>
  );
}
```

**このファイルの役割**

商品詳細の「選んで、カートに入れる」部分（Step 5 で作成）です。Step 7 では、追加したあとの流れを、設計書 §2.5 ② の最後の行「`CartUiProvider.applyCart(cart, notices)` → ヘッダーのバッジ更新・ドロワーを開く」のとおりにします。

**`'use client'` の入口のまま**

このファイルは Step 5 から `'use client'` の入口です（サーバーの商品詳細ページから import される）。`useCart()` を使うために書き足すものはありません。

**追加の流れ**

```tsx
        applyCart(result.data.cart, result.data.notices);
        announce(`${product.title} をカートに追加しました`);
        openCart();
```

- **成功**：
  1. `applyCart`：Server Action が返した最新のカートで、画面のカートを丸ごと置き換えます。これでヘッダーのバッジが増え、ドロワーの中身も新しくなります。楽観的更新をしないのは 4.3 と同じ理由です。
  2. `announce`：「〜をカートに追加しました」を読み上げに伝えます（要件定義書 §6.2）。
  3. `openCart`：ドロワーを開きます（要件定義書 §4.2 S-03「カートドロワーが開き、追加されたことが見える」）。
- **失敗**：Step 6 のまま、`submitState` を `error` にして、`userMessage` を `role="alert"` で `AvailabilityMessage` の下に出します（設計書 §8.3「失敗で `AvailabilityMessage` の下にエラー文言」）。ドロワーは開きません。
- `useTransition` の `isPending` で「カートに追加」ボタンを無効＋「追加中…」にして二重送信を防ぐのは、Step 6 から変わりません（要件定義書 §4.2 S-03「処理中はボタンをローディング状態にして二重送信を防ぐ」）。この `disabled` が、5.2 で説明したフォーカスの戻り先の問題（変更点 #16）の原因です。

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
```

**変更点**

- Step 6 の確認用メッセージのための `.added` を消した。使わなくなったスタイルを残さないためです。

**CSS のポイント**

- `.panel` は縦のフレックスで、上に区切り線（`border-top`）を入れ、商品説明と購入の部分を分けます。
- `.error` は `--color-danger` の色＋太字。色だけでなく文で伝えます。

### 7.2 テストを provider の内側で描く

変更です。`src/components/product/ProductPurchasePanel.test.tsx`（Step 5 で作成、Step 6 で変更）を、`CartUiProvider` の内側で描くように直します。テストの件数は変わりません（7件のまま）。

**変更点**

- `CartUiProvider`・`CartButton`・`Product` 型の import を足した。
- `renderPanel(product)` を足し、`<CartUiProvider initialCart={EMPTY_CART}>` の中に `<CartButton />` と `<ProductPurchasePanel />` を置いて描くようにした。すべてのテストの `render(...)` をこれに置き換えた。
- 状態の文言の確かめ方を `getByRole("status")` から `getByText("…")` に変えた（4か所）。
- 追加の成功のテストを「追加すると、選んだバリエーションの ID だけを渡し、返ってきたカートでバッジが増える」に変え、`カートを開く（0点）` → `カートを開く（1点）` に変わることを確かめるようにした。

#### `src/components/product/ProductPurchasePanel.test.tsx`

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addToCart } from "@/app/actions/cart";
import { CartUiProvider } from "@/components/cart/CartUiProvider";
import { CartButton } from "@/components/layout/CartButton";
import { EMPTY_CART } from "@/domain/cart";
import type { Product } from "@/domain/product";
import { capProduct, tshirtProduct } from "@/test/products";
import { ProductPurchasePanel } from "./ProductPurchasePanel";

// Server Action はテストでは呼べないので、偽物に差し替える
vi.mock("@/app/actions/cart", () => ({ addToCart: vi.fn() }));
const addToCartMock = vi.mocked(addToCart);

beforeEach(() => {
  addToCartMock.mockReset();
});

afterEach(cleanup);

/** 本番と同じく、CartUiProvider の内側に置いて描く（ヘッダーのカートボタンも一緒に） */
function renderPanel(product: Product) {
  render(
    <CartUiProvider initialCart={EMPTY_CART}>
      <CartButton />
      <ProductPurchasePanel product={product} />
    </CartUiProvider>,
  );
}

describe("ProductPurchasePanel（Tシャツ：ホワイト/Mだけ在庫0）", () => {
  it("最初は「カラーとサイズを選んでください」と出て、追加ボタンは無効", () => {
    renderPanel(tshirtProduct());

    expect(screen.getByText("カラーとサイズを選んでください")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("ホワイトを選ぶと、M のボタンに「在庫なし」が文字と読み上げで付く（押せるまま）", async () => {
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));

    const sizeM = screen.getByRole("button", { name: "サイズ M 在庫なし" });
    expect(sizeM).toHaveTextContent("在庫なし");
    expect(sizeM).toBeEnabled();
    expect(screen.getByRole("button", { name: "サイズ S" })).toBeEnabled();
  });

  it("ホワイト＋M を選ぶと「この組み合わせは在庫切れです」、追加ボタンは無効", async () => {
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ホワイト" }));
    await user.click(screen.getByRole("button", { name: "サイズ M 在庫なし" }));

    expect(screen.getByRole("button", { name: "サイズ M 在庫なし" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("この組み合わせは在庫切れです")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeDisabled();
  });

  it("在庫のある組み合わせ（ブラック＋M）を選ぶと、追加ボタンが有効になる", async () => {
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));

    expect(screen.getByText("在庫あり")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });

  it("追加すると、選んだバリエーションの ID だけを渡し、返ってきたカートでバッジが増える", async () => {
    addToCartMock.mockResolvedValue({
      ok: true,
      data: { cart: { ...EMPTY_CART, totalQuantity: 1 }, notices: [] },
    });
    const user = userEvent.setup();
    renderPanel(tshirtProduct());
    expect(screen.getByRole("button", { name: "カートを開く（0点）" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ M" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(addToCartMock).toHaveBeenCalledWith({
      variantId: "gid://shopify/ProductVariant/9101000000005",
    });
    expect(await screen.findByRole("button", { name: "カートを開く（1点）" })).toBeInTheDocument();
  });

  it("失敗したら、画面用の文言（userMessage）を表示する", async () => {
    addToCartMock.mockResolvedValue({
      ok: false,
      error: { code: "THROTTLED", userMessage: "ただいま混み合っています。" },
    });
    const user = userEvent.setup();
    renderPanel(tshirtProduct());

    await user.click(screen.getByRole("button", { name: "カラー ブラック" }));
    await user.click(screen.getByRole("button", { name: "サイズ S" }));
    await user.click(screen.getByRole("button", { name: "カートに追加" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("ただいま混み合っています。");
  });
});

describe("ProductPurchasePanel（キャップ：サイズは ONE SIZE だけ）", () => {
  it("ONE SIZE は最初から選択済みで、カラーを選ぶだけで追加できる", async () => {
    const user = userEvent.setup();
    renderPanel(capProduct());

    expect(screen.getByRole("button", { name: "サイズ ONE SIZE" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("カラーを選んでください")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "カラー ベージュ" }));

    expect(screen.getByRole("button", { name: "カートに追加" })).toBeEnabled();
  });
});
```

**このテストの役割**

バリエーションの選択と「カートに追加」の動き（Step 5・6）に加えて、このステップで「追加したらバッジが増える」ことを確かめます。

**ブロックごとの説明**

- **`vi.mock("@/app/actions/cart", …)`**：Server Action はテストの中ではサーバーに届かないので、`addToCart` を偽物に差し替えます（Step 6 から）。`CartUiProvider` と `CartButton` は Server Action を import しないので、差し替えるのは `addToCart` だけで足ります。
- **`renderPanel`**：`ProductPurchasePanel` は `useCart()` を使うようになったので、provider の外で描くと `useCart()` が例外を投げてテストが落ちます（2.1 で「provider の外で使われたら例外にする」と決めたとおり）。本番と同じく provider の内側で描きます。`CartButton` も一緒に置くのは、バッジ（ボタンの名前の点数）が増えることを確かめるためです。初期値は `EMPTY_CART`（Step 6 で作成）です。
- **`getByRole("status")` → `getByText(...)` に変えた理由**：`CartUiProvider` が読み上げ用の `role="status"` の枠を1つ持つようになったので、画面に `status` が2つ（`AvailabilityMessage` と provider の枠）あります。`getByRole` は1つだけ見つかることを期待する関数なので、2つあると「複数見つかった」というエラーになります。確かめたいのは「その文言が出ていること」なので、文言で探す `getByText` にしました。
- **追加の成功のテスト**：偽の `addToCart` が `totalQuantity: 1` のカートを返すようにして、追加の前は「カートを開く（0点）」、追加のあとは「カートを開く（1点）」のボタンがあることを確かめます。`applyCart` → provider の state → `CartButton` の `aria-label`、というつながりが正しいことを、利用者に見える（聞こえる）形で確かめています。`findByRole` は、見つかるまで少し待つ探し方です。Server Action の結果は非同期で反映されるので、`getByRole` ではなくこちらを使います。
- ドロワー（`CartDrawer`）はこのテストでは描きません。このテストで確かめるのは「追加の結果がカートの状態に反映される」ところまでで、ドロワーの開閉・フォーカスの動きは、ブラウザ標準の `<dialog>` の働きなので、8.2 で本物のブラウザを使って確かめます。

**つまずきやすい点**

- **`TestingLibraryElementError: Found multiple elements with the role "status"`** が出たら、`status` の枠が増えたせいです。上の理由で `getByText` に変えます。
- **`useCart は CartUiProvider の内側で使ってください`** が出たら、`render(<ProductPurchasePanel … />)` のまま provider で包み忘れています。

## 8. 動作確認

### 8.1 型・lint・テスト・ビルド

型のエラーが無いかを確かめます。

```powershell
npm run typecheck
```

エラーが出ずに終われば成功です。`CartNotice` の名前がぶつかるエラーが出たら 3.1 の別名の import を、`Property 'min' does not exist` のようなエラーなら `QuantityStepper` の props（3.3）を見直してください。

コードの書き方のルール違反が無いかを確かめます。

```powershell
npm run lint
```

エラーも警告も出ずに終われば成功です。`react-hooks/exhaustive-deps` の警告が出たら、`useMemo`・`useCallback`・`useEffect` の依存の配列を実物と見比べてください。

テストを実行します。

```powershell
npm run test
```

最後に `Test Files  18 passed (18)` と `Tests  142 passed (142)` と出れば成功です。Step 6 の 17 ファイル・137 件に、`QuantityStepper.test.tsx` の 1 ファイル・5 件が増えています。`ProductPurchasePanel.test.tsx` が落ちたら、7.2 の「つまずきやすい点」を見てください。

本番用のビルドができるかを確かめます。

```powershell
npm run build
```

最後のルートの一覧で、`/`・`/_not-found`・`/cart`・`/products`・`/products/[handle]` の**すべてが `ƒ`（Dynamic）**になっていれば成功です。`/cart` が増え、`/_not-found` も ƒ に変わります（6.3）。ビルドのログに `layout:getCart` のエラーが出ていたら、`unstable_rethrow` が `catch` の先頭にあるかを確かめてください。

### 8.2 ブラウザで確かめる

開発用のサーバーを起動します（`.env.local` に実ストアの値が入っている前提です）。

```powershell
npm run dev
```

`Ready` と出たら、ブラウザで http://localhost:3000 を開きます。止めるときはターミナルで Ctrl＋C です。

Shopify 管理画面で Test payment gateway（Bogus）が有効になっていることを、先に確かめておきます（要件定義書 §7.6）。

**追加とドロワー**

1. http://localhost:3000/products から在庫のある商品の詳細を開く。カラーとサイズを選んで「カートに追加」を押す。
2. ボタンが「追加中…」になったあと、**右からドロワーが開き**、追加した商品の行が見える。ヘッダーの**バッジの数が増えている**。
3. **Esc** を押す。ドロワーが閉じ、**フォーカスがヘッダーのカートボタンに戻る**（ボタンにフォーカスリングが見える）。
4. Tab と Shift＋Tab でヘッダーの**カートボタン**に移り、**Enter** を押す。ドロワーが開く。もう一度 Esc で閉じると、フォーカスがカートボタンに戻る。
5. ドロワーを開いた状態で、背景の暗い部分をクリックすると閉じる。開いている間は背景のページがスクロールしない。

**`/cart` とリロード**

6. アドレスバーに http://localhost:3000/cart を入れて直接開く。ドロワーと**同じ内容**（行・合計点数・小計）が出る。タブのタイトルが「カート | MONO & CO.」になっている。
7. ブラウザで**リロード**する。内容が**残っている**。

**数量と削除**

8. `/cart` で ＋ を押す。ボタンが一瞬押せなくなったあと、数量・行の小計・小計・ヘッダーのバッジが増える。
9. − を押して数量を **1** にすると、**− が押せなくなる**。＋ を押して **10** にすると、**＋ が押せなくなる**。
10. リロードして、変えた数量がそのまま出ることを確かめる（layout が Shopify から取り直した値なので、Shopify のカートに反映されたことの確認になります）。
11. 「削除」を押す。その行が消える。すべての行を消すと、**「カートは空です」と「商品を見る」**が出て、**「購入に進む」が無い**。ヘッダーのバッジも消える。

**チェックアウトと注文**

12. もう一度、商品をカートに入れる。ドロワー（または `/cart`）で**「購入に進む」**を押す。
13. ボタンが「移動中…」になり、**同じタブ**のまま Shopify のチェックアウト（`*.myshopify.com` などの Shopify のドメイン）に移る。カートに入れた商品と数量が出ている。
14. 連絡先・配送先にテスト用の値を入れ、支払いでテストカードを入れる：カード番号 `1`、Name on card `Test payment gateway`、CVV は任意の3桁（例：`111`）、有効期限は未来の日付（要件定義書 §7.6）。
15. 注文を確定すると、Shopify の注文完了（サンクス）ページが出る。
16. Shopify 管理画面の**注文**一覧を開き、いま作った**テスト注文**が入っていることを確かめる。

**キーボードだけで一周**

17. マウスを使わず、Tab・Shift＋Tab・Enter・Space・Esc だけで、商品詳細でカラーとサイズを選ぶ（Space か Enter）→「カートに追加」（Enter）→ ドロワーの中で ＋／−（Space）→ Esc で閉じる → カートボタン（Enter）→「購入に進む」（Enter）まで進めることを確かめる。ドロワーが開いている間は、Tab を押してもフォーカスがドロワーの外へ出ない。どの場所でもフォーカスリングが見える。

**幅 375px**

18. Chrome の DevTools（F12）でデバイスツールバー（Ctrl＋Shift＋M）を開き、幅を **375px** にする。トップ・詳細・ドロワー・`/cart` で**横スクロールが出ない**。ヘッダーは1行目にロゴとカートボタン、2行目にナビが並ぶ。ドロワーは画面幅いっぱいに開く。

**要件定義書 §4.3 とのひもづけ**

- 「トップ → 一覧 → 詳細 → カート追加 → ドロワー → `/cart` → チェックアウト → テスト決済で注文完了、までモバイル幅 375px で迷わず通せる」は、手順 1〜16 と 18 で確かめられます。このステップで、この流れがはじめて最後までつながります。
- 「カートに追加した状態でリロードしても内容が残っている」は、手順 7 で確かめられます。
- 「数量変更・削除が Shopify のカートに反映される」のうち、反映された値が Shopify から読み直したカートに出ることは、手順 10・11 のリロードと、手順 13 のチェックアウト画面の中身で確かめられます。
- 「キーボードだけで『商品選択 → カート追加 → 数量変更 → 購入に進む』まで到達できる」は、手順 17 で確かめられます。

## 9. コミットとプルリクエスト

### 9.1 コミットを3つに分ける

変更したファイルを確かめます。

```powershell
git status
```

`src/components/cart/` の新しいファイル（`Untracked files`）と、`src/app/cart/`・`src/components/layout/CartButton.*`、変更された `layout.tsx`・`Header.tsx`・`ProductPurchasePanel.*`（`modified`）が出ていれば正しい状態です。`.env.local` が出ていたら `.gitignore` を確かめ、絶対にコミットしないでください。

**1つ目：カートの状態（provider）と小さな部品**

provider と、状態を持たない小さな部品をまとめます。これだけでは画面に何も出ませんが、型・テストは通ります（`QuantityStepper` のテストを含む）。

```powershell
git add src/components/cart/CartUiProvider.tsx src/components/cart/CartNotice.tsx src/components/cart/CartNotice.module.css src/components/cart/CartEmpty.tsx src/components/cart/CartEmpty.module.css src/components/cart/QuantityStepper.tsx src/components/cart/QuantityStepper.module.css src/components/cart/QuantityStepper.test.tsx src/components/cart/RemoveLineButton.tsx src/components/cart/RemoveLineButton.module.css
```

何も出なければ成功です。`git status` で、これらが `Changes to be committed` に入ったことを確かめられます。

```powershell
git commit -m "feat: カートの状態（provider）と小さな部品を追加"
```

`10 files changed` のような要約が出れば成功です。

**2つ目：ドロワー・カートページ・ヘッダーのボタン**

中身（行・購入ボタン・共通の中身）、2つの器、ヘッダーのボタン、layout、`/cart` をまとめます。ここで画面にカートが現れます。

```powershell
git add src/components/cart src/components/layout/CartButton.tsx src/components/layout/CartButton.module.css src/components/layout/Header.tsx src/app/layout.tsx src/app/cart
```

`src/components/cart` はフォルダ単位で指定しています。1つ目でコミットしたファイルは変わっていないので、残りの `CartLineItem`・`CheckoutButton`・`CartContents`・`CartView`・`CartDrawer`（と各 CSS）だけが入ります。

```powershell
git commit -m "feat: カートのドロワー・カートページ・ヘッダーのカートボタンを追加"
```

要約が出れば成功です。

**3つ目：追加ボタンをドロワーにつなぐ**

```powershell
git add src/components/product/ProductPurchasePanel.tsx src/components/product/ProductPurchasePanel.module.css src/components/product/ProductPurchasePanel.test.tsx
```

何も出なければ成功です。

```powershell
git commit -m "feat: カートに追加したらドロワーを開きバッジを更新する"
```

要約が出れば成功です。`git status` で `nothing to commit, working tree clean` になっていることを確かめます。

### 9.2 push とプルリクエスト

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-07-cart-ui
```

`branch 'feat/step-07-cart-ui' set up to track 'origin/feat/step-07-cart-ui'` と出れば成功です。

GitHub のリポジトリ `shopify-headless-storefront` を開くと、上に「Compare & pull request」のボタンが出ています。押して、base が `main`、compare が `feat/step-07-cart-ui` になっていることを確かめ、次のタイトルと本文で PR を作ります。

PR のタイトル：

```
feat: カートの画面（ドロワー・/cart）とチェックアウトへの受け渡し（Step 7）
```

PR の本文：

```markdown
## 変更内容

- `CartUiProvider`（`'use client'` の入口）を追加し、layout で全体を包んだ。カートの表示コピー・ドロワーの開閉・notices・読み上げ用のライブリージョンを持つ。`children` はスロットなのでページはサーバーのまま
- ドロワー（`CartDrawer`：`<dialog>`＋`showModal()`）と `/cart`（`CartView`）を追加し、中身は `CartContents` で共有した
- `CartLineItem`・`QuantityStepper`・`RemoveLineButton`・`CheckoutButton`・`CartNotice`・`CartEmpty` を追加した
- ヘッダーに `CartButton`（`aria-label` に点数、バッジは `aria-hidden`、0 のときは非表示）を置いた
- 「カートに追加」の成功で `applyCart` → `announce` → `openCart` するようにし、Step 6 の確認用メッセージを消した
- 「購入に進む」は `beginCheckout()` の検証済み URL へ `window.location.assign` で同じタブのまま移る
- `/cart` に `robots: { index: false }` を付けた

## 確認したこと

- `npm run typecheck` / `npm run lint` がエラーなし
- `npm run test`：Test Files 18 passed (18)、Tests 142 passed (142)
- `npm run build`：`/cart` を含む全ルートが ƒ
- ブラウザ：追加でドロワーが開きバッジが増える／Esc で閉じてフォーカスがカートボタンに戻る／`/cart` を直接開いても・リロードしても同じ内容／数量 1 と 10 で端のボタンが無効／削除・空の表示（「購入に進む」なし）／購入に進む → テストカード `1` で注文完了 → 管理画面の注文一覧にテスト注文
- キーボードだけ（Tab・Enter・Space・Esc）で一周できる
- 幅 375px で横スクロールなし

## 対応する設計書の節

- §2.5 ②（追加の流れ）・③（カートを読む）
- §3.1（ディレクトリ構成）
- §6.1（`revalidatePath` を呼ばない・返り値で置き換える）・§6.2（状態の持ち主）
- §7.1・§7.2・§7.3（画面・コンポーネント・props 境界）
- §8.3 Step 7
- 設計書からの変更点：`CartView` の `'use client'`（#12）、`QuantityStepper` の props（#13）、`CartNotice` の別名 import（#14）、layout の `try/catch`＋`unstable_rethrow`（#15）、フォーカスの戻り先（#16）

## レビューで見てほしい点

- `'use client'` が入口（`CartUiProvider`・`CartDrawer`・`CartView`・`CartButton`・`ProductPurchasePanel`）にだけ書かれているか
- `layout.tsx` の `unstable_rethrow` が `catch` の先頭にあり、Next.js の内部の例外を握りつぶしていないか
- `CartDrawer` の `isOpen` と `<dialog>` の開閉の同期（`useEffect` と `onClose`）に抜けが無いか
- 「カートに追加」から開いたドロワーを閉じたとき、フォーカスがカートボタンに戻るか
```

「Create pull request」を押すと、CI（Step 1 で作った lint → typecheck → test → build）が動きます。PR の画面の下のチェックが**すべて緑**になるまで待ちます。赤くなったら、そのチェックの「Details」からログを開き、手元で同じコマンドを実行して直し、もう一度コミットして push します。

緑になったら、「Merge pull request」の横の ▼ で **「Create a merge commit」** を選んでマージします。

### 9.3 main に戻る

手元を main に戻します。

```powershell
git switch main
```

`Switched to branch 'main'` と出れば成功です。

マージした内容を手元に取り込みます。

```powershell
git pull
```

`Fast-forward` と、このステップのファイルの一覧が出れば成功です。次の Step 8 のブランチは、この main から作ります。

## このステップのまとめ

- カートの画面側の状態は `CartUiProvider` に1つだけ持たせ、layout で全体を包みました。`children` をスロットとして渡すので、ページの中身はサーバーのまま描かれます。
- Context の値は `useMemo`、関数は `useCallback` でまとめ、不要な描き直しを防ぎました。`useCart()` は provider の外で使われたら例外にし、配線のミスにすぐ気づけるようにしました。
- `'use client'` は、サーバーから import される入口（`CartUiProvider`・`CartDrawer`・`CartView`・`CartButton`・`ProductPurchasePanel`）にだけ書きました。`CartView` は設計書の「入口は6つ」に無かったので、変更点として足しました。
- カートの操作は `useTransition` の pending で1度に1つにし、Server Action が返した最新のカートで画面を丸ごと置き換えました。楽観的更新も `revalidatePath` もしません。
- ドロワーはブラウザ標準の `<dialog>`＋`showModal()` に、フォーカス・Esc・背景の不活性化・フォーカスの戻りを任せ、React の state とは `useEffect` と `onClose` でそろえました。戻り先を失ったときだけカートボタンへ戻します。
- 同じ `CartContents` をドロワーと `/cart` で共有し、表示の食い違いを無くしました。
- 「購入に進む」は検証済みの URL へ `window.location.assign` で移り、テスト決済で注文完了まで通りました。
- layout の `getCart()` の失敗は `try/catch` で受け止めて空のカートで表示を続け、`unstable_rethrow` で Next.js の内部の例外だけは投げ直しました。

次の Step 8 では、セキュリティヘッダ・ESLint による層のルールの検査・README・Lighthouse など、仕上げと品質の確認を行います。
