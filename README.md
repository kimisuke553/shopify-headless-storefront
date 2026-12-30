# MONO & CO. ヘッドレスストア

Shopify の **Storefront API** と **Next.js（App Router）＋ TypeScript** で作った、学習用のヘッドレスECです。
「商品を選ぶ → カートに入れる → Shopify のチェックアウトに渡す」までの一続きの流れだけを、型安全に作っています。

- 要件定義書：[docs/01-requirements.md](docs/01-requirements.md)
- 設計書：[docs/02-design.md](docs/02-design.md)
- 作り方の手順書：[steps/README.md](steps/README.md)

## スクリーンショット

開発ストアにつないで、モバイル幅 375px で撮影したものです（商品画像は未登録のため「画像なし」と出ています）。

| トップ                                                  | 商品一覧                                                       |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| ![トップ（モバイル幅 375px）](docs/screenshots/top.png) | ![商品一覧（モバイル幅 375px）](docs/screenshots/products.png) |

| 商品詳細（在庫なしの選択肢が見える）                                         | カートドロワー                                                                     |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ![商品詳細。サイズ M に「在庫なし」と出ている](docs/screenshots/product.png) | ![カートドロワー。商品1点と小計、「購入に進む」](docs/screenshots/cart-drawer.png) |

## 使っている技術

| 分類           | 技術                                                        |
| -------------- | ----------------------------------------------------------- |
| フレームワーク | Next.js 16（App Router・Server Components・Server Actions） |
| 言語           | TypeScript（strict）                                        |
| 外部 API       | Shopify Storefront API 2026-10（GraphQL）                   |
| 実行時の検証   | Zod                                                         |
| スタイル       | CSS Modules                                                 |
| テスト         | Vitest ＋ Testing Library                                   |
| 品質           | ESLint（flat config）・Prettier・GitHub Actions             |

## はじめかた

必要なもの：Node.js 22 系（`.nvmrc`）、Shopify の開発ストアと Headless チャネルの Public access token。

1. 依存パッケージを入れる

   ```bash
   npm install
   ```

2. `.env.example` をコピーして `.env.local` を作り、値を入れる（下の「環境変数」）
3. Shopify とつながるか確認する

   ```bash
   npm run shopify:ping
   ```

4. 開発サーバーを起動して http://localhost:3000 を開く

   ```bash
   npm run dev
   ```

## 環境変数

`.env.local` に書きます。このファイルは Git に入りません（`.gitignore`）。

| 名前                              | 必須 | 例                          | 説明                                                               |
| --------------------------------- | ---- | --------------------------- | ------------------------------------------------------------------ |
| `SHOPIFY_STORE_DOMAIN`            | 必須 | `your-store.myshopify.com`  | 開発ストアのドメイン。`https://` は付けない                        |
| `SHOPIFY_STOREFRONT_ACCESS_TOKEN` | 必須 | （Headless チャネルで発行） | Public access token。**`NEXT_PUBLIC_` を付けない**（サーバー専用） |
| `SHOPIFY_API_VERSION`             | 任意 | `2026-10`                   | 空なら `2026-10`                                                   |

- 環境変数を読むのは `src/services/shopify/env.ts` だけです（`server-only` 付き）。ブラウザ向けの JavaScript にトークンは入りません。
- 値が足りないときは、最初に Shopify へ問い合わせた時点で「どの名前が足りないか」だけをログに出して止まります（値そのものは出しません）。
- `npm run build` は環境変数なしでも通ります（CI のため）。

## スクリプト

| コマンド               | 内容                                          |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | 開発サーバー                                  |
| `npm run build`        | 本番ビルド（環境変数なしでも通る）            |
| `npm run start`        | ビルドしたものを起動                          |
| `npm run lint`         | ESLint（層の依存ルール R1・R3・R4 も検査）    |
| `npm run typecheck`    | 型チェック（`next typegen` → `tsc --noEmit`） |
| `npm run test`         | Vitest（単体テスト・部品テスト）              |
| `npm run format`       | Prettier で整形                               |
| `npm run shopify:ping` | Shopify との疎通確認（`.env.local` が必要）   |

## 構成

```
ブラウザ
  │  ページの表示（Server Components）／カート操作（Server Actions：同じオリジンへの POST）
  ▼
Next.js（このリポジトリ）
  ├─ src/app/               ページ・レイアウト・Server Actions（app/actions/cart.ts）
  ├─ src/components/        描画だけ。props は domain の型
  ├─ src/server/            ユースケース（catalog.ts・cart.ts・cart-cookie.ts）  ← server-only
  ├─ src/mappers/           Shopify の形 → domain の形に変える純粋関数
  ├─ src/services/shopify/  GraphQL・fetch・Zod・環境変数                      ← server-only
  └─ src/domain/            型とルール（依存ゼロ）
  │
  ▼  HTTPS（トークンはサーバーからだけ送る）
Shopify Storefront API 2026-10 ──▶ 購入に進む：Shopify のチェックアウト（同じタブで移動）
```

- 依存は上から下への一方通行です（設計書 §2.1 の R1〜R6）。R1・R3・R4 は ESLint の `no-restricted-imports` で機械的に検査します。
- カート ID（秘密の `key=` を含む）は **HttpOnly Cookie（`mono_cart`、30日）** にだけ置き、ブラウザの JavaScript・Server Action の引数・返り値には出しません。ただし、カートの行 ID（`gid://shopify/CartLine/…?cart=…`）には、`key=` を除いたカートの識別子が含まれます。
- 商品説明の HTML は `sanitize-html` の許可リストで消毒してから表示します（`dangerouslySetInnerHTML` は `ProductDescription` の1か所だけ）。

## Shopify で商品を変えたときの反映

Webhook は使わず、時間で反映します。

| データ                       | 反映までの時間                |
| ---------------------------- | ----------------------------- |
| 商品詳細                     | 最大 60 秒                    |
| 商品一覧・カテゴリ・おすすめ | 最大 5 分                     |
| 特集（一覧・詳細）           | 最大 5 分                     |
| カート                       | すぐ（毎回 Shopify から取得） |

## うまく動かないとき

| 症状                                   | 確認すること                                                               |
| -------------------------------------- | -------------------------------------------------------------------------- |
| `shopify:ping` で 401 / 403            | トークンの貼り間違い。Headless チャネルの **Public** access token か       |
| `shopify:ping` は通るが商品が 0 件     | 商品を Headless チャネル（販売チャネル）に公開しているか                   |
| 画面に「ページを表示できませんでした」 | サーバーのログ（`npm run dev` のターミナル）の `[UNAUTHORIZED]` などを見る |
| `.env.local` を直したのに変わらない    | 開発サーバーを止めて起動し直す                                             |

## デプロイ（任意：Vercel）

ローカルで完成させるのが本線です。公開して見せたいときだけ行ってください。

1. GitHub のリポジトリを Vercel の「Add New… → Project」で取り込む（Framework は自動で Next.js になる）
2. 「Environment Variables」に `SHOPIFY_STORE_DOMAIN`・`SHOPIFY_STOREFRONT_ACCESS_TOKEN`（必要なら `SHOPIFY_API_VERSION`）を入れる
3. Deploy。公開 URL で受け入れ条件（要件定義書 §4.3）をもう一度確認する

## あえてやらないこと

会員登録・自社決済フォーム・多言語・検索や並び替え・在庫数の実数表示などは作りません。理由は要件定義書 §5 にまとめています。
