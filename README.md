# MONO & CO. ヘッドレスストア

Shopify Storefront API と Next.js（App Router）＋ TypeScript で作る、学習用のヘッドレスECです。

## 必要なもの

- Node.js 22 系（`.nvmrc`）
- Shopify 開発ストアと Headless チャネルの Public access token

## はじめかた

1. `.env.example` をコピーして `.env.local` を作り、値を入れる
2. `npm install`
3. `npm run shopify:ping` で Shopify との疎通を確認する
4. `npm run dev` で http://localhost:3000 を開く

## スクリプト

| コマンド               | 内容                                          |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | 開発サーバー                                  |
| `npm run lint`         | ESLint                                        |
| `npm run typecheck`    | 型チェック（`next typegen` → `tsc --noEmit`） |
| `npm run test`         | Vitest                                        |
| `npm run build`        | 本番ビルド（環境変数なしでも通る）            |
| `npm run shopify:ping` | Shopify との疎通確認（`.env.local` が必要）   |
