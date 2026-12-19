# Step 4：トップ・一覧・詳細の画面を作る

> ブランチ：`feat/step-04-catalog-ui`
> 対応する設計書：§2.1, §3, §6.1, §6.4, §6.5, §7.1〜§7.3, §8.3（Step 4） ／ 要件定義書：§4.2（S-01〜S-03・E-01・E-02）, §4.3, §6.1〜§6.3, §6.6

## このステップの目的

Step 3 までで、Shopify から商品を読み、アプリの型（domain の型）に変えて返す `server/catalog.ts` ができました。ただし、まだブラウザには「Step 1：…基盤ができました」という仮の文字しか出ていません。

このステップでは、その取得結果を **画面に描きます**。作るのは次の画面です（要件定義書 §4.2）。

- S-01 トップ（`/`）：ヒーロー・カテゴリへの導線・おすすめ商品4点
- S-02 商品一覧（`/products`・`/products?category=tops` など）：カード・カテゴリの絞り込み・SOLD OUT・0件の表示
- S-03 商品詳細（`/products/[handle]`）：画像ギャラリー・商品名・価格・説明（カラーとサイズの選択は Step 5）
- E-01 404・E-02 エラー・読み込み中のスケルトン
- 全ページ共通のヘッダーとフッター、デザイントークン（色・余白・文字サイズを変数にしたもの）

ファイルは 44 個あり、8つのステップの中でいちばん多くなります。ただし1つ1つは短く、「描くだけ」の部品がほとんどです。データを取るのはページ（`app/` の `page.tsx`）だけで、部品（`components/`）は domain の型を props で受け取って描くだけ、という分担を最後まで守ります（設計書 §2.1 の R1・R2）。

このステップで作るものの関係は次のとおりです。`[Client]` と書いたもの以外は、すべて Server Component（サーバーで HTML まで描き、ブラウザに JavaScript を送らない React のコンポーネント。App Router では何も書かなければこれになる）です。

```text
app/layout.tsx ─ Header（SiteNav）／ <main>{ページ}</main> ／ Footer
├─ app/page.tsx（S-01）
│    └─ <Suspense> → RecommendedSection（connection() → getRecommendedProducts）
│                      └─ RecommendedProducts（FetchState を出し分け）→ ProductGrid → ProductCard
├─ app/products/page.tsx（S-02）… loading.tsx がスケルトン
│    ├─ CategoryFilter（<Link> と aria-current だけ）
│    └─ ProductGrid → ProductCard（Badge・Price）
├─ app/products/[handle]/page.tsx（S-03）… loading.tsx がスケルトン
│    ├─ ProductGallery [Client] ← クライアント境界の入口
│    ├─ Price・Badge
│    └─ ProductDescription（dangerouslySetInnerHTML はここだけ）
├─ app/not-found.tsx（E-01）
└─ app/error.tsx（E-02）[Client] ← クライアント境界の入口（Button を中で使う）
```

## 学べること

- **Server Component が既定**であること。`'use client'` は「クライアント境界の入口」のファイル（このステップでは `ProductGallery` と `error.tsx` の2つ）にだけ書く理由。
- **props は domain の型だけ**（R2）。部品は `server/`・`services/`・`mappers/` を import しない（R1）。そのために設計書の `RecommendedProducts` の形を変えた理由（設計書からの変更点 #7）。
- Next.js 15 以降、ページに渡る **`searchParams` と `params` は Promise** なので `await` すること。
- **`notFound()`** と **`generateMetadata`**（ページごとの `<title>` や OGP を作る関数）。両方で `notFound()` を呼ぶ理由。
- **`loading.tsx`** と **`<Suspense>`**（中身の準備ができるまで代わりの表示を出す React の仕組み）。その結果、404 の画面が HTTP 200＋noindex になること（設計書からの変更点 #8）。
- **`connection()`** で「ビルド時に Shopify を呼ばない」ようにする方法。
- **`next/image`** の `fill`＋`sizes`、`preload`（Next.js 16 で `priority` は非推奨）、`images.remotePatterns`。
- **`next/font`** によるフォントの最適化と、CSS 変数で作る**デザイントークン**。
- アクセシビリティの基本：タップできる要素は 44px 以上、フォーカスリングを消さない、375px で横スクロールを出さない、`aria-current`・`aria-pressed`・スキップリンク。
- `error.tsx` の props は **`{ error, retry }`**（Next.js 16.5 では `reset` ではなく `retry` を使う）。

## なぜこの順番なのか

画面より先に、Step 1〜3 で「通信」「型と変換」「取得とキャッシュ」を作りました（設計書 §8.1 の「通信と型（1〜3）→ 画面（4）」）。そのおかげで、このステップの部品は `ProductSummary` や `Product` といった domain の型だけを見ればよく、Shopify の `edges`／`node` や `gid://` を一切気にせずに画面づくりに集中できます。

一方で、カラーとサイズの選択（Step 5）とカート（Step 6・7）は、まだ作りません。まず「見る」だけの画面を完成させておくと、Step 5 では詳細ページに選択パネルを足すだけ、Step 7 ではヘッダーにカートボタンを足すだけになります。そのための「場所」（`globals.css` の `body:has(dialog[open])`、`Header.module.css` の `.actions`）は、このステップで先に用意しておきます。

## 完了チェックリスト

- [ ] `feat/step-04-catalog-ui` ブランチを、Step 3 をマージした main から作った
- [ ] `next.config.ts`・`src/app/globals.css`・`src/app/layout.tsx`・`src/app/page.tsx` を変更した
- [ ] `src/components/ui/` に5つの部品（＋各 `.module.css`）を作った
- [ ] `src/components/layout/` に `Header`・`SiteNav`・`Footer`（＋各 `.module.css`）を作った
- [ ] `src/components/product/` に6つの部品（＋各 `.module.css`）を作った
- [ ] 一覧・詳細のページと `loading.tsx`、`not-found.tsx`・`error.tsx`・`status-page.module.css` を作った
- [ ] `npm run typecheck`・`npm run lint` がエラーなしで終わる
- [ ] `npm run test` が「Test Files 10 passed (10)」「Tests 67 passed (67)」
- [ ] `npm run build` が通り、`/`・`/products`・`/products/[handle]` が ƒ（動的）、`/_not-found` が ○（静的）
- [ ] ブラウザで、トップ（ヒーロー・カテゴリ・おすすめ4件）、一覧（絞り込み・SOLD OUT・`aria-current`）、詳細（サムネ切替・価格・説明）が見える
- [ ] 存在しない handle と `?category=shoes` で 404 の画面が出る
- [ ] 375px の幅で横スクロールが出ない。Tab キーでフォーカスリングが見える
- [ ] `.env.local` の名前を一時的に変えるとエラー画面（「もう一度試す」）が出る。確認後に名前を戻した
- [ ] 3つのコミットに分けて push し、PR を作った
- [ ] CI が緑になり、「Create a merge commit」でマージした
- [ ] `git switch main` → `git pull` で手元の main を最新にした

## 1. ブランチを作る

Step 3 の PR がマージ済みであることを確かめてから、main を最新にして新しいブランチを作ります。まず main に移ります。

```powershell
git switch main
```

`Switched to branch 'main'`（すでに main なら `Already on 'main'`）と出れば成功です。変更が残っていると切り替えに失敗するので、そのときは `git status` で何が残っているかを確かめます。

GitHub でマージした内容を手元に取り込みます。

```powershell
git pull
```

`Fast-forward` と Step 3 のファイル名が並ぶか、`Already up to date.` と出れば成功です。

このステップのブランチを作って移ります。

```powershell
git switch -c feat/step-04-catalog-ui
```

`Switched to a new branch 'feat/step-04-catalog-ui'` と出れば成功です。

## 2. 設定と全体のスタイル（next.config・globals.css）

まず、画像の配信元の許可と、全ページに効く CSS（デザイントークンとリセット）を整えます。部品の CSS はこのトークンを使って書くので、いちばん先に作ります。

### 2.1 外部画像の許可（`next.config.ts`）

既存ファイルの変更です。`next/image` が Shopify の CDN の画像を扱えるようにします。

**変更点**

- `images.remotePatterns` を追加し、`https://cdn.shopify.com/**` の画像だけを許可した。
- それ以外（`reactStrictMode`・`agentRules`・`experimental.agentUpgrade`）は Step 1 のまま。

#### `next.config.ts`

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // next dev が AI エージェント向けの AGENTS.md を自動で作らないようにする（このリポジトリでは使わない）
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    // next/image で最適化してよい外部画像は Shopify の CDN だけ
    remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com", pathname: "/**" }],
  },
};

export default nextConfig;
```

**このファイルの役割**

Next.js 全体の設定です。このステップでは、画像の最適化で使ってよい外部のホストを1つだけ登録します（設計書 §3.1 のツリーにある「`images.remotePatterns` に `cdn.shopify.com`」）。

**ブロックごとの説明**

- `images.remotePatterns`：`next/image`（Next.js の画像コンポーネント。画面の幅に合った大きさ・形式の画像を自動で作って配る）は、外部の URL を渡されると、サーバーがその画像を取りに行って縮小・変換します。どのホストでも受け付けると、他人が自分のサーバーを「どんな画像でも変換してくれる中継所」として使えてしまいます。だから **使う配信元だけを明示的に許可** します。Shopify の商品画像はすべて `cdn.shopify.com` から配られるので、ここだけで足ります。
- `protocol: "https"`：http の画像は許可しません。通信の途中で中身をすり替えられないようにするためです。
- `pathname: "/**"`：そのホストの下のどのパスでも許可します。Shopify の画像のパスはストアごとに変わるので、ここは絞りません。

**つまずきやすい点**

- **何が起きるか**：`remotePatterns` を書かずに `<Image src="https://cdn.shopify.com/…">` を描くと、画面がエラーになり「ホスト名が `images` の設定に登録されていない」という意味のメッセージが出ます。**なぜか**：上のとおり、Next.js は許可されていない外部画像を処理しないからです。**どうするか**：この設定を入れます。
- `next.config.ts` は `npm run dev` の起動時に読み込まれます。dev サーバーを動かしたまま書き換えた場合は、一度止めて（`Ctrl + C`）起動し直してください。

### 2.2 デザイントークンとリセット（`src/app/globals.css`）

既存ファイルの変更です。全ページに効く CSS で、色・余白・文字サイズの変数（デザイントークン）、ブラウザの差をならすリセット、フォーカスリング、レイアウトの共通クラスを置きます。

**変更点**

- 先頭に `:root` のデザイントークン（色・余白・文字サイズ・角丸・タップの最小サイズ・本文の最大幅・フォント）を追加した。
- `html` に `text-size-adjust` を追加した。
- `body` の `font-family: system-ui, sans-serif` をトークン `var(--font-sans)` に変え、背景色・文字色・文字サイズ、フッターを下に置くための `display: flex` などを追加した。
- 見出し・段落・リストの余白のリセット、`ul[role="list"]`・`img`・`a`・フォーム部品のリセットを追加した。
- `:focus-visible` のフォーカスリング、`body:has(dialog[open])`（Step 7 用）、`prefers-reduced-motion` を追加した。
- スキップリンク（`.skip-link`）と本文の入れ物（`.site-main`）のクラスを追加した。
- `box-sizing` のリセットと `line-height: 1.7` は Step 1 のまま。

#### `src/app/globals.css`

```css
/* ===== デザイントークン（色・余白・文字・角丸）===== */
:root {
  /* 白・黒・グレー＋アクセント1色。文字色は背景に対して 4.5:1 以上のコントラスト */
  --color-bg: #ffffff;
  --color-surface: #f5f5f4;
  --color-text: #1c1917;
  --color-text-muted: #57534e;
  --color-border: #d6d3d1;
  --color-accent: #9a3412;
  --color-accent-contrast: #ffffff;
  --color-danger: #b91c1c;
  --color-focus: #2563eb;

  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.5rem;
  --space-6: 2rem;
  --space-7: 3rem;
  --space-8: 4rem;

  --font-size-sm: 0.875rem;
  --font-size-md: 1rem;
  --font-size-lg: 1.25rem;
  --font-size-xl: 1.75rem;
  --font-size-2xl: 2.25rem;

  --radius-sm: 4px;
  --radius-md: 8px;

  /* タップできる要素の最小サイズ（44×44px） */
  --tap-min: 44px;
  --content-max: 1120px;

  /* 英数字は Inter（next/font）、日本語は端末のフォントに任せる */
  --font-sans:
    var(--font-inter), "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic UI",
    "Meiryo", system-ui, sans-serif;
}

/* ===== リセット ===== */
*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}

body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: var(--font-size-md);
  line-height: 1.7;
}

h1,
h2,
h3,
p,
ul,
ol,
figure {
  margin: 0;
}

ul[role="list"],
ol[role="list"] {
  list-style: none;
  padding: 0;
}

img {
  display: block;
  max-width: 100%;
}

a {
  color: inherit;
}

button,
input,
select {
  font: inherit;
  color: inherit;
}

/* フォーカスリングは消さない。キーボード操作のときだけ太く見せる */
:focus-visible {
  outline: 3px solid var(--color-focus);
  outline-offset: 2px;
}

/* Step 7 のカートドロワー（<dialog>）が開いている間は、背景をスクロールさせない */
body:has(dialog[open]) {
  overflow: hidden;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}

/* ===== レイアウト共通 ===== */

/* キーボード利用者が、ヘッダーを飛ばして本文へ移れるリンク */
.skip-link {
  position: absolute;
  top: var(--space-2);
  left: var(--space-2);
  z-index: 100;
  padding: var(--space-2) var(--space-4);
  background: var(--color-text);
  color: var(--color-bg);
  transform: translateY(-200%);
}

.skip-link:focus-visible {
  transform: translateY(0);
}

.site-main {
  flex: 1;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
  padding: var(--space-5) var(--space-4) var(--space-7);
}

@media (min-width: 768px) {
  .site-main {
    padding: var(--space-6) var(--space-5) var(--space-8);
  }
}
```

**このファイルの役割**

`app/layout.tsx` が1回だけ import する、サイト全体の土台の CSS です。部品ごとの見た目は各部品の `.module.css`（CSS Modules。クラス名がファイルごとに自動で別の名前に変わり、ほかの部品とぶつからない CSS）に書き、ここには「全員が共有するもの」だけを置きます（設計書 §3.1「リセット＋デザイントークン」）。

**ブロックごとの説明**

- **デザイントークン（`:root`）**：デザイントークンとは、色や余白などの「デザインの決めごと」に名前を付けた変数です。部品の CSS には `#1c1917` や `16px` を直接書かず、`var(--color-text)` や `var(--space-4)` と書きます。こうすると、色を1か所変えれば全画面に反映され、部品ごとに微妙に違う灰色が増える事故を防げます。
  - 色：白・黒・グレー＋アクセント1色にしぼっています。コメントのとおり、文字色は背景に対して 4.5:1 以上のコントラストになる値を選んでいます（要件定義書 §6.2「コントラストは本文 4.5:1 以上」）。`--color-accent` は Step 7 のカートの部品、`--color-danger` は Step 5 以降の在庫切れなどの文言で使います。このステップではまだ使いませんが、トークンは最初にまとめて決めておくと、あとで色が増えすぎません。`--color-focus` はフォーカスリングの青です。
  - 余白（`--space-1`〜`--space-8`）と文字サイズ（`--font-size-sm`〜`--font-size-2xl`）：段階を決めておくと、部品ごとに `13px`・`15px` のような半端な値が混ざりません。`rem` にしているのは、ブラウザの文字サイズ設定を大きくしている人に合わせて一緒に大きくなるようにするためです。
  - `--tap-min: 44px`：タップできる要素の最小サイズです（要件定義書 §6.1「タップで操作する要素は 44×44px 以上」）。ボタンやリンクの CSS は必ず `min-height: var(--tap-min)` を使います。
  - `--content-max: 1120px`：PC で本文が横に広がりすぎないための最大幅です（要件定義書 §6.1「PC では本文を中央寄せにし、最大幅を決める」）。
  - `--font-sans`：先頭の `var(--font-inter)` は `layout.tsx` の `next/font` が作る CSS 変数です（4.4 で説明します）。Inter は英数字のフォントなので、日本語の文字は後ろに並べた端末のフォント（ヒラギノ・Noto Sans JP・Yu Gothic UI・メイリオ）で表示されます。日本語のウェブフォントはファイルが大きく、読み込みが遅くなるので使いません（要件定義書 §6.3「フォントは最小限」）。
- **リセット**：
  - `html` の `text-size-adjust: 100%`：iPhone の Safari は、横向きにしたときに文字を勝手に大きくすることがあります。それを止めて、どの向きでも同じ文字サイズにします。`-webkit-` 付きは古い Safari 用です。
  - `body`：`display: flex; flex-direction: column; min-height: 100vh` と、後で出てくる `.site-main` の `flex: 1` を組み合わせると、中身が少ないページ（404 など）でもフッターが画面の下端に来ます。背景・文字色・フォント・文字サイズはトークンから取ります。
  - `h1`〜`figure` の `margin: 0`：ブラウザの既定の余白はブラウザごとに少しずつ違うので、いったん 0 にして、余白は各部品の CSS で `gap` などを使って付けます。
  - `ul[role="list"]`：リストの黒丸を消すのは、`role="list"` を付けたリストだけにしています。Safari の読み上げ（VoiceOver）は、黒丸を消したリストを「リストではない」と扱うことがあるため、部品側で `role="list"` を明示してリストであることを伝え、同時にその目印でスタイルを当てています。
  - `img { display: block; max-width: 100% }`：画像の下にできる数 px のすき間（文字の行として扱われるため）を消し、親より大きな画像で横スクロールが出ないようにします。
  - `a { color: inherit }`：リンクの青と紫をやめて、周りの文字色に合わせます。下線は残るので、リンクであることは色以外でも分かります。
  - `button, input, select { font: inherit; color: inherit }`：フォームの部品は、ブラウザの既定で親のフォントを受け継ぎません。受け継がせないと、ボタンだけ別のフォント・サイズになります。
- **`:focus-visible`**：キーボードで操作しているときにだけ、3px の青い枠（フォーカスリング）を出します。`:focus` ではなく `:focus-visible` にしているのは、マウスでクリックしたときにまで太い枠が出て「見た目が気になるから消そう」となるのを避けるためです。**フォーカスリングは決して消しません**（要件定義書 §6.2「フォーカスリングを消さない」）。キーボードだけで操作する人は、これが無いといまどこにいるか分かりません。
- **`body:has(dialog[open])`**：`:has()` は「中にこういう要素を持つ親」を選ぶセレクタです。開いている `<dialog>` が body の中にある間だけ、body のスクロールを止めます。Step 7 で作るカートのドロワーは `<dialog>` で、開いている間に背景のページがスクロールしないようにする必要があります（要件定義書 §6.2「開いている間は背景をスクロールさせない」）。JavaScript で body のスタイルを書き換えずに済むので、ここで先に入れておきます。このステップではまだ `<dialog>` が無いので、何も起きません。
- **`prefers-reduced-motion: reduce`**：OS の設定で「視差効果を減らす」「アニメーションを減らす」を選んでいる人には、アニメーションとトランジションをほぼ0秒にします。スケルトンの光る動き（3.4）もここで止まります。動きで気分が悪くなる人への配慮です。
- **`.skip-link`**：スキップリンク（ページの最初に置く「本文へスキップ」のリンク）です。キーボードで Tab を押すと、最初にこのリンクにフォーカスが当たり、Enter で `<main id="main">` に飛べます。ヘッダーのナビを毎回 Tab で通り過ぎなくて済むようにするためです。ふだんは `transform: translateY(-200%)` で画面の上の外に出しておき、`:focus-visible` のときだけ画面内に戻します。`display: none` で隠すとフォーカスが当たらなくなるので使いません。
- **`.site-main`**：`layout.tsx` の `<main>` に付けるクラスです。`flex: 1` で残りの高さを埋め（フッターを下に押す）、`max-width` と `margin: 0 auto` で中央に寄せます。左右の余白は、スマホでは `--space-4`（16px）、768px 以上では `--space-5`（24px）に広げます。ブレークポイント（レイアウトを切り替える画面幅）は要件定義書 §6.1 のとおり 768px の1つだけです。

**つまずきやすい点**

- **何が起きるか**：部品の `.module.css` に `.skip-link` や `.site-main` を書いても、`layout.tsx` の `className="skip-link"` には効きません。**なぜか**：CSS Modules のクラス名はファイルごとに別の名前に変換されるので、文字列のクラス名とは一致しないからです。**どうするか**：レイアウト全体で使う共通クラスは、ここ `globals.css`（変換されない普通の CSS）に置きます。
- `:focus-visible` の `outline` を、部品の CSS で `outline: none` にしないでください。見た目のために消すと、キーボード利用者がフォーカスの位置を見失います。

## 3. 共通の部品（ui/）

ボタン・価格・バッジ・スケルトン・読み上げ専用の文字の5つです。どれも `'use client'` を書きません。`'use client'` を書かない部品は、Server Component から使えばサーバーで描かれ、Client Component の中から import されればクライアントで描かれます（置かれた側の性質になる。設計書 §3.3）。両方の場所で使う部品なので、あえてどちらにも決めません。

### 3.1 ボタン（`Button`）

新規作成です。`src/components/ui/Button.tsx` に、サイト共通のボタンを作ります。このステップではエラー画面の「もう一度試す」で使い、Step 5 以降の「カートに追加」などでも使います。

#### `src/components/ui/Button.tsx`

```tsx
import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: "primary" | "secondary";
  readonly fullWidth?: boolean;
}

/** 共通のボタン。type の既定は "button"（フォームを勝手に送信しないため） */
export function Button({
  variant = "primary",
  fullWidth = false,
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  const classNames = [styles.button, styles[variant], fullWidth ? styles.fullWidth : "", className]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={classNames} {...rest} />;
}
```

**このファイルの役割**

`<button>` に共通の見た目（`primary`／`secondary`）と既定値を付けて返すだけの部品です。

**ブロックごとの説明**

- `interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>`：`<button>` が受け取れる属性（`onClick`・`disabled`・`aria-label` など）をすべて受け取れるようにし、そこに `variant` と `fullWidth` を足しています。ボタン専用の props を1つずつ定義し直さなくて済み、呼び出し側は普通の `<button>` と同じ感覚で使えます。
- `type = "button"`：HTML の `<button>` は、`type` を書かないと `submit`（フォームを送信するボタン）になります。フォームの中に置いたとき、ただの操作ボタンが勝手にフォームを送信する事故を防ぐため、既定を `"button"` にしています。送信ボタンにしたいときだけ、呼び出し側で `type="submit"` を渡します。
- `classNames`：基本のクラス・`variant` のクラス・`fullWidth` のクラス・呼び出し側の `className` を並べ、`filter(Boolean)` で空の値を落としてから空白でつなぎます。`styles[variant]` は、CSS Modules の型が「どんなキーでも引ける」形なので、tsconfig の `noUncheckedIndexedAccess`（配列やオブジェクトをキーで引いた結果に `undefined` の可能性を付ける設定。Step 1 で有効にした）により `string | undefined` になります。`filter(Boolean)` はその `undefined` も落とします。
- `{...rest}`：残りの属性（`onClick` や `disabled`）をそのまま `<button>` に渡します。

**つまずきやすい点**

- `className` を `rest` に残したまま `{...rest}` を最後に書くと、呼び出し側の `className` が `classNames` を上書きして、共通の見た目が消えます。そのため `className` は引数で取り出して `classNames` に混ぜています。

#### `src/components/ui/Button.module.css`

```css
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: var(--tap-min);
  min-width: var(--tap-min);
  padding: 0 var(--space-5);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-weight: 600;
  cursor: pointer;
}

.button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.primary {
  background: var(--color-text);
  color: var(--color-bg);
}

.primary:hover:not(:disabled) {
  background: #44403c;
}

.secondary {
  background: var(--color-bg);
  color: var(--color-text);
  border-color: var(--color-text);
}

.secondary:hover:not(:disabled) {
  background: var(--color-surface);
}

.fullWidth {
  width: 100%;
}
```

**この CSS の役割と、なぜこの指定か**

- `.button`：`min-height` と `min-width` を `var(--tap-min)`（44px）にして、指で押しやすい大きさを保証します（要件定義書 §6.1）。`inline-flex` と `align-items`・`justify-content` で、文字やアイコンを上下左右の中央にそろえます。`border: 1px solid transparent` を最初から付けておくのは、`secondary` で枠線を付けたときに `primary` と高さが 2px ずれないようにするためです。
- `.button:disabled`：押せないときは `cursor: not-allowed` と半透明にして、見た目でも分かるようにします。
- `.primary`／`.secondary`：黒地に白文字と、白地に黒枠です。どちらもトークンの色を使います。ホバー時の `.primary` の `#44403c` だけはトークンにしていない値で、黒より少し明るい灰色です（ここでしか使わないため）。`:hover:not(:disabled)` にしているのは、押せないボタンにマウスを乗せたときに色が変わって「押せそう」に見えないようにするためです。
- `.fullWidth`：スマホで画面幅いっぱいのボタンにしたいとき用です。

### 3.2 価格（`Price`）

新規作成です。`src/components/ui/Price.tsx` に、「¥3,800（税込）」の表示を作ります。一覧のカード・詳細・（Step 7 の）カートで使います。

#### `src/components/ui/Price.tsx`

```tsx
import { formatMoney, type Money } from "@/domain/money";
import styles from "./Price.module.css";

interface PriceProps {
  readonly money: Money;
  readonly size?: "md" | "lg";
}

/** ¥3,800（税込）の表示。金額の整形は domain の formatMoney に任せる */
export function Price({ money, size = "md" }: PriceProps) {
  return (
    <span className={`${styles.price} ${size === "lg" ? styles.large : ""}`}>
      {formatMoney(money)}
      <span className={styles.tax}>（税込）</span>
    </span>
  );
}
```

**このファイルの役割**

domain の `Money` を受け取り、整形した金額と「（税込）」を表示します（要件定義書 §4.2 S-02「税込価格」）。

**ブロックごとの説明**

- `import { formatMoney, type Money } from "@/domain/money"`：部品は domain を import してよい、というのが R1 の線引きです（`server`・`services`・`mappers` は禁止）。金額を「¥3,800」にする規則は Step 2 で作った `formatMoney` に一本化してあるので、ここで `toLocaleString` を書き直しません。規則を2か所に持つと、片方だけ直したときに表示がずれるからです。
- `size?: "md" | "lg"`：詳細ページでは大きく見せたいので、2段階だけ用意しています。自由な数値を受けないのは、文字サイズをデザイントークンの段階から外さないためです。
- 「（税込）」を別の `<span>` に分けているのは、金額より小さく・薄く表示するためです。

**つまずきやすい点**

- Shopify の価格は API では `"3800.0"` という文字列ですが、ここに届くのは Step 2 の mapper が変換した `Money`（`amount: 3800`）です。部品の中で文字列を数値に変える処理を書き足さないでください。それは mapper の仕事です（設計書 §2.3）。

#### `src/components/ui/Price.module.css`

```css
.price {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.large {
  font-size: var(--font-size-lg);
}

.tax {
  margin-left: var(--space-1);
  font-size: var(--font-size-sm);
  font-weight: 400;
  color: var(--color-text-muted);
}
```

**この CSS の役割と、なぜこの指定か**

- `.price` の `font-variant-numeric: tabular-nums`：数字の幅をそろえる指定です。カードが並んだときに「¥3,800」と「¥11,000」の桁がガタガタしません。
- `.large`：詳細ページ用に `--font-size-lg` にします。
- `.tax`：「（税込）」を小さく（`--font-size-sm`）、細く、薄い色（`--color-text-muted`）にし、金額との間に少しだけ余白を空けます。薄い色でもコントラストは 4.5:1 以上あるトークンを使っています。

### 3.3 バッジ（`Badge`）

新規作成です。`src/components/ui/Badge.tsx` に、「SOLD OUT」などの小さなラベルを作ります。

#### `src/components/ui/Badge.tsx`

```tsx
import type { ReactNode } from "react";
import styles from "./Badge.module.css";

interface BadgeProps {
  readonly children: ReactNode;
  /** inverse = 黒地に白文字（SOLD OUT など目立たせたいとき） */
  readonly tone?: "neutral" | "inverse";
}

export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
```

**このファイルの役割**

短い文字を、枠や背景つきの小さなラベルとして表示します。一覧のカードと詳細ページの「SOLD OUT」で使います（要件定義書 §4.2 S-02「全バリエーションが在庫切れの商品は、カードに『SOLD OUT』と表示する」）。

**ブロックごとの説明**

- `tone?: "neutral" | "inverse"`：見た目を2種類に限定した文字列リテラルのユニオン型（決まった文字列のどれかだけを許す型）です。`"red"` のような想定外の値を渡すと型エラーになります。
- `` `${styles.badge} ${styles[tone]}` ``：CSS のクラス名を `tone` の値と同じ名前（`.neutral`・`.inverse`）にしてあるので、`styles[tone]` でそのまま引けます。
- `children: ReactNode`：中身は文字だけでなく要素も受け取れるようにしています。

**つまずきやすい点**

- 「SOLD OUT」は色ではなく **文字** で伝えています（要件定義書 §6.2「色だけで状態を伝えない」）。バッジを色付きの丸だけにするような変更はしないでください。

#### `src/components/ui/Badge.module.css`

```css
.badge {
  display: inline-block;
  padding: 0 var(--space-2);
  border-radius: var(--radius-sm);
  font-size: var(--font-size-sm);
  font-weight: 700;
  letter-spacing: 0.05em;
  line-height: 1.8;
}

.neutral {
  background: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.inverse {
  background: var(--color-text);
  color: var(--color-bg);
}
```

**この CSS の役割と、なぜこの指定か**

- `.badge`：`inline-block` で文字の幅だけの箱にし、小さい文字（`--font-size-sm`）・太字・少し広い字間で「ラベル」らしく見せます。`line-height: 1.8` で上下に少し余裕を持たせます。
- `.neutral`：薄い灰色の背景＋枠線。控えめに見せたいとき用です。
- `.inverse`：黒地に白文字。SOLD OUT のように目立たせたいとき用です。画像の上に重ねても読めるよう、背景を塗りつぶしています。

### 3.4 スケルトン（`Skeleton`）

新規作成です。`src/components/ui/Skeleton.tsx` に、読み込み中に出す灰色の箱を作ります。

#### `src/components/ui/Skeleton.tsx`

```tsx
import styles from "./Skeleton.module.css";

interface SkeletonProps {
  readonly width?: string;
  readonly height?: string;
  readonly aspectRatio?: string;
}

/** 読み込み中の「形だけ」の箱。中身がないので読み上げからは隠す */
export function Skeleton({ width = "100%", height, aspectRatio }: SkeletonProps) {
  return (
    <div className={styles.skeleton} style={{ width, height, aspectRatio }} aria-hidden="true" />
  );
}
```

**このファイルの役割**

スケルトン（本物の中身が来る前に、同じ形の灰色の箱を先に出しておく表示）の1つ分です。`loading.tsx` やトップのおすすめの読み込み中に、カードや見出しの形に並べて使います（要件定義書 §4.2「ローディング：商品一覧・詳細にスケルトンを出す」）。

**ブロックごとの説明**

- `width`・`height`・`aspectRatio`：形は呼び出し側が決めます。値が呼び出しごとに変わるので、クラスではなく `style` 属性で渡しています。`aspectRatio="4 / 5"` を渡すと、商品画像の枠と同じ縦横比の箱になります。
- `width = "100%"`：既定は親の幅いっぱいです。
- `aria-hidden="true"`：中身の無い飾りなので、読み上げからは隠します。「読み込み中である」ことは、スケルトンを並べる側（`loading.tsx`）の `role="status"` と `aria-label` で1回だけ伝えます。箱の数だけ読み上げられると、うるさいだけで意味が伝わらないからです。

**つまずきやすい点**

- スケルトンの形は、本物の画面とそろえます。形が違うと、中身に入れ替わった瞬間に全体がガクッと動き、CLS（Cumulative Layout Shift。読み込み中に画面の要素がずれる量の指標）が悪くなります（要件定義書 §6.3「CLS 0.1 以下」）。

#### `src/components/ui/Skeleton.module.css`

```css
.skeleton {
  min-height: 1em;
  border-radius: var(--radius-sm);
  background: linear-gradient(90deg, #eeeeec 25%, #f6f6f5 50%, #eeeeec 75%);
  background-size: 200% 100%;
  animation: shimmer 1.4s ease-in-out infinite;
}

@keyframes shimmer {
  from {
    background-position: 200% 0;
  }
  to {
    background-position: -200% 0;
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.skeleton`：`min-height: 1em` で、高さを渡さなかったときにも箱が潰れて見えなくならないようにします。背景は少しだけ明るさの違う灰色のグラデーションで、`background-size: 200% 100%` にして横に動かせる余地を作ります。
- `animation: shimmer`：グラデーションを右から左へ流し、「読み込んでいる最中」であることを動きで伝えます。`globals.css` の `prefers-reduced-motion` の指定で、動きを減らす設定の人には止まります。
- 色は `#eeeeec` などをトークンにせず直接書いています。スケルトンの中でしか使わない、目立たせないための色だからです。

### 3.5 読み上げ専用の文字（`VisuallyHidden`）

新規作成です。`src/components/ui/VisuallyHidden.tsx` に、画面には見せず、スクリーンリーダー（画面の内容を音声で読み上げるソフト）にだけ伝える文字の部品を作ります。このステップの画面ではまだ使いませんが、設計書 §3.1 で `ui/` の5部品として決めてあるので、ここでまとめて作ります。Step 7 のカートで、追加・削除の結果を読み上げで伝えるときに使います。

#### `src/components/ui/VisuallyHidden.tsx`

```tsx
import type { ReactNode } from "react";
import styles from "./VisuallyHidden.module.css";

/** 画面には見せず、読み上げ（スクリーンリーダー）にだけ伝える文字 */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className={styles.hidden}>{children}</span>;
}
```

**このファイルの役割**

`children` を、見た目には出さない `<span>` で包むだけの部品です。

**ブロックごとの説明**

- props は `children` だけです。どの文字を読ませるかは呼び出し側が決めます。
- 隠し方は CSS（次のファイル）に任せています。

**つまずきやすい点**

- `display: none` や `visibility: hidden` で隠すと、**読み上げからも消えます**。「見えないけれど読み上げられる」状態にするには、次の CSS のような専用の隠し方が必要です。

#### `src/components/ui/VisuallyHidden.module.css`

```css
.hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

**この CSS の役割と、なぜこの指定か**

- `position: absolute` で周りのレイアウトから外し、`width: 1px; height: 1px` と `overflow: hidden`、`clip: rect(0, 0, 0, 0)` で、見える範囲を事実上なくします。要素そのものは存在しているので、スクリーンリーダーは読み上げます。
- `margin: -1px`・`padding: 0`・`border: 0`：1px の箱すら場所を取らないようにします。
- `white-space: nowrap`：中の文字が折り返して1文字ずつ縦に並び、読み上げの区切りがおかしくなるのを防ぎます。

## 4. ヘッダーとフッター（layout/ と app/layout.tsx）

全ページに出る枠を作り、`layout.tsx` に組み込みます。どれも Server Component です。

### 4.1 ナビ（`SiteNav`）

新規作成です。`src/components/layout/SiteNav.tsx` に、ヘッダーの中のナビゲーション（「すべての商品／トップス／ボトムス／雑貨」）を作ります。

#### `src/components/layout/SiteNav.tsx`

```tsx
import Link from "next/link";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/category";
import styles from "./SiteNav.module.css";

/** 商品一覧とカテゴリへのナビ。どこにいるかの表示は一覧ページの CategoryFilter が担う */
export function SiteNav() {
  return (
    <nav aria-label="メイン" className={styles.nav}>
      <ul role="list" className={styles.list}>
        <li>
          <Link href="/products" className={styles.link}>
            すべての商品
          </Link>
        </li>
        {CATEGORY_SLUGS.map((slug) => (
          <li key={slug}>
            <Link href={`/products?category=${slug}`} className={styles.link}>
              {CATEGORY_LABELS[slug]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

**このファイルの役割**

商品一覧と各カテゴリへのリンクを並べます（要件定義書 §4.2 共通「商品一覧／カテゴリへのナビ」）。

**ブロックごとの説明**

- `CATEGORY_SLUGS`・`CATEGORY_LABELS`：Step 2 で作った domain の定数です。カテゴリの種類と表示名はここだけを正とします（設計書からの変更点 #6 で、コレクション名を Shopify から取らないと決めたため）。ナビ・トップのカテゴリ・一覧の絞り込みの3か所が、同じ定数から作られるので、名前や順番がずれません。
- `<nav aria-label="メイン">`：`<nav>` はランドマーク（スクリーンリーダーで「ここへ飛ぶ」ができる、ページの区画の目印）です。一覧ページには絞り込み用の `<nav aria-label="カテゴリ">` も出るので、名前を付けて区別できるようにしています。
- `<ul role="list">`：リンクの集まりをリストとしてマークアップし、`role="list"` で `globals.css` のリセット（黒丸を消す）を当てます。
- `<Link>`：Next.js のリンクです。ページ全体を読み直さずに移動し、画面に入ったリンク先を先読みします。

**つまずきやすい点**

- ナビには「いまどのページか」（`aria-current`）を付けていません。それを知るには、いまの URL をサーバーかクライアントで読む必要があり、ヘッダー全体を動的にするか、Client Component にする必要が出るからです。現在地の表示は、一覧ページの `CategoryFilter`（5.3）が担います。コメントにもそう書いてあります。

#### `src/components/layout/SiteNav.module.css`

```css
.nav {
  order: 3;
  width: 100%;
  overflow-x: auto;
}

.list {
  display: flex;
  gap: var(--space-1);
}

.link {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-min);
  padding: 0 var(--space-3);
  font-size: var(--font-size-sm);
  text-decoration: none;
  white-space: nowrap;
}

.link:hover {
  text-decoration: underline;
}

@media (min-width: 768px) {
  .nav {
    order: 0;
    width: auto;
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.nav`（スマホ）：`order: 3` と `width: 100%` で、ナビをヘッダーの2行目に送ります（ヘッダーの `.inner` が `flex-wrap: wrap` のため）。1行目にはロゴ（と Step 7 で入るカートボタン）が並び、ナビは下の行に全幅で並びます。375px の幅に全部を1行で詰め込むと、文字が小さくなるか、はみ出すからです。
- `overflow-x: auto`：さらに狭い端末（360px など）で4つのリンクが入りきらないときは、**ナビの中だけ** が横にスクロールします。ページ全体に横スクロールを出さないための保険です（要件定義書 §6.1「横スクロールが起きない」）。
- `.link`：`min-height: var(--tap-min)` で高さ 44px を確保します。文字は小さめ（`--font-size-sm`）でも、押せる範囲は広く取ります。`white-space: nowrap` で「すべての商品」が2行に割れないようにします。
- `.link:hover`：下線は既定では消して、ホバー時にだけ出します。
- 768px 以上：`order: 0`・`width: auto` で、ロゴの右に同じ行で並べます。

### 4.2 ヘッダー（`Header`）

新規作成です。`src/components/layout/Header.tsx` に、ロゴとナビを並べたヘッダーを作ります。

#### `src/components/layout/Header.tsx`

```tsx
import Link from "next/link";
import styles from "./Header.module.css";
import { SiteNav } from "./SiteNav";

/** ロゴ・ナビ（Server Component。カートのボタンは Step 7 で追加する） */
export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          MONO &amp; CO.
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}
```

**このファイルの役割**

全ページの上部に出る `<header>` です。ロゴ（トップへのリンク）と `SiteNav` を置きます。設計書 §7.2 ではカートボタン（`CartButton`）もここに入りますが、カートは Step 7 で作るので、このステップではまだ置きません。

**ブロックごとの説明**

- `<header>`：ランドマークの1つです（要件定義書 §6.2「ランドマーク（header / main / nav / footer）」）。
- ロゴは画像ではなくテキストの `<Link href="/">` です（要件定義書 §4.2「ロゴ（テキスト）」）。
- `import { SiteNav } from "./SiteNav"`：同じフォルダの部品なので相対パスで読みます。

**つまずきやすい点**

- `Header` は Server Component です。Step 7 でカートの件数バッジを出すときも、`Header` 自体は Server のままにして、ボタンの部品（`CartButton`）だけを Client Component にします。ヘッダー全体に `'use client'` を書くと、ナビやロゴまでブラウザに JavaScript として送られてしまうからです。

#### `src/components/layout/Header.module.css`

```css
.header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}

.inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  max-width: var(--content-max);
  margin: 0 auto;
  padding: var(--space-2) var(--space-4);
}

.logo {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-min);
  font-size: var(--font-size-lg);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-decoration: none;
}

.actions {
  margin-left: auto;
}

@media (min-width: 768px) {
  .inner {
    flex-wrap: nowrap;
    padding: var(--space-2) var(--space-5);
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.header`：`position: sticky; top: 0` で、スクロールしてもヘッダーが画面の上に残ります。どこまでスクロールしても一覧やカテゴリへ戻れるようにするためです。`z-index: 10` で商品画像などの上に重ね、`background` を塗って下の内容が透けないようにします。
- `.inner`：中身を `--content-max` の幅で中央にそろえます。`flex-wrap: wrap` で、スマホではナビを2行目に折り返せるようにしています（4.1 の `order: 3` と組み合わせて使う）。`gap` は縦 `--space-2`・横 `--space-4` です。
- `.logo`：`min-height: var(--tap-min)` でロゴのリンクも 44px の高さを確保します。字間を少し広げて、ブランド名らしく見せます。
- `.actions`：`margin-left: auto` で、右端に寄せるための入れ物です。**このステップでは `Header.tsx` から使っていません**。Step 7 でカートボタンをここに入れて、ロゴの反対側（右端）に置きます。Step 7 で CSS をいじらずに済むよう、先に用意しておきます。
- 768px 以上：`flex-wrap: nowrap` で1行にまとめ、左右の余白を少し広げます。

### 4.3 フッター（`Footer`）

新規作成です。`src/components/layout/Footer.tsx` に、ブランド名とコピーライトのフッターを作ります。

#### `src/components/layout/Footer.tsx`

```tsx
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.brand}>MONO &amp; CO.</p>
      <p className={styles.note}>© 2026 MONO &amp; CO.（学習用の架空ブランドです）</p>
    </footer>
  );
}
```

**このファイルの役割**

全ページの下部に出る `<footer>` です（要件定義書 §4.2 共通「フッター：ブランド名、コピーライト。規約類のページは置かない」）。

**ブロックごとの説明**

- `<footer>`：ランドマークの1つです。
- `&amp;`：JSX の中でも `&` はそのまま書けますが、HTML の書き方に合わせて `&amp;` にしています。表示は「MONO & CO.」です。
- 「学習用の架空ブランドです」と明記して、実在の店と誤解されないようにしています。

**つまずきやすい点**

- 規約・特定商取引法の表記などのリンクは置きません。要件定義書 §5 の「やらないこと」に入っているためです。

#### `src/components/layout/Footer.module.css`

```css
.footer {
  padding: var(--space-6) var(--space-4);
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
  text-align: center;
}

.brand {
  font-weight: 700;
  letter-spacing: 0.08em;
}

.note {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}
```

**この CSS の役割と、なぜこの指定か**

- `.footer`：上の境界線と薄い背景で本文と区切り、中央寄せにします。
- `.brand`：太字と広めの字間で、ヘッダーのロゴと見た目をそろえます。
- `.note`：小さく薄い文字にして、目立たせません。

### 4.4 ルートレイアウト（`src/app/layout.tsx`）

既存ファイルの変更です。全ページを包むレイアウトに、フォント・メタデータの共通部分・スキップリンク・ヘッダー・フッターを組み込みます。

**変更点**

- `next/font/google` の `Inter` を読み込み、`<html>` に `inter.variable` のクラスを付けた。
- `metadata.title` を文字列から `{ default, template }` に変えた（各ページのタイトルの後ろに「| MONO & CO.」が付く）。
- `metadata` に `openGraph`（`siteName`・`locale`・`type`）と `twitter.card` を追加した。
- `<body>` の中を、スキップリンク → `Header` → `<main id="main" className="site-main">{children}</main>` → `Footer` の順に組み立てた。
- `import "./globals.css"` と `description` は Step 1 のまま。

#### `src/app/layout.tsx`

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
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

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ja" className={inter.variable}>
      <body>
        <a href="#main" className="skip-link">
          本文へスキップ
        </a>
        <Header />
        <main id="main" className="site-main">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
```

**このファイルの役割**

App Router のルートレイアウト（すべてのページを包む、いちばん外側のレイアウト）です。ここに書いたものは全ページに出て、ページを移動しても描き直されません。

**ブロックごとの説明**

- **`next/font`**：`Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" })` は、Google Fonts の Inter を **ビルド時（と開発中の初回）にダウンロードして、自分のサイトから配る** 仕組みです。表示のたびに Google のサーバーへ読みに行かないので、外部への通信が増えず、表示も速くなります（要件定義書 §6.3「フォントは Next.js の `next/font` で最適化」）。
  - `subsets: ["latin"]`：英数字の部分だけを取り込みます。日本語は `globals.css` の `--font-sans` のとおり端末のフォントを使います。
  - `display: "swap"`：フォントの読み込みが終わるまで端末のフォントで先に文字を出し、届いたら差し替えます。文字が見えない時間を作らないためです。
  - `variable: "--font-inter"`：フォント名を CSS 変数 `--font-inter` として使えるようにします。`inter.variable` は、その変数を定義するクラス名です。それを `<html>` に付けると、`globals.css` の `var(--font-inter)` が中身を持ちます。
- **`metadata`**：Next.js は、`layout.tsx` や `page.tsx` から `metadata`（または `generateMetadata`）を export すると、`<title>` や `<meta>` を自動で作ります。
  - `title.template: "%s | MONO & CO."`：子のページが `title: "商品一覧"` を返すと、`%s` に入って「商品一覧 | MONO & CO.」になります。`default` は、子がタイトルを決めないページ（トップ）で使われます（要件定義書 §6.6「全ページに `title` / `description`」）。
  - `openGraph`・`twitter`：SNS で共有されたときのカードの共通設定です。商品の画像やタイトルは、詳細ページの `generateMetadata` で上書きします（8.1）。
- **`<html lang="ja">`**：ページの言語を日本語と宣言します。スクリーンリーダーが日本語の読み方を選ぶのに使います。
- **スキップリンク**：`<body>` のいちばん最初に置くので、Tab を1回押すと最初にフォーカスが当たります。`href="#main"` は下の `<main id="main">` を指します。クラス名は `globals.css` の `.skip-link`（普通のクラス）です。
- **`<main id="main" className="site-main">`**：ページの中身（`children`）を包む本文のランドマークです。`<main>` をここで1つだけ書くので、各ページの `page.tsx` は `<main>` を書かず、`<div>` や `<section>` から始めます。

**つまずきやすい点**

- **何が起きるか**：Step 1 の `page.tsx` は `<main>` で包んでいました。それを残したままこのレイアウトに入れると、`<main>` が二重になります。**なぜか**：レイアウトの `<main>` の中にページが入るからです。**どうするか**：このステップの `page.tsx` は全文を置き換え、`<main>` を書かない形にします（6.1）。
- `next/font/google` は、ビルドと開発中の初回の表示でフォントをダウンロードします。ネットにつながっていないと取得できず、警告やエラーになります。CI（GitHub Actions）はネットにつながっているので問題ありません。
- 設計書 §7.1 では、このレイアウトで `getCart()` を呼んで `CartUiProvider` で包みますが、それは Step 7 で行います。このステップのレイアウトは Cookie を読まないので、まだ「全ページが動的」にはなりません（10 の `npm run build` で確かめます）。

## 5. 商品の部品（product/）

商品を描く6つの部品です。どれも props は domain の型（`ProductSummary`・`ProductImage`・`CategorySlug`・`SafeHtml`・`FetchState`）と、文字列・真偽値などの単純な値だけです（R2）。`server/` や `services/` は import しません（R1）。

### 5.1 商品カード（`ProductCard`）

新規作成です。`src/components/product/ProductCard.tsx` に、一覧とトップのおすすめで使う商品カードを作ります。

#### `src/components/product/ProductCard.tsx`

```tsx
import Image from "next/image";
import Link from "next/link";
import type { ProductSummary } from "@/domain/product";
import { Badge } from "@/components/ui/Badge";
import { Price } from "@/components/ui/Price";
import styles from "./ProductCard.module.css";

interface ProductCardProps {
  readonly product: ProductSummary;
  /** ページの見出し構造に合わせて h2 / h3 を選ぶ */
  readonly headingLevel?: "h2" | "h3";
  /** ファーストビューに入る画像だけ true（LCP の改善） */
  readonly preloadImage?: boolean;
}

/** 一覧カード。props は ProductSummary（ドメイン型）だけ。カード全体が詳細へのリンク */
export function ProductCard({
  product,
  headingLevel = "h2",
  preloadImage = false,
}: ProductCardProps) {
  const Heading = headingLevel;
  return (
    <Link href={`/products/${product.handle}`} className={styles.card}>
      <div className={styles.imageFrame}>
        {product.image ? (
          <Image
            src={product.image.url}
            alt={product.image.alt}
            fill
            sizes="(min-width: 768px) 25vw, 50vw"
            preload={preloadImage}
            className={styles.image}
          />
        ) : (
          <span className={styles.noImage}>画像なし</span>
        )}
        {product.soldOut ? (
          <span className={styles.badge}>
            <Badge tone="inverse">SOLD OUT</Badge>
          </span>
        ) : null}
      </div>
      <Heading className={styles.title}>{product.title}</Heading>
      <Price money={product.price} />
    </Link>
  );
}
```

**このファイルの役割**

`ProductSummary`（一覧用の軽い商品の形）を1つ受け取り、画像・商品名・税込価格・SOLD OUT を、詳細ページへのリンクとして描きます（設計書 §7.2、要件定義書 §4.2 S-02）。

**ブロックごとの説明**

- **props**：
  - `product: ProductSummary`：Step 2 で作った型で、`handle`・`title`・`price`・`image`・`soldOut` だけを持ちます。バリエーション（`variants`）の中身は運びません（設計書 §7.3 の5「一覧・トップには軽量な `ProductSummary` を渡す」）。
  - `headingLevel?: "h2" | "h3"`：カードの商品名を見出しにするとき、ページの見出しの階層に合わせて変えます。一覧ページは h1（「商品一覧」）の下なので h2、トップは h1 → h2（「おすすめ商品」）の下なので h3 にします（要件定義書 §6.2「見出しの順序（h1 → h2 …）」）。`const Heading = headingLevel;` と大文字の変数に入れると、JSX で `<Heading>` として使えます。
  - `preloadImage?: boolean`：画面を開いてすぐ見える位置の画像だけ `true` にします（5.2 で説明）。
- **`<Link>` でカード全体を包む**：画像・名前・価格のどこを押しても詳細へ行けます。押せる範囲が広いほど、スマホで押しやすくなります。SOLD OUT の商品も押せます（要件定義書 §4.2 S-02「カード自体は押せる。詳細で在庫なしが分かる」）。
- **`next/image` の `fill`＋`sizes`**：
  - `fill`：画像の幅と高さを指定する代わりに、**親の箱いっぱいに広げる** 指定です。Shopify の画像は商品ごとに縦横の大きさが違うので、幅・高さを決め打ちできません。そこで親（`.imageFrame`）の縦横比を CSS で 4:5 に固定し、画像はその中に `fill` で収めます。親の大きさが先に決まるので、画像の読み込み前後でレイアウトが動きません（CLS 対策。要件定義書 §6.1）。
  - `sizes="(min-width: 768px) 25vw, 50vw"`：「この画像は、768px 以上では画面幅の 25%、それ未満では 50% の幅で表示される」とブラウザに伝えます。一覧は 4 列／2 列なので、それに合わせた値です。ブラウザはこれを見て、ちょうどよい大きさの画像だけをダウンロードします。
  - `preload={preloadImage}`：`true` にすると、その画像をページの読み込みの早い段階で取りに行くよう、ブラウザに伝える目印（preload のヒント）を入れます。LCP（Largest Contentful Paint。画面のいちばん大きな要素が表示されるまでの時間）の改善のためです（要件定義書 §6.3「LCP 2.5 秒以下」）。
  - `alt={product.image.alt}`：代替テキストは、Step 2 の mapper が「空にしない」と決めた値です（Shopify の altText が null なら商品名などで補う）。
- **画像が無いとき**：`product.image` が `null` なら「画像なし」の文字を出します。`ProductSummary` の型が `ProductImage | null` なので、この分岐を書かないと型エラーになります。型が「画像が無い場合」を思い出させてくれます。
- **SOLD OUT**：`product.soldOut` は Step 2 の mapper が「全バリエーションが売れない」ときに `true` にした値です。ここでは判定をせず、値を見て `Badge` を出すだけです。
- `<Price money={product.price} />`：金額の整形は `Price` に任せます。

**つまずきやすい点**

- **何が起きるか**：`fill` を付けた画像が、カードからはみ出してページ全体に広がったり、高さ 0 で見えなくなったりします。**なぜか**：`fill` は「いちばん近い `position` 付きの親」いっぱいに広がる仕組みなので、親に `position: relative` と大きさ（ここでは `aspect-ratio`）が無いと、基準が無くなるからです。**どうするか**：次の CSS の `.imageFrame` のように、親に `position: relative` と縦横比を必ず付けます。
- **何が起きるか**：`sizes` を書かないと、スマホでも大きな画像がダウンロードされ、表示が遅くなります。**なぜか**：`fill` の画像で `sizes` が無いと、Next.js は「画面幅いっぱい（100vw）で表示される」とみなして候補の画像を選ぶからです。**どうするか**：実際のレイアウトの列数に合わせて `sizes` を書きます。
- Next.js 15 までの書き方では、先に読み込む画像に `priority` を付けていました。**Next.js 16 では `priority` は非推奨** になり、代わりに `preload` を使います（Next.js の `next/image` のドキュメント）。古い記事の書き方をそのまま使うと、非推奨の警告が出ます。

#### `src/components/product/ProductCard.module.css`

```css
.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  height: 100%;
  text-decoration: none;
}

.card:hover .title {
  text-decoration: underline;
}

/* 縦横比を先に決めておくと、画像の読み込みでレイアウトが飛び跳ねない（CLS 対策） */
.imageFrame {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.image {
  object-fit: cover;
}

.noImage {
  display: grid;
  place-items: center;
  height: 100%;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

.badge {
  position: absolute;
  top: var(--space-2);
  left: var(--space-2);
}

.title {
  margin-top: var(--space-2);
  font-size: var(--font-size-md);
  font-weight: 500;
  line-height: 1.5;
}
```

**この CSS の役割と、なぜこの指定か**

- `.card`：縦に並べ、`height: 100%` でグリッドの行の高さいっぱいに伸ばします。リンクの下線は消し、ホバー時に商品名だけに下線を出します（`.card:hover .title`）。
- `.imageFrame`：コメントのとおり、`aspect-ratio: 4 / 5` で **縦横比を先に決めておく** のが CLS 対策の要です。`position: relative` は `fill` の画像の基準にするためです。`overflow: hidden` と角丸で、画像を角丸の箱に収めます。画像が来るまでは薄い灰色の背景が見えます。
- `.image` の `object-fit: cover`：縦横比が違う画像でも、箱を埋めるように拡大して、はみ出た部分を切ります。商品写真が引き伸ばされてゆがむのを防ぎます。
- `.noImage`：画像が無いとき、箱の中央に「画像なし」を出します。
- `.badge`：`position: absolute` で、画像の左上に SOLD OUT を重ねます。
- `.title`：商品名は少し上に余白を取り、`line-height: 1.5` で2行になっても詰まりすぎないようにします。

### 5.2 商品グリッド（`ProductGrid`）

新規作成です。`src/components/product/ProductGrid.tsx` に、カードを格子状に並べる部品を作ります。

#### `src/components/product/ProductGrid.tsx`

```tsx
import type { ProductSummary } from "@/domain/product";
import { ProductCard } from "./ProductCard";
import styles from "./ProductGrid.module.css";

interface ProductGridProps {
  readonly products: readonly ProductSummary[];
  readonly headingLevel?: "h2" | "h3";
}

/** 2列（スマホ）／4列（タブレット以上）で並べる */
export function ProductGrid({ products, headingLevel = "h2" }: ProductGridProps) {
  return (
    <ul role="list" className={styles.grid}>
      {products.map((product, index) => (
        <li key={product.handle}>
          <ProductCard product={product} headingLevel={headingLevel} preloadImage={index < 2} />
        </li>
      ))}
    </ul>
  );
}
```

**このファイルの役割**

`ProductSummary` の配列を受け取り、`ProductCard` をスマホ2列／タブレット以上4列で並べます（要件定義書 §4.2 S-02「モバイルは2列、タブレット以上で3〜4列」）。

**ブロックごとの説明**

- `products: readonly ProductSummary[]`：`readonly` の配列にしているのは、「この部品は受け取った配列を並べ替えたり書き換えたりしない」ことを型で約束するためです。呼び出し側は、ふつうの配列も `readonly` の配列も渡せます。
- `<ul role="list">` と `<li>`：商品の集まりはリストなので、リストとしてマークアップします。スクリーンリーダーは「8項目のリスト」と件数を伝えられます。
- `key={product.handle}`：React がリストの要素を見分ける目印です。`handle` は商品ごとに一意なので使えます。
- `preloadImage={index < 2}`：先頭の2枚だけを先に読み込みます。スマホでは2列なので、ページを開いてすぐ見える1行目の2枚がこれにあたります。全部を先に読むと、かえってほかの大事な読み込みの邪魔になるので、最初の2枚にしぼります。

**つまずきやすい点**

- `key` に `index`（配列の何番目か）を使うと、並びが変わったときに React が別の商品を同じ要素だと思い込み、表示がおかしくなることがあります。一意な値（ここでは `handle`）を使います。

#### `src/components/product/ProductGrid.module.css`

```css
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5) var(--space-3);
}

@media (min-width: 768px) {
  .grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-6) var(--space-5);
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `grid-template-columns: repeat(2, minmax(0, 1fr))`：2等分の列です。`1fr` ではなく `minmax(0, 1fr)` にしているのは、**長い商品名などで列が押し広げられて横スクロールが出るのを防ぐ** ためです。`1fr` の最小幅は「中身の最小幅」なので、折り返せない長い文字があると列が広がります。`minmax(0, 1fr)` は最小幅を 0 にするので、必ず2等分に収まります（要件定義書 §6.1「横スクロールが起きない」）。
- `gap`：縦の間隔を横より広くして、カードの区切りが分かりやすいようにします。
- 768px 以上：4列にし、間隔も広げます。

### 5.3 カテゴリの絞り込み（`CategoryFilter`）

新規作成です。`src/components/product/CategoryFilter.tsx` に、一覧ページの「すべて／トップス／ボトムス／雑貨」の切り替えを作ります。

#### `src/components/product/CategoryFilter.tsx`

```tsx
import Link from "next/link";
import { CATEGORY_LABELS, CATEGORY_SLUGS, type CategorySlug } from "@/domain/category";
import styles from "./CategoryFilter.module.css";

interface CategoryFilterProps {
  /** null = すべて */
  readonly current: CategorySlug | null;
}

/**
 * カテゴリの絞り込み。状態は URL（?category=）に持つので、ただのリンクで足りる。
 * JavaScript が無くても動き、リロード・共有・「戻る」で同じ表示に戻れる。
 */
export function CategoryFilter({ current }: CategoryFilterProps) {
  const items: { readonly href: string; readonly label: string; readonly active: boolean }[] = [
    { href: "/products", label: "すべて", active: current === null },
    ...CATEGORY_SLUGS.map((slug) => ({
      href: `/products?category=${slug}`,
      label: CATEGORY_LABELS[slug],
      active: current === slug,
    })),
  ];

  return (
    <nav aria-label="カテゴリ" className={styles.nav}>
      <ul role="list" className={styles.list}>
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={styles.link}
              aria-current={item.active ? "page" : undefined}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

**このファイルの役割**

いま選ばれているカテゴリ（`current`）を受け取り、4つのリンクを並べて、選択中のものに `aria-current="page"` を付けます（設計書 §7.2「`<Link>` で。`aria-current="page"`」）。

**ブロックごとの説明**

- `current: CategorySlug | null`：`null` は「すべて」を表します。カテゴリの型は `"tops" | "bottoms" | "goods"` なので、存在しないカテゴリをこの部品に渡すことは型の上でできません（不正な値は、ページ側で 404 にしてから来ます。7.1）。
- **状態を URL に持つ**：絞り込みの状態は `?category=tops` のように URL に入れます。だから、ボタンと `useState` ではなく、ただの `<Link>` で足ります。要件定義書 §4.2 S-02「選択状態は URL に残す（リロード・共有・ブラウザの『戻る』で同じ表示に戻れること）」を、そのまま満たせます。JavaScript を使わないので `'use client'` も要りません。
- `items` の配列：先頭に「すべて」（`/products`）を置き、そのあとに `CATEGORY_SLUGS` から作った3つを並べます。`active` は「いま選ばれているか」です。
- `aria-current={item.active ? "page" : undefined}`：`aria-current="page"` は「いま見ているページはこのリンクの先です」とスクリーンリーダーに伝える属性です。選ばれていないリンクには `undefined` を渡して、属性そのものを付けません（`"false"` を付けるより簡潔です）。
- `<nav aria-label="カテゴリ">`：ヘッダーの「メイン」のナビと区別できるよう名前を付けます。

**つまずきやすい点**

- 選択中であることを **色だけ** で示すと、色の区別がつきにくい人には分かりません。次の CSS では、塗りつぶし・文字色の反転・太字を組み合わせ、さらに `aria-current` で読み上げにも伝えます（要件定義書 §6.2「色だけで状態を伝えない」）。

#### `src/components/product/CategoryFilter.module.css`

```css
.nav {
  margin-bottom: var(--space-5);
}

.list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.link {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-min);
  padding: 0 var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  font-size: var(--font-size-sm);
  text-decoration: none;
}

.link:hover {
  border-color: var(--color-text);
}

/* 選択中は色だけでなく、太字＋塗りでも分かるようにする */
.link[aria-current="page"] {
  background: var(--color-text);
  border-color: var(--color-text);
  color: var(--color-bg);
  font-weight: 700;
}
```

**この CSS の役割と、なぜこの指定か**

- `.list`：`flex-wrap: wrap` で、入りきらないときは次の行に折り返します。横スクロールさせないためです。
- `.link`：`min-height: var(--tap-min)` で 44px の高さを確保し、`border-radius: 999px` で丸い「ピル」の形にします。左右の余白で押せる幅も広げます。
- `.link[aria-current="page"]`：**見た目の切り替えを `aria-current` 属性で行っている** のがポイントです。別に `active` のようなクラスを作ると、「クラスは付いているのに `aria-current` を付け忘れた」というずれが起きえます。属性セレクタにすると、読み上げ用の情報と見た目が必ず一致します。

### 5.4 おすすめ商品（`RecommendedProducts`）

新規作成です。`src/components/product/RecommendedProducts.tsx` に、トップのおすすめ商品の表示と、その読み込み中のスケルトンを作ります。

#### `src/components/product/RecommendedProducts.tsx`

```tsx
import type { ProductSummary } from "@/domain/product";
import type { FetchState } from "@/domain/result";
import { Skeleton } from "@/components/ui/Skeleton";
import { ProductGrid } from "./ProductGrid";
import styles from "./RecommendedProducts.module.css";

interface RecommendedProductsProps {
  readonly state: FetchState<readonly ProductSummary[]>;
}

/**
 * トップのおすすめ商品。FetchState の status ごとに出し分ける。
 * 取得はページ側（app/page.tsx）が行い、このコンポーネントは結果を描くだけ。
 */
export function RecommendedProducts({ state }: RecommendedProductsProps) {
  switch (state.status) {
    case "loading":
      return <RecommendedProductsSkeleton />;
    case "error":
      // 失敗しても、ヒーローやカテゴリなど他の部分は表示されたまま
      return (
        <p className={styles.message} role="status">
          おすすめ商品を表示できませんでした。{state.error.userMessage}
        </p>
      );
    case "success":
      // 0件（Headless チャネル未公開など）のときは、おすすめ自体を出さない
      return state.data.length === 0 ? null : (
        <ProductGrid products={state.data} headingLevel="h3" />
      );
  }
}

export function RecommendedProductsSkeleton() {
  return (
    <div className={styles.skeletonGrid}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={styles.skeletonCard}>
          <Skeleton aspectRatio="4 / 5" />
          <Skeleton height="1rem" width="80%" />
          <Skeleton height="1rem" width="40%" />
        </div>
      ))}
    </div>
  );
}
```

**このファイルの役割**

トップのおすすめの **取得結果の状態**（`FetchState`）を受け取り、成功・失敗・読み込み中で表示を出し分けます。取得そのものはしません。取得はページ（`app/page.tsx`）が行います（6.1）。

**ブロックごとの説明**

- **props は `state: FetchState<readonly ProductSummary[]>`**：`FetchState` は Step 2 で `domain/result.ts` に作った判別共用体（`status` のような共通の目印の値で種類を見分けられる、いくつかの型の組み合わせ）です。`"loading"`・`"success"`（`data` を持つ）・`"error"`（`error: AppError` を持つ）の3つのどれかで、`status` を調べると TypeScript が残りの形を絞り込みます。`case "success":` の中では `state.data` が、`case "error":` の中では `state.error` が使えます。
- `case "error"`：「おすすめ商品を表示できませんでした。」に、`state.error.userMessage` を続けます。`userMessage` は Step 3 の `server/app-error.ts` が決めた「画面に出してよい日本語」だけで、生のエラーメッセージやトークンは入っていません（設計書 §6.4・§6.6）。`role="status"` は「状態のお知らせ」として、控えめに読み上げさせる指定です。ページ全体の失敗ではないので、強く割り込む `role="alert"` にはしません。
- **失敗してもページは壊れない**：要件定義書 §4.2 S-01「商品の取得に失敗しても、ヒーローとカテゴリは表示する（ページ全体をエラーにしない）」のために、Step 3 の `getRecommendedProducts` は例外を投げず、失敗を `FetchState` の `"error"` として返します。この部品はその結果を描くだけです。
- `case "success"`：0件のとき（商品が Headless チャネルに公開されていないなど）は `null` を返し、おすすめの欄に何も出しません。1件以上なら `ProductGrid` に `headingLevel="h3"` を付けて渡します（トップでは「おすすめ商品」が h2 のため）。
- `case "loading"`：スケルトンを返します。トップは `<Suspense>` の `fallback` で `RecommendedProductsSkeleton` を直接使うので、実際にここを通ることはありません。それでも `FetchState` には `"loading"` があるので、どの状態を渡されても描けるように書いておきます。
- **`RecommendedProductsSkeleton`**：おすすめと同じ並び（2列／4列）で、カード4枚分のスケルトンを出します。`Array.from({ length: 4 }, …)` は、長さ4の配列を作って、それぞれをスケルトンのカードに変換する書き方です。ページ側の `<Suspense fallback>` でも使うので、別の関数として export しています。

**設計書からの変更点（#7）：`RecommendedProducts` の props を `{ limit }` ではなく `{ state }` にした**

設計書 §7.2 の表では、`RecommendedProducts` は「Server（async）」で props が `{ limit: number }`、責務が「`getRecommendedProducts` を呼んで `FetchState` を出し分け」となっています。しかしそうすると、`components/` の部品が `server/catalog.ts` を import することになり、設計書 §2.1 の **R1（`components` は `server` を import しない）と矛盾** します。

そこで、取得はページ（`app/page.tsx`）で行い、部品には **取得した結果の状態（`FetchState`）だけを渡す** 形にしました。こうすると、

- R1・R2（props は domain の型だけ）を守れる。
- `RecommendedProducts` は「状態を受け取って描くだけ」の部品になり、Shopify にもネットワークにも依存しない。テストを書くときも、`FetchState` の値を作って渡すだけで3つの表示を確かめられる。

設計書 §7.1 の「`FetchState` が `error` ならおすすめを出さない（ヒーロー・カテゴリは表示）」という振る舞いはそのままです。

**つまずきやすい点**

- **何が起きるか**：部品の中で `import { getRecommendedProducts } from "@/server/catalog"` と書いても、Server Component として使っている間はエラーになりません。**なぜか**：`server-only` が止めるのは「クライアントのバンドルに入ったとき」だけだからです。**どうするか**：だからこそ、R1 は「動くかどうか」ではなく層のルールとして守ります。いつかこの部品を Client Component の中で使ったとたんにビルドが壊れる、という罠を最初から作らないためです（Step 8 で ESLint による自動検査を入れます）。

#### `src/components/product/RecommendedProducts.module.css`

```css
.message {
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-muted);
}

.skeletonGrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5) var(--space-3);
}

.skeletonCard {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

@media (min-width: 768px) {
  .skeletonGrid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-6) var(--space-5);
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.message`：失敗の文言を、薄い灰色の箱に入れて表示します。エラーの赤にしないのは、ページ全体の失敗ではなく、ほかの部分は使えることを落ち着いて伝えるためです。
- `.skeletonGrid`：`ProductGrid.module.css` と同じ列数・間隔（2列／768px 以上で4列）にしています。スケルトンから本物のカードに入れ替わったとき、位置がずれないようにするためです（CLS 対策）。
- `.skeletonCard`：画像・名前・価格の3つの箱を縦に並べます。

### 5.5 商品説明（`ProductDescription`）

新規作成です。`src/components/product/ProductDescription.tsx` に、Shopify の商品説明の HTML を表示する部品を作ります。

#### `src/components/product/ProductDescription.tsx`

```tsx
import type { SafeHtml } from "@/domain/ids";
import styles from "./ProductDescription.module.css";

interface ProductDescriptionProps {
  /** sanitizeDescription() を通った HTML だけを受け取る（ただの string は渡せない） */
  readonly html: SafeHtml;
}

/**
 * 商品説明の HTML を表示する。
 * このアプリで dangerouslySetInnerHTML を使うのは、ここ1か所だけ。
 */
export function ProductDescription({ html }: ProductDescriptionProps) {
  return <div className={styles.description} dangerouslySetInnerHTML={{ __html: html }} />;
}
```

**このファイルの役割**

無害化済みの商品説明の HTML を、そのまま HTML として表示します。**このアプリで `dangerouslySetInnerHTML` を使うのは、ここ1か所だけ** です（設計書 §6.4・§6.5、要件定義書 §6.4）。

**ブロックごとの説明**

- `html: SafeHtml`：`SafeHtml` は Step 2 で作ったブランド型（中身はただの `string` だが、型の上では別物として扱われ、決まった関数からしか作れない型）です。`SafeHtml` を作れるのは `mappers/sanitize.ts` の `sanitizeDescription()` だけなので、**無害化を通っていないただの `string` を渡すと型エラー** になります。「無害化を忘れて生の HTML を出してしまう」ミスを、コンパイルの段階で止められます。
- `dangerouslySetInnerHTML={{ __html: html }}`：React はふつう、文字列を必ずエスケープ（`<` を `&lt;` に変えるなど、HTML として解釈されないようにする処理）して表示します。商品説明は太字や箇条書きを含む HTML なので、それをやめて HTML として埋め込む必要があります。名前に `dangerously`（危険）と付いているのは、中身に `<script>` などが混ざると XSS（他人のサイトに悪意のあるスクリプトを埋め込む攻撃）になるからです。Step 2 の `sanitize-html` の許可リスト（`p`・`strong`・`ul`・`a` など）を通した HTML だけを受け取ることで、危険をここに閉じ込めています。

**つまずきやすい点**

- ほかの部品で「ちょっと HTML を出したい」と思っても、`dangerouslySetInnerHTML` を増やさないでください。使う場所が1か所なら、レビューで見るべき所も1か所で済みます。Step 8 で商品詳細の JSON-LD を入れないことにしたのも、この約束を守るためです（設計書からの変更点 #17）。
- 説明文のリンク（`a[href]`）は、Step 2 の無害化で https だけが許可され、`rel="noopener noreferrer"` が付いています（設計書からの変更点 #5）。

#### `src/components/product/ProductDescription.module.css`

```css
/* 中身は Shopify から来る HTML なので、子要素に向けたスタイルを :where() で弱く当てる */
.description {
  color: var(--color-text);
}

.description :where(p, ul, ol, blockquote, h2, h3, h4) + :where(p, ul, ol, blockquote, h2, h3, h4) {
  margin-top: var(--space-3);
}

.description :where(h2, h3, h4) {
  font-size: var(--font-size-md);
  font-weight: 700;
}

.description :where(ul, ol) {
  padding-left: 1.5em;
}

.description :where(blockquote) {
  margin-left: 0;
  padding-left: var(--space-3);
  border-left: 3px solid var(--color-border);
  color: var(--color-text-muted);
}
```

**この CSS の役割と、なぜこの指定か**

中身は Shopify の管理画面で書かれた HTML なので、部品の中の要素にクラスを付けられません。そこで `.description` の **子孫の要素** にスタイルを当てます。

- `:where(...)`：`:where()` の中のセレクタは詳細度（CSS のどの指定が優先されるかの強さ）が 0 になります。コメントのとおり「弱く当てる」ことで、必要になったときに別の指定で簡単に上書きできます。
- `:where(p, …) + :where(p, …)`：段落・リスト・見出しが続くとき、**2つ目以降の上にだけ** 余白を付けます。`globals.css` で段落などの余白を 0 にリセットしたので、説明文の中だけ読みやすい間隔を戻しています。最初の要素の上や最後の要素の下に余計な余白ができません。
- `:where(h2, h3, h4)`：説明文の中の見出しは、ページの見出しより目立たないように本文と同じ大きさの太字にします。
- `:where(ul, ol)`：リセットで消えないよう、箇条書きの字下げ（`padding-left: 1.5em`）を付けます。説明文のリストには `role="list"` が無いので、黒丸は残ります。
- `:where(blockquote)`：引用は左に線を引き、薄い文字にします。

### 5.6 画像ギャラリー（`ProductGallery`）— クライアント境界の入口

新規作成です。`src/components/product/ProductGallery.tsx` に、詳細ページのメイン画像とサムネイルの切り替えを作ります。**このステップで最初の Client Component** です。

#### `src/components/product/ProductGallery.tsx`

```tsx
"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/domain/product";
import styles from "./ProductGallery.module.css";

interface ProductGalleryProps {
  readonly images: readonly ProductImage[];
  readonly title: string;
}

/**
 * メイン画像＋サムネイルの切り替え（クライアント境界の入口）。
 * 「いま何枚目を見ているか」はブラウザの中だけの状態なので useState で持つ。
 */
export function ProductGallery({ images, title }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex] ?? images[0];

  if (active === undefined) {
    return (
      <div className={styles.main}>
        <span className={styles.noImage}>画像なし</span>
      </div>
    );
  }

  return (
    <div className={styles.gallery}>
      <div className={styles.main}>
        <Image
          src={active.url}
          alt={active.alt}
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          preload={activeIndex === 0}
          className={styles.image}
        />
      </div>
      {images.length > 1 ? (
        <ul role="list" className={styles.thumbs} aria-label={`${title}の画像一覧`}>
          {images.map((image, index) => (
            <li key={`${image.url}-${index}`}>
              <button
                type="button"
                className={styles.thumb}
                aria-label={`画像${index + 1}を表示`}
                aria-pressed={index === activeIndex}
                onClick={() => setActiveIndex(index)}
              >
                <Image src={image.url} alt="" fill sizes="64px" className={styles.image} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
```

**このファイルの役割**

商品画像の配列を受け取り、選んだ1枚を大きく表示し、その下にサムネイル（小さな画像のボタン）を並べます。サムネイルを押すとメイン画像が切り替わります（要件定義書 §4.2 S-03「画像（メイン＋サムネイル切替）」）。

**ブロックごとの説明**

- **`"use client";`**：ファイルの先頭（import より前）に書く、「このファイルから先はブラウザでも動く Client Component です」という宣言です。サムネイルを押したら表示が変わる、という **ブラウザの中の操作に反応する状態** を持つので、Client Component が必要です。
  - `'use client'` は、**クライアント境界の入口**（Server Component から import される、クライアント側の一番外の部品）のファイルにだけ書きます（設計書 §3.3・§7.3 の4）。入口から import された部品（このファイルなら `next/image`）は、書かなくても自動でクライアント側になります。
  - Client Component にしたものは、その JavaScript がブラウザに送られます。だから範囲は最小にします（要件定義書 §6.3「`'use client'` を広げない」）。詳細ページのうち、商品名・価格・説明はサーバーのまま描き、ギャラリーだけをクライアントにしています。
- **props**：`images: readonly ProductImage[]` と `title: string` です。Server Component（詳細ページ）から Client Component に渡す props は、**ブラウザへ送れる形（文字列・数値・配列・ただのオブジェクトなど）** でなければなりません。`ProductImage` は `url` と `alt` だけのオブジェクトなので、そのまま送れます。`Product` を丸ごと渡さないのは、ギャラリーに要らない説明文やバリエーションまでブラウザに送らないためです。
- `useState(0)`：いま何枚目を表示しているか（`activeIndex`）です。コメントのとおり「ブラウザの中だけの状態」なので、URL やサーバーには持たせません。
- `const active = images[activeIndex] ?? images[0];`：tsconfig の `noUncheckedIndexedAccess` により、`images[activeIndex]` の型は `ProductImage | undefined` です。範囲外の番号になった場合は1枚目に戻します。
- `if (active === undefined)`：画像が1枚も無い商品では、「画像なし」の箱を出して終わります。上の行で `images[0]` も `undefined` になるのはこの場合だけです。
- **メイン画像**：`fill`＋`sizes="(min-width: 768px) 50vw, 100vw"` です。詳細ページは 768px 以上で左右2列（画像が半分）、それ未満で1列（画像が全幅）なので、その幅を伝えます。`preload={activeIndex === 0}` で、最初に表示される1枚目だけを先に読み込みます。詳細ページでは、この画像が LCP の対象になることが多いためです。
- **サムネイル**：`images.length > 1` のときだけ並べます。1枚しか無いのに切り替えのボタンを出しても意味が無いからです。
  - `<button type="button">`：押して何かを変えるものなので、リンクではなくボタンにします。Tab でフォーカスでき、Enter や Space で押せます。
  - `aria-label={`画像${index + 1}を表示`}`：ボタンの名前です。中身が画像だけなので、名前が無いとスクリーンリーダーは「ボタン」としか読めません。
  - `aria-pressed={index === activeIndex}`：押された状態を持つボタン（トグルボタン）であることと、いまどれが選ばれているかを伝えます。
  - サムネイルの `<Image alt="">`：ボタンに `aria-label` で名前を付けたので、中の画像は飾りとして `alt=""` にします。両方に名前があると、同じ内容が二重に読まれます。`sizes="64px"` は、サムネイルが常に 64px で表示されるためです。
  - `key={`${image.url}-${index}`}`：同じ画像の URL が2回入っていても key が重ならないよう、番号を足しています。
  - `aria-label={`${title}の画像一覧`}`：サムネイルのリスト全体に、「何の画像の一覧か」という名前を付けます。

**つまずきやすい点**

- **何が起きるか**：`'use client'` を書き忘れると、`useState` を使った所で「Client Component でしか使えない」という意味のビルドエラーになります。**なぜか**：何も書かないファイルは Server Component で、サーバーには「押されたら変わる状態」が無いからです。**どうするか**：ファイルの1行目に `"use client";` を書きます。
- 逆に、`'use client'` を詳細ページ（`page.tsx`）に書いてしまうと、ページ全体がクライアント側になり、`server/catalog.ts`（`server-only` 付き）を import した時点でビルドエラーになります。**入口は、本当に状態を持つ一番小さな部品** にします。
- Client Component の中から `server/` や `services/` を import すると、`server-only` によりビルドエラーになります。これはトークンをブラウザに漏らさないための安全装置です（Step 1 で説明した `server-only`）。

#### `src/components/product/ProductGallery.module.css`

```css
.gallery {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.main {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: var(--radius-md);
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
}

.thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.thumb {
  position: relative;
  width: 64px;
  height: 64px;
  padding: 0;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  cursor: pointer;
}

/* 選択中のサムネイルは枠線で示す（aria-pressed と同じ状態を見た目にも出す） */
.thumb[aria-pressed="true"] {
  border-color: var(--color-text);
}
```

**この CSS の役割と、なぜこの指定か**

- `.gallery`：メイン画像とサムネイルを縦に並べます。
- `.main`：カードと同じく `aspect-ratio: 4 / 5` と `position: relative` で、`fill` の画像の枠を先に決めます（CLS 対策）。
- `.image`：`object-fit: cover` で枠を埋めます。
- `.noImage`：画像が無いとき、枠の中央に文字を出します。
- `.thumbs`：`flex-wrap: wrap` で、枚数が多くても横にはみ出さず折り返します（横スクロール防止）。
- `.thumb`：64×64px で、タップの最小 44px より大きくしています。`padding: 0` でボタンの既定の余白を消し、`position: relative` でサムネイル画像の `fill` の基準にします。`border: 2px solid transparent` を最初から付けておくのは、選択したときに枠線の太さの分だけ位置がずれないようにするためです。
- `.thumb[aria-pressed="true"]`：選択中のサムネイルに黒い枠を付けます。`CategoryFilter` の `aria-current` と同じ考え方で、**見た目を ARIA の属性で切り替える** ので、読み上げの状態と見た目が必ず一致します。

## 6. トップページ

### 6.1 トップ（`src/app/page.tsx`）

既存ファイルの変更です。Step 1 の仮の文字を、ヒーロー・カテゴリ・おすすめ商品のトップページに置き換えます。

**変更点**

- 全文を置き換えた。`<main>` で包むのをやめ（`layout.tsx` が `<main>` を持つため）、`<div className={styles.page}>` から始めた。
- ヒーロー（h1・ひとこと・「商品を見る」リンク）、カテゴリへのリンク（`CATEGORY_SLUGS` から作る）、おすすめ商品の3つの `<section>` を置いた。
- おすすめは `<Suspense>` で包み、中の `RecommendedSection` が `await connection()` のあとに `getRecommendedProducts(4)` を呼んで、結果を `RecommendedProducts` に渡すようにした。
- `page.module.css` を新しく作って読み込んだ。

#### `src/app/page.tsx`

```tsx
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  RecommendedProducts,
  RecommendedProductsSkeleton,
} from "@/components/product/RecommendedProducts";
import { CATEGORY_LABELS, CATEGORY_SLUGS } from "@/domain/category";
import { getRecommendedProducts } from "@/server/catalog";
import styles from "./page.module.css";

const RECOMMENDED_LIMIT = 4;

/** S-01 トップ：ヒーロー・カテゴリ導線・おすすめ商品 */
export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-heading">
        <h1 id="hero-heading" className={styles.heroTitle}>
          MONO &amp; CO.
        </h1>
        <p className={styles.heroLead}>
          毎日に、ちょうどいい定番を。
          <br />
          ユニセックスで長く使える服と雑貨のお店です。
        </p>
        <Link href="/products" className={styles.heroLink}>
          商品を見る
        </Link>
      </section>

      <section aria-labelledby="category-heading">
        <h2 id="category-heading" className={styles.sectionTitle}>
          カテゴリから探す
        </h2>
        <ul role="list" className={styles.categories}>
          {CATEGORY_SLUGS.map((slug) => (
            <li key={slug}>
              <Link href={`/products?category=${slug}`} className={styles.categoryLink}>
                {CATEGORY_LABELS[slug]}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="recommended-heading">
        <h2 id="recommended-heading" className={styles.sectionTitle}>
          おすすめ商品
        </h2>
        {/* おすすめの取得を待つ間も、上のヒーローとカテゴリは先に表示される */}
        <Suspense fallback={<RecommendedProductsSkeleton />}>
          <RecommendedSection />
        </Suspense>
      </section>
    </div>
  );
}

/** おすすめを取得して描く部分（非同期の Server Component） */
async function RecommendedSection() {
  // ビルド時ではなく、リクエストが来たときに取得する（ビルドで Shopify を呼ばない）
  await connection();
  const state = await getRecommendedProducts(RECOMMENDED_LIMIT);
  return <RecommendedProducts state={state} />;
}
```

**このファイルの役割**

S-01 トップ（`/`）です（要件定義書 §4.2 S-01、設計書 §7.1）。ヒーローとカテゴリはすぐに描き、おすすめ商品だけを Shopify から取ってきて、届いたら差し込みます。

**ブロックごとの説明**

- **import**：`server/catalog` を import しているのは **ページ（`app/`）** です。設計書 §2.1 の図のとおり、`app/` は `server/` を呼んでよく、取った domain の型を `components/` に props で渡します。
- `RECOMMENDED_LIMIT = 4`：おすすめは4点です（要件定義書 §4.2 S-01）。数字を直接書かず名前を付けて、意味が分かるようにしています。
- **ヒーロー**：`<section aria-labelledby="hero-heading">` は、「この区画の名前は、id が `hero-heading` の見出しです」という指定です。区画に名前が付くので、スクリーンリーダーで区画ごとに移動しやすくなります。トップの h1 はブランド名にしています。「商品を見る」は一覧へのリンクです。
- **カテゴリ**：`CATEGORY_SLUGS` から `/products?category=tops` などのリンクを作ります。一覧ページの絞り込みと同じ URL なので、トップから来ても絞り込み済みの一覧が開きます。
- **おすすめ（`<Suspense>`）**：`<Suspense fallback={…}>` は、中の部品の準備（ここでは Shopify からの取得）が終わるまで `fallback` を代わりに表示する仕組みです。Next.js はまず「ヒーロー・カテゴリ・スケルトン」の HTML を先にブラウザへ送り、おすすめの取得が終わったら、その部分の HTML を後から同じ通信の中で送って差し替えます（これをストリーミングといいます）。コメントのとおり、**おすすめを待つ間もヒーローとカテゴリは先に表示される** ので、取得が遅くても画面が真っ白になりません。
- **`RecommendedSection`**：おすすめを取って描く、非同期の Server Component です（`async function` で、中で `await` できる）。`<Suspense>` の中に置くために、ページ本体から関数を分けています。`HomePage` 自体は `async` ではないので、ヒーローとカテゴリはおすすめの取得を待たずに描けます。
- **`await connection()`**：`connection()` は「ここから先は、実際にリクエストが来てから実行する」と Next.js に伝える関数です（Next.js の `connection` のドキュメント）。
  - **なぜ要るか**：トップは `searchParams` も Cookie も読まず、`fetch` にはキャッシュの指定（`revalidate: 300`）が付いています。この条件だと、Next.js はトップを **ビルド時に前もって描いておけるページ（静的なページ）** とみなし、`npm run build` の最中に `getRecommendedProducts` を実行します。つまり **ビルドのたびに Shopify を呼ぶ** ことになります。CI には環境変数（トークン）を置いていないので、ビルド中の呼び出しは環境変数の検証で失敗します。`getRecommendedProducts` は失敗を例外にせず `FetchState` の `"error"` で返すので、ビルドは通ってしまい、「おすすめ商品を表示できませんでした」と焼き込まれた HTML ができるおそれがあります。
  - **どうしたか**：取得の直前で `await connection()` を呼ぶと、その時点で前もって描く処理が止まり、トップはリクエストのたびに描くページ（動的なページ、ビルドの表では ƒ）になります。設計書 §6.1「ビルド時に Shopify を呼ばない」を守れます。商品データそのものは `fetch` のデータキャッシュ（5分）に乗るので、リクエストのたびに Shopify へ問い合わせるわけではありません（Step 3 で説明したデータキャッシュ）。
- `getRecommendedProducts(RECOMMENDED_LIMIT)` は `FetchState` を返すので、`try/catch` は要りません。そのまま `RecommendedProducts` に渡します（設計書からの変更点 #7）。

**つまずきやすい点**

- **何が起きるか**：`app/loading.tsx`（トップ用の `loading.tsx`）を作ると、おすすめの取得を待つ間、ヒーローとカテゴリまでスケルトンに置き換わります。**なぜか**：`loading.tsx` はページ全体を `<Suspense>` で包む仕組みだからです。**どうするか**：トップでは `loading.tsx` を作らず、待つ必要がある部分だけを自分で `<Suspense>` で包みます。設計書 §3.1 のツリーでも、`loading.tsx` は一覧と詳細にだけあります。
- `connection()` は `next/server` から import します。`next/headers` や `react` ではありません。
- `await connection()` を `HomePage` の先頭に書いても動的なページになりますが、そうするとページ全体が「リクエストが来てから」になります。取得の直前（`<Suspense>` の内側）に置くことで、待つのはおすすめの部分だけになります。

#### `src/app/page.module.css`

```css
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-7);
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-7) var(--space-5);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.heroTitle {
  font-size: var(--font-size-2xl);
  letter-spacing: 0.1em;
  line-height: 1.2;
}

.heroLead {
  color: var(--color-text-muted);
}

.heroLink {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-min);
  padding: 0 var(--space-5);
  border-radius: var(--radius-sm);
  background: var(--color-text);
  color: var(--color-bg);
  font-weight: 600;
  text-decoration: none;
}

.sectionTitle {
  margin-bottom: var(--space-4);
  font-size: var(--font-size-lg);
}

.categories {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);
}

.categoryLink {
  display: grid;
  place-items: center;
  min-height: 72px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-weight: 600;
  text-decoration: none;
}

.categoryLink:hover {
  border-color: var(--color-text);
}

@media (min-width: 768px) {
  .hero {
    padding: var(--space-8) var(--space-7);
  }

  .categoryLink {
    min-height: 120px;
    font-size: var(--font-size-lg);
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.page`：ヒーロー・カテゴリ・おすすめの3つの区画を、`gap: var(--space-7)`（48px）の間隔で縦に並べます。
- `.hero`：薄い灰色の背景と角丸の箱にし、中身を左寄せで縦に並べます。要件定義書 §4.2 S-01 の「ビジュアル」は、画像を使わず色面と大きな文字で表現しています（LCP の対象が大きな画像にならず、表示が速い）。
- `.heroTitle`：いちばん大きな文字（`--font-size-2xl`）・広い字間・詰めた行間で、ブランド名らしく見せます。
- `.heroLead`：ひとことは薄い文字にします。
- `.heroLink`：「商品を見る」をボタンの形にします。`min-height: var(--tap-min)` で 44px を確保し、黒地に白文字にします。中身はリンク（`<a>`）なので、見た目がボタンでも、押すとページを移動します。
- `.sectionTitle`：区画の見出し（h2）の下に余白を取ります。
- `.categories`：`repeat(3, minmax(0, 1fr))` で、3つのカテゴリを3等分に並べます。`minmax(0, 1fr)` は 5.2 と同じ理由で、375px でも横にはみ出さないためです。
- `.categoryLink`：`display: grid; place-items: center` で文字を箱の中央に置き、`min-height: 72px` で大きく押しやすい箱にします（44px より大きい）。ホバーで枠線を濃くします。
- 768px 以上：ヒーローの余白を広げ、カテゴリの箱を高く（120px）・文字を大きくします。

## 7. 商品一覧

### 7.1 一覧ページ（`src/app/products/page.tsx`）

新規作成です。`src/app/products/page.tsx` に、S-02 商品一覧を作ります。`products` フォルダはエディタで新しく作ります。

#### `src/app/products/page.tsx`

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryFilter } from "@/components/product/CategoryFilter";
import { ProductGrid } from "@/components/product/ProductGrid";
import { CATEGORY_LABELS, isCategorySlug, type CategorySlug } from "@/domain/category";
import { getProducts, getProductsByCategory } from "@/server/catalog";
import styles from "./page.module.css";

interface ProductsPageProps {
  /** Next.js 15 以降、searchParams は Promise で渡される */
  readonly searchParams: Promise<{ category?: string | string[] }>;
}

/** ?category= の値を読む。無ければ null（すべて）、知らない値なら "invalid" */
function parseCategory(value: string | string[] | undefined): CategorySlug | null | "invalid" {
  if (value === undefined) return null;
  if (typeof value !== "string") return "invalid"; // ?category=a&category=b のような指定
  return isCategorySlug(value) ? value : "invalid";
}

export async function generateMetadata({ searchParams }: ProductsPageProps): Promise<Metadata> {
  const category = parseCategory((await searchParams).category);
  // メタデータの段階でも 404 扱いにする（タブのタイトルが商品名や「商品一覧」のまま残らないように）
  if (category === "invalid") notFound();
  const label = category === null ? null : CATEGORY_LABELS[category];
  return {
    title: label ?? "商品一覧",
    description: label
      ? `MONO & CO. の${label}の一覧です。`
      : "MONO & CO. のすべての商品の一覧です。",
  };
}

/** S-02 商品一覧（カテゴリ絞り込みは URL の ?category=） */
export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const category = parseCategory((await searchParams).category);
  if (category === "invalid") notFound();

  const products = category === null ? await getProducts() : await getProductsByCategory(category);
  // コレクションが Shopify に無い＝存在しないカテゴリとして 404
  if (products === null) notFound();

  return (
    <div>
      <h1 className={styles.title}>{category === null ? "商品一覧" : CATEGORY_LABELS[category]}</h1>
      <CategoryFilter current={category} />
      {products.length === 0 ? (
        <div className={styles.empty}>
          <p>このカテゴリの商品はありません</p>
          <Link href="/products">すべての商品を見る</Link>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  );
}
```

**このファイルの役割**

`/products`（すべて）と `/products?category=tops` など（カテゴリ別）の一覧です（要件定義書 §4.2 S-02、設計書 §7.1）。URL の `?category=` を読んで検証し、商品を取得して、絞り込み・グリッド・0件の表示を描きます。

**ブロックごとの説明**

- **`searchParams: Promise<{ category?: string | string[] }>`**：`searchParams` は URL の `?` より後ろ（クエリパラメータ）です。**Next.js 15 以降、ページに渡る `searchParams` は Promise** なので、`await searchParams` で中身を取り出します（Next.js の `page` のドキュメント）。Promise にしたのは、クエリを読む必要があるときだけ「リクエストを待つ」ようにして、読まない部分は先に描けるようにするためです。
  - 値の型が `string | string[]` なのは、`?category=a&category=b` のように同じ名前が2回あると配列で届くからです。`?` で省略可能にしているのは、`?category=` が無い場合があるからです。
- **`parseCategory`**：URL から来た値を、3つの結果に分けます。
  - `undefined`（指定なし）→ `null`（すべて）
  - 文字列ではない（配列）→ `"invalid"`
  - 文字列で、`isCategorySlug`（Step 2 の型ガード：`true` を返したら、TypeScript がその値を `CategorySlug` 型として扱ってくれる関数）を通れば、その `CategorySlug`。通らなければ `"invalid"`
  - 戻り値の型 `CategorySlug | null | "invalid"` で、「すべて」と「不正」を別の値として区別しています。どちらも `null` にすると、`?category=shoes` が「すべて」の一覧として表示されてしまいます。
  - URL は誰でも自由に書き換えられる「外から来るデータ」なので、型（`string`）を信じず、知っている値かどうかを実行時に確かめます。
- **`generateMetadata`**：このページの `<title>` と `description` を、リクエストごとに作る関数です。ページ本体とは別に Next.js が呼びます。カテゴリ別なら「トップス | MONO & CO.」、すべてなら「商品一覧 | MONO & CO.」になります（`layout.tsx` の `template`）。`description` も変えます（要件定義書 §6.6「全ページに `title` / `description`」）。
  - `if (category === "invalid") notFound();`：**メタデータの段階でも 404 にします**。メタデータはページ本体とは別に作られるので、本体だけで `notFound()` を呼ぶと、「画面は 404 なのに、タブのタイトルは『商品一覧』」という食い違いが起きえます。コメントのとおり、それを防ぐためです。
- **`ProductsPage` 本体**：
  - `notFound()`：`next/navigation` の関数で、呼ぶとそこで描画を止め、`not-found.tsx` の画面を出します。中では特別な例外を投げているので、呼んだ後の行は実行されません。TypeScript もそれを知っているので、`if (category === "invalid") notFound();` の後では `category` の型から `"invalid"` が消えます。
  - `category === null ? await getProducts() : await getProductsByCategory(category)`：すべてなら全商品、カテゴリなら Step 3 のコレクション別の取得を呼びます。
  - `if (products === null) notFound();`：`getProductsByCategory` は、Shopify にそのコレクション（`tops` など）が無いと `null` を返します（Step 3）。URL のカテゴリは正しくても、ストアに無ければ「存在しないカテゴリ」として 404 にします（要件定義書 §4.2 E-01「存在しないカテゴリ」）。
  - h1：カテゴリ別ならカテゴリ名、すべてなら「商品一覧」です。
  - `<CategoryFilter current={category} />`：選択中のカテゴリを渡します。ここでの `category` の型は `CategorySlug | null` です。
  - 0件：「このカテゴリの商品はありません」と「すべての商品を見る」リンクを出します（要件定義書 §4.2 S-02）。
- **このページでは取得の失敗を `try/catch` しない**：`getProducts()` などが失敗すると例外がそのまま上がり、`error.tsx`（9.3）のエラー画面になります。一覧の取得が失敗したら、このページで見せられるものが無いからです（設計書 §4.8「RSC のページ全体が失敗したときは `error.tsx` に流すため例外を投げてよい」）。部分的に失敗してよいトップのおすすめ（`FetchState`）とは、ここが違います。

**つまずきやすい点**

- **何が起きるか**：Next.js 14 までの書き方で `searchParams.category` と直接読むと、型エラー（Promise に `category` は無い）になります。**なぜか**：Next.js 15 から `searchParams` と `params` が Promise に変わったからです。**どうするか**：`(await searchParams).category` のように、先に `await` します。
- `searchParams` を読むページは、リクエストのたびに描く動的なページ（ƒ）になります。URL ごとに中身が変わるので当然ですが、商品データ自体は `fetch` のデータキャッシュ（5分）に乗っています（Step 3）。
- 404 の画面になっても、このページの HTTP ステータスは 200 になります。理由は 9.4 で説明します。

#### `src/app/products/page.module.css`

```css
.title {
  margin-bottom: var(--space-4);
  font-size: var(--font-size-xl);
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-6) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}
```

**この CSS の役割と、なぜこの指定か**

- `.title`：h1 を `--font-size-xl` にし、下に余白を取ります。
- `.empty`：0件のときの案内を、薄い灰色の箱に入れます。左寄せで、文字とリンクを縦に並べます。「何も無い」ことが一目で分かり、次の行動（すべての商品を見る）につなげるためです。

### 7.2 一覧の読み込み中（`src/app/products/loading.tsx`）

新規作成です。`src/app/products/loading.tsx` に、一覧を読み込んでいる間のスケルトンを作ります。

#### `src/app/products/loading.tsx`

```tsx
import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./loading.module.css";

/** 一覧の読み込み中に出すスケルトン（Suspense の fallback として Next.js が使う） */
export default function ProductsLoading() {
  return (
    <div role="status" aria-label="商品を読み込んでいます">
      <Skeleton height="2rem" width="40%" />
      <div className={styles.grid}>
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className={styles.card}>
            <Skeleton aspectRatio="4 / 5" />
            <Skeleton height="1rem" width="80%" />
            <Skeleton height="1rem" width="40%" />
          </div>
        ))}
      </div>
    </div>
  );
}
```

**このファイルの役割**

`loading.tsx` は Next.js の決まった名前のファイルで、同じフォルダの `page.tsx` を自動で `<Suspense>` で包み、その `fallback` として使われます（Next.js の `loading` のドキュメント）。一覧のデータを待つ間、見出しとカード8枚分のスケルトンを出します（要件定義書 §4.2「ローディング：商品一覧・詳細にスケルトンを出す」）。

**ブロックごとの説明**

- `role="status"` と `aria-label="商品を読み込んでいます"`：スクリーンリーダーに、いま読み込み中であることを1回だけ伝えます。中のスケルトンは `aria-hidden` なので読まれません。
- 見出しの形のスケルトン（`height="2rem" width="40%"`）と、カードの形のスケルトン8枚：本物の一覧（h1＋グリッド）と同じ形にして、入れ替わったときの画面の動きを小さくします。8枚なのは、商品が8点の想定だからです（要件定義書 §4.2 S-02「全商品（6〜8点）」）。
- ほかのページへ移るとき、Next.js はこの読み込み中の画面を先読みしておくので、リンクを押した瞬間にスケルトンが出ます。押したのに何も起きない時間を作らないためです。

**つまずきやすい点**

- `loading.tsx` は `products/` の中にあるので、`/products/[handle]` の詳細にも効きます。ただし詳細には自分の `loading.tsx`（8.2）があり、そちらが優先されます（いちばん近いものが使われる）。
- `loading.tsx` があると、ページを待つ前に HTML の送信（ストリーミング）が始まります。これが、404 でも HTTP 200 になる理由です（9.4）。

#### `src/app/products/loading.module.css`

```css
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5) var(--space-3);
  margin-top: var(--space-6);
}

.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

@media (min-width: 768px) {
  .grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-6) var(--space-5);
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.grid`：`ProductGrid.module.css` と同じ列数（2列／768px 以上で4列）と間隔にしています。本物と同じ並びにして、入れ替わりでずれないようにするためです。`margin-top` は、本物の画面で見出しとグリッドの間にある絞り込みの分の余白です。
- `.card`：画像・名前・価格の3つの箱を縦に並べます。

## 8. 商品詳細

### 8.1 詳細ページ（`src/app/products/[handle]/page.tsx`）

新規作成です。`src/app/products/[handle]/page.tsx` に、S-03 商品詳細を作ります。`[handle]` という名前のフォルダは、角かっこも含めてそのままの名前でエディタから作ります。

#### `src/app/products/[handle]/page.tsx`

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDescription } from "@/components/product/ProductDescription";
import { ProductGallery } from "@/components/product/ProductGallery";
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

`/products/organic-cotton-tee` のような URL の、最後の部分（handle。Shopify の商品ごとの URL 用の名前）を読み、その商品の画像・名前・価格・SOLD OUT・説明を表示します（要件定義書 §4.2 S-03、設計書 §7.1）。カラーとサイズの選択、カートに追加は Step 5 以降で足します。

**ブロックごとの説明**

- **`[handle]` フォルダ**：フォルダ名を角かっこで囲むと、その部分が URL の変数になります（動的ルート）。`/products/abc` なら `handle` は `"abc"` です。
- **`params: Promise<{ handle: string }>`**：`searchParams` と同じく、**`params` も Next.js 15 以降は Promise** です。`const { handle } = await params;` で取り出します。
- **`generateMetadata`**：
  - 商品を取得し、`null` なら `notFound()` を呼びます（7.1 と同じ理由で、タブのタイトルと画面の食い違いを防ぐため）。
  - `description` に商品名と価格（`formatMoney`）を入れます（要件定義書 §6.6「商品詳細は商品名と価格を入れる」）。
  - `openGraph.images` と `twitter.images`：1枚目の商品画像を使います（要件定義書 §6.6「商品詳細は商品画像を出す」）。画像が無い商品では空の配列にします。`product.images[0]` は `noUncheckedIndexedAccess` で `ProductImage | undefined` なので、`image ? … : []` の分岐が必要です。
- **`getProduct` が2回呼ばれても問い合わせは1回**：`generateMetadata` とページ本体の両方で `getProduct(handle)` を呼んでいます。Step 3 で `getProduct` を React の `cache()`（同じリクエストの中で、同じ引数の呼び出しを1回にまとめる仕組み）で包んだので、Shopify への問い合わせは1回で済みます。さらに `fetch` のデータキャッシュ（60秒）にも乗っています。
- **ページ本体**：
  - `if (product === null) notFound();`：存在しない handle なら 404 にします（要件定義書 §4.2 S-03「存在しない商品の URL は 404 を出す」）。
  - `isSoldOut(product)`：Step 2 の domain の関数で、全バリエーションが売れないときだけ `true` です。`Product` に在庫の真偽値を持たせず、毎回 variants から導くので、表示がずれません。SOLD OUT なら価格の横に `Badge` を出します。
  - `<ProductGallery images={product.images} title={product.title} />`：Client Component に、ブラウザへ送ってよい最小限の値（画像の配列と商品名）だけを渡します。
  - 商品名は h1、「商品説明」は h2 です。説明の区画も `aria-labelledby` で見出しと結び付けます。
  - `<ProductDescription html={product.descriptionHtml} />`：`descriptionHtml` の型は `SafeHtml` なので、そのまま渡せます。

**つまずきやすい点**

- **何が起きるか**：PowerShell で `[handle]` を含むパスを扱うと、角かっこがワイルドカード（何でも1文字に一致する記号）として解釈され、ファイルが見つからないことがあります。**なぜか**：PowerShell のパスの扱いでは `[ ]` が特別な意味を持つからです。**どうするか**：フォルダとファイルはエディタで作ります。`git add` も、このステップでは `src/app/products` のフォルダ単位で行います（11）。
- `generateStaticParams`（ビルド時にどの handle のページを前もって作るかを決める関数）は書きません。書かないと、詳細ページはリクエストのたびに描く動的なページ（ƒ）になり、ビルド時に Shopify を呼びません（設計書 §6.1）。
- 404 の画面が出ても、HTTP ステータスは 200 になります（9.4）。

#### `src/app/products/[handle]/page.module.css`

```css
.layout {
  display: grid;
  gap: var(--space-5);
}

.info {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.title {
  font-size: var(--font-size-xl);
  line-height: 1.4;
}

.priceRow {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.description {
  padding-top: var(--space-5);
  border-top: 1px solid var(--color-border);
}

.sectionTitle {
  margin-bottom: var(--space-3);
  font-size: var(--font-size-md);
}

@media (min-width: 768px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-7);
    align-items: start;
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.layout`：スマホでは1列（画像の下に情報）、768px 以上では `minmax(0, 1fr) minmax(0, 1fr)` の2列（左に画像、右に情報）にします。`minmax(0, 1fr)` は、長い商品名や説明文で列が押し広げられて横スクロールが出るのを防ぐためです。`align-items: start` で、情報の列が画像の高さまで引き伸ばされないようにします。
- `.info`：商品名・価格・説明を縦に並べます。
- `.title`：h1 は `--font-size-xl`、`line-height: 1.4` で長い商品名が2行になっても読みやすくします。
- `.priceRow`：価格と SOLD OUT のバッジを横に並べ、上下の中央をそろえます。
- `.description`：上に境界線と余白を取り、商品の基本情報と説明を区切ります。
- `.sectionTitle`：「商品説明」の h2 は本文と同じ大きさにして、商品名（h1）より目立たないようにします。

### 8.2 詳細の読み込み中（`src/app/products/[handle]/loading.tsx`）

新規作成です。`src/app/products/[handle]/loading.tsx` に、詳細ページを読み込んでいる間のスケルトンを作ります。

#### `src/app/products/[handle]/loading.tsx`

```tsx
import { Skeleton } from "@/components/ui/Skeleton";
import styles from "./loading.module.css";

/** 商品詳細の読み込み中に出すスケルトン */
export default function ProductLoading() {
  return (
    <div className={styles.layout} role="status" aria-label="商品を読み込んでいます">
      <Skeleton aspectRatio="4 / 5" />
      <div className={styles.info}>
        <Skeleton height="2rem" width="70%" />
        <Skeleton height="1.5rem" width="30%" />
        <Skeleton height="6rem" />
        <Skeleton height="3rem" />
      </div>
    </div>
  );
}
```

**このファイルの役割**

詳細ページの `page.tsx` を `<Suspense>` で包み、商品の取得を待つ間、画像と情報の形のスケルトンを出します。一覧のカードを押した瞬間にこの画面に切り替わるので、反応が無い時間を作りません。

**ブロックごとの説明**

- `role="status"` と `aria-label`：一覧の `loading.tsx` と同じ文言で、読み込み中であることを1回だけ伝えます。
- `<Skeleton aspectRatio="4 / 5" />`：メイン画像と同じ縦横比の箱です。
- 情報の列：商品名（70%）・価格（30%）・説明（6rem）・ボタンの場所（3rem）の4つの箱です。最後の箱は、Step 5 以降で選択パネルとカートに追加のボタンが入る場所の目安です。

**つまずきやすい点**

- この `loading.tsx` が無くても、親の `products/loading.tsx` が使われるので画面は止まりません。ただし一覧の形（カード8枚）のスケルトンが出て、詳細の形とずれます。詳細専用の形を出すために、ここにも置きます。

#### `src/app/products/[handle]/loading.module.css`

```css
.layout {
  display: grid;
  gap: var(--space-5);
}

.info {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

@media (min-width: 768px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-7);
  }
}
```

**この CSS の役割と、なぜこの指定か**

- `.layout`：詳細ページの `page.module.css` の `.layout` と同じ1列／2列の切り替えと間隔です。スケルトンから本物に入れ替わったとき、画像と情報の位置が動かないようにするためです。
- `.info`：情報の箱を縦に並べます。間隔も本物と同じ `--space-4` です。

## 9. 404 とエラー

404 とエラーの画面は、見た目がほぼ同じなので CSS を1つにまとめ、先に作ります。

### 9.1 共通の見た目（`src/app/status-page.module.css`）

新規作成です。`src/app/status-page.module.css` に、`not-found.tsx` と `error.tsx` が共有する CSS を作ります。

#### `src/app/status-page.module.css`

```css
/* 404（not-found.tsx）とエラー（error.tsx）で共通の見た目 */
.status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  padding: var(--space-8) 0;
  text-align: center;
}

.code {
  font-size: var(--font-size-2xl);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--color-text-muted);
}

.title {
  font-size: var(--font-size-xl);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-3);
}

.link {
  display: inline-flex;
  align-items: center;
  min-height: var(--tap-min);
  padding: 0 var(--space-4);
}
```

**この CSS の役割と、なぜこの指定か**

- 1つの CSS Modules のファイルは、複数のファイルから import できます。404 とエラーで同じ見た目にしたいので、部品名ではなく「状態の画面」という意味の名前のファイルにしています。
- `.status`：中央寄せで縦に並べ、上下に大きな余白（`--space-8`）を取ります。内容が少ない画面でも、ぽつんと上に寄らないようにするためです。
- `.code`：「404」の数字を大きく、薄い色で出します。
- `.title`：h1 を `--font-size-xl` にします。
- `.actions`：「トップへ戻る」などのリンクやボタンを横に並べ、狭い画面では `flex-wrap: wrap` で折り返します。
- `.link`：リンクにも `min-height: var(--tap-min)` と左右の余白を付け、44px の押しやすい大きさにします。文章の中のリンクではなく「次の行動の入口」なので、押しやすさを優先します。

### 9.2 404（`src/app/not-found.tsx`）

新規作成です。`src/app/not-found.tsx` に、E-01 の 404 画面を作ります。

#### `src/app/not-found.tsx`

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import styles from "./status-page.module.css";

export const metadata: Metadata = {
  title: "ページが見つかりません",
};

/** E-01 404：存在しない URL・商品・カテゴリ */
export default function NotFound() {
  return (
    <div className={styles.status}>
      <p className={styles.code}>404</p>
      <h1 className={styles.title}>ページが見つかりません</h1>
      <p>お探しのページは、移動または削除された可能性があります。</p>
      <div className={styles.actions}>
        <Link href="/" className={styles.link}>
          トップへ戻る
        </Link>
        <Link href="/products" className={styles.link}>
          商品一覧を見る
        </Link>
      </div>
    </div>
  );
}
```

**このファイルの役割**

`not-found.tsx` は Next.js の決まった名前のファイルです。`app/` の直下に置くと、(1) どのページにも当てはまらない URL（`/abc` など）と、(2) ページの中で `notFound()` を呼んだとき（存在しない商品・カテゴリ）の両方で、この画面が出ます（要件定義書 §4.2 E-01）。

**ブロックごとの説明**

- `metadata`：タブのタイトルを「ページが見つかりません | MONO & CO.」にします（`layout.tsx` の `template`）。
- 「404」・見出し・説明・リンク2つ（トップへ戻る・商品一覧を見る）：要件定義書 §4.2 E-01「メッセージ、トップへのリンク」に加え、商品を探しに来た人のために一覧へのリンクも置きます。
- この画面はデータを取らない Server Component です。ビルドの表では `/_not-found` が ○（静的）になります。
- `layout.tsx` の中に描かれるので、ヘッダーとフッターはそのまま残ります。ナビから別のページへ移れます。

**つまずきやすい点**

- `not-found.tsx` は props を受け取りません。「どの商品が見つからなかったか」を画面に出したい場合でも、ここでは扱えません。このアプリでは、すべての「見つからない」を同じ文言で案内します。

### 9.3 エラー（`src/app/error.tsx`）— クライアント境界の入口

新規作成です。`src/app/error.tsx` に、E-02 のエラー画面を作ります。このステップで2つ目の Client Component です。

#### `src/app/error.tsx`

```tsx
"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import styles from "./status-page.module.css";

interface ErrorPageProps {
  /** 投げられた値。内部の情報が入りうるので画面には出さない（詳細はサーバーのログ） */
  readonly error: unknown;
  /** 同じ部分をもう一度取得・描画し直す */
  readonly retry: () => void;
}

/** E-02 エラー：API の障害・通信の失敗（エラーバウンダリは Client Component である必要がある） */
export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <div className={styles.status} role="alert">
      <h1 className={styles.title}>ページを表示できませんでした</h1>
      <p>読み込みに失敗しました。通信状況を確認して、もう一度お試しください。</p>
      <div className={styles.actions}>
        <Button onClick={() => retry()}>もう一度試す</Button>
        <Link href="/" className={styles.link}>
          トップへ戻る
        </Link>
      </div>
    </div>
  );
}
```

**このファイルの役割**

`error.tsx` は Next.js の決まった名前のファイルで、同じフォルダ以下のページで投げられた例外を受け止めるエラーバウンダリ（子の部品で起きた例外を受け止めて、代わりの画面を出す React の仕組み）になります（Next.js の `error` のドキュメント）。Shopify の障害や通信の失敗、環境変数の設定ミスで一覧・詳細の取得が失敗したとき、ページ全体が壊れる代わりにこの画面を出します（要件定義書 §4.2 E-02）。

**ブロックごとの説明**

- **`"use client";`**：エラーバウンダリは、React の仕組み上 Client Component でなければなりません。コメントにもそう書いてあります。`error.tsx` はこのファイル自体がクライアント境界の入口なので、ここに `'use client'` を書きます（設計書 §7.3 の4。入口の6つのうちの1つ）。
- **`import { Button } from "@/components/ui/Button"`**：`Button` には `'use client'` が書いてありません。それでも、Client Component の入口（このファイル）から import されたので、ここではクライアント側の部品として動きます。「入口から import された部品は、書かなくてもクライアントになる」の実例です。
- **props は `{ error, retry }`**：
  - `error: unknown`：投げられた値です。Next.js のドキュメントにあるとおり、Client Component で投げられた値は `Error` とは限らないので、`unknown` にしています。この画面では **使いません**（引数でも受け取っていません）。コメントのとおり、内部の情報が入りうるので画面に出さないためです（要件定義書 §4.2「エラー表示に内部の情報を出さない」、設計書 §6.4）。本番では、Server Component で起きたエラーの `message` は Next.js が汎用の文に置き換えてくれますが、そもそも表示しない方が安全です。詳細はサーバーのログで見ます。
  - `retry: () => void`：「もう一度試す」で呼ぶ関数です。呼ぶと、エラーになった部分の **データを取り直して描き直し** ます。成功すれば、エラー画面が本来の画面に置き換わります。
- **`retry` と `reset` の違い**：設計書 §7.1 の表には「`reset()` を『もう一度試す』に」とあります。Next.js 16.5 では、`retry` が 16.3 で正式な機能になり、ドキュメントでも「ほとんどの場合は `retry()` を使う」とされています。`reset()` はエラーの状態を消して描き直すだけで、データを取り直しません。通信の失敗から立ち直るにはデータの取り直しが必要なので、`retry` を使います。
- `role="alert"`：エラー画面が出たことを、スクリーンリーダーにすぐ伝えます。
- 見出し・文言・「もう一度試す」・「トップへ戻る」：要件定義書 §4.2 E-02「メッセージ、『もう一度試す』、トップへのリンク」のとおりです。文言は設計書 §6.6 の `NETWORK` の文言に合わせています。

**つまずきやすい点**

- **何が起きるか**：`'use client'` を書き忘れると、ビルドで「`error.tsx` は Client Component でなければならない」という意味のエラーになります。**なぜか**：エラーバウンダリはブラウザでも動く必要があるからです。**どうするか**：1行目に `"use client";` を書きます。
- **何が起きるか**：古い記事のとおり `{ error, reset }` を受け取って `reset()` を呼ぶと、「もう一度試す」を押しても同じエラー画面のままになることがあります。**なぜか**：`reset()` はデータを取り直さないので、サーバーで起きた失敗はそのまま残るからです。**どうするか**：Next.js 16.5 では `retry` を使います。
- `app/error.tsx` は、同じ階層の `layout.tsx`（ルートレイアウト）の例外は受け止めません。ヘッダーとフッターはエラーの外側にあるので、エラー画面でもナビは使えます。ルートレイアウトの失敗への備えは Step 7 で扱います（設計書からの変更点 #15）。
- Client Component では `export const metadata` を書けないので、この画面のタブのタイトルは Step 8 で React 19 の `<title>` を使って付けます。

### 9.4 設計書からの変更点（#8）：404 の画面でも HTTP ステータスは 200 になる

存在しない商品（`/products/no-such-item`）や不正なカテゴリ（`/products?category=shoes`）では、404 の画面が出ます。ただし、**ブラウザが受け取る HTTP ステータスは 404 ではなく 200** になり、代わりに HTML に `<meta name="robots" content="noindex">` が入ります。設計書では「404」とだけ書いていたので、この点を変更点として説明します。

- **なぜ 200 になるか**：`products/loading.tsx` と `products/[handle]/loading.tsx` があると、Next.js はページの取得を待つ前に、スケルトンを含む HTML の送信（ストリーミング）を始めます。HTTP のステータスはレスポンスの最初（ヘッダー）で送るので、送信を始めた時点で 200 に決まり、あとから `notFound()` が呼ばれても変えられません。これは Next.js の仕様で、公式ドキュメント（`loading` と `not-found` のページ）に書かれています。
- **検索エンジンへの影響**：Next.js は、`notFound()` の画面に自動で `noindex`（このページを検索結果に載せないでください、という指示）を入れます。そのため、存在しない URL が検索結果に載ることはありません。
- **`generateMetadata` でも `notFound()` を呼ぶ理由**：本体だけで呼ぶと、画面は 404 なのにタブのタイトルが「商品一覧」や商品名のまま残ることがあります。メタデータの段階でも 404 扱いにして、タイトルも「ページが見つかりません」にそろえています。
- **代わりの案と、選ばなかった理由**：`loading.tsx` を消せば 404 のステータスを返せますが、一覧・詳細を開いたときのスケルトン（要件定義書 §4.2「ローディング」）が出なくなります。利用者にとっての待ち時間の分かりやすさを優先し、ステータスは 200＋noindex にしました。一方、どのページにも当てはまらない URL（`/abc` など）は、送信が始まる前に 404 と分かるので、ステータスも 404 になります。

## 10. 動作確認

### 10.1 4つのコマンド

まず、型のエラーが無いかを確かめます。`next typegen` がページの型（`params` や `searchParams` の形など）を作ってから、`tsc` が全体を検査します。

```powershell
npm run typecheck
```

**期待する結果**：エラーの行が出ずに終わります。`Property 'category' does not exist on type 'Promise<…>'` のようなエラーが出たら、`searchParams` や `params` を `await` し忘れていないかを見ます。`Argument of type 'string' is not assignable to parameter of type 'SafeHtml'` が出たら、`ProductDescription` に無害化していない文字列を渡していないかを見ます。

次に、ESLint で書き方の問題が無いかを確かめます。

```powershell
npm run lint
```

**期待する結果**：エラーや警告の行が出ずに終わります。`<img>` を直接使っているという警告が出たら、`next/image` の `Image` に直します。

次に、単体テストを実行します。このステップではテストを追加していないので、数は Step 3 と同じです。画面の部品は、domain の型を受け取って描くだけになるように作ったので、ルールの計算は Step 2・3 のテストで守られています。画面そのものは、要件定義書 §6.5 のとおり手動のチェック（10.2）で確かめます。

```powershell
npm run test
```

**期待する結果**：最後に `Test Files  10 passed (10)` と `Tests  67 passed (67)` が出ます。数が違う場合は、Step 3 までのファイルを書き換えてしまっていないかを `git status` で確かめます。

最後に、本番用のビルドを作ります。`.env.local` が無くても通ります（Step 1 で作った遅延検証のため）。

```powershell
npm run build
```

**期待する結果**：`Compiled successfully` のあと、ルートの一覧の表が出ます。`/`・`/products`・`/products/[handle]` の行の先頭が `ƒ`（Dynamic：リクエストのたびにサーバーで描く）、`/_not-found` の行の先頭が `○`（Static：ビルド時に前もって作る）になっていれば成功です。

- `/` が `○` になっていたら、`page.tsx` の `await connection()` が抜けています。そのままだとビルドのたびに Shopify を呼ぶことになります（6.1）。
- `Invalid src prop` のような画像のエラーが出たら、`next.config.ts` の `images.remotePatterns` を見直します。
- フォントの取得に失敗したというエラーが出たら、ネットにつながっているかを確かめます（4.4）。

### 10.2 ブラウザで確かめる

開発用のサーバーを起動します。`.env.local` には Step 1 で入れた実ストアの値が入っている前提です。

```powershell
npm run dev
```

`Local: http://localhost:3000` と出たら、ブラウザで開きます。止めるときは、このターミナルで `Ctrl + C` を押します。

**トップ（http://localhost:3000/）**

1. ヘッダーに「MONO & CO.」と「すべての商品／トップス／ボトムス／雑貨」、下にフッターが出る。
2. 灰色の箱のヒーロー（「MONO & CO.」と「商品を見る」）と、「カテゴリから探す」の3つの箱が出る。
3. 「おすすめ商品」に商品が4件出る。読み込みが遅いときは、一瞬スケルトンが出てから入れ替わる。
4. タブのタイトルが「MONO & CO.」になっている。

**一覧（http://localhost:3000/products）**

1. 見出しが「商品一覧」、タブのタイトルが「商品一覧 | MONO & CO.」。
2. 「すべて」が黒く塗られている。DevTools（F12）の Elements タブで、そのリンクに `aria-current="page"` が付いていることを確かめる。
3. 「トップス」を押すと、URL が `/products?category=tops` になり、見出しが「トップス」に、黒い塗りが「トップス」に移る。ブラウザの「戻る」で「すべて」の表示に戻る。
4. SOLD OUT のバッジを確かめる。要件定義書 §7.3 の準備では「Tシャツの M×ホワイト」の1つだけを在庫 0 にしたので、そのままでは全バリエーションが在庫切れの商品がありません（Tシャツはほかの組み合わせが売れるので SOLD OUT になりません）。Shopify の管理画面で、どれか1商品（例：ステンレス ボトル）の **全バリエーションの在庫を一時的に 0** にします。一覧の取得には 5 分のキャッシュがあるので（設計書 §6.1）、反映まで最大 5 分ほど待ってから一覧を再読み込みすると、そのカードに「SOLD OUT」が出ます。そのカードも押せて、詳細へ移れ、詳細の価格の横にも「SOLD OUT」が出ます。確かめたら、在庫を元の数に戻します（Step 5 で「1つの組み合わせだけ在庫切れ」の状態を使うため）。
5. 商品が1つも入っていないコレクションがあれば、そのカテゴリで「このカテゴリの商品はありません」と「すべての商品を見る」が出る（無ければ、この確認は飛ばしてよい）。

**詳細（一覧のカードを押す）**

1. カードを押した瞬間に、詳細の形のスケルトンが出て、商品の画面に入れ替わる。
2. 大きな画像の下にサムネイルが並ぶ（画像が2枚以上の商品）。サムネイルを押すとメイン画像が切り替わり、押したサムネイルに黒い枠が付く。
3. 商品名・「¥3,800（税込）」のような価格・「商品説明」の見出しと説明文が出る。在庫切れの商品は価格の横に「SOLD OUT」が出る。
4. タブのタイトルが「商品名 | MONO & CO.」になっている。

**404**

1. http://localhost:3000/products/no-such-item を開くと、「404」「ページが見つかりません」と2つのリンクが出る。タブのタイトルは「ページが見つかりません | MONO & CO.」。
2. http://localhost:3000/products?category=shoes でも同じ 404 の画面が出る。
3. DevTools の Network タブで、このページの Status が 200 になっていること、Elements タブで `<meta name="robots" content="noindex">` があることを確かめる（9.4 の変更点）。
4. http://localhost:3000/abc のような、どのページにも当てはまらない URL でも 404 の画面が出る。

**375px の幅で横スクロールが出ない**

1. DevTools を開き、左上のデバイスのアイコン（Toggle device toolbar、`Ctrl + Shift + M`）を押す。
2. 上の幅の欄を 375 にする（または「iPhone SE」などを選ぶ）。
3. トップ・一覧・詳細・404 のそれぞれで、ページを左右に動かそうとしても横にスクロールしないこと、一覧が2列、詳細が1列（画像の下に情報）になっていることを確かめる。ヘッダーでは、ロゴの下の行にナビが並ぶ。

**キーボードで操作できる**

1. トップでアドレスバーをクリックしてから Tab を1回押すと、左上に「本文へスキップ」が出る。Enter で本文へ移る。
2. そのまま Tab を押していくと、リンクやボタンに青いフォーカスリングが付いて移っていく。
3. 詳細ページで Tab でサムネイルに移り、Enter か Space でメイン画像が切り替わる。

**エラー画面（`.env.local` を一時的に無効にする）**

Shopify に接続できない状態を作って、エラー画面を確かめます。`.env.local` の名前を一時的に変えると、環境変数が読まれなくなり、取得の所で環境変数の検証が失敗します。新しい名前は `.env.off.local` にします。`.gitignore` の `.env*.local` に当てはまるので、誤って Git に入りません（`.env.local.bak` のような名前にすると `.gitignore` に当てはまらず、トークンをコミットしてしまう危険があります）。また、Next.js はこの名前のファイルを読み込みません。

まず、`npm run dev` を動かしているターミナルで `Ctrl + C` を押して止めます。それから名前を変えます。

```powershell
Rename-Item .env.local .env.off.local
```

何も表示されなければ成功です。エディタのファイル一覧で名前が変わったことを確かめます。

開発サーバーを起動し直します。環境変数は起動時に読み込まれるためです。

```powershell
npm run dev
```

1. http://localhost:3000/products を開くと、「ページを表示できませんでした」と「もう一度試す」「トップへ戻る」が出る。ヘッダーとフッターは残っている。ターミナルには、どの環境変数が足りないかのメッセージ（キー名だけで、値は出ない）が出る。開発中は、Next.js がエラーの詳細を画面の上に重ねて表示したり、画面の隅にエラーの件数を出したりすることがあります。これは開発中だけの表示なので、閉じて下のエラー画面を見ます。
2. 画面に、エラーの内容（環境変数の名前や英語のエラーメッセージ）が出ていないことを確かめる。
3. http://localhost:3000/ を開くと、ヒーローとカテゴリは表示され、おすすめの所だけ「おすすめ商品を表示できませんでした。エラーが発生しました。時間をおいて再度お試しください。」が出る。トップのおすすめは部分的な失敗を許す設計だからです（5.4）。

確認が終わったら、必ず元に戻します。まず `Ctrl + C` で開発サーバーを止めてから、名前を戻します。

```powershell
Rename-Item .env.off.local .env.local
```

何も表示されなければ成功です。もう一度 `npm run dev` で起動し、一覧が表示されることを確かめてから `Ctrl + C` で止めます。戻さないままだと、次のステップのブラウザ確認がすべてエラー画面になります。

**要件定義書 §4.3 との対応**

- 「トップ → 一覧 → 詳細 → … まで **モバイル幅 375px** で迷わず通せる」のうち、トップ → 一覧 → 詳細の部分が、ここで確認できます（カート以降は Step 7）。
- 「存在しない商品 URL で 404 が出る。API を止めたときにエラー画面が出る」は、このステップで両方とも確認できます。
- 「キーボードだけで『商品選択 → カート追加 → …』まで到達できる」のうち、フォーカスリングとスキップリンク、サムネイルの操作がここで確認できます（選択とカートは Step 5・7）。
- 「TypeScript のエラー 0、lint・テスト・ビルドが CI で通る」は、10.1 と PR の CI で確認できます。

## 11. コミットとプルリクエスト

変更を3つのコミットに分けます。「部品の土台 → 部品 → ページ」の順にすると、レビューする人が依存される側から順に読めます。

まず、変更したファイルを確かめます。

```powershell
git status
```

`modified:` に `next.config.ts`・`src/app/globals.css`・`src/app/layout.tsx`・`src/app/page.tsx`、`Untracked files:` に `src/app/error.tsx`・`src/app/not-found.tsx`・`src/app/page.module.css`・`src/app/products/`・`src/app/status-page.module.css`・`src/components/` が出ていれば正しい状態です。`.env.local` や `.env.off.local` が出ていないことも確かめます（出ていたら `.gitignore` を見直します）。

### 11.1 コミット①：デザイントークンと共通部品

画像の許可・全体の CSS・`ui/` の5部品をまとめます。まず `next.config.ts` を加えます。

```powershell
git add next.config.ts
```

全体の CSS を加えます。

```powershell
git add src/app/globals.css
```

`ui/` のフォルダをまとめて加えます。

```powershell
git add src/components/ui
```

コミットします。

```powershell
git commit -m "feat: デザイントークンと共通部品を追加"
```

`12 files changed` のような行が出れば成功です（`next.config.ts`・`globals.css`・`ui/` の10ファイル）。

### 11.2 コミット②：ヘッダー・フッター・商品の部品

`layout/` と `product/` の部品と、それを組み込んだ `layout.tsx` をまとめます。

```powershell
git add src/components/layout
```

```powershell
git add src/components/product
```

```powershell
git add src/app/layout.tsx
```

コミットします。

```powershell
git commit -m "feat: ヘッダー・フッターと商品の部品を追加"
```

`19 files changed` のような行が出れば成功です（`layout/` の6・`product/` の12・`layout.tsx`）。

### 11.3 コミット③：ページ（トップ・一覧・詳細・404・エラー）

残りのページをまとめます。トップの2ファイルを加えます。

```powershell
git add src/app/page.tsx src/app/page.module.css
```

一覧と詳細は、`[handle]` の角かっこを避けるため、`products` のフォルダ単位で加えます。

```powershell
git add src/app/products
```

404 とエラーの3ファイルを加えます。

```powershell
git add src/app/not-found.tsx src/app/error.tsx src/app/status-page.module.css
```

コミットします。

```powershell
git commit -m "feat: トップ・一覧・詳細・404・エラーの画面を追加"
```

`13 files changed` のような行が出れば成功です（トップの2・`products/` の8・404 とエラーの3）。最後にもう一度 `git status` を実行し、`nothing to commit, working tree clean` と出ることを確かめます。

### 11.4 push と PR

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-04-catalog-ui
```

`Branch 'feat/step-04-catalog-ui' set up to track remote branch` のような行が出れば成功です。

GitHub のリポジトリのページを開くと、黄色い帯に「Compare & pull request」が出るので押します。base が `main`、compare が `feat/step-04-catalog-ui` であることを確かめ、タイトルと本文を入れます。

PR のタイトル：

```
feat: トップ・商品一覧・商品詳細の画面と 404・エラー画面を追加
```

PR の本文：

```markdown
## 変更内容

- デザイントークン（色・余白・文字サイズ・角丸・タップ 44px）とリセットを `globals.css` に追加
- `next.config.ts` の `images.remotePatterns` に `cdn.shopify.com` だけを許可
- `layout.tsx` に `next/font`（Inter）、タイトルのテンプレート、スキップリンク、Header / Footer を追加
- `components/ui`（Button / Price / Badge / Skeleton / VisuallyHidden）、`components/layout`（Header / SiteNav / Footer）、`components/product`（ProductCard / ProductGrid / CategoryFilter / RecommendedProducts / ProductDescription / ProductGallery）を追加
- S-01 トップ（`<Suspense>`＋`connection()`＋`FetchState`）、S-02 一覧（`?category=` の検証・SOLD OUT・0件）、S-03 詳細（ギャラリー・価格・説明・`generateMetadata`）、`loading.tsx` ×2、`not-found.tsx`、`error.tsx`（`retry`）を追加

## 確認したこと

- `npm run typecheck` / `npm run lint` がエラーなし
- `npm run test`：Test Files 10 passed (10)、Tests 67 passed (67)
- `npm run build`：`/`・`/products`・`/products/[handle]` が ƒ、`/_not-found` が ○
- トップ・一覧（カテゴリ絞り込み・`aria-current`・SOLD OUT）・詳細（サムネ切替）を表示
- 存在しない handle と `?category=shoes` で 404 の画面（HTTP 200＋noindex）
- 375px で横スクロールなし、Tab でフォーカスリングとスキップリンク
- `.env.local` を外すと一覧はエラー画面、トップはおすすめだけが失敗表示

## 対応する設計書の節

- §2.1（R1・R2：components は domain の型だけを受け、server を import しない）
- §3（ディレクトリ構成・`'use client'` は入口だけ）
- §6.1（ビルド時に Shopify を呼ばない）、§6.4・§6.5（`dangerouslySetInnerHTML` は ProductDescription だけ）
- §7.1〜§7.3（画面の構成・コンポーネントの props 境界）、§8.3 Step 4

## レビューで見てほしい点

- 設計書からの変更点 #7：`RecommendedProducts` の props を `{ state: FetchState<…> }` にし、取得は `app/page.tsx` で行う（R1 との矛盾の解消）
- 設計書からの変更点 #8：`loading.tsx` があるため 404 の画面は HTTP 200＋noindex になる。`generateMetadata` でも `notFound()` を呼んでいる
- `'use client'` が `ProductGallery` と `error.tsx` の2つだけになっているか
- `globals.css` の `body:has(dialog[open])` と `Header.module.css` の `.actions` は Step 7 のために先に入れている
```

「Create pull request」を押します。PR の画面の下で CI（lint → 型チェック → テスト → ビルド）が動き始めます。すべてに緑のチェックが付くまで待ちます。赤くなったら、「Details」からどの段階で失敗したかを見て、手元で同じコマンドを実行して直し、もう一度コミットと push をします。

緑になったら、「Merge pull request」の横の矢印で **「Create a merge commit」** を選んでマージします。

### 11.5 main に戻る

手元を main に切り替えます。

```powershell
git switch main
```

`Switched to branch 'main'` と出れば成功です。

GitHub でマージした内容を取り込みます。

```powershell
git pull
```

`Fast-forward` とこのステップのファイル名が並べば成功です。次の Step 5 のブランチは、この main から作ります。

## このステップのまとめ

- **Server Component が既定** で、`'use client'` はクライアント境界の入口（`ProductGallery` と `error.tsx`）にだけ書いた。`Button` のように書かない部品は、置かれた側の性質になる。
- **データを取るのはページ、部品は描くだけ**。部品の props は domain の型だけ（R1・R2）。そのために `RecommendedProducts` は `FetchState` を受け取る形にした（変更点 #7）。
- `searchParams` と `params` は **Promise なので `await`** する。URL から来た値は型を信じず、`isCategorySlug` で実行時に確かめる。
- 見つからないときは **`notFound()`**。`generateMetadata` でも呼んで、タイトルと画面をそろえる。`loading.tsx` があるので、ステータスは 200＋noindex になる（変更点 #8）。
- 待つ部分だけを **`<Suspense>`** で包み、ほかは先に表示する。トップは **`connection()`** で、ビルド時に Shopify を呼ばない。
- 画像は **`next/image` の `fill`＋`sizes`** と縦横比の枠で CLS を防ぎ、最初に見える画像だけ **`preload`**（`priority` は非推奨）。外部画像は `remotePatterns` で `cdn.shopify.com` だけを許可した。
- **デザイントークン** と `next/font` で見た目の土台を作り、タップ 44px・フォーカスリング・375px で横スクロールなし・`aria-current`／`aria-pressed` で、色だけに頼らない画面にした。
- `dangerouslySetInnerHTML` は **`ProductDescription` の1か所だけ** で、`SafeHtml` しか受け取らない。
- エラー画面は `{ error, retry }` を受け取り、`error` は画面に出さず、`retry` でデータを取り直す。

次の Step 5 では、詳細ページにカラーとサイズの選択を加えます。「どの組み合わせが在庫切れか」「カートに追加できるか」のルールを domain の純粋関数として作り、テストしてから、画面の部品につなぎます。
