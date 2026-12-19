# Shopify ヘッドレスEC 設計書（たたき台）

| 項目 | 内容 |
| --- | --- |
| プロジェクト仮称 | **MONO & CO.** ヘッドレスストア（架空ブランド） |
| 文書の版 | 0.1（たたき台） |
| 作成日 | 2026-12-19 |
| 前提技術 | Shopify Storefront API（`2026-10`）＋ Next.js（App Router）＋ TypeScript |
| この文書の役割 | **「どう作るか」**（型・境界・データの流れ・ディレクトリ構成・実装順）を決める |
| 前の文書 | `01-requirements.md` —「何を作るか・なぜ作るか・何をやらないか」 |
| 次の工程（予定） | 参考実装＋手順書（`guide/README.md`＋`step01.md`〜）を **1ステップ＝1ブランチ＝1PR** で作る |
| 前提 | 有料プランは使わない。Shopify Partners（無料）の開発ストアで進める |

---

## 0. この文書の読み方

### 0.1 設計書って何をする文書？

- **要件定義書＝「何を、どこまで作るか」の約束。設計書＝「どう作るか」の約束。** 要件定義書が「やらないこと」を決める文書なら、設計書は「**どこで何をして、どこから先は知らせないか**（境界）」を決める文書。
- 大野さんが実務でやっている「API のレスポンスをそのまま画面に渡さず、画面用の型に直してから渡す」「トークンや ID をブラウザに触らせない」——あの判断を、実装より先に言葉と型で固定しておくのがこの文書の仕事。
- 設計書は **Claude Code への仕様書**にもなる。次の工程で作る手順書（参考実装＋`step01.md`〜）は、この文書の §1〜§8 を各ステップに割り付けたものになる。AI が迷ったらこの文書に戻る。

### 0.2 印の意味

| 印 | 意味 |
| --- | --- |
| （印なし） | 要件定義書と会話で合意済みの前提、またはこの設計で確定させる方針 |
| **【仮】** | モグが置いた仮置き。大野さんが見て変えてよい |
| **【要確認】** | 実装前に大野さんに決めてほしいこと（`§9` に一覧） |

### 0.3 この設計書の3本柱

1. **型と変換層の境界** — Shopify の生のレスポンス（`edges`／`node`／`gid://`／金額は文字列）を、UI にそのまま渡さない。`services/shopify`（通信＋実行時検証）→ `mappers`（ドメイン型へ変換）→ `components`（ドメイン型だけを props に受けて描画）。
2. **セキュリティ境界** — カートID の `?key=...` はパスワード同等。**HttpOnly Cookie に置き、サーバー側だけで読んで操作する**。ブラウザの JavaScript にも、HTML にも、Server Action の返り値にも出さない。API トークンもサーバー専用の環境変数に置き、ブラウザには渡さない。
3. **「なぜそうしたか」を自分の言葉で** — 各節の最後に **「なぜ？（自分の言葉で説明する用）」** を置く。面接・note・PR の説明にそのまま使えるように、専門用語はできるだけ言い換えている。不採用案との比較は §1 の表と各節に添える。

### 0.4 要件定義書からの具体化・変更点（先に読むところ）

設計に進める中で、要件定義書（たたき台 0.1）の記述を少し具体化・変更した箇所が4つある。**大野さんに確認したいのは ① と ②**（`§9` にも記載）。

| # | 項目 | 要件定義書（たたき台） | この設計 | 理由 |
| --- | --- | --- | --- | --- |
| ① | トークンの環境変数名 | `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN`（§7.5） | **`SHOPIFY_STOREFRONT_ACCESS_TOKEN`**（`NEXT_PUBLIC_` を付けない・サーバー専用） | ブラウザから直接 Storefront API を叩く場面が一つもない（全アクセスが Next.js サーバー経由）。Public token は公開前提でも、ブラウザに渡さない方が露出面が小さい。**【要確認】** |
| ② | 在庫なしの選択肢 | 「在庫切れは選べない」「在庫なしと分かる」（§4.1・§4.3） | **押せるが「在庫なし」を文字で表示し、追加ボタンは無効**。選ぶと「この組み合わせは在庫切れです」と出る | 選択肢を `disabled` にすると、選んだ組み合わせが在庫切れのときに出すはずの「この組み合わせは在庫切れです」（§4.2 S-03）に到達できない。**押せる・追加できない・文字で分かる**で両方を満たす。【要確認】 |
| ③ | チェックアウト URL の取得 | カートから `checkoutUrl` へ遷移（§4.2 S-05） | 「購入に進む」を押したときに Server Action で**最新のカートを取得し直して** `checkoutUrl` を検証して返す | 鮮度の確保・二重送信の防止・`Throttled` の案内を1か所に集約できる |
| ④ | カート操作の経路 | `app/api` または Server Actions | **Server Actions のみ。`app/api`（Route Handler）は作らない** | 公開エンドポイントを増やさない。型の共有が楽。同一オリジンの呼び出しに限られる（§2.4） |

---

## 1. 技術選定と不採用案（比較表）

### 1.1 選定一覧

| 領域 | 採用 | バージョンの目安 | 採用理由（ひとこと） |
| --- | --- | --- | --- |
| フレームワーク | **Next.js（App Router）＋ React ＋ TypeScript（strict）** | Next.js 16 系 / React 19 系 / TypeScript 5 系【仮：Step 1 で最新安定を確認して固定】 | 商品はサーバー（RSC）、カート操作だけクライアント（Server Actions）。`next/image`・metadata・キャッシュを標準で使える |
| スタイリング | **CSS Modules ＋ `globals.css` のデザイントークン（CSS Custom Properties）** | 追加依存なし | チャートサイト（React＋TS＋CSS Modules）から地続き。JSX にクラス文字列が混ざらず、型と境界のコードが読みやすい |
| Storefront API 通信 | **`fetch` ＋ 手書き GraphQL ドキュメント ＋ Zod で実行時検証 ＋ Mapper** | `zod` のみ追加 | ヘッダ・タイムアウト・キャッシュ・エラー分類を自分で握れる。境界が手に取るように見える |
| 状態管理 | **RSC ＋ Server Actions ＋ React Context（カートのクライアント状態）＋ URL の `searchParams`（カテゴリ）** | 追加ライブラリなし | 真実の源はサーバー（Shopify）。クライアントに持つ状態を最小にする |
| テスト | **Vitest ＋ Testing Library（＋ jsdom・jest-dom・user-event）** | チャートサイトと同じ構成 | 変換層・純粋関数・主要コンポーネントを速く単体テスト。E2E は MVP では手動チェックリスト |
| Lint / Format | **ESLint（flat config：`eslint-config-next` ＋ typescript-eslint）＋ Prettier（`eslint-config-prettier`）** | 最新安定 | Next.js 公式構成に沿う。チャートサイトと同じ流れ |
| CI | **GitHub Actions**（`npm ci` → lint → typecheck → test → build） | — | PR ごとに品質をゲート。チャートサイトと同じ |
| デプロイ | **Vercel Hobby（無料）** | — | Next.js と相性がよく Preview URL が無料。商用不可の範囲で学習用途 |
| パッケージマネージャ | **npm** | Node 22 系【仮】 | チャートサイトと同じ。ツールを増やさない |
| 画像最適化 | **`next/image`**（`cdn.shopify.com` を `remotePatterns` に許可） | — | Shopify CDN の画像をそのまま最適化。CLS 対策 |
| 商品説明 HTML の無害化 | **`sanitize-html`**（許可タグのホワイトリスト） | 最新安定 | `dangerouslySetInnerHTML` を使う唯一の箇所の安全を型と関数で担保（§6.5） |

### 1.2 不採用案との比較（なぜそれを選ばなかったか）

| 領域 | 不採用案 | 不採用の理由 |
| --- | --- | --- |
| FW | **Vite SPA（チャートサイトと同じ構成）** | 使い慣れているが、SEO/OGP・画像最適化・RSC・Server Actions がない。EC のポートフォリオとして「商品ページが検索に載る」「カート ID を HttpOnly Cookie に置く」がやりにくい。チャートサイトとの差分（ルーティング・サーバー境界）を学ぶのが今回の狙い |
| FW | **Hydrogen（Shopify 公式）** | Shopify 専用のフレームワーク・規約が多く、「型とセキュリティの境界を自分で引く」学習テーマの部分を代行してしまう。Info 量も Next.js の方が多い |
| FW | **Remix / React Router v7（framework mode）** | 良い選択肢だが、学習の継続性（チャートサイト→Next.js）と情報量で Next.js を優先 |
| FW | **Astro** | 静的な商品ページは得意だが、カート中心の動的な UI には向きにくい |
| CSS | **Tailwind CSS** | チーム開発では有力だが、今回は「学ぶ概念を増やさない」を優先。クラス文字列が JSX を埋めて、PR で型と境界のコードが読みにくくなる |
| CSS | **styled-components / Emotion** | RSC との相性問題があり、ランタイムも増える |
| CSS | **vanilla-extract** | 型安全だがビルド設定の学習に逸れる。CSS Modules で十分 |
| CSS | **MUI / shadcn/ui** | 依存と見た目の制約が大きい。デザインは白黒グレー＋1アクセントのミニマルで自作する |
| API | **`@shopify/storefront-api-client`（公式の軽量 SDK）** | 悪くない（実務では有力）。ただしヘッダ・エラー・キャッシュの制御が SDK の中に隠れ、今回いちばん学びたい境界が見えにくい |
| API | **GraphQL Code Generator ＋ Apollo / urql** | スキーマから型を自動生成するのは実務的。ただし「型がなぜ必要か」「変換層で何を直しているか」が自動化で見えにくい。**チームでやるなら最初に導入する**と面接で言える |
| API | **Shopify Buy SDK（`shopify-buy`）** | 旧来の Buy SDK。Storefront API の Cart API を直接使う方が学びが多く、依存も増やさない |
| API | **Shopify Admin API** | 全商品・注文・顧客を触れる最強の鍵。フロントの仕事には不要（要件定義書 §3.2・§6.4） |
| 検証 | **手書きの型ガード／検証なし** | TypeScript の型は実行時には消える。外部から来る JSON は「形が違うかもしれない」ので、実行時の検証は必須。Zod はスキーマから型も推論でき、失敗メッセージも具体的 |
| 検証 | **valibot / io-ts** | valibot は軽量で良いが情報量・事例が Zod より少ない。io-ts は学習コストが高い |
| 状態 | **Zustand / Redux** | カートの真実は Shopify にある。クライアントは「表示用のコピー」を持つだけなのでグローバルストアは過剰 |
| 状態 | **TanStack Query** | クライアントキャッシュと Next のサーバーキャッシュで二重管理になる。カートは `no-store` で毎回サーバーから |
| 状態 | **localStorage にカートID を保存** | JavaScript から読める＝XSS で `?key=` ごと盗める。要件の HttpOnly 方針に反する |
| テスト | **Jest** | ESM / TypeScript の設定が重い。Vitest はチャートサイトで済んでいる |
| テスト | **Playwright（E2E）** | MVP では手動チェックリスト（要件 §4.3）で足りる。Phase 2 で検討 |
| Lint | **Biome** | 速いが Next.js 公式設定との組み合わせを自分で調べる必要がある。標準構成を優先 |
| デプロイ | **ローカルのみ / Cloudflare Workers / 自前サーバー** | ポートフォリオとして URL があった方がよい。Vercel は Next.js の Preview と環境変数管理が無料で済む |

> **なぜ？（自分の言葉で説明する用）**
> 「技術選定の基準は、『学びたいテーマ（Storefront API の型安全な取得と、カートID を秘密として扱う境界）に直接つながるか』と『チャートサイトで覚えたことの延長で理解できるか』の2つです。だからスタイリングはチャートサイトと同じ CSS Modules、テストも同じ Vitest にしました。あえて SDK や自動型生成を使わず `fetch` と Zod で書いたのは、型と検証の境界を自分の手で引きたかったからです。実務のチームなら、型の自動生成や公式 SDK を入れる方が強い、という判断は面接でも話せます。」

---

## 2. アーキテクチャと責務分離（データの流れ）

### 2.1 全体の層と依存の向き

```
┌─────────────────────────────────────────────────────────────────────────┐
│ app/  （ページ＝RSC、および app/actions/*.ts = Server Actions）           │
│  - 画面の入口。params / searchParams を読む。notFound() を投げる          │
└───────────┬───────────────────────────────────────────────▲─────────────┘
            │ 呼ぶ                                          │ domain 型だけを props に渡す
            ▼                                               │
┌───────────────────────────────┐              ┌──────────────────────────┴──────────┐
│ server/ （ユースケース・Cookie） │              │ components/ （描画だけ）               │
│  catalog.ts … 商品取得           │              │  - Server Component: 一覧・カード等     │
│  cart.ts    … カート操作          │              │  - Client Component: カートUI・選択     │
│  cart-cookie.ts … cartId の読み書き│              │  - domain 型だけを知る                  │
│  app-error.ts … エラー→画面文言    │              └──────────────────────────▲──────────┘
└───────┬──────────────────▲─────┘                                         │
        │ 呼ぶ              │ domain 型                                    │ domain 型
        ▼                  │                                             │
┌───────────────────┐  ┌───┴───────────────┐                    ┌────────┴────────┐
│ services/shopify/ │  │ mappers/          │───────────────────▶│ domain/          │
│  env.ts           │─▶│  Raw → Domain     │  （型と純粋関数）    │ 型・金額・選択ルール │
│  client.ts        │  │  Zod 済みの Raw を受ける                   │ 依存はゼロ          │
│  schemas.ts (Zod) │  └───────────────────┘                    └──────────────────┘
│  documents/*.ts   │
└───────┬───────────┘
        │ HTTPS（X-Shopify-Storefront-Access-Token ヘッダ）
        ▼
   Shopify Storefront API（2026-10）
```

**依存のルール（上から下への一方通行）**

| ルール | 内容 | 破ったときに起きること |
| --- | --- | --- |
| R1 | `components` は `services/shopify`・`mappers`・`server` を import しない（カート操作の Server Action `app/actions/cart` の呼び出しだけ例外） | Shopify の生の形やトークンが UI に漏れる |
| R2 | `components` の props は **`domain/` の型だけ**（Raw 型・`gid://`・`edges/node` を受け取らない） | API 変更の影響が全画面に波及する |
| R3 | `domain/` は何も import しない純粋な TypeScript（React も Next もなし） | 単体テストが遅くなり、ルールが UI に散らばる |
| R4 | `mappers` は `services/shopify/schemas.ts` の型と `domain/` だけに依存する純粋関数。fetch も環境変数も持たない | テストにネットワークが必要になる |
| R5 | `services/shopify` は GraphQL ドキュメント・環境変数・fetch を知っている唯一の場所。`server-only` を import する | トークンがクライアントバンドルに入りうる |
| R6 | `server/` は `services/shopify` と `mappers` を組み合わせるユースケース。`server-only` を import する | カート ID の Cookie をクライアントから触れてしまう |

> 補足：R1〜R6 は PR レビューで見る。余力があれば ESLint の `no-restricted-imports` で機械的にチェックしてもよい。

### 2.2 各層の責務と「知ってよいこと・いけないこと」

| 層 | 主なファイル | 知ってよいこと | 知ってはいけないこと | テスト |
| --- | --- | --- | --- | --- |
| `domain/` | `money.ts` `product.ts` `selection.ts` `cart.ts` `result.ts` ほか | アプリの言葉（Product, Money, Cart, 選択ルール） | Shopify、fetch、React、環境変数 | Vitest（node）で純粋関数を網羅 |
| `services/shopify/` | `env.ts` `client.ts` `schemas.ts` `documents/` | エンドポイント、ヘッダ、GraphQL、Zod スキーマ、API のエラーコード | 画面の文言、React、Cookie | Zod スキーマと client のエラー分類をモックで |
| `mappers/` | `product.ts` `cart.ts` `money.ts` `image.ts` `sanitize.ts` | Raw 型（Zod 推論）とドメイン型 | fetch、環境変数、React | **fixture JSON → ドメイン型**の単体テスト |
| `server/` | `catalog.ts` `cart.ts` `cart-cookie.ts` `app-error.ts` | Cookie、ユースケース、Shopify 呼び出しの順序、キャッシュ指定 | JSX、画面の見た目 | 純粋な変換部分を単体テスト＋手動で疎通 |
| `app/actions/` | `cart.ts`（`'use server'`） | 入力の検証（Zod）、`server/` の呼び出し、`ActionResult` に畳む | 生のエラー・トークン・カート ID | —（型と手動確認） |
| `app/`（ページ） | `page.tsx` `layout.tsx` ほか | `params`/`searchParams`、`notFound()`、`generateMetadata` | 直接の fetch | — |
| `components/` | `product/` `cart/` `layout/` `ui/` | ドメイン型の props、表示 | Shopify・トークン・カート ID | Testing Library（主要なものだけ） |

### 2.3 なぜ `mappers` 変換層を挟むのか（この設計の中心）

Shopify から返る JSON は「外から来る不確実なデータ」で、形も言葉もアプリ向きではない。

```tsx
// ❌ 変換層なし：Shopify の形がそのまま画面に漏れる
<p>{product.priceRange.minVariantPrice.amount} {product.priceRange.minVariantPrice.currencyCode}</p>
{product.variants.edges.find((e) => e.node.id === "gid://shopify/ProductVariant/123")?.node.availableForSale
  ? <button>カートに追加</button> : null}

// ✅ 変換層あり：画面はドメインの言葉だけを知る
<Price money={product.price} />
{variant.availableForSale ? <AddToCartButton variantId={variant.id} /> : null}
```

挟む理由は5つ。

1. **外部の不確実性を1か所に閉じ込める** — 金額は文字列 `"3800.0"`、画像や説明は `null` があり得る、項目名は API バージョンで変わる。Zod で形を確認し、Mapper で意味を確かめて（通貨は JPY か、円は整数か）からドメイン型を作る。**失敗したら黙って通さず `invalid-response` として止める**。
2. **UI の語彙が安定する** — `edges` / `node` / `gid://shopify/...` / `priceRange.minVariantPrice` がモデルから消える。画面のコードが「何を表示しているか」だけになる。
3. **ビジネスルールの置き場所になる** — 金額の整数化、`availableForSale` からの SOLD OUT 判定、全バリエーション在庫切れの導出、`descriptionHtml` の無害化（`SafeHtml` 型）、`checkoutUrl` の妥当性検証。
4. **テストが速く・安定する** — 実レスポンスから取った fixture JSON を入れて、ドメイン型が出るかをネットワークなしで検証できる。API の形が変わったら、最初に落ちるのがこのテストになる。
5. **変更の影響範囲が閉じる** — Shopify の API バージョン更新や SDK への差し替えがあっても、直すのは `services/` と `mappers/` の中だけ。画面は触らない。

> **なぜ？（自分の言葉で説明する用）**
> 「Shopify から来るデータは、金額が文字列だったり、在庫の項目名が変わったりする、外から来る不確実なものです。それをそのまま画面に渡すと、API が変わったときに画面のあちこちを直すことになる。だから間に変換層を挟んで、『検証して、アプリの言葉（円・在庫あり／なし・商品）に翻訳してから画面に渡す』ようにしました。画面は Shopify のことを何も知らなくていい。変換層は入力を JSON にして出力を見るだけの純粋な関数なので、テストも速いです。」

### 2.4 Server Actions を選び、`app/api` を作らない理由

| 選択肢 | 判定 | 理由 |
| --- | --- | --- |
| **Server Actions（採用）** | ◎ | `'use server'` の関数をクライアントから型付きで呼べる。Next.js が同一オリジン（Origin/Host 一致）を検査する。`cookies()` の書き込みができる。追加の公開 URL が増えない。`useTransition` と相性がよく処理中表示が簡単 |
| Route Handler（`app/api/cart/*`） | ✗ | 公開された HTTP エンドポイントが増える。入力検証・CSRF の Origin 確認・返り値の型共有を自分でやる必要がある。今回、外部のシステムから呼ばれる必要がない（Webhook も使わない） |
| GraphQL をブラウザから直接 | ✗ | Public token とカート ID がブラウザ JS に渡る。HttpOnly Cookie の設計に反する。キャッシュとエラー分類も分散する |

**Server Action の設計ルール**

- `'use server'` ファイルからエクスポートできるのは **async 関数だけ**（Next.js の制約）。型は `domain/result.ts` など別ファイルに置く。
- 例外を投げっぱなしにしない。**必ず `ActionResult<T>` に畳む**（本番では例外メッセージが隠されて汎用エラーになり、画面で何が起きたか分からなくなるため）。
- **クライアントから受け取る引数は最小限＋Zod で検証**する。
  - `addToCart({ variantId })` / `updateCartLineQuantity({ lineId, quantity })` / `removeCartLine({ lineId })` / `beginCheckout()`
  - **カート ID は引数で受け取らない**（必ず HttpOnly Cookie から読む）。だから、悪意ある呼び出しで他人のカートを指定することが原理的にできない。
  - `quantity` は `z.number().int().min(1).max(10)`。`lineId` は「いまのカートの行に存在するか」を確認してから Shopify に渡す。

### 2.5 データの流れ（3つの代表シーケンス）

**① 商品詳細（S-03）を表示する**

```
Browser ── GET /products/organic-cotton-tee ──▶ Next.js
  app/products/[handle]/page.tsx（RSC）
    └▶ server/catalog.ts: getProduct("organic-cotton-tee")
         └▶ services/shopify/client.ts: graphqlFetch(PRODUCT_BY_HANDLE, { handle })
              ├─ fetch（next: { revalidate: 60, tags: ["product:organic-cotton-tee"] }）
              ├─ Zod: rawProductSchema.parse(json.data.product)   ← 形を検証
              └─ mappers/product.ts: mapProduct(raw) → Product    ← ドメイン型へ
    └▶ null なら notFound()（404）
  ◀── HTML（RSC）＋ クライアント境界（ProductPurchasePanel）へ Product を props として渡す
```

**② カートに追加する（F-06・F-09）**

```
Browser（ProductPurchasePanel: Client）
  └─ addToCart({ variantId })  ← Server Action 呼び出し（同一オリジン POST）
       app/actions/cart.ts
         ├─ Zod で入力を検証
         └▶ server/cart.ts: addVariantToCart(variantId)
              ├─ server/cart-cookie.ts: readCartId()  ← HttpOnly Cookie から cartId
              ├─ 無ければ cartCreate(lines:[{merchandiseId: variantId, quantity:1}])
              │     → 成功したら saveCartId(newCart.id)（HttpOnly / Secure / SameSite=Lax / 30日）
              ├─ あれば cartLinesAdd(cartId, lines:[...])
              │     ・カート失効（cart が null）なら Cookie を消して cartCreate を1回だけやり直す
              ├─ Zod → mappers/cart.ts: mapCart(raw) → Cart ＋ warnings → notices
              └─ ActionResult<{ cart: Cart; notices: CartNotice[] }>
  ◀── 返り値（cartId は含まない）── Browser
         CartUiProvider.applyCart(cart, notices) → ヘッダーのバッジ更新・ドロワーを開く
```

**③ カートを読む（ヘッダーのバッジ・`/cart`）**

```
Browser ── GET /（または /cart）──▶ app/layout.tsx（RSC）
  └▶ server/cart.ts: getCart()（React cache() で同一リクエスト内は1回に集約）
       ├─ Cookie 無し → EMPTY_CART（Shopify を呼ばない）
       ├─ Cookie 有り → cart(id) を no-store で取得
       │      ├─ cart が null（失効）→ Cookie を削除して EMPTY_CART（エラーにしない）
       │      └─ mapCart(raw) → Cart
       └▶ CartUiProvider に initialCart として渡す（カート ID は含まない）
```

> **なぜ？（自分の言葉で説明する用）**
> 「カートの操作は Server Actions で書きました。理由は、カート ID をブラウザに渡さずにサーバー側だけで読み書きできるからです。ブラウザから渡せるのは『どの商品を（variantId）』『どの行を何個に（lineId, quantity）』だけで、カート ID は必ず HttpOnly Cookie から読みます。だから、誰かがリクエストを細工しても他人のカートは触れません。あと、Server Action は同じサイトからの呼び出ししか受け付けない検査を Next.js がしてくれるので、CSRF の対策も自分で作り込まずに済みます。」

---

## 3. ディレクトリ構成

### 3.1 ツリーと各フォルダの責務

```
shopify-headless-storefront/
├─ .github/
│  └─ workflows/ci.yml               # lint → typecheck → test → build
├─ public/
├─ src/
│  ├─ app/                           # ルーティング・ページ（RSC）・Server Actions
│  │  ├─ layout.tsx                  # getCart() → CartUiProvider / Header / Footer / CartDrawer
│  │  ├─ globals.css                 # リセット＋デザイントークン（色・余白・角丸・フォント）
│  │  ├─ page.tsx                    # S-01 トップ
│  │  ├─ not-found.tsx               # E-01 404
│  │  ├─ error.tsx                   # E-02 エラー（'use client'）
│  │  ├─ products/
│  │  │  ├─ page.tsx                 # S-02 一覧（?category=tops|bottoms|goods）
│  │  │  ├─ loading.tsx              # 一覧スケルトン
│  │  │  └─ [handle]/
│  │  │     ├─ page.tsx              # S-03 詳細（generateMetadata も）
│  │  │     └─ loading.tsx           # 詳細スケルトン
│  │  ├─ cart/
│  │  │  └─ page.tsx                 # S-04 /cart（CartView を描くだけの薄い RSC）
│  │  └─ actions/
│  │     └─ cart.ts                  # 'use server'：addToCart / updateCartLineQuantity / removeCartLine / beginCheckout
│  ├─ components/                    # 描画だけ。props は domain 型
│  │  ├─ layout/
│  │  │  ├─ Header.tsx               # ロゴ・ナビ・CartButton（Server）
│  │  │  ├─ SiteNav.tsx
│  │  │  ├─ CartButton.tsx           # 'use client' 件数バッジ＋ドロワーを開く
│  │  │  └─ Footer.tsx
│  │  ├─ product/
│  │  │  ├─ ProductCard.tsx          # ProductSummary を受ける（Server 互換）
│  │  │  ├─ ProductGrid.tsx
│  │  │  ├─ CategoryFilter.tsx       # <Link> だけ。aria-current で選択状態
│  │  │  ├─ ProductGallery.tsx       # 'use client' メイン画像＋サムネイル
│  │  │  ├─ ProductPurchasePanel.tsx # 'use client' 選択状態・追加・処理中（クライアント境界の入口）
│  │  │  ├─ VariantSelector.tsx      # 選択肢ボタン（ProductPurchasePanel の内側＝client）
│  │  │  ├─ AddToCartButton.tsx
│  │  │  ├─ AvailabilityMessage.tsx  # 「カラーとサイズを選んでください」等（aria-live）
│  │  │  ├─ ProductDescription.tsx   # dangerouslySetInnerHTML はここだけ。props は SafeHtml
│  │  │  └─ RecommendedProducts.tsx  # 非同期 RSC。FetchState を出し分け
│  │  ├─ cart/
│  │  │  ├─ CartUiProvider.tsx       # 'use client' cart 状態＋ドロワー開閉＋notices（境界の入口）
│  │  │  ├─ CartDrawer.tsx           # 'use client' ネイティブ <dialog> + showModal()
│  │  │  ├─ CartView.tsx             # 'use client' /cart ページ用
│  │  │  ├─ CartContents.tsx         # ドロワーと /cart で共通の表示
│  │  │  ├─ CartLineItem.tsx
│  │  │  ├─ QuantityStepper.tsx      # −／＋（canIncrement / canDecrement を使う）
│  │  │  ├─ RemoveLineButton.tsx
│  │  │  ├─ CheckoutButton.tsx       # beginCheckout → location.assign
│  │  │  ├─ CartNotice.tsx           # warnings の表示（aria-live）
│  │  │  └─ CartEmpty.tsx
│  │  └─ ui/
│  │     ├─ Button.tsx  Price.tsx  Badge.tsx  Skeleton.tsx  VisuallyHidden.tsx
│  │     └─ （各コンポーネントの近くに *.module.css を置く）
│  ├─ domain/                        # 純粋な型とルール。依存ゼロ
│  │  ├─ ids.ts                      # ブランド型 ProductId / VariantId / LineId / CartId / SafeHtml
│  │  ├─ money.ts                    # Money / CurrencyCode / formatMoney / sumMoney
│  │  ├─ product.ts                  # Product / ProductVariant / ProductOption / SelectedOption / ProductSummary / isSoldOut
│  │  ├─ category.ts                 # CATEGORY_SLUGS / isCategorySlug / CATEGORY_LABELS
│  │  ├─ selection.ts                # バリエーション選択の純粋関数（§7.4）
│  │  ├─ cart.ts                     # Cart / CartLine / buildCart / MAX_QUANTITY / canIncrement / canDecrement / CartNotice
│  │  ├─ checkout.ts                 # CheckoutUrl の型と検証
│  │  └─ result.ts                   # FetchState<T> / ActionResult<T> / AppError / SubmitState
│  ├─ services/
│  │  └─ shopify/
│  │     ├─ env.ts                   # getShopifyEnv()：遅延検証・server-only
│  │     ├─ client.ts                # graphqlFetch()：ヘッダ・タイムアウト・エラー分類
│  │     ├─ errors.ts                # ShopifyError（判別共用体）
│  │     ├─ schemas.ts               # Zod の Raw スキーマ（Product / Collection / Cart）
│  │     └─ documents/
│  │        ├─ fragments.ts          # ProductCardFields / VariantFields / CartFields
│  │        ├─ products.ts           # PRODUCTS / PRODUCT_BY_HANDLE
│  │        ├─ collections.ts        # COLLECTIONS / COLLECTION_PRODUCTS
│  │        └─ cart.ts               # CART / CART_CREATE / CART_LINES_ADD / CART_LINES_UPDATE / CART_LINES_REMOVE
│  ├─ mappers/                       # Raw（Zod 推論型）→ domain。純粋関数
│  │  ├─ money.ts  image.ts  product.ts  collection.ts  cart.ts
│  │  └─ sanitize.ts                 # descriptionHtml → SafeHtml（sanitize-html）
│  ├─ server/                        # ユースケース＋Cookie。server-only
│  │  ├─ catalog.ts                  # getProducts / getProductsByCategory / getProduct / getCollections / getRecommendedProducts
│  │  ├─ cart.ts                     # getCart / addVariantToCart / updateLineQuantity / removeLine / createCheckoutUrl
│  │  ├─ cart-cookie.ts              # readCartId / saveCartId / clearCartId
│  │  └─ app-error.ts                # 例外 → AppError（userMessage 決定・ログ伏せ）
│  └─ test/
│     ├─ setup.ts                    # jest-dom 等
│     └─ fixtures/shopify/           # 開発ストアの実レスポンスから作った fixture JSON
│        ├─ product-tshirt.json  products.json  collection-tops.json  cart.json
├─ .env.example                      # キー名だけ（値は空）
├─ .env.local                        # 実値。Git 管理外（.gitignore）
├─ eslint.config.mjs
├─ .prettierrc
├─ next.config.ts                    # images.remotePatterns に cdn.shopify.com
├─ tsconfig.json                     # strict: true、paths: "@/*" → src/*
├─ vitest.config.ts
├─ package.json
└─ README.md
```

### 3.2 各フォルダの責務（一言で）

| フォルダ | 一言で | 置いてはいけないもの |
| --- | --- | --- |
| `app/` | URL と画面の入口、Server Actions | ビジネスルール、Shopify の生の型 |
| `components/` | props を描くだけ | fetch、トークン、`gid://` の組み立て |
| `domain/` | アプリの言葉（型と純粋関数） | React / Next / fetch |
| `services/shopify/` | 通信・検証・環境変数 | 画面の文言、Cookie |
| `mappers/` | Raw → ドメイン型の翻訳 | fetch、環境変数 |
| `server/` | ユースケースと Cookie（サーバー専用） | JSX、見た目 |
| `test/` | テスト設定と fixture | 本番コード |

### 3.3 ファイル命名のルール【仮】

- コンポーネント：`PascalCase.tsx`。同じ場所に `同じ名前.module.css`。
- 純粋な TypeScript：`camelCase.ts`。
- GraphQL：1ファイルに複数ドキュメント、エクスポート名は `SCREAMING_SNAKE_CASE`（例：`PRODUCT_BY_HANDLE`）。
- `'use client'` は**境界の入口ファイルだけ**に書く（`CartUiProvider` `CartButton` `CartDrawer` `ProductPurchasePanel` `ProductGallery` `error.tsx`）。境界の内側から import される部品（`VariantSelector` `QuantityStepper` 等）には書かない。`Price` や `Button` のようにサーバー・クライアント両方で使う部品も書かない（置かれた側の性質になる）。

---

## 4. データモデル（ドメイン型）設計

### 4.1 設計の考え方：起きてはいけない状態を型で作れなくする

| 起きてはいけない状態 | 型でどう防ぐか |
| --- | --- |
| 金額が文字列 `"3800.0"` のまま画面に来る／小数になる | `Money.amount` は**円の整数**。変換は mapper に限定。小数や通貨違いは Mapper が例外にする |
| 円以外の通貨が混ざる | `CurrencyCode = 'JPY'` の1値だけ。mapper が JPY 以外を拒否 |
| 在庫切れなのに「カートに追加」が押せる | `Addability` を判別共用体にし、`canAdd: true` のときだけ `variantId` を持つ |
| 選択途中なのに追加できる | `resolveSelection` が `incomplete` を返し、`Addability` は `canAdd: false` |
| 存在しない色×サイズの組み合わせを選ぶ | `SelectionResult` は `no-variant` を含み、`variant` が `undefined` になる経路がない |
| 商品の SOLD OUT 表示とバリエーション在庫がズレる | `Product` に `availableForSale` を持たせず、`isSoldOut(product)` で毎回導出 |
| カートの合計数量・小計が行とズレる | `Cart` は `buildCart(lines)` で生成。`totalQuantity` と `subtotal` は行から計算（API の値を写さない） |
| カート ID（`?key=`）がブラウザに渡る | `Cart` 型に **id を持たせない**。`CartId` ブランド型は `server/` と `services/` でしか作れない |
| 無害化していない HTML を描画する | `SafeHtml` ブランド型は `sanitizeDescription()` の返り値だけ。`ProductDescription` の props は `SafeHtml` のみ |
| エラー詳細（スタック・トークン・生レスポンス）が画面に出る | `AppError` は `code` と画面用の `userMessage` だけを持てる。生のエラーはサーバーのログへ |
| 数量が 0 や 11 になる | `MIN_QUANTITY=1` / `MAX_QUANTITY=10`、純粋関数 `canIncrement` / `canDecrement`、Server Action 入口の Zod |
| 二重送信される | `SubmitState` の `submitting` 中はボタンを `disabled`。`useTransition` の `isPending` を使う |
| 任意の外部 URL に遷移する | `CheckoutUrl` は `https:` かつ Shopify のホストだけ許可（`domain/checkout.ts`） |

### 4.2 ブランド型（`domain/ids.ts`）

```ts
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type ProductId = Brand<string, "ProductId">;
export type VariantId = Brand<string, "VariantId">; // gid://shopify/ProductVariant/...
export type LineId = Brand<string, "LineId">;       // gid://shopify/CartLine/...
export type CartId = Brand<string, "CartId">;       // gid://shopify/Cart/...?key=... ← サーバー専用・秘密
export type SafeHtml = Brand<string, "SafeHtml">;   // 許可タグだけを通した HTML

// 作る関数も用意（mapper 内で gid:// の接頭辞を軽く確認する程度。厳密な正規表現は書かない）
export const asVariantId = (raw: string): VariantId => raw as VariantId;
```

- ブランド型は**コンパイル時の目印**。実行時の正しさは Zod と Mapper が守る。
- `CartId` は `server/`・`services/shopify/`・`mappers/cart.ts` からしか受け渡さない。**クライアントコンポーネントや `domain/result.ts` の返り値の型に登場させない**。

### 4.3 金額（`domain/money.ts`）

```ts
export type CurrencyCode = "JPY";

export interface Money {
  readonly amount: number;      // 円。整数（最小通貨単位 = 1円）
  readonly currency: CurrencyCode;
}

export const ZERO_YEN: Money = { amount: 0, currency: "JPY" };

export function formatMoney(money: Money): string;   // "¥3,800"（`¥${amount.toLocaleString("ja-JP")}`）
export function sumMoney(items: readonly Money[]): Money;
```

- Shopify の `{ amount: "3800.0", currencyCode: "JPY" }` を、`mappers/money.ts` の `toMoney(raw)` が `{ amount: 3800, currency: "JPY" }` にする。
- `Number.isInteger(n)` でない、または `currencyCode !== "JPY"` なら `MappingError`（→ `invalid-response`）。多通貨はやらない（要件 §5 #3）ので、静かに通さず止める。
- `formatMoney` は `Intl.NumberFormat` でもよいが、環境差が出ないよう `¥` ＋ `toLocaleString("ja-JP")` の単純な形を基本にする。

### 4.4 商品（`domain/product.ts`）

```ts
import type { ProductId, VariantId, SafeHtml } from "./ids";
import type { Money } from "./money";

export interface ProductImage {
  readonly url: string;
  readonly alt: string;          // 空にしない。API が altText: null なら mapper でフォールバック
}

export interface ProductOption {
  readonly name: string;                 // "カラー" / "サイズ"（Shopify のオプション名をそのまま）
  readonly values: readonly string[];    // ["ホワイト", "ブラック"]
}

export interface SelectedOption {
  readonly name: string;
  readonly value: string;
}

export interface ProductVariant {
  readonly id: VariantId;
  readonly title: string;                // 例: "ホワイト / M"
  readonly availableForSale: boolean;
  readonly selectedOptions: readonly SelectedOption[];
  readonly price: Money;
  readonly image: ProductImage | null;   // バリエーション画像が無ければ null（表示は商品画像へフォールバック）
}

export interface Product {
  readonly id: ProductId;
  readonly handle: string;
  readonly title: string;
  readonly descriptionHtml: SafeHtml;    // 無害化済みだけが入れる
  readonly price: Money;                 // 全バリエーション同一前提（priceRange.minVariantPrice）
  readonly images: readonly ProductImage[];
  readonly options: readonly ProductOption[];      // 1個〜2個（カラー×サイズ、カラーだけ、ONE SIZE 等）
  readonly variants: readonly ProductVariant[];
}

/** 全バリエーションが売れないときだけ true（Product.availableForSale を写さず導出する） */
export function isSoldOut(product: Pick<Product, "variants">): boolean;

/** 一覧カード・トップおすすめ用の軽量ビュー（一覧に variants を運ばない） */
export interface ProductSummary {
  readonly handle: string;
  readonly title: string;
  readonly price: Money;
  readonly image: ProductImage | null;
  readonly soldOut: boolean;
}
```

- 「オプションが1つだけの商品」「ONE SIZE だけの商品」は `options` の長さと `values` の長さがそのまま表す。特別扱いは `selection.ts` の純粋関数に閉じ込める（§7.4）。
- `ProductSummary.soldOut` は一覧クエリの `Product.availableForSale`（1つでも売れるバリエーションがあれば true）を反転して入れる。

### 4.5 カテゴリ（`domain/category.ts`）

```ts
export const CATEGORY_SLUGS = ["tops", "bottoms", "goods"] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  tops: "トップス",
  bottoms: "ボトムス",
  goods: "雑貨",
};

export function isCategorySlug(value: string): value is CategorySlug;
```

- カテゴリの正体は Shopify の**コレクション**（handle を `tops` / `bottoms` / `goods` に固定。要件 §7.4）。
- URL は `/products?category=tops`。`category` が無い＝すべて。**`CATEGORY_SLUGS` に無い値は 404**（要件 §4.2 E-01「存在しないカテゴリ」）。

### 4.6 バリエーション選択（`domain/selection.ts` の型）

```ts
import type { Product, ProductOption, SelectedOption, ProductVariant } from "./product";
import type { VariantId } from "./ids";

/** 選択中の値（オプション名 → 値）。未選択のオプションは持たない */
export type Selection = Readonly<Record<string, string>>;

export type OptionChoiceKind =
  | "available"     // 選べる（在庫ありの組み合わせが1つ以上ある）
  | "sold-out"      // 組み合わせは存在するが、在庫ありのバリエーションが無い
  | "unavailable";  // その値を持つバリエーションがそもそも存在しない

export interface OptionChoice {
  readonly value: string;
  readonly kind: OptionChoiceKind;
  readonly selected: boolean;
}

export interface OptionChoiceGroup {
  readonly name: string;
  readonly choices: readonly OptionChoice[];
}

/** 選んだ結果。variant が無い状態を「variant: undefined」で表さず、種類で分ける */
export type SelectionResult =
  | { readonly kind: "incomplete"; readonly missingOptionNames: readonly string[] }
  | { readonly kind: "ready"; readonly variant: ProductVariant }
  | { readonly kind: "sold-out"; readonly variant: ProductVariant }
  | { readonly kind: "no-variant" };

/** 追加ボタンの状態。押せる理由・押せない理由が型で1つに決まる */
export type Addability =
  | { readonly canAdd: true; readonly variantId: VariantId }
  | {
      readonly canAdd: false;
      readonly reason: "incomplete" | "sold-out" | "no-variant";
      readonly userMessage: string; // 「カラーとサイズを選んでください」など
    };

export function initialSelection(product: Product): Selection;
export function getOptionChoiceGroups(product: Product, selection: Selection): OptionChoiceGroup[];
export function resolveSelection(product: Product, selection: Selection): SelectionResult;
export function toAddability(result: SelectionResult): Addability;
```

### 4.7 カート（`domain/cart.ts`）

```ts
import type { LineId, VariantId, SafeHtml } from "./ids";
import type { Money } from "./money";
import type { SelectedOption, ProductImage } from "./product";

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 10;

export interface CartLine {
  readonly id: LineId;
  readonly quantity: number;                       // 1..10（表示上。Shopify 側で減らされることがある）
  readonly title: string;                          // 商品名
  readonly variantTitle: string;                   // 例: "ホワイト / M"
  readonly selectedOptions: readonly SelectedOption[];
  readonly image: ProductImage | null;
  readonly unitPrice: Money;                       // cost.amountPerQuantity
  readonly lineTotal: Money;                       // cost.subtotalAmount
  readonly productHandle: string | null;           // 商品詳細へのリンク用（取得できなければ null）
  readonly availableForSale: boolean;              // 行の在庫切れ表示に使う
}

export interface Cart {
  readonly lines: readonly CartLine[];
  readonly totalQuantity: number;                  // 行から導出
  readonly subtotal: Money;                        // 行から導出
  // id / checkoutUrl は持たない（下の理由）
}

export type CartNoticeCode = "STOCK_REDUCED" | "ITEM_UNAVAILABLE";
export interface CartNotice {
  readonly code: CartNoticeCode;
  readonly message: string;          // 画面に出してよい日本語
  readonly targetLineId: LineId | null;
}

export interface CartMutationPayload {
  readonly cart: Cart;
  readonly notices: readonly CartNotice[];
}

export const EMPTY_CART: Cart;
export function buildCart(lines: readonly CartLine[]): Cart;   // totalQuantity と subtotal を計算
export function canIncrement(quantity: number): boolean;       // quantity < MAX_QUANTITY
export function canDecrement(quantity: number): boolean;       // quantity > MIN_QUANTITY
export function clampQuantity(quantity: number): number;
```

**`Cart` に id と `checkoutUrl` を持たせない理由**

- `id`（`?key=` を含む）は**秘密**。ドメイン型にフィールドがあると、うっかり props や Server Action の返り値に載せてしまう。型に存在しなければ載せられない。カート ID は Cookie と `server/cart.ts` の中だけで扱う。
- `checkoutUrl` は「購入に進む」を押したときに `beginCheckout()` で取り直す（鮮度と `Throttled` の案内を集約するため。§0.4 ③）。カート表示用の型には入れない。

### 4.8 結果と状態（`domain/result.ts`）

```ts
export type AppErrorCode =
  | "NETWORK"          // 通信失敗・タイムアウト
  | "THROTTLED"        // 混み合い（429 相当）
  | "UNAUTHORIZED"     // トークン・権限の問題（設定ミス）
  | "INVALID_RESPONSE" // Zod 失敗・Shopify の想定外の応答
  | "USER_ERROR"       // カート操作の userErrors（入力・在庫など）
  | "VALIDATION"       // クライアントから来た入力が不正
  | "CART_EMPTY"       // 空カートでチェックアウトしようとした
  | "CART_EXPIRED"     // カート失効（チェックアウト時）
  | "UNKNOWN";

export interface AppError {
  readonly code: AppErrorCode;
  readonly userMessage: string; // 画面に出してよい日本語だけ
}

/** 画面の一部分で使う状態（例：トップの「おすすめ商品」は失敗しても他を出す） */
export type FetchState<T> =
  | { readonly status: "loading" }
  | { readonly status: "success"; readonly data: T }
  | { readonly status: "error"; readonly error: AppError };

/** Server Action の返り値は必ずこれに畳む（例外を投げっぱなしにしない） */
export type ActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: AppError };

/** クライアントのボタン処理中状態（idle / submitting / error が同時に成立しない） */
export type SubmitState =
  | { readonly status: "idle" }
  | { readonly status: "submitting" }
  | { readonly status: "error"; readonly error: AppError };
```

- **RSC のページ全体が失敗したとき**は `error.tsx` に流すため例外を投げてよい（`getProduct` の `null` は `notFound()`）。`FetchState` は「部分失敗を許す場所」（トップのおすすめ）と、クライアント側の状態表示に使う。
- `userMessage` は `server/app-error.ts` の対応表（§6.6）で決める。**生の `error.message` を `userMessage` に入れない**。

### 4.9 チェックアウト URL（`domain/checkout.ts`）

```ts
export type CheckoutUrl = string & { readonly __brand: "CheckoutUrl" };

/** https かつ Shopify のドメイン（*.myshopify.com / shopify.com）だけを許可。ダメなら null */
export function parseCheckoutUrl(raw: string): CheckoutUrl | null;
```

---

## 5. Shopify Storefront API 設計（2026-10 想定）

### 5.1 接続の基本

| 項目 | 内容 |
| --- | --- |
| エンドポイント | `https://${SHOPIFY_STORE_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`（例：`https://mono-and-co.myshopify.com/api/2026-10/graphql.json`） |
| ヘッダ | `Content-Type: application/json`、`X-Shopify-Storefront-Access-Token: ${SHOPIFY_STOREFRONT_ACCESS_TOKEN}` |
| API バージョン | `SHOPIFY_API_VERSION=2026-10`（`services/shopify/env.ts` の既定値。1か所だけで持つ） |
| ロケール | 全クエリ・ミューテーションに `@inContext(country: JP, language: JA)` を付ける（日本語・JPY 固定）。`cartCreate` の `buyerIdentity: { countryCode: JP }` も指定 |
| タイムアウト | `AbortSignal.timeout(8000)` で 8 秒 |
| 実行時検証 | レスポンスの `data` を必ず Zod スキーマで parse してから mapper に渡す |
| リクエスト数 | 1 リクエストで必要な項目だけを1回で取る（N+1 を作らない）。商品 8 点なのでページネーションは持たないただし `first` は明示（一覧 24、詳細の variants 100、images 10、カート lines 100） |
| 権限 | `unauthenticated_read_product_listings` / `unauthenticated_read_checkouts` / `unauthenticated_write_checkouts` のみ（在庫数の権限は付けない） |

### 5.2 使うオペレーション一覧

| # | オペレーション | 種類 | 使う画面・機能 | キャッシュ | 備考 |
| --- | --- | --- | --- | --- | --- |
| Q1 | `Products($first)` | query | S-01 おすすめ（4点）／S-02 すべて | 5分 | `products(first: $first)`。`Product.availableForSale` で SOLD OUT |
| Q2 | `Collections($first)` | query | ナビ・カテゴリ名 | 1時間 | 3件。handle → 表示名の対応は `CATEGORY_LABELS` を正とする【仮】 |
| Q3 | `CollectionProducts($handle, $first)` | query | S-02 カテゴリ絞り込み | 5分 | `collection(handle)` が null なら 404 |
| Q4 | `ProductByHandle($handle)` | query | S-03 詳細 | 60秒 | `product(handle)` が null なら `notFound()` |
| Q5 | `Cart($cartId)` | query | S-04・ヘッダーバッジ・S-05 の再取得 | `no-store` | `cart(id)` が null（失効）→ Cookie を消して空カート |
| M1 | `CartCreate($lines)` | mutation | 初回のカート追加 | `no-store` | 成功したら `cart.id` を HttpOnly Cookie に保存 |
| M2 | `CartLinesAdd($cartId, $lines)` | mutation | F-06 カートに追加 | `no-store` | 同じバリエーションは行が増えず数量加算（Shopify の仕様） |
| M3 | `CartLinesUpdate($cartId, $lines)` | mutation | F-08 数量変更 | `no-store` | `quantity` は 1〜10 |
| M4 | `CartLinesRemove($cartId, $lineIds)` | mutation | F-08 行の削除 | `no-store` | |

### 5.3 GraphQL ドキュメント（設計）

**共通フラグメント（`documents/fragments.ts`）**

```graphql
fragment ProductCardFields on Product {
  id
  handle
  title
  availableForSale
  featuredImage { url altText }
  priceRange { minVariantPrice { amount currencyCode } }
}

fragment VariantFields on ProductVariant {
  id
  title
  availableForSale
  selectedOptions { name value }
  price { amount currencyCode }
  image { url altText }
}

fragment CartFields on Cart {
  id
  checkoutUrl
  totalQuantity
  cost {
    subtotalAmount { amount currencyCode }
    totalAmount { amount currencyCode }
  }
  lines(first: 100) {
    nodes {
      id
      quantity
      cost {
        amountPerQuantity { amount currencyCode }
        subtotalAmount { amount currencyCode }
      }
      merchandise {
        ... on ProductVariant {
          id
          title
          availableForSale
          selectedOptions { name value }
          image { url altText }
          product { handle title }
        }
      }
    }
  }
}
```

**Q1 商品一覧（`PRODUCTS`）**

```graphql
query Products($first: Int!) @inContext(country: JP, language: JA) {
  products(first: $first) {
    nodes { ...ProductCardFields }
  }
}
```

**Q3 カテゴリ別（`COLLECTION_PRODUCTS`）**

```graphql
query CollectionProducts($handle: String!, $first: Int!) @inContext(country: JP, language: JA) {
  collection(handle: $handle) {
    title
    products(first: $first) {
      nodes { ...ProductCardFields }
    }
  }
}
```

**Q4 商品詳細（`PRODUCT_BY_HANDLE`）**

```graphql
query ProductByHandle($handle: String!) @inContext(country: JP, language: JA) {
  product(handle: $handle) {
    id
    handle
    title
    descriptionHtml
    availableForSale
    featuredImage { url altText }
    priceRange { minVariantPrice { amount currencyCode } }
    images(first: 10) {
      nodes { url altText }
    }
    options {
      name
      optionValues { name }
    }
    variants(first: 100) {
      nodes { ...VariantFields }
    }
  }
}
```

- オプションの値は `ProductOption.optionValues`（`values` は非推奨フィールドなので使わない）。`optionValues { name }` から `ProductOption.values` を作る。
- `options` の並び順（配列順）が Shopify のオプション順。UI もその順で出す。

**Q5 カート取得（`CART`）**

```graphql
query Cart($cartId: ID!) @inContext(country: JP, language: JA) {
  cart(id: $cartId) { ...CartFields }
}
```

**M1〜M4 カート操作（`documents/cart.ts`）**

```graphql
mutation CartCreate($lines: [CartLineInput!]!) @inContext(country: JP, language: JA) {
  cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: JP } }) {
    cart { ...CartFields }
    userErrors { field message code }
    warnings { code message target }
  }
}

mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) @inContext(country: JP, language: JA) {
  cartLinesAdd(cartId: $cartId, lines: $lines) {
    cart { ...CartFields }
    userErrors { field message code }
    warnings { code message target }
  }
}

mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) @inContext(country: JP, language: JA) {
  cartLinesUpdate(cartId: $cartId, lines: $lines) {
    cart { ...CartFields }
    userErrors { field message code }
    warnings { code message target }
  }
}

mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) @inContext(country: JP, language: JA) {
  cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
    cart { ...CartFields }
    userErrors { field message code }
    warnings { code message target }
  }
}
```

- 変数の形：`lines: [{ merchandiseId: variantId, quantity: 1 }]`／`lines: [{ id: lineId, quantity }]`／`lineIds: [lineId]`。
- **`warnings` も必ず取る**。在庫切れ・在庫不足で数量が自動調整された場合、`userErrors` は空のまま `warnings` に `MERCHANDISE_OUT_OF_STOCK`／`MERCHANDISE_NOT_ENOUGH_STOCK` が返る。これを無視すると「2 個買えたつもりが 1 個」の表示ズレ（オーバーセリングの見え方）が起きる。
- `cartCreate` の `cart.id`（`?key=` を含む）は **Mapper が `CartId` として抽出し、`server/cart.ts` だけが Cookie に保存する**。`Cart` ドメイン型には入れない。
- `checkoutUrl` は `CartFields` に含まれるが、ドメイン `Cart` には写さず、`createCheckoutUrl()` が raw から `parseCheckoutUrl` で検証して返す。

### 5.4 エラー設計

Shopify の失敗は 4 層に分かれる。**どの層の失敗も、最後は `ShopifyError` → `AppError` に畳み、画面には `userMessage` だけを出す。**

| 層 | 何が起きるか | どう検知するか | `ShopifyError` の種類 | 画面・挙動 |
| --- | --- | --- | --- | --- |
| ① ネットワーク | 接続失敗・DNS・タイムアウト（8秒） | `fetch` が reject／`AbortError` | `network` | ページ全体 → `error.tsx`「もう一度試す」／カート操作 → インラインエラー |
| ② HTTP | 5xx、429、430（Shopify Security Rejection）など | `res.ok` が false | `http`（429/430 は `throttled` 扱い） | ①に同じ。`ACCESS_DENIED` 相当は設定ミスとしてサーバーログへ |
| ③ GraphQL トップレベル `errors` | HTTP 200 でも `errors` 配列が返る。`extensions.code` に `THROTTLED` / `ACCESS_DENIED` / `SHOP_INACTIVE` / `INTERNAL_SERVER_ERROR` / `MAX_COMPLEXITY_EXCEEDED` | `json.errors` が非空 | `throttled` / `unauthorized` / `invalid-response` ほか | 読み取りは **1回だけ**短い待ち（300ms）後に再試行。カート操作は自動再試行しない（二重追加の恐れ）→ `THROTTLED` は「ただいま混み合っています…」 |
| ④ `userErrors`（ミューテーション） | 操作が適用されなかった（`INVALID` / `INVALID_MERCHANDISE_LINE` / `MAXIMUM_EXCEEDED` / `CART_TOO_LARGE` など） | payload の `userErrors` が非空 | `user-error`（最初の1件の `code` を保持） | 共通文言「カートを更新できませんでした。内容を確認して、もう一度お試しください。」※ `CART_*` の失効系は下の「失効の復帰」を先に判定 |
| ⑤ `warnings`（ミューテーション成功＋自動調整） | 在庫切れ・在庫不足で数量が変わった。**エラーではない** | payload の `warnings` が非空 | エラーにしない。`CartNotice` に変換 | ドロワー／カートに「在庫の都合で数量を変更しました」「在庫切れのため追加できませんでした」を `aria-live` で表示 |
| ⑥ Zod 失敗（形の変化） | API バージョン差分・想定外の null | `safeParse` が失敗 | `invalid-response` | サーバーログ（伏せた詳細）＋汎用メッセージ。**黙って通さない** |

**特別なケースの扱い**

| ケース | どう扱うか |
| --- | --- |
| カート失効（`cart(id)` が `null`、または操作で `cart` が `null`） | **エラー画面にしない**。`getCart` → Cookie を削除して `EMPTY_CART`。`addVariantToCart` → Cookie を消して `cartCreate` で1回だけやり直す（選んだ商品を新しいカートに追加）。`update/remove` → Cookie を消して `EMPTY_CART` を返す。`beginCheckout` → `CART_EXPIRED` のメッセージ |
| Headless 未公開で商品が 0 件 | `products.nodes` が `[]` → エラーにしない。一覧は「このカテゴリの商品はありません」、トップのおすすめは非表示。サーバーログに「0 件。Headless チャネルへの出版を確認」と注意を残す（要件 §7.9 の最頻出つまずき） |
| 存在しない handle | `product` が `null` → `mapProduct` を呼ばず `null` → ページで `notFound()`（404） |
| 存在しないカテゴリ | `isCategorySlug` で弾く／`collection` が `null` → `notFound()` |
| 未知の `userErrors.code` | 汎用文言にフォールバック（コードごとの分岐は既知のものだけ） |

**`ShopifyError` の形（`services/shopify/errors.ts`）**

```ts
export type ShopifyError =
  | { readonly kind: "network"; readonly cause?: unknown }
  | { readonly kind: "http"; readonly status: number; readonly requestId?: string }
  | { readonly kind: "throttled"; readonly operation: string }
  | { readonly kind: "unauthorized"; readonly code: string }
  | { readonly kind: "invalid-response"; readonly detail: string }
  | { readonly kind: "user-error"; readonly code: string; readonly message: string };
```

**再試行の方針**

| 呼び出し | `THROTTLED`・一時的な失敗の自動再試行 |
| --- | --- |
| 読み取りクエリ（Q1〜Q5） | 1回だけ（300ms 待ってから）。それでもダメなら `AppError` |
| カートのミューテーション（M1〜M4）・`beginCheckout` | **自動再試行しない**（二重追加・二重遷移の恐れ）。ユーザーの「もう一度」に委ねる |

---

## 6. キャッシュ・状態・セキュリティ境界の設計

### 6.1 キャッシュ方針の一覧

Next.js（15 以降）では `fetch` は既定でキャッシュされない。**キャッシュしたいものにだけ明示的に `next: { revalidate, tags }` を付ける**。

| 対象 | 呼び出し | `fetch` オプション | 再検証 | 理由 |
| --- | --- | --- | --- | --- |
| 商品一覧（すべて） | `getProducts()` | `next: { revalidate: 300, tags: ["products"] }` | 5分 | 商品 8 点。頻繁には変わらない |
| カテゴリ別の商品 | `getProductsByCategory(slug)` | `next: { revalidate: 300, tags: ["products", \`collection:${slug}\`] }` | 5分 | 同上 |
| トップのおすすめ | `getRecommendedProducts(4)` | `next: { revalidate: 300, tags: ["products"] }` | 5分 | 同上 |
| コレクション一覧 | `getCollections()` | `next: { revalidate: 3600, tags: ["collections"] }` | 1時間 | 3 つの名前はほぼ変わらない |
| 商品詳細 | `getProduct(handle)` | `next: { revalidate: 60, tags: [\`product:${handle}\`, "products"] }` | **60秒** | 在庫あり／なしの表示があるので短めに |
| カート取得 | `getCart()` | `cache: "no-store"` | なし | 常に最新。Cookie から引く |
| カート操作・購入に進む | `addVariantToCart` ほか | `cache: "no-store"` | なし | 書き込み。返り値をそのまま使う |

**関連する設計判断**

- **ルートレイアウトが `getCart()` で Cookie を読むため、全ページが動的レンダリング（dynamic rendering）になる。** これは許容する【仮】。商品データは上の `fetch` データキャッシュに乗るので、リクエストごとに Shopify を叩くのはカート（Cookie があるとき）だけ。将来パフォーマンスが問題になったら、Partial Prerendering（PPR）でヘッダーのバッジだけを動的な「穴」にする（Phase 2）。
- **同じリクエスト内のカート取得は `React.cache()` で1回にまとめる**（`server/cart.ts` の `getCart = cache(async () => ...)`）。layout（バッジ）と `/cart` ページが同じリクエストで両方呼んでも Shopify への問い合わせは1回。
- **カート操作のあとは `revalidatePath` を呼ばない**。Server Action の返り値の `Cart` をクライアントの `CartUiProvider` に反映し、画面（バッジ・ドロワー・`/cart`）はそれを見る。リロードしたら layout が Cookie から取り直す（`no-store`）。キャッシュとクライアント状態の二重管理を避ける。
- **Shopify 側で商品を変えたときの反映は時間ベースだけ**（Webhook は使わない。要件 §5 #8）。詳細は最大 60 秒、一覧は最大 5 分で反映される、と README に書く。
- **ビルド時に Shopify を呼ばない**：`getShopifyEnv()` は呼ばれた時点で検証する遅延方式にする。だから CI の `next build` は環境変数なしで通る（トークンを CI に置かなくてよい）。

> **なぜ？（自分の言葉で説明する用）**
> 「商品はみんなが見る同じデータなので、短い時間（一覧5分、詳細60秒）キャッシュして Shopify への問い合わせを減らします。在庫の表示がある詳細だけは短めです。逆にカートは、自分だけの・書き換わるデータなので絶対にキャッシュせず、毎回サーバーが Shopify から取ります。『みんなと同じものはキャッシュ、自分のものはキャッシュしない』という切り分けです。あと、カートは Shopify が正しい状態を持っているので、更新後の画面はその返り値をそのまま使うようにしました。画面用のコピーを別に持つと、ずれたときにどちらが正しいか分からなくなるからです。」

### 6.2 状態の持ち主マップ

| 状態 | 持ち主 | 保存場所 | 寿命 |
| --- | --- | --- | --- |
| カテゴリ絞り込み | **URL** | `/products?category=tops` | リロード・共有・「戻る」で再現 |
| 選択中のカラー・サイズ | React（クライアント） | `ProductPurchasePanel` の `useState<Selection>` | 詳細画面を離れるまで |
| カートドロワーの開閉 | React（クライアント） | `CartUiProvider` の state | セッション |
| カートの表示コピー（行・件数・小計） | React（クライアント） | `CartUiProvider`（初期値は layout の RSC が渡す） | 更新のたびに Server Action の返り値で置換 |
| **カートの真実** | **Shopify** | Cart API | Shopify 側 |
| **カート ID（`?key=`）** | **HttpOnly Cookie** | `mono_cart`（30日） | カート操作のたびに期限を更新 |
| 商品・コレクション | Shopify ＋ Next データキャッシュ | `fetch` キャッシュ | 60秒〜1時間 |
| 処理中・エラーの表示 | React（クライアント） | `useTransition` の `isPending` ＋ `SubmitState` | 操作ごと |

### 6.3 カート ID Cookie の設計（`server/cart-cookie.ts`）

| 属性 | 値 | 理由 |
| --- | --- | --- |
| 名前 | `mono_cart`【仮】 | 用途が分かる名前 |
| 値 | カート GID を丸ごと（`gid://shopify/Cart/...?key=...`）。`encodeURIComponent` して保存 | **`?key=` を落とさない**（落とすと更新が失敗する。要件 §7.9） |
| `HttpOnly` | **true** | `document.cookie` や JavaScript から読めない。XSS で `?key=` が盗まれない |
| `Secure` | 本番は true（`NODE_ENV === "production"`）。開発の localhost は http なので false | 平文の通信に載せない |
| `SameSite` | **`Lax`** | 外部の Shopify チェックアウトから戻る遷移では Cookie を送りたい。一方で他サイトからの POST には付かない |
| `Path` | `/` | 全ページで読む（バッジ） |
| `Max-Age` | 30日 × 24 × 60 × 60 秒。カート操作が成功するたびに保存し直して延長 | 要件 §4.2 S-04「仮に30日」 |
| 発行のタイミング | **最初にカートへ追加したとき**（`cartCreate` 成功時）。訪問しただけでは作らない | 空のカートを Shopify の下書きカートに量産しない |
| 失効時 | `clearCartId()` で `Max-Age=0` | 空カートとして復帰 |

```ts
// src/server/cart-cookie.ts
import "server-only";
import { cookies } from "next/headers";

const CART_COOKIE = "mono_cart";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export async function readCartId(): Promise<CartId | null>;
export async function saveCartId(cartId: CartId): Promise<void>;
export async function clearCartId(): Promise<void>;
```

- `cookies()` は Next.js 15 以降 `await cookies()` で取得する（async）。
- **`cartId` を `console.log` に出さない。** ログに出す可能性がある場所では、念のため `replace(/key=[^&\s]+/g, "key=***")` で伏せる（`server/app-error.ts` のログ関数で一括）。

### 6.4 セキュリティ境界（だれが何を知っているか）

```
┌──────────────────────────────── Browser（公開される世界）────────────────────────────────┐
│ React Client Components（ProductPurchasePanel / CartUiProvider / CartDrawer …）           │
│   知る   : Product / Cart / CartNotice（domain 型だけ。カート ID を含まない）              │
│   知らない: カート ID・?key=・SHOPIFY_STOREFRONT_ACCESS_TOKEN                              │
│   できない: document.cookie でカートを読む（HttpOnly）／他人のカートを指定する（引数に無い）   │
└────────────┬──────────────────────────────────────────────────────▲──────────────────────┘
             │ Server Action（同一オリジン POST。Next.js が Origin/Host を検査）      │ HTML（RSC）＋ 表示用データ
┌────────────▼──────────────────────────────────────────────────────┴──────────────────────┐
│ Next.js Server（server-only の世界）                                                      │
│   app/actions/cart.ts  … 入力を Zod 検証 → ActionResult に畳む                              │
│   server/cart-cookie.ts … HttpOnly Cookie の読み書き（カート ID はここだけ）                  │
│   server/cart.ts        … ユースケース。Cookie の cartId で Shopify を呼ぶ                   │
│   services/shopify/env.ts … SHOPIFY_STOREFRONT_ACCESS_TOKEN を読む（NEXT_PUBLIC_ なし）      │
│   services/shopify/client.ts … トークンをヘッダに付けて Shopify へ                           │
└────────────┬──────────────────────────────────────────────────────────────────────────────┘
             │ HTTPS ＋ X-Shopify-Storefront-Access-Token
┌────────────▼──────────────────────────────────────────────────────────────────────────────┐
│ Shopify Storefront API（2026-10）— 商品・在庫・カートの真実                                  │
└───────────────────────────────────────────────────────────────────────────────────────────┘
```

**境界を守るための具体策**

| 秘密・危険 | 対策 | 不採用案 |
| --- | --- | --- |
| API トークン | `SHOPIFY_STOREFRONT_ACCESS_TOKEN`（**`NEXT_PUBLIC_` を付けない**）。`.env.local` は Git 管理外、`.env.example` はキー名だけ。読むのは `services/shopify/env.ts`（`import "server-only"`）だけ。ブラウザには渡さない | `NEXT_PUBLIC_` でブラウザから直接 Storefront API を叩く（露出面が増え、HttpOnly 方針とも両立しない） |
| カート ID（`?key=`） | HttpOnly Cookie＋サーバー側操作。Server Action の引数・返り値に含めない。`Cart` 型に `id` を持たせない。ログで伏せる | localStorage／URL に置く／props で渡す（XSS で盗める） |
| 他人のカート操作 | カート ID は常に Cookie から読む。`lineId` は「いまのカートの行に存在するか」を確認してから Shopify に渡す。数量は 1〜10 の整数だけ | `lineId` を検証せずそのまま渡す |
| CSRF | Server Actions は Next.js が同一オリジンを検査。Cookie は `SameSite=Lax`。`app/api` の POST エンドポイントを持たない | トークン付きの公開 POST API を作る |
| XSS（商品説明 HTML） | `descriptionHtml` を `sanitize-html` の許可タグ・属性のホワイトリストで無害化し、`SafeHtml` 型にする。`dangerouslySetInnerHTML` は `ProductDescription` の**1箇所だけ**。`a` は `https:` のみ許可し `rel="noopener noreferrer"` | 生の `descriptionHtml` をそのまま埋め込む |
| 外部遷移 | 遷移してよいのは `parseCheckoutUrl` を通した `checkoutUrl` だけ（`https:` ＋ `*.myshopify.com` / `shopify.com`）。ユーザー入力 URL の遷移機能は作らない | 任意 URL へのリダイレクト |
| エラー情報の露出 | `AppError` は `code` と `userMessage` だけ。生のエラーはサーバーログに伏せて出す（トークン・`?key=` を除去）。`NEXT_PUBLIC_` の変数に秘密を入れない | 例外の `message` をそのまま画面に出す |
| 依存パッケージ | 依存は最小（`zod` `sanitize-html` 程度に保つ）。CI または定期で `npm audit` | 大量の UI ライブラリを入れる |
| セキュリティヘッダ【仮】 | `next.config.ts` の `headers()` で `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`X-Frame-Options: DENY`、`Permissions-Policy` を付ける。CSP は Next.js のインラインスクリプト対応が要るので Phase 2 | — |

> **なぜ？（自分の言葉で説明する用）**
> 「このアプリでいちばん守るべきものは、カート ID に付いている `?key=...` です。これはカートを操作するための合鍵みたいなもので、知られると中身を見られたり書き換えられたりします。だから HttpOnly Cookie に入れて、JavaScript から読めないようにし、カートの操作は全部サーバー側でやります。ブラウザから送れるのは『どの商品を』『どの行を何個』だけで、カート ID はブラウザから送られてきません。Api のトークンも、ブラウザから直接 Shopify を呼ぶ必要がないので、サーバーの環境変数にだけ置いて `NEXT_PUBLIC_` を付けません。公開していい Public トークンでも、見せなくて済むなら見せない、という考えです。」

### 6.5 商品説明 HTML の無害化（`mappers/sanitize.ts`）

```ts
import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = ["p", "br", "strong", "em", "ul", "ol", "li", "h2", "h3", "h4", "blockquote", "a"];
const ALLOWED_ATTRS = { a: ["href", "title", "target", "rel"] };

export function sanitizeDescription(rawHtml: string): SafeHtml;
```

- `a[href]` は `http:` / `https:` のみ許可、`rel="noopener noreferrer"` を付ける。それ以外のタグ・属性は落とす。
- `ProductDescription.tsx` の props は `html: SafeHtml` だけを受け取り、`<div dangerouslySetInnerHTML={{ __html: html }} />` を1箇所で使う。
- 許可タグは【仮】。Shopify のエディタでよく使う見出し・箇条書き・リンク・太字をカバーしている。

### 6.6 エラーコードと画面の文言（`server/app-error.ts`）

| `AppError.code` | 画面の文言（`userMessage`） | 内部の扱い |
| --- | --- | --- |
| `NETWORK` | 読み込みに失敗しました。通信状況を確認して、もう一度お試しください。 | `console.error`（伏せて） |
| `THROTTLED` | ただいま混み合っています。少し時間をおいて再度お試しください。 | 読み取りは1回再試行済み。ログに残す |
| `UNAUTHORIZED` | （同じ汎用文言）エラーが発生しました。時間をおいて再度お試しください。 | **設定ミス**。トークンや権限を確認するようサーバーログに出す（値は出さない） |
| `INVALID_RESPONSE` | エラーが発生しました。時間をおいて再度お試しください。 | 詳細（伏せた形）をログに残す |
| `USER_ERROR` | カートを更新できませんでした。内容を確認して、もう一度お試しください。 | `code` をログに。既知のコードは個別文言（例: 在庫切れ→「在庫切れのため追加できませんでした。」） |
| `VALIDATION` | 入力の内容を確認してください。 | クライアントの不具合・改ざんの可能性。通常は起きない |
| `CART_EMPTY` | カートに商品がありません。 | ボタン自体を出さないので通常は起きない。ガードとして |
| `CART_EXPIRED` | カートの有効期限が切れました。お手数ですが、商品を選び直してください。 | Cookie 削除済み |
| `UNKNOWN` | エラーが発生しました。時間をおいて再度お試しください。 | 例外をログに |

---

## 7. 画面・コンポーネント設計（S-01〜S-06 の責務と props 境界）

### 7.1 画面ごとの構成

| 画面 | ファイル | 種類 | データ取得 | クライアント境界 | 失敗・空のとき |
| --- | --- | --- | --- | --- | --- |
| S-01 トップ | `app/page.tsx` | RSC | `getRecommendedProducts(4)` を非同期 RSC `RecommendedProducts` 内で（`Suspense` あり） | `ProductGallery` 等は使わず、`RecommendedProducts` だけ `FetchState` | 取得失敗でもヒーロー・カテゴリは表示（`FetchState` が `error` ならおすすめを出さない） |
| S-02 一覧 | `app/products/page.tsx` | RSC | `searchParams` を `await`。`category` が不正なら `notFound()`。`getProducts()`／`getProductsByCategory(slug)` | なし（`CategoryFilter` は `<Link>` だけ） | 0件 →「このカテゴリの商品はありません」＋すべて表示へのリンク。読み込み → `loading.tsx`。全体失敗 → `error.tsx` |
| S-03 詳細 | `app/products/[handle]/page.tsx` | RSC ＋ 一部 client | `params` を `await`。`getProduct(handle)`。`null` → `notFound()`。`generateMetadata` で title/description/OGP | `ProductGallery`、`ProductPurchasePanel`（その内側に `VariantSelector` 等） | 商品なし → 404。在庫切れはページ表示＋追加無効 |
| S-04 カート | `app/cart/page.tsx` ＋ `CartDrawer`（layout） | RSC の薄い入口 ＋ client | layout の `getCart()`（`no-store`）→ `CartUiProvider` の初期値 | `CartUiProvider` `CartDrawer` `CartView` `CartContents` ほか | 空 → `CartEmpty`（「カートは空です」＋商品を見る。購入に進むは出さない） |
| S-05 チェックアウト | （Shopify のドメイン） | 外部 | `beginCheckout()` が最新カートから `checkoutUrl` を取得・検証 | `CheckoutButton` | 失敗・`THROTTLED` →「チェックアウトに進めませんでした。時間をおいて再度お試しください。」 |
| S-06 注文完了 | （Shopify のサンクスページ） | 外部 | — | — | 自前で作らない |
| E-01 404 | `app/not-found.tsx` | RSC | — | — | メッセージ＋トップへのリンク |
| E-02 エラー | `app/error.tsx` | **client** | — | `reset()` を「もう一度試す」に | メッセージ＋「もう一度試す」＋トップへのリンク。内部情報は出さない |
| ローディング | `products/loading.tsx`、`products/[handle]/loading.tsx` | RSC | — | — | `Skeleton` を並べる |

- ルートレイアウト（`app/layout.tsx`）は `getCart()` → `<CartUiProvider initialCart={cart}>` で全体を包み、`Header`・`main`・`Footer`・`CartDrawer` を置く。`children` はスロットとして渡すので、ページの中身はサーバーのまま。
- `/cart/page.tsx` は `<CartView />`（client、`useCart()` を読む）を描くだけ。直接開いても layout が Cookie から最新を取得して初期値にするので、リロードしても残る。

### 7.2 コンポーネント一覧（責務と props 境界）

| コンポーネント | Server / Client | props（domain 型だけ） | 責務 | 知らないこと |
| --- | --- | --- | --- | --- |
| `Header` | Server | — | ロゴ・ナビ・`CartButton` | カートの中身 |
| `CartButton` | **Client**（境界の入口） | — | `useCart()` の `totalQuantity` をバッジ表示。クリックでドロワーを開く | カート ID・Shopify |
| `Footer` | Server | — | ブランド名・コピーライト | — |
| `CategoryFilter` | Server | `{ current: CategorySlug \| null }` | 「すべて／トップス／ボトムス／雑貨」を `<Link>` で。`aria-current="page"` | — |
| `ProductCard` | Server 互換 | `{ product: ProductSummary }` | 画像（`next/image` `fill`＋`sizes`）、商品名、`<Price>`、`soldOut` なら「SOLD OUT」バッジ。カード全体がリンク | variants の中身 |
| `ProductGrid` | Server | `{ products: readonly ProductSummary[] }` | 2列（モバイル）／3〜4列（タブレット以上） | — |
| `RecommendedProducts` | Server（async） | `{ limit: number }` | `getRecommendedProducts` を呼んで `FetchState` を出し分け | — |
| `ProductGallery` | **Client**（境界の入口） | `{ images: readonly ProductImage[]; title: string }` | メイン画像＋サムネイル切替（`useState` の index） | — |
| `ProductDescription` | Server 互換 | `{ html: SafeHtml }` | **`dangerouslySetInnerHTML` はここだけ** | — |
| `ProductPurchasePanel` | **Client**（境界の入口） | `{ product: Product }` | `Selection` state（`initialSelection` で初期化）、`useTransition` で `addToCart` 呼び出し、結果を `applyCart` してドロワーを開く | Shopify・Cookie |
| `VariantSelector` | Client（内側） | `{ groups: readonly OptionChoiceGroup[]; onSelect(name, value) ; disabled }` | オプショングループごとに選択肢ボタン。在庫なしは「在庫なし」を文字で併記 | ルール計算（`getOptionChoiceGroups` の結果を描くだけ） |
| `AvailabilityMessage` | Client（内側） | `{ addability: Addability }` | 追加できない理由の文言（`aria-live="polite"`） | — |
| `AddToCartButton` | Client（内側） | `{ addability: Addability; pending: boolean; onAdd }` | 無効条件・処理中表示（`disabled`＋「追加中…」） | — |
| `CartUiProvider` | **Client**（境界の入口） | `{ initialCart: Cart; children }` | `cart` state、ドロワー開閉、`notices`、`applyCart(cart, notices)` | カート ID・Shopify |
| `CartDrawer` | **Client**（境界の入口） | — | ネイティブ `<dialog>`＋`showModal()`。開閉は provider の state。中身は `CartContents` | — |
| `CartView` | Client（内側） | — | `/cart` ページ用。`useCart()` を見て `CartContents` か `CartEmpty` | — |
| `CartContents` | Client（内側） | `{ variant: "page" \| "drawer" }` | 行一覧・合計点数・小計・`CheckoutButton`・「買い物を続ける」 | — |
| `CartLineItem` | Client（内側） | `{ line: CartLine; pending: boolean; onQuantityChange; onRemove }` | 画像・商品名・色/サイズ・単価・`QuantityStepper`・行小計・在庫切れメッセージ | — |
| `QuantityStepper` | Client（内側） | `{ value: number; min; max; disabled; onChange(next) }` | −／＋。`canDecrement`／`canIncrement` で端で無効。`aria-label` 付き | — |
| `CheckoutButton` | Client（内側） | `{ disabled: boolean }` | `beginCheckout()` を呼び、成功で `window.location.assign(url)`。失敗は文言表示 | URL の組み立て |
| `CartNotice` | Client（内側） | `{ notices: readonly CartNotice[] }` | `aria-live="polite"` で「在庫の都合で数量を変更しました」等 | — |
| `Price` / `Button` / `Badge` / `Skeleton` / `VisuallyHidden` | 両方 | 表示だけ | 共通の見た目 | — |

### 7.3 props 境界のルール

1. **props はドメイン型だけ。** Shopify の `edges`／`node`／`gid://`／Zod の Raw 型を components に渡さない。
2. **components は `services/`・`mappers/`・`server/` を import しない。** 例外はカート操作のクライアント部品が `app/actions/cart` の Server Action を呼ぶことだけ。
3. **ルールは `domain/` の純粋関数を呼ぶだけ。** 「追加できるか」「＋が押せるか」「在庫なしはどれか」をコンポーネントの中に `if` で書かない。計算はすべて `domain/selection.ts`・`domain/cart.ts` に置き、単体テストする。
4. **`'use client'` は境界の入口ファイルだけ。** 入口は `CartUiProvider` `CartButton` `CartDrawer` `ProductPurchasePanel` `ProductGallery` `app/error.tsx` の6つ。
5. **`Product` を渡すのは詳細画面の `ProductPurchasePanel` だけ。** 一覧・トップには軽量な `ProductSummary` を渡す（variants を一覧に運ばない）。

### 7.4 バリエーション選択（サイズ×カラー）と在庫切れ制御のロジック位置

ロジックは **`domain/selection.ts` の純粋関数だけ** に置く。`VariantSelector` は結果を描くだけ。サーバー・クライアントの両方から同じ関数を呼び、単体テストで全パターンを固める。

**関数の動き（設計）**

| 関数 | 入力 | 出力 | 内容 |
| --- | --- | --- | --- |
| `initialSelection(product)` | `Product` | `Selection` | **値が1つだけのオプションは最初から選んだ状態**（例：サイズが「ONE SIZE」だけ、カラーだけの商品）。値が2つ以上あるオプションは未選択（`undefined` は持たない＝キーが無い） |
| `getOptionChoiceGroups(product, selection)` | `Product`・現在の `Selection` | `OptionChoiceGroup[]` | 各オプションの各値について、**他のオプションの選択を固定したとき**に在庫ありのバリエーションが存在するかを見る。存在して在庫あり → `"available"`、存在するが全部売れない → `"sold-out"`、バリエーション自体が無い → `"unavailable"`。`selected` を付ける |
| `resolveSelection(product, selection)` | 同上 | `SelectionResult` | 未選択のオプションがあれば `incomplete`＋欠けているオプション名の配列。全選択で一致するバリエーションがあれば、`availableForSale` により `ready` か `sold-out`。無ければ `no-variant` |
| `toAddability(result)` | `SelectionResult` | `Addability` | `ready` → `canAdd: true`＋`variantId`。`incomplete` → 文言「カラーとサイズを選んでください」（足りない名前を列挙。例：「カラーとサイズを選んでください」）。`sold-out` → 「この組み合わせは在庫切れです」。`no-variant` → 「この組み合わせは選べません」 |

**在庫なしの選択肢の見せ方（§0.4 ② の判断）**

- `sold-out` の選択肢ボタン：**押せる**（選択できる）。ボタン内に文字で「在庫なし」を併記し、`aria-label` にも含める（例：`サイズ M 在庫なし`）。取り消し線・薄い色だけで伝えない。
- 押して組み合わせが `sold-out` になると、ボタンの下に「この組み合わせは在庫切れです」が出て、「カートに追加」は無効になる。
- `unavailable` の選択肢（バリエーションが無い値）は通常のデータでは出ない【仮】。出た場合は同じく「在庫なし」と表示し、押しても `no-variant` になる。
- 初期状態（カラーもサイズも未選択）では、各値の在庫表示は「その値を使うバリエーションのどれかに在庫があるか」で判定する（例：Tシャツは M×ホワイトだけ在庫0なので、ホワイトは `available`、M は `available`。ホワイトを選んだ時点で M が `sold-out` になる）。
- 全バリエーション在庫切れの商品：すべての値が `sold-out`。ページは表示し、追加は常に無効。

**単体テスト（Vitest・node 環境）で固める表**

| # | ケース | 期待 |
| --- | --- | --- |
| 1 | カラー2 × サイズ3、M×ホワイトだけ在庫0 → ホワイト選択後 | サイズ M が `sold-out`、S・L が `available` |
| 2 | 同上で ホワイト＋M を選ぶ | `resolveSelection` が `sold-out`、文言「この組み合わせは在庫切れです」、`canAdd: false` |
| 3 | 同上で ブラック＋M を選ぶ | `ready`、`canAdd: true`、`variantId` が M×ブラックのもの |
| 4 | 未選択（カラー・サイズ両方） | `incomplete`、missing は `["カラー","サイズ"]`、文言「カラーとサイズを選んでください」 |
| 5 | カラーだけの商品（雑貨） | `initialSelection` が空、カラー選択で `ready`。missing は `["カラー"]` |
| 6 | サイズが「ONE SIZE」だけ・カラー2色 | `initialSelection` でサイズが最初から選択済み。カラーを選べば `ready` |
| 7 | 全バリエーション在庫切れ | 全値 `sold-out`、全組み合わせで `sold-out` |
| 8 | `isSoldOut(product)` | `variants.every(v => !v.availableForSale)` と一致（テスト 7 で true、1 で false） |
| 9 | `canIncrement(10)` / `canDecrement(1)` | `false` / `false`。`canIncrement(9)` / `canDecrement(2)` は `true` |
| 10 | `buildCart(lines)` | `totalQuantity` と `subtotal` が行から計算される（行の合計と一致） |

> **なぜ？（自分の言葉で説明する用）**
> 「サイズとカラーの選び方と在庫切れの判定は、画面のコンポーネントではなく純粋な関数に出しました。理由は、同じ計算を画面のあちこちに書くと、どこか1か所だけ間違えたときに『在庫なしと表示されたのに追加できる』のような矛盾が起きるからです。関数にすれば、色が2つ・サイズが3つ・在庫0が1つ、といった組み合わせをテストで全部確かめられます。画面はその結果をボタンに描くだけです。在庫がない選択肢も、あえて選べるようにしています。選べなくすると『この組み合わせは在庫切れです』を出す場面がなくなるのと、押せないボタンは読み上げやキーボード操作で理由が分かりにくいからです。押せて、文字で『在庫なし』と出て、追加ボタンが無効になる、という形にしています。」

---

## 8. 実装ステップ分割案（1ステップ＝1ブランチ＝1PR）

### 8.1 全体方針

- **8ステップ**。各ステップは単体で main にマージでき、アプリが壊れない（前のステップの上に積み上げる）。
- 1ステップ＝1ブランチ＝1PR。ブランチ名 `feat/step-01-...`。コミットは Conventional Commits、PR は **マージコミット**（チャートサイトと同じ進め方）。
- 各ステップの手順書（`guide/stepNN.md`）に含めるもの【次の工程で Claude Code に作らせる】：①このステップの目的と完了条件 ②作るファイルの**全文**と解説 ③実行するコマンドの**目的** ④動作確認の手順と期待結果 ⑤コミット文・PR 文（タイトルと本文の下書き）。
- 順番の考え方：**通信と型（1〜3）→ 画面（4）→ ルール（5）→ セキュリティ境界（6）→ UI（7）→ 仕上げ（8）**。サーバー側の境界（6）を先に固めてから画面（7）を載せるので、UI の実装中にセキュリティを考えなくてよい。

### 8.2 ステップ一覧

| Step | ブランチ例 | PR タイトル例 | 主に作るもの | 完了の確認 |
| --- | --- | --- | --- | --- |
| 1 | `feat/step-01-foundation` | `chore: set up Next.js + TypeScript + CI and Shopify GraphQL client` | 初期化・CI・`env.ts`・`client.ts`・`errors.ts` | lint / typecheck / test / build が通る。実ストアへ疎通 |
| 2 | `feat/step-02-domain-mappers` | `feat: add domain types, zod schemas and mappers for products` | `domain/`（ids・money・product・category・result）・`schemas.ts`・`mappers/`・fixture・単体テスト | fixture → `Product` のテストが通る |
| 3 | `feat/step-03-catalog` | `feat: add catalog data access with caching and error mapping` | `documents/products.ts`・`collections.ts`・`server/catalog.ts`・`app-error.ts` | 一覧・カテゴリ・詳細が取れる。エラー分類のテスト |
| 4 | `feat/step-04-catalog-ui` | `feat: add home, product list and detail pages with loading and 404` | `layout.tsx`・`Header`/`Footer`・`ProductCard`/`Grid`/`CategoryFilter`・S-01/S-02/S-03 の静的表示・`loading`/`not-found`/`error`・`next.config.ts` images | 375px で一覧→詳細が見られる。404・SOLD OUT・0件表示 |
| 5 | `feat/step-05-variant-selection` | `feat: add variant selection logic and product purchase panel` | `domain/selection.ts`＋テスト・`VariantSelector`・`AvailabilityMessage`・`ProductPurchasePanel` の骨組み・`ProductGallery` | 在庫なし表示・文言・追加ボタンの活性条件。テスト全通過 |
| 6 | `feat/step-06-cart-server` | `feat: add cart cookie, cart service and server actions with HttpOnly boundary` | `documents/cart.ts`・cart スキーマ・`mappers/cart.ts`・`domain/cart.ts`・`cart-cookie.ts`・`server/cart.ts`・`app/actions/cart.ts` | 追加・数量変更・削除が Shopify に反映。Cookie 属性・失効復帰・`warnings` 変換 |
| 7 | `feat/step-07-cart-ui` | `feat: add cart drawer, cart page and checkout handoff` | `CartUiProvider`・`CartButton`・`CartDrawer`・`CartView`・`CartContents`・`CartLineItem`・`QuantityStepper`・`CheckoutButton`・`CartNotice`・`AddToCartButton` 接続 | 詳細→追加→ドロワー→`/cart`→テスト決済で注文完了。キーボードのみで一周 |
| 8 | `feat/step-08-polish` | `docs: polish metadata, accessibility and README for release` | metadata/OGP・JSON-LD（任意）・a11y/Lighthouse 調整・README（構成図・環境変数・スクショ・リンク） | 要件 §4.3 の受け入れ条件を全チェック。Lighthouse 目標達成。CI green |

### 8.3 各ステップの詳細

#### Step 1 — 基盤・CI・Shopify 疎通（`feat/step-01-foundation`）
- **やること**：Next.js（App Router・`src/`・TypeScript strict・ESLint・`@/*` → `src/*`）の初期化、Prettier、Vitest（`environment: node` 既定。コンポーネントテスト用に `jsdom` をファイル単位で指定）、`package.json` の scripts（`dev` `build` `lint` `typecheck` `test`）、`.gitignore`（`.env*.local`）、`.env.example`、GitHub Actions `ci.yml`。
  - `services/shopify/env.ts`：`getShopifyEnv()` が**呼ばれた時点で** `SHOPIFY_STORE_DOMAIN`／`SHOPIFY_STOREFRONT_ACCESS_TOKEN`／`SHOPIFY_API_VERSION`（既定 `2026-10`）を検証して返す。`import "server-only"`。`NEXT_PUBLIC_` は使わない。
  - `services/shopify/errors.ts` と `client.ts`：`graphqlFetch<T>({ document, variables, operationName, cache })` の最小形。ヘッダ・タイムアウト・`errors` の `extensions.code` 分類・HTTP エラー分類。
  - 疎通：実ストアに `{ shop { name } }` を投げるスクリプトまたは手動テスト（CI ではスキップ）。
- **完了条件**：`npm run dev` でトップが表示される／`lint` `typecheck` `test` `build` が通る／PR で CI が回る／`.env.local` を入れるとストア名が取れる。
- **テスト**：`env.ts`（未設定時に分かるエラーになる、既定バージョン）／`client.ts`（`fetch` モックで 200・GraphQL `errors`・HTTP 500・タイムアウトの分類）。
- **学べること**：App Router の最小構成、サーバー専用環境変数の境界、遅延検証で CI を壊さない方法。

#### Step 2 — ドメイン型とマッパー（`feat/step-02-domain-mappers`）
- **やること**：`domain/ids.ts`・`money.ts`・`product.ts`・`category.ts`・`result.ts`。`services/shopify/schemas.ts` の Product 系 Raw スキーマ（`rawMoneySchema` `rawImageSchema` `rawProductSchema` ほか）。`mappers/money.ts`・`image.ts`・`product.ts`・`sanitize.ts`（`ProductDescription` は Step 4 なので、ここでは `sanitizeDescription` の関数とテストだけ）。`test/fixtures/shopify/` に実レスポンス由来の fixture JSON（Tシャツ＝在庫0が1つ、カラーだけの商品、ONE SIZE の商品）。
- **完了条件**：fixture を `rawProductSchema.parse` → `mapProduct` して `Product` ができる単体テストが通る（金額 `"3800.0"` → `3800`／通貨 JPY 以外で例外／`altText: null` のフォールバック／`availableForSale: false` の保持／`isSoldOut` の導出）。`formatMoney` と `parseCheckoutUrl` のテスト。
- **学べること**：ブランド型、Zod の `z.infer`、mapper を純粋関数にして fixture でテストする形。

#### Step 3 — カタログ取得層（`feat/step-03-catalog`）
- **やること**：`documents/fragments.ts`（`ProductCardFields` `VariantFields`）、`products.ts`（`PRODUCTS` `PRODUCT_BY_HANDLE`）、`collections.ts`（`COLLECTIONS` `COLLECTION_PRODUCTS`）。`mappers/collection.ts`。`server/catalog.ts`：`getProducts()` `getProductsByCategory(slug)` `getProduct(handle)` `getCollections()` `getRecommendedProducts(limit)`。キャッシュ指定（§6.1 の表どおり `next: { revalidate, tags }`）。`server/app-error.ts` の `toAppError(err): AppError` と伏せたログ。
- **完了条件**：開発ストアから一覧・カテゴリ別・詳細が取れる／存在しない handle で `null`／`THROTTLED`・ネットワーク失敗・Zod 失敗がそれぞれ `AppError` に変換されるテスト／環境変数なしで `next build` が通る。
- **学べること**：Next.js のデータキャッシュ（`revalidate`・`tags`）、`cache: "no-store"`、API のエラーを画面用のエラーに翻訳する層。

#### Step 4 — トップ・一覧・詳細の表示（`feat/step-04-catalog-ui`）
- **やること**：`globals.css`（リセット＋デザイントークン：色・余白・文字サイズ・角丸、ブレークポイント 767px/768px）、`layout.tsx`（フォントは `next/font` で 1 ファミリー【仮】。この時点では CartUiProvider をまだ置かず、Step 7 で追加）、`Header`／`Footer`、`ui/`（`Price` `Badge` `Skeleton` `Button`）、`ProductCard` `ProductGrid` `CategoryFilter` `RecommendedProducts`。S-01：ヒーロー・カテゴリ導線・おすすめ（`<Suspense>`＋`FetchState`）。S-02：`searchParams` を `await`、`category` の検証、0件表示、SOLD OUT バッジ。S-03：`ProductGallery`（表示のみ。サムネ切替はここで入れてよい）・`ProductDescription`・商品情報（選択 UI は Step 5）。`loading.tsx` 2つ、`not-found.tsx`、`error.tsx`。`next.config.ts` の `images.remotePatterns` に `cdn.shopify.com`。`generateMetadata`（全ページ title/description、詳細は商品名・価格・OGP 画像）。
- **完了条件**：モバイル 375px で一覧→詳細が回れる／存在しない handle・不正な `category` で 404／全在庫切れ商品に SOLD OUT／0件のカテゴリで「このカテゴリの商品はありません」＋一覧へのリンク／画像の CLS が出ない（aspect-ratio の枠）。
- **学べること**：RSC、`await params` / `await searchParams`、`notFound()`、`generateMetadata`、`next/image` の `fill` と `sizes`、エラーバウンダリ。

#### Step 5 — バリエーション選択ロジック（`feat/step-05-variant-selection`）
- **やること**：`domain/selection.ts` の4関数と単体テスト（§7.4 の10ケース以上）。`VariantSelector`・`AvailabilityMessage`・`AddToCartButton`（まだ `onAdd` は空でもよい）を `ProductPurchasePanel`（`'use client'`）に組み込む。選択状態は `useState<Selection>`、`initialSelection` で初期化。`getOptionChoiceGroups` の結果を `VariantSelector` に、`toAddability(resolveSelection(...))` の結果を `AvailabilityMessage` と `AddToCartButton` に渡す。
- **完了条件**：在庫0の組み合わせがボタン上で「在庫なし」と分かる（文字・読み上げ）／未選択で「カラーとサイズを選んでください」／在庫切れの組み合わせで「この組み合わせは在庫切れです」＋追加ボタン無効／在庫ありの組み合わせで追加ボタンが有効／ONE SIZE・カラーだけの商品が正しく動く。
- **学べること**：判別共用体、UI からルールを純粋関数に出す、`aria-pressed`・`aria-live`・読み上げテキスト。

#### Step 6 — カートのセキュリティ境界（`feat/step-06-cart-server`）
- **やること**：`documents/cart.ts`（`CART` `CART_CREATE` `CART_LINES_ADD` `CART_LINES_UPDATE` `CART_LINES_REMOVE`）と Cart 系 Zod スキーマ。`domain/cart.ts`（`buildCart`・数量ルール・`CartNotice`）。`mappers/cart.ts`（`mapCart`・`warningsToNotices`・`extractCartId`・`parseCheckoutUrl` の適用）と fixture テスト。`server/cart-cookie.ts`。`server/cart.ts`（§2.5 の流れ：`getCart` は `cache()`＋`no-store`、`addVariantToCart` の失効時再作成、`updateLineQuantity`／`removeLine` の lineId 存在確認、`createCheckoutUrl`）。`app/actions/cart.ts`（4つの Server Action。入力 Zod → `server/` → `ActionResult` に畳む。`revalidatePath` は呼ばない）。
- **完了条件**：ブラウザの開発者ツールで、追加・数量変更・削除のたびに Shopify 側の下書きカートと一致する／Cookie `mono_cart` に `HttpOnly` `SameSite=Lax` `Max-Age=30日`（本番 `Secure`）が付く／Server Action の返り値にカート ID が含まれない／`quantity: 0` や `11`、存在しない `lineId` は `VALIDATION` で弾かれる／失効カート（Cookie に適当な値を入れる）で読み取りは空カート、追加は新カート作成になる／`warnings` が `CartNotice` になるテスト／`THROTTLED` は自動再試行しない。
- **学べること**：HttpOnly Cookie、`server-only`、Server Actions の同一オリジン検査、`React.cache()`、秘密のログ伏せ、外部 ID を引数で受け取らない設計。

#### Step 7 — カートUI（`feat/step-07-cart-ui`）
- **やること**：`CartUiProvider` を `layout.tsx` に追加（`getCart()` → `initialCart`）。`CartButton`（件数バッジ。0 のときは非表示【仮】）、`CartDrawer`（ネイティブ `<dialog>`＋`showModal()`、`Esc` で閉じる、閉じたらフォーカスを `CartButton` に戻す、開いている間は背景スクロールを止める）、`CartView`・`/cart/page.tsx`、`CartContents`、`CartLineItem`、`QuantityStepper`、`RemoveLineButton`、`CheckoutButton`、`CartNotice`、`CartEmpty`。`ProductPurchasePanel` の `onAdd` を `addToCart` に接続：`useTransition` 中はボタン無効＋「追加中…」、成功で `applyCart` ＋ ドロワーを開く、失敗で `AvailabilityMessage` の下にエラー文言。`CheckoutButton` は `beginCheckout()` → `{ok:true}` なら `window.location.assign(url)`、失敗なら文言を表示。
- **完了条件**：詳細→追加→ドロワーが開く→バッジが増える→`/cart` を直接開いても同じ内容→リロードしても残る→数量 −／＋（1 と 10 で端のボタン無効）→削除→空になったら `CartEmpty` で「購入に進む」が消える→購入に進むで Shopify チェックアウト→テストカード「1」で注文完了。`Esc` で閉じてフォーカスが戻る。キーボードだけ（Tab・Enter・Space・Esc）で一周できる。
- **学べること**：クライアント境界の設計（provider＋スロット）、`useTransition` の pending、`<dialog>` のフォーカス管理、`aria-live`、同じ UI をドロワーとページで共有する。

#### Step 8 — 仕上げ・品質（`feat/step-08-polish`）
- **やること**：全ページの metadata・OGP・X カード確認、商品詳細の JSON-LD `Product`（任意）、Lighthouse（モバイル）計測と改善（画像 `sizes`・遅延読み込み・フォント・未使用 JS）、a11y パス（コントラスト 4.5:1、フォーカスリング、タップ 44×44px、見出し順、ランドマーク）、`next.config.ts` のセキュリティヘッダ【仮】、README（起動方法・環境変数・構成図・スクリーンショット・要件定義書と設計書へのリンク・キャッシュの反映時間の注意）、`npm audit`、要件定義書 §4.3 の受け入れ条件チェック。
- **完了条件**：受け入れ条件がすべてチェックできる／Lighthouse 目標（Performance 85・Accessibility 90・Best Practices 90・SEO 90）／CI green／README が第三者に読んで分かる。
- **学べること**：計測してから直す、ドキュメントで設計を伝える。

### 8.4 次の工程（手順書づくり）への申し送り

- 参考実装は git 管理外の別フォルダ（例：`shopify-headless-storefront-reference`）に置き、本人のリポジトリ（例：`shopify-headless-storefront`）に `guide/README.md`＋`guide/step01.md`〜`step08.md` を置く（チャートサイトと同じ形）。
- 手順書は **1ステップ＝1ブランチ＝1PR** で、各 `stepNN.md` に「目的・作るファイル全文・コマンドと目的・動作確認・コミット文・PR 文」を入れる。
- 大野さんは git / npm の操作は自分で行う。詰まったときは答えではなく理由から説明する（2026-12-16 の希望）。
- Step 1 の手順書に、Shopify 開発ストアと Headless チャネルの準備（要件定義書 §7）が終わっている前提と、`.env.local` に何を入れるかを明記する。

---

## 9. 未決事項・要確認

| # | 項目 | この設計での扱い | 大野さんに確認したいこと |
| --- | --- | --- | --- |
| 1 | トークンの環境変数名 | **`SHOPIFY_STOREFRONT_ACCESS_TOKEN`**（`NEXT_PUBLIC_` なし・サーバー専用）。要件定義書 §7.5 の `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` を上書き | この名前でよいか。**推奨：このまま**（ブラウザに渡す必要がない） |
| 2 | 在庫なしの選択肢 | **押せる＋「在庫なし」を文字表示＋追加ボタン無効** | 要件定義書の「在庫切れは選べない」を「押せるが追加できない」に読み替えてよいか。**推奨：このまま**（「この組み合わせは在庫切れです」に到達できる） |
| 3 | Next.js / React / TypeScript の正確なバージョン | 16 系 / 19 系 / 5 系【仮】 | Step 1 の手順書を作るときに最新安定を確認して固定する。設計は特定バージョンに依存しない |
| 4 | 商品説明の許可タグ | `p br strong em ul ol li h2 h3 h4 blockquote a`（`a` は https のみ）【仮】 | これでよいか。Shopify の商品説明で使っているタグを確認して足してもよい |
| 5 | `sanitize-html` の追加 | 依存に追加（本番依存） | OK か（代替：`isomorphic-dompurify`／`html-react-parser` で dangerouslySetInnerHTML 自体を使わない案もある） |
| 6 | Cookie 名・有効期限 | `mono_cart`・30日【仮】 | 名前も含めて仮置き。変えたければここで |
| 7 | ルートレイアウトで全ページが動的レンダリングになる件 | 許容（データキャッシュは効く）。PPR は Phase 2 | この割り切りでよいか |
| 8 | カテゴリの表示名の正 | `domain/category.ts` の `CATEGORY_LABELS` を正とし、コレクション名は参考程度【仮】 | コレクション名（管理画面で変えられる）に合わせる方がよければ変更可 |
| 9 | リポジトリ名 | `shopify-headless-storefront`【仮】（要件定義書 §9 #10） | Step 1 の前に決める |
| 10 | デプロイ | Vercel Hobby を想定（環境変数は Vercel の Project Settings に登録） | ローカルのみでも可。どちらで進めるか |
| 11 | 要件定義書 §9 の仮置き（ブランド名・商品ラインナップ等） | この設計では仮のまま進められる（依存しない） | 変更があれば要件定義書側を直してから実装へ |

---

## 10. 面接・記事で使う「設計の言語化」メモ

### 10.1 30秒で言うなら

> 「設計でいちばん気をつけたのは、境界を3つに分けたことです。1つ目は型の境界で、Shopify から来る JSON を Zod で確認し、変換層でアプリの型に直してから画面に渡しました。画面は Shopify の形を知りません。2つ目はセキュリティの境界で、カート ID の合鍵部分（`?key=`）は HttpOnly Cookie に置き、カートの操作はサーバー側の Server Actions だけで行います。ブラウザから送れるのは商品 ID と数量だけで、カート ID は送れません。3つ目はキャッシュの境界で、商品は短時間キャッシュし、カートは常に最新を取ります。どの判断にも『なぜそうしないか（不採用案）』を用意してあります。」

### 10.2 想定質問と答えの骨格

| 質問 | 答えの骨格 |
| --- | --- |
| なぜ変換層（mapper）を挟む？ | 外部の不確実なデータ（文字列の金額・null・API の項目名の変化）を1か所に閉じ込めるため。画面はドメインの型だけを知る。変換層は純粋関数なので fixture でテストできる |
| なぜ Zod？TypeScript の型で足りないの？ | 型はコンパイル時に消える。API のレスポンスは実行時に形が違うかもしれないので、境界で実行時検証が必要。Zod はスキーマから型も推論できる |
| なぜ公式 SDK や自動型生成を使わなかった？ | 今回は型と検証の境界を自分の手で引くのが目的だったので、`fetch` と Zod で書いた。実務のチームなら公式クライアントや GraphQL Code Generator を入れる方が保守は楽、という判断もできる |
| なぜカート ID を HttpOnly Cookie に？ | `?key=` はカートを操作する合鍵。localStorage だと XSS で読まれる。HttpOnly にすれば JavaScript から読めず、サーバー側でしか使えない |
| なぜ Server Actions で、`/api` ではない？ | 公開エンドポイントを増やさず、型付きで呼べて、Next.js が同一オリジンを検査してくれる。カート ID を引数で受け取らないので、他人のカートを指定しようがない |
| CSRF は？ | Server Actions の同一オリジン検査＋Cookie の `SameSite=Lax`。POST の公開 API を持たない |
| なぜ商品はキャッシュしてカートはしない？ | 商品はみんなが見る同じデータで、少し古くても困らない。カートは自分だけの書き換わるデータで、古いと数量や在庫がズレる |
| なぜルートレイアウトで Cookie を読んで動的にした？ | ヘッダーにカート件数バッジを出すと全ページでカートを見る必要がある。商品データは `fetch` のデータキャッシュに乗るので、リクエストごとに Shopify を叩くのはカートだけ。将来は PPR でバッジだけを動的にできる |
| 在庫切れの選択肢を押せるようにしたのはなぜ？ | `disabled` にすると「この組み合わせは在庫切れです」に行き着けない。押せる・文字で在庫なし・追加ボタン無効なら、見た目でも読み上げでも伝わる |
| なぜ CSS Modules？ | チャートサイトからの継続で学習コストがゼロ。JSX にクラス文字列が混ざらず、型と境界のコードが読みやすい。チームなら Tailwind も有力 |
| 一番工夫したところは？ | バリエーション選択のルールを純粋関数に出したこと（テストで在庫の組み合わせを全部固めた）と、カート ID を型にも引数にも登場させないようにしたこと【実装後、体験に差し替える】 |
| もしチームでやるなら何を変える？ | GraphQL の型をスキーマから自動生成する、Tailwind＋デザイントークンでデザイナーと揃える、Playwright で購入導線の E2E、CSP と PPR を入れる。依存のルールを ESLint で機械的に守らせる |

### 10.3 note 連載「設計編」の切り口メモ【仮】

- タイトル案：「Shopify × Next.js でヘッドレスECを0から作る #3 — 型の境界・変換層・カートID を守る設計」
- 見せる図：§2.1 の層の図、§6.4 のセキュリティ境界図、§2.5 の追加シーケンス。
- 見せるコード：【変換層なし → あり】の比較（§2.3）、`Addability` の判別共用体（§4.6）、Cookie 属性の表（§6.3）。
- 伝える一言：「API を呼んで画面に出す」の間に、検証と翻訳と秘密の分離を挟むと、変更に強くて説明できる設計になる。

---

## 11. 用語ミニ辞典（設計編で増える言葉）

| 用語 | やさしい説明 | この設計での位置 |
| --- | --- | --- |
| RSC（React Server Components） | サーバー側で画面を組み立てる部品。ブラウザに JS を送らない | 一覧・詳細・トップ |
| Client Component | `'use client'` を付けた境界から先。ブラウザで動く（状態・イベント） | カート UI・バリエーション選択・ギャラリー |
| Server Actions | サーバー側で動く関数を、クライアントから型付きで呼ぶ仕組み | カートの追加・変更・削除・購入に進む |
| ブランド型 | 「ただの文字列」に目印を付けて、別の意味の文字列と取り違えないようにする型 | `VariantId` `CartId` `SafeHtml` など |
| 判別共用体 | `kind` や `status` で「今どれなのか」が1つに決まる型。あり得ない組み合わせを作れない | `FetchState` `ActionResult` `SelectionResult` `Addability` |
| Zod | 実行時にデータの形を検証するライブラリ。検証スキーマから型も作れる | `services/shopify/schemas.ts` |
| Mapper（変換層） | 外部の形（Raw）をアプリの形（ドメイン型）に翻訳する純粋関数 | `mappers/` |
| Raw 型 | Shopify のレスポンスの形そのままの型。UI には渡さない | `schemas.ts` が作る |
| HttpOnly Cookie | JavaScript から読めない Cookie | カート ID の保管場所 |
| `SameSite=Lax` | 他サイトからの通常の遷移では送るが、他サイトからの POST などには付けない Cookie 属性 | チェックアウトから戻る遷移と CSRF 対策の両立 |
| データキャッシュ | Next.js が `fetch` の結果をサーバー側に持っておく仕組み。`revalidate` で再取得の間隔 | 商品一覧・詳細 |
| `revalidate` / `tags` | キャッシュを何秒で取り直すか／まとめて無効化するための名札 | §6.1 の表 |
| `no-store` | キャッシュしない指定 | カート |
| `server-only` | サーバー以外から import されたらビルドエラーにするパッケージ | `env.ts` `client.ts` `cart-cookie.ts` `server/` |
| `useTransition` | サーバーとの通信中（pending）を画面で扱える React の仕組み | 追加ボタン・数量変更・購入に進む |
| `<dialog>` | ブラウザ標準のダイアログ。`showModal()` でフォーカス管理・`Esc`・背景の不活性化を任せられる | カートドロワー |
| `aria-live` | 読み上げに「今、内容が変わった」と伝える属性 | 追加・削除・在庫調整の通知、追加できない理由 |

---

## 12. 参考リンク（2026-12-19 時点で確認）

- Storefront API `Product`（`availableForSale`・`options`・`selectedOrFirstAvailableVariant` ほか）: https://shopify.dev/docs/api/storefront/2026-10/objects/Product
- Storefront API `ProductOption`（`optionValues`、`values` は非推奨）: https://shopify.dev/docs/api/storefront/2026-10/objects/ProductOption
- Storefront API `ProductOptionValue`: https://shopify.dev/docs/api/storefront/2026-10/objects/ProductOptionValue
- Storefront API `cartCreate`: https://shopify.dev/docs/api/storefront/2026-10/mutations/cartCreate
- Storefront API `cartLinesUpdate`: https://shopify.dev/docs/api/storefront/2026-10/mutations/cartLinesUpdate
- Cart API の使い方（作成・更新・`checkoutUrl`）: https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage
- 旧 Checkout API から Cart API への移行（`userErrors` は `CartUserError`、`cartLines*` の対応）: https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/migrate-to-cart-api
- バリエーション選択の考え方（Hydrogen の解説。`optionValues` を使う・在庫なしの値の扱いの参考）: https://shopify.dev/docs/storefronts/hydrogen/products
- Storefront API のバージョニング（最新安定 `2026-10`）: https://shopify.dev/docs/api/usage/versioning
- Storefront API のアクセススコープ: https://shopify.dev/docs/api/usage/access-scopes
- Next.js ドキュメント: https://nextjs.org/docs
- Zod: https://zod.dev
- Vitest: https://vitest.dev
- Testing Library: https://testing-library.com/docs/react-testing-library/intro/
- sanitize-html: https://github.com/apostrophecms/sanitize-html
