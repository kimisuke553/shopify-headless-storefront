# Step 1：土台づくり（Next.js・TypeScript・CI と Shopify への接続）

> ブランチ：`feat/step-01-foundation`
> 対応する設計書：§0.4, §1, §2.1, §3, §5.1, §5.4, §6.1, §6.4, §8.3 ／ 要件定義書：§6.4, §6.5, §7（§7.5, §7.7）

## このステップの目的

このステップでは、これから8ステップかけて作るヘッドレスEC「MONO & CO.」の**土台**を作ります。画面に出るのは見出しと1行の文章だけですが、裏側では次のものがそろいます。

- Next.js（App Router）＋ TypeScript（strict）のプロジェクトと、ESLint・Prettier・Vitest の設定
- Shopify Storefront API（Shopify の商品・カートを外から読み書きするための GraphQL の窓口）を呼ぶための部品：環境変数の検証（`env.ts`）、通信とエラー分類（`client.ts`）、エラーの型（`errors.ts`）と、そのテスト
- 実際の開発ストアにつながるかを確かめる小さなスクリプト（`npm run shopify:ping`）
- プルリクエストのたびに lint・型チェック・テスト・ビルドを自動で回す GitHub Actions

設計書 §8.3 の Step 1 の完了条件は「`npm run dev` でトップが表示される／`lint` `typecheck` `test` `build` が通る／PR で CI が回る／`.env.local` を入れるとストア名が取れる」です。この手順書の最後で、この4つを1つずつ確かめます。

土台を最初に固めるのは、あとのステップで「型が通らない」「CI が赤い」と気づいたときに、原因が自分の書いたコードなのか設定なのかを切り分けやすくするためです。設定が先に正しく動いていれば、Step 2 以降はコードの中身だけに集中できます。

## 学べること

- App Router の最小構成（`src/app/layout.tsx` と `src/app/page.tsx` だけでページが出る仕組み）
- **サーバー専用の環境変数の境界**：トークンに `NEXT_PUBLIC_` を付けない理由と、`import "server-only"` で「サーバー以外から読まれたらビルドを失敗させる」守り方（設計書 §6.4）
- **TypeScript の型は実行時に消える**こと。だから環境変数や API のレスポンスのような「外から来るデータ」は Zod（スキーマを書いて、実行時に値の形を検証するライブラリ）で検証する（設計書 §1.2）
- **遅延検証**：環境変数を「import した時」ではなく「使う時」に検証して、トークンの無い CI でも `next build` を通す方法（設計書 §6.1）
- **判別共用体**（`kind` のような共通のプロパティの値で、どの形かが1つに決まる union 型）で失敗の種類を表す `ShopifyError`（設計書 §5.4）
- `fetch` のキャッシュ指定（`cache: "no-store"` と `next: { revalidate, tags }`）を型で表す方法（設計書 §6.1）
- Vitest で `fetch` と環境変数を差し替えて、ネットワークなしで通信部分をテストする方法
- GitHub Actions で `npm ci` → lint → 型チェック → テスト → ビルドを回す CI

## なぜこの順番なのか

設計書 §8.1 の順番は「通信と型（1〜3）→ 画面（4）→ ルール（5）→ セキュリティ境界（6）→ UI（7）→ 仕上げ（8）」です。Step 1 はその一番下、**すべてのステップが乗る床**にあたります。

このステップの中でも、ファイルは**依存される側から先に**作ります。

1. **設定ファイル**（`package.json` → `.nvmrc` → `tsconfig.json` → `next.config.ts` → `eslint.config.mjs` → Prettier 系 → `.gitignore` → `.env.example` → Vitest の設定とテスト用ファイル）
   ほかのすべてのファイルは「どのバージョンの道具で、どんなルールで」読まれるかに依存します。`package.json` が無いと `npm install` ができず、`tsconfig.json` が無いとエディタが型を正しく出せません。だから最初に作ります。
2. **`npm install`**
   設定ファイルがそろった時点で依存を入れておくと、このあとアプリのコードを書くときにエディタの補完と型のエラー表示が効きます。
3. **アプリの最小のページ**（`globals.css` → `layout.tsx` → `page.tsx`）
   `layout.tsx` が `globals.css` を読み込み、`page.tsx` は `layout.tsx` の中に入るので、この順です。
4. **Shopify への接続部分**（`errors.ts` → `env.ts` → `env.test.ts` → `client.ts` → `client.test.ts`）
   `client.ts` は `errors.ts` と `env.ts` の両方を import します。だから import される側の2つを先に作り、`env.ts` はテストまで済ませてから `client.ts` に進みます。
5. **`scripts/shopify-ping.mjs`** と `.env.local`
   アプリのコードとは独立した確認用スクリプトなので、接続部分のあとならいつでも作れます。ここで実際の開発ストアにつながるかを確かめます。
6. **CI（`.github/workflows/ci.yml`）**
   CI はローカルの `npm run lint` などをそのまま実行するだけです。ローカルで全部が通る状態になってから作るのが確実です。
7. **README**
   手順が全部決まったあとに書くと、書いた内容と実際の手順がずれません。

## 完了チェックリスト

- [ ] Node.js 22 系・npm・Git が入っていて、GitHub アカウントがある
- [ ] 要件定義書 §7 の開発ストアの準備（商品・コレクション `tops` / `bottoms` / `goods`・Headless チャネル・Public access token・テスト決済）が終わっている
- [ ] フォルダを Git リポジトリにし、`docs/` と `steps/` を最初のコミットとして GitHub の `main` に push した
- [ ] `feat/step-01-foundation` ブランチを作った
- [ ] このステップの23ファイルをすべて作った
- [ ] `npm install` が終わり、`package-lock.json` ができた
- [ ] `.env.local` に値を入れ、`npm run shopify:ping` でストア名と商品が表示された
- [ ] `npm run typecheck` がエラーなしで終わる
- [ ] `npm run lint` がエラーなしで終わる
- [ ] `npm run test` で「Test Files 2 passed (2)」「Tests 16 passed (16)」になる
- [ ] `npm run build` が成功し、`/` が静的（○）になっている
- [ ] `npm run dev` で http://localhost:3000 に Step 1 のページが表示される
- [ ] 4つのコミットに分けて push した（`.env.local` はコミットに含まれていない）
- [ ] プルリクエストを作り、CI が緑になった
- [ ] 「Create a merge commit」でマージし、`git switch main` → `git pull` で手元の `main` を最新にした

## 1. ブランチを作る

### 1.1 前提の確認

作業を始める前に、道具と Shopify 側の準備がそろっているかを確かめます。ここが欠けていると、あとの `npm install` や疎通確認で原因の分かりにくい失敗をします。

まず Node.js のバージョンを確かめます。このプロジェクトは Node.js 22 系（22.12 以上）を使います。

```powershell
node -v
```

`v22.12.0` 以上の `v22.x.x` が表示されれば大丈夫です。`v20` や `v24` が出たら、Node.js 22 系を入れ直してください（nvm-windows や Volta などのバージョン管理ツールを使っているなら、22 系に切り替えます）。コマンドが見つからないと言われたら、Node.js がインストールされていないか、PATH が通っていません。

次に npm を確かめます。npm は Node.js と一緒に入ります。

```powershell
npm -v
```

バージョン番号（`10.x.x` など）が表示されれば大丈夫です。

Git も確かめます。

```powershell
git --version
```

`git version 2.x.x` のように表示されれば大丈夫です。見つからないと言われたら、Git for Windows を入れてから PowerShell を開き直してください。

ほかに必要なもの：

- **GitHub のアカウント**（ブラウザでログインできる状態）。
- **要件定義書 §7 の開発ストアの準備が終わっていること。** 具体的には次のとおりです。
  - 開発ストアに商品が登録され、ステータスが「有効」になっている（要件定義書 §7.3）
  - コレクション `トップス`（handle：`tops`）・`ボトムス`（`bottoms`）・`雑貨`（`goods`）がある（§7.4）
  - 商品とコレクションが **Headless チャネルに出版**されている（§7.3・§7.4）
  - Headless チャネルの **Public access token** を控えてある（§7.5）
  - Test payment gateway（Bogus）が有効になっている（§7.6。使うのは Step 7 ですが、先に済ませておきます）

まだ済んでいなければ、**先に要件定義書 §7 を最後まで進めてください。** このステップの後半の疎通確認（`npm run shopify:ping`）は、実際の開発ストアに問い合わせます。ストアの準備が途中だと、ここで「商品が0件」や「HTTP 401」になり、コードの問題なのかストアの問題なのか見分けがつかなくなります。

### 1.2 フォルダを Git リポジトリにする

この時点のフォルダ `shopify-headless-storefront` には、要件定義書・設計書が入った `docs/` と、この手順書が入った `steps/` だけがあります。まだ Git リポジトリではありません。まず PowerShell でこのフォルダに移動してください（エクスプローラーでフォルダを開き、アドレスバーに `powershell` と入力して Enter でも開けます）。

フォルダを Git リポジトリにします。`-b main` は、最初のブランチの名前を `main` にする指定です。付けないと、Git の設定によっては `master` という名前になり、GitHub の既定（`main`）と食い違います。

```powershell
git init -b main
```

`Initialized empty Git repository in .../shopify-headless-storefront/.git/` と表示されれば成功です。フォルダの中に隠しフォルダ `.git` ができます。

> **補足：このパソコンで初めて Git でコミットする場合**
> コミットには名前とメールアドレスが必要です。まだ設定していなければ、次の2つを自分の値に置き換えて実行してください（一度設定すれば、以後は不要です）。
>
> ```powershell
> git config --global user.name "あなたの名前"
> ```
>
> ```powershell
> git config --global user.email "you@example.com"
> ```
>
> GitHub にメールアドレスを公開したくない場合は、GitHub の Settings → Emails にある `...@users.noreply.github.com` のアドレスを使えます。

最初のコミットに入れるのは `docs/` と `steps/` だけです。フォルダ名を指定して追加します。`git add .` にしないのは、この時点ではまだ `.gitignore` が無く、関係のないファイルまで入ってしまうおそれがあるからです。

```powershell
git add docs steps
```

何も表示されなければ成功です。

追加したものを確かめます。

```powershell
git status
```

`Changes to be committed:` の下に `docs/01-requirements.md`・`docs/02-design.md`・`steps/` の中のファイルが並んでいれば大丈夫です。ほかのファイルが並んでいたら、`git restore --staged <パス>` で外してください。

最初のコミットを作ります。

```powershell
git commit -m "docs: 要件定義書・設計書・手順書を追加"
```

`[main (root-commit) xxxxxxx] docs: 要件定義書・設計書・手順書を追加` と、追加したファイルの数が表示されれば成功です。`Please tell me who you are.` と出たら、上の補足の `git config` を先に実行してください。

### 1.3 GitHub に空のリポジトリを作って push する

ブラウザで GitHub を開き、右上の「＋」→「New repository」を選びます。

- **Repository name**：`shopify-headless-storefront`
- **Public / Private**：どちらでもかまいません（ポートフォリオとして見せるなら Public）
- **「Add a README file」「Add .gitignore」「Choose a license」は、どれも選ばない**

README などを追加しないのは、GitHub 側に最初のコミットができてしまうからです。そうなると、手元の `main` と GitHub の `main` が別々の歴史から始まり、次の `git push` が拒否されます。空のリポジトリなら、手元の歴史をそのまま送れます。

「Create repository」を押すと、リポジトリの URL（`https://github.com/<あなたのユーザー名>/shopify-headless-storefront.git`）が表示されます。

手元のリポジトリに、送り先として GitHub のリポジトリを登録します。**`<あなたのユーザー名>` の部分は、自分の GitHub のユーザー名に置き換えてください**（GitHub の画面に出ている URL をそのままコピーするのが確実です）。

```powershell
git remote add origin https://github.com/<あなたのユーザー名>/shopify-headless-storefront.git
```

何も表示されなければ成功です。`origin` は「いつも使う送り先」につける慣習の名前です。

`main` ブランチを GitHub に送ります。`-u` は「この手元の `main` は、GitHub の `origin/main` と対応している」と覚えさせる指定で、次からは `git push` と `git pull` だけで済むようになります。

```powershell
git push -u origin main
```

初めてなら、ブラウザで GitHub へのログインを求められることがあります。`branch 'main' set up to track 'origin/main'.` と表示されれば成功です。GitHub のリポジトリのページを再読み込みすると、`docs/` と `steps/` が見えます。`rejected` と出た場合は、GitHub 側で README などを追加してしまった可能性が高いので、リポジトリを作り直してください。

### 1.4 作業用のブランチを作る

このステップの作業は、`main` から分けた `feat/step-01-foundation` ブランチで行います。1ステップ＝1ブランチ＝1プルリクエストにするのは、ステップごとの変更をまとめてレビューでき、CI で確かめてから `main` に入れられるからです（設計書 §8.1）。

```powershell
git switch -c feat/step-01-foundation
```

`Switched to a new branch 'feat/step-01-foundation'` と表示されれば成功です。`-c` は「新しく作って、そこに移る」という意味です。

## 2. 設定ファイルを作る

ここからのファイルは、すべてエディタ（VS Code など）で作ります。置き場所はリポジトリの直下（`docs/` と同じ階層）が基本で、`src/` などのフォルダもエディタで作ってください。

### 2.0 設計書からの変更点（このステップに関係するもの）

このステップには、設計書から変えた点があります。それぞれのファイルの解説でも触れますが、先にまとめておきます。

| 変えた点 | 設計書 | このステップ | 理由 |
| --- | --- | --- | --- |
| TypeScript と ESLint のバージョン | §1.1 は「TypeScript 5 系【仮：Step 1 で最新安定を確認して固定】」、ESLint は「最新安定」 | TypeScript は最新の 7 ではなく **6.0.3**、ESLint は最新の 10 ではなく **9.39.5** に固定 | 2026-12-19 時点で、typescript-eslint と eslint-config-next が TypeScript 6.1 未満までしか対応しておらず、eslint-plugin-react などが ESLint 10 に未対応のため。`npm install` のときに「9.39.5 は非推奨」という警告が出るが、動作に問題はない |
| `next.config.ts` の設定 | 特になし | `agentRules: false` と `experimental.agentUpgrade: false` を書く | Next.js 16.5 の `next dev` が、AI エージェント向けの `AGENTS.md` を自動で作るため。このリポジトリでは使わない |
| lint のスクリプト | `next lint` を前提にした書き方 | `"lint": "eslint ."` | Next.js 16 で `next lint` コマンドが無くなったため |
| 型チェックのスクリプト | `tsc --noEmit` 相当 | `"typecheck": "next typegen && tsc --noEmit"` | `next typegen` が `next-env.d.ts` と型を作ってから型チェックするため（理由は 2.1 で説明） |
| Vitest の設定ファイル名 | §3.1 は `vitest.config.ts` | `vitest.config.mts` | ESM の設定ファイルだと明示し、Vite の警告を消すため（2.10 で説明） |
| 環境変数の名前 | 要件定義書 §7.5 は `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` | `SHOPIFY_STOREFRONT_ACCESS_TOKEN`（`NEXT_PUBLIC_` なし） | 設計書 §0.4 ① で変更済み。これは設計書どおり（2.9 で説明） |

### 2.1 `package.json`：使う道具とバージョン、スクリプト

新規作成します。リポジトリの直下に置きます。プロジェクトの名前・使うパッケージとそのバージョン・`npm run 〜` で実行できるコマンド（スクリプト）を決めるファイルです。

#### `package.json`

```json
{
  "name": "shopify-headless-storefront",
  "version": "0.1.0",
  "private": true,
  "engines": {
    "node": ">=22.12.0 <23"
  },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "shopify:ping": "node --env-file=.env.local scripts/shopify-ping.mjs"
  },
  "dependencies": {
    "next": "16.5.3",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "sanitize-html": "2.19.0",
    "server-only": "0.0.1",
    "zod": "4.6.7"
  },
  "devDependencies": {
    "@testing-library/dom": "10.4.2",
    "@testing-library/jest-dom": "8.0.0",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.15",
    "@types/node": "22.20.8",
    "@types/react": "19.3.4",
    "@types/react-dom": "19.3.0",
    "@types/sanitize-html": "2.16.2",
    "eslint": "9.39.5",
    "eslint-config-next": "16.5.3",
    "eslint-config-prettier": "10.2.0",
    "jsdom": "31.3.0",
    "prettier": "3.10.3",
    "typescript": "6.0.3",
    "vitest": "5.1.2"
  }
}
```

**このファイルの役割**

npm に「このプロジェクトには何が必要で、どんなコマンドがあるか」を伝えます。`npm install` はこのファイルを読んで `node_modules/` に依存を入れ、`npm run test` は `scripts` の `test` に書いたコマンドを実行します。

**ブロックごとの説明**

- `"private": true`
  npm に公開（`npm publish`）するパッケージではない、という印です。うっかり公開するのを防ぎます。
- `"engines": { "node": ">=22.12.0 <23" }`
  このプロジェクトが前提にする Node.js のバージョンを書きます。範囲外の Node.js で `npm install` すると、npm が `EBADENGINE` という警告を出します（止まりはしません）。警告を見たら、Node.js を 22 系に合わせる合図です。
- `scripts`
  - `dev` / `build` / `start`：Next.js の開発サーバー・本番ビルド・本番サーバーです。
  - `lint`：`eslint .`。**設計書からの変更点**：Next.js 16 では `next lint` コマンドが無くなったので、ESLint を直接呼びます。`.` はリポジトリ全体を検査するという意味で、検査しない場所は `eslint.config.mjs` 側で指定します。
  - `typecheck`：`next typegen && tsc --noEmit`。`tsc --noEmit` は「JavaScript を出力せず、型の検査だけをする」という意味です。その前に `next typegen` を実行するのは、Next.js 用の型の宣言ファイル `next-env.d.ts` とルート（URL）の型を作るためです。`next-env.d.ts` は `.gitignore` で Git に入れないので、CI のようにリポジトリを取ってきたばかりの環境には存在しません。`next typegen` を先に実行しないと、`import "./globals.css"` のような CSS の import や、`fetch` の `next` オプションの型が見つからず、型チェックが失敗します。`next dev` や `next build` も同じファイルを作りますが、型チェックのために毎回ビルドするのは遅いので、型だけを作る `next typegen` を使います。
  - `test` / `test:watch`：`vitest run` は1回実行して終わり、`vitest` はファイルの変更を見張って何度も実行します。CI で使うのは `test` です。
  - `format` / `format:check`：Prettier で整形する／整形が必要なファイルがあるかを調べるだけ、の2つです。
  - `shopify:ping`：`node --env-file=.env.local scripts/shopify-ping.mjs`。`--env-file` は Node.js の機能で、指定したファイルの `キー=値` を環境変数として読み込んでからスクリプトを実行します。dotenv などのパッケージを足さずに `.env.local` を読めます。
- `dependencies`（本番でも使うもの）と `devDependencies`（開発とテストだけで使うもの）
  バージョンには `^` や `~` を付けず、**数字を固定**しています。`^16.5.3` のように書くと、`npm install` した日によって入るバージョンが変わり、手順書のとおりに動かなくなるおそれがあるからです。
  - `next` 16.5.3・`react` / `react-dom` 19.3.1：フレームワーク本体です（設計書 §1.1）。
  - `zod`：実行時の検証に使います（設計書 §1.2「型は実行時には消える」）。
  - `server-only`：サーバー専用のファイルに `import "server-only"` と書くためのパッケージです（2.15 で説明）。
  - `sanitize-html`：商品説明の HTML を無害化するために Step 2 で使います。依存を Step 1 でまとめて入れておくのは、`npm install` をこのステップの1回だけにするためです（2回目以降のステップでは依存は増えません）。`@types/sanitize-html` も同じ理由で入れておきます。
  - `typescript` 6.0.3・`eslint` 9.39.5：**設計書からの変更点**です（2.0 の表）。
  - `eslint-config-next`：Next.js 公式の ESLint の設定です。`eslint-config-prettier`：Prettier と役割がぶつかるルールを止めます。
  - `vitest`・`jsdom`・`@testing-library/*`：テストの道具です。`jsdom` と Testing Library はコンポーネントのテスト（Step 4 以降）で使います。
  - `@types/node`・`@types/react`・`@types/react-dom`：Node.js と React の型です。

**つまずきやすい点**

- **JSON にはコメントが書けず、最後の要素のあとにカンマも書けません。** `"vitest": "5.1.2",` のように末尾にカンマが残っていると、`npm install` が `JSON.parse` のエラーで止まります。エディタが赤い波線を出していないか確かめてください。
- **バージョンを「最新」に書き換えないでください。** 特に `typescript` と `eslint` は、2.0 の表の理由で意図して古いメジャーバージョンにしています。新しくすると、`npm install` で依存の食い違い（`ERESOLVE`）のエラーになったり、lint が動かなくなったりします。

### 2.2 `.nvmrc`：Node.js のバージョンを1行で示す

新規作成します。リポジトリの直下に置きます。

#### `.nvmrc`

```text
22
```

**このファイルの役割**

「このプロジェクトは Node.js 22 系を使う」ことを、道具が読める形で残します。CI の設定（7.1 で作る `ci.yml`）の `actions/setup-node` がこのファイルを読み、22 系の最新を入れます。nvm などのバージョン管理ツールも、このファイルを見て切り替えられます。

**ブロックごとの説明**

中身は `22` の1行だけです。`22.12.0` のように細かく書かず `22` にしているのは、CI が 22 系の最新のパッチ版（セキュリティ修正が入ったもの）を使えるようにするためです。下限の「22.12 以上」は `package.json` の `engines` で守っています。

**つまずきやすい点**

- ファイル名の先頭の `.` を忘れないでください。`nvmrc` だと CI がファイルを見つけられず、`setup-node` の手順で失敗します。Windows のエクスプローラーでは先頭が `.` のファイルを作りにくいので、エディタで作るのが確実です。

### 2.3 `tsconfig.json`：TypeScript の検査ルール

新規作成します。リポジトリの直下に置きます。TypeScript にどこまで厳しく型を検査させるか、どのファイルを対象にするかを決めます。

#### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "types": ["node"],
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./src/*"]
    },
    "allowJs": true
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": ["node_modules", "reference", "reference-sim"]
}
```

**このファイルの役割**

`tsc`（TypeScript のコンパイラ）、エディタ、Next.js のビルドが、すべてこのファイルの設定で型を検査します。ここで決めた厳しさが、このプロジェクト全体の「型の約束」になります。

**ブロックごとの説明**

- `"target": "ES2022"`、`"lib": ["dom", "dom.iterable", "esnext"]`
  使ってよい JavaScript の機能と、ブラウザの API（`dom`）の型を有効にします。サーバーのコードでも `fetch` や `Response` を使うので `dom` の型が必要です。
- `"types": ["node"]`
  **設計書からの変更点**：TypeScript 6 では `types` を書かないときの既定が「何も読み込まない（空）」になりました。そのままだと `@types/node` が読み込まれず、`process.env` が「見つからない名前」のエラーになります。そこで、Node.js の型を読むことを明示します。
- `"strict": true`
  `null` になりうる値をそのまま使う、型を書かずに暗黙の `any` にする、といった危ない書き方をまとめてエラーにします。要件定義書 §6.5「TypeScript strict。`any` は使わない」に対応します。
- `"noUncheckedIndexedAccess": true`
  配列やオブジェクトを `[]` で読んだ結果の型に、`undefined` を足します。たとえば `string[]` の `list[0]` は `string` ではなく `string | undefined` になります。本当に要素があるかは実行するまで分からないので、`?.` や `??` で「無いとき」を書かせるための設定です。このステップでも `client.ts` の `errors[0]?.extensions?.code` や、テストの `fetchMock.mock.calls[0] ?? []` がこの設定のために書かれています。
- `"noEmit": true`
  `tsc` は検査だけを行い、JavaScript は出力しません。変換は Next.js と Vitest が行います。
- `"module": "esnext"`、`"moduleResolution": "bundler"`
  「import の書き方はバンドラー（Next.js や Vite のように、たくさんのファイルを束ねる道具）の流儀で解決する」という指定です。拡張子なしの `import { getShopifyEnv } from "./env";` が書けます。
- `"resolveJsonModule": true`
  JSON ファイルを import できるようにします。Step 2 でテスト用の JSON（fixture）を読むときに使います。
- `"isolatedModules": true`
  ファイルを1つずつ別々に変換しても意味が変わらない書き方だけを許します。Next.js も Vitest もファイル単位で変換するので、その前提に合わせます。型だけの import に `import type` を使うのもこのためです。
- `"jsx": "react-jsx"`
  JSX を React 17 以降の方式で扱います。各ファイルで `import React` を書かなくても JSX が使えます。
- `"incremental": true`
  前回の検査結果を `*.tsbuildinfo` に残して、2回目以降を速くします。このファイルは `.gitignore` に入れています。
- `"plugins": [{ "name": "next" }]`
  エディタ（VS Code）で、Next.js 特有のまちがい（`metadata` の書き方など）を教えてくれるプラグインです。VS Code では「ワークスペースの TypeScript を使う」設定にすると効きます。
- `"paths": { "@/*": ["./src/*"] }`
  `@/services/shopify/env` と書くと `src/services/shopify/env` を指すようにします（設計書 §8.3）。深いフォルダから `../../../` と書かずに済み、ファイルを動かしても import が壊れにくくなります。
- `"allowJs": true`
  **設計書からの変更点**：Next.js は起動時に tsconfig を調べ、`allowJs` が無いと自動で書き足します。あとからファイルが勝手に書き換わると、コミットの差分に意図しない変更が混ざって紛らわしいので、最初から書いておきます。
- `include`
  `next-env.d.ts`（`next typegen` が作る Next.js の型）、すべての `.ts` / `.tsx`、Next.js が作るルートの型（`.next/types` と、`next dev` 用の `.next/dev/types`）を検査の対象にします。
- `exclude`
  `node_modules` と、教材の参考実装・作業用のフォルダ（`reference`・`reference-sim`）を外します。同じ場所にそれらのフォルダがあっても、型チェックに巻き込まないためです。

**つまずきやすい点**

- **`noUncheckedIndexedAccess` で、配列の要素が `T | undefined` になります。** `const first = items[0]; first.title` は「`first` は `undefined` かもしれない」というエラーになります。これは型が厳しすぎるのではなく、「空の配列が来たら実行時に落ちる」というバグを先に教えてくれているのです。`items[0]?.title` と書くか、`if (first === undefined) return …` のように無いときの処理を書きます。
- **`npm run dev` のあと、tsconfig が書き換わっていないか確かめてください。** `allowJs` を書き忘れていると、Next.js が自動で書き足し、`git status` に `tsconfig.json` の変更が出ます。この手順書のとおりに書いていれば変わりません。
- **`types` を消さないでください。** 「`process` という名前が見つかりません」というエラーが出たら、`"types": ["node"]` が無いか、`@types/node` が入っていないかを疑います。

### 2.4 `next.config.ts`：Next.js の設定

新規作成します。リポジトリの直下に置きます。Next.js 自体の動きを設定するファイルで、TypeScript で書けます。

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
};

export default nextConfig;
```

**このファイルの役割**

Next.js の開発サーバーとビルドに、このプロジェクト独自の設定を渡します。Step 1 では最小限で、Step 4 で画像の配信元（`images.remotePatterns`）、Step 8 でセキュリティヘッダを足します。

**ブロックごとの説明**

- `import type { NextConfig } from "next";`
  設定の型を読み込みます。`import type` は「型だけを使い、実行時には何も読み込まない」import です。設定のキーを書きまちがえると、型チェックで気づけます。
- `reactStrictMode: true`
  開発中だけ、React がコンポーネントをわざと2回描画するなどして、副作用の書き方のまちがいを見つけやすくします。本番の動きは変わりません。
- `agentRules: false` と `experimental: { agentUpgrade: false }`
  **設計書からの変更点**：Next.js 16.5 の `next dev` は、AI のコーディングエージェント向けの説明ファイル `AGENTS.md` を自動で作ります。このリポジトリでは使わないので、作らないように止めます。止めておかないと、`npm run dev` のたびに見覚えのないファイルが増え、`git status` に出てきてしまいます。
- `export default nextConfig;`
  Next.js はこのファイルの default export を設定として読みます。

**つまずきやすい点**

- 設定を変えたときは、`npm run dev` を一度止めて（Ctrl＋C）起動し直します。`next.config.ts` は起動時に読まれるからです。
- `npm run dev` のあとにリポジトリの直下に `AGENTS.md` ができていたら、`agentRules: false` の書き忘れか、つづりのまちがいを疑います。

### 2.5 `eslint.config.mjs`：ESLint の設定

新規作成します。リポジトリの直下に置きます。ESLint（コードの書き方の問題を見つける道具）にどのルールを使わせ、どこを検査しないかを決めます。

#### `eslint.config.mjs`

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Prettier と役割がぶつかる「見た目」系のルールを最後に無効化する
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
    // 教材の参考実装・作業フォルダが同じ場所にあっても検査しない
    "reference/**",
    "reference-sim/**",
  ]),
]);
```

**このファイルの役割**

`npm run lint`（`eslint .`）が読む設定です。ESLint 9 の「flat config」という形式で、設定を配列として上から順に重ねていきます（設計書 §1.1）。

**ブロックごとの説明**

- 拡張子 `.mjs`
  `package.json` に `"type": "module"` を書いていないので、このフォルダの `.js` は CommonJS（`require` を使う古い形式）として扱われます。`import` / `export` を使う ESM（ECMAScript Modules、JavaScript 標準のモジュール形式）で書くために、拡張子を `.mjs` にして「このファイルは ESM」と明示します。
- `defineConfig`・`globalIgnores`
  ESLint 本体が用意している、設定を書くための関数です。`defineConfig` を通すとエディタの補完が効き、`globalIgnores` は「全ルールで検査しない場所」を指定します。
- `...nextVitals`（`eslint-config-next/core-web-vitals`）
  Next.js 公式のルールに、表示速度の指標（Core Web Vitals）に悪いコードを警告するルールを加えたものです。
- `...nextTs`（`eslint-config-next/typescript`）
  typescript-eslint（TypeScript のコードを ESLint で検査するための道具）の推奨ルールです。`any` を使うと警告されます。
- `prettier`（`eslint-config-prettier/flat`）
  インデントや改行のような「見た目」のルールを ESLint から外します。見た目は Prettier に任せるので、2つの道具が逆のことを言い合わないようにします。**配列の最後に置く**のは、flat config があとに書いた設定ほど優先するからです。途中に置くと、そのあとの設定が見た目のルールをまた有効にしてしまいます。
- `globalIgnores([...])`
  ビルドの成果物（`.next/` など）、自動生成の `next-env.d.ts`、教材の参考実装・作業フォルダを検査から外します。自分で書いていないコードに警告が大量に出ると、本当に直すべき警告が埋もれるからです。

**つまずきやすい点**

- **`npm run lint` が参考実装のフォルダまで検査して大量のエラーを出す**場合は、`globalIgnores` の書き忘れか、パスのつづりちがいです。パスはこのファイルがある場所からの相対で書きます。
- Next.js 15 以前の解説記事には `.eslintrc.json` や `next lint` が出てきますが、ESLint 9 と Next.js 16 ではこの flat config の書き方が標準です。古い形式のファイルを足さないでください。

### 2.6 `.prettierrc`：コードの見た目のルール

新規作成します。リポジトリの直下に置きます。Prettier（コードの見た目を自動でそろえる道具）の設定です。

#### `.prettierrc`

```text
{
  "printWidth": 100,
  "semi": true,
  "singleQuote": false,
  "trailingComma": "all"
}
```

**このファイルの役割**

インデント・改行・引用符などの見た目を、人によって変わらないようにそろえます。見た目の議論を道具に任せ、レビューでは中身だけを見られるようにするためです。

**ブロックごとの説明**

- `"printWidth": 100`：1行を100文字まででそろえます。既定の80文字だと、TypeScript の型の注釈や日本語のコメントがすぐに折り返されて読みにくくなるので、少し広げています。
- `"semi": true`：文の終わりに `;` を付けます。
- `"singleQuote": false`：文字列は `"` で囲みます。JSON と同じ書き方になり、日本語の文章に入る `'` とも混ざりません。
- `"trailingComma": "all"`：複数行の配列・引数の最後の要素にもカンマを付けます。要素を1つ足したとき、差分が1行で済みます。

**つまずきやすい点**

- このファイルは JSON です。コメントや最後の要素のあとのカンマは書けません。
- VS Code で保存時に整形したいときは、Prettier の拡張機能を入れ、「Format On Save」を有効にします。ただし、整形していなくても CI は失敗しません（CI で実行するのは lint・型チェック・テスト・ビルドの4つ）。気になったら `npm run format` でまとめて整形できます。

### 2.7 `.prettierignore`：整形しない場所

新規作成します。リポジトリの直下に置きます。Prettier に触らせないファイルとフォルダを並べます。

#### `.prettierignore`

```text
.next
node_modules
package-lock.json
next-env.d.ts
coverage
docs
steps
reference
reference-sim
```

**このファイルの役割**

`npm run format` が、整形してはいけないものを書き換えないようにします。

**ブロックごとの説明**

- `.next`・`node_modules`・`coverage`：自動で作られるフォルダです。自分で直すものではありません。
- `package-lock.json`・`next-env.d.ts`：npm と Next.js が作るファイルです。整形すると、次に道具が書き直したときに差分が出て紛らわしくなります。
- `docs`・`steps`：要件定義書・設計書・手順書です。Markdown の表や改行を Prettier の流儀で書き換えられると、文書の差分が読みにくくなるので外します。
- `reference`・`reference-sim`：教材の参考実装・作業フォルダです。

**つまずきやすい点**

- 書き方は `.gitignore` とほぼ同じで、1行に1つずつパスを書きます。`npm run format` で `docs/` の中のファイル名が出力に並んだら、ここの書き忘れを疑います。

### 2.8 `.gitignore`：Git に入れないもの

新規作成します。リポジトリの直下に置きます。Git に記録しないファイルを並べます。

#### `.gitignore`

```text
# 依存パッケージ
/node_modules

# Next.js のビルド成果物
/.next/
/out/
/build
next-env.d.ts
*.tsbuildinfo

# テスト
/coverage

# 環境変数（実際の値は Git に入れない。.env.example だけをコミットする）
.env*.local
.env

# OS・エディタ
.DS_Store
Thumbs.db
*.pem
npm-debug.log*

# Vercel
.vercel

# 教材の参考実装・作業フォルダ（同じフォルダにある場合）
/reference/
/reference-sim/
```

**このファイルの役割**

自動で作られるもの・パソコンごとに違うもの・**秘密の値が入ったもの**を、うっかりコミットしないようにします。

**ブロックごとの説明**

- `/node_modules`：`npm install` で入る依存です。`package-lock.json` があれば誰でも同じものを入れ直せるので、Git には入れません。
- `/.next/`・`/out/`・`/build`・`*.tsbuildinfo`：ビルドと型チェックの成果物です。
- `next-env.d.ts`：`next typegen`・`next dev`・`next build` が毎回作るファイルです。Git に入れないので、型チェックの前に `next typegen` を実行しています（2.1）。
- `/coverage`：テストのカバレッジ（どの行がテストで実行されたか）の出力先です。
- `.env*.local` と `.env`：**実際のトークンを入れるファイル**です。要件定義書 §6.4 と設計書 §6.4 の「`.env.local` は Git 管理外」を、ここで機械的に守ります。`.env.example` はキー名だけなので、ここに含めずコミットします。
- `.DS_Store`・`Thumbs.db`：macOS と Windows が勝手に作るファイルです。
- `*.pem`：証明書や秘密鍵のファイルです。念のため入れておきます。
- `.vercel`：Vercel にデプロイするときに作られる設定フォルダです。
- `/reference/`・`/reference-sim/`：教材の参考実装・作業フォルダが同じ場所にあっても、コミットしないようにします。

**つまずきやすい点**

- **`.gitignore` は、まだ Git が記録していないファイルにだけ効きます。** もし `.env.local` を一度でもコミットしてしまったら、`.gitignore` に書いても記録から消えません。その場合は `git rm --cached .env.local` で記録から外したうえで、**Shopify の管理画面でトークンを作り直してください**。GitHub に push した時点で、古いトークンは他人に見られたと考えます。
- 先頭の `/` は「リポジトリの直下だけ」という意味です。`next-env.d.ts` のように `/` が無いものは、どの階層にあっても対象になります。

### 2.9 `.env.example`：環境変数のキー名の見本

新規作成します。リポジトリの直下に置きます。どんな環境変数が必要かを、**値を空にして**示す見本です。

#### `.env.example`

```bash
# Shopify 開発ストアのドメイン（https:// は付けない）
SHOPIFY_STORE_DOMAIN=
# Headless チャネルの Public access token（NEXT_PUBLIC_ を付けない＝サーバー専用）
SHOPIFY_STOREFRONT_ACCESS_TOKEN=
# Storefront API のバージョン（空なら 2026-10）
SHOPIFY_API_VERSION=
```

**このファイルの役割**

このファイルをコピーして `.env.local` を作り、そこに実際の値を入れます（6.2 で行います）。見本はコミットし、実際の値の `.env.local` はコミットしない、という分け方です（設計書 §6.4）。新しく参加した人も、このファイルを見れば何を用意すればよいか分かります。

**ブロックごとの説明**

- `SHOPIFY_STORE_DOMAIN`：開発ストアのドメインです。`mono-and-co.myshopify.com` のように、`https://` を付けずに書きます。`env.ts` がこの形かどうかを検査します。
- `SHOPIFY_STOREFRONT_ACCESS_TOKEN`：Headless チャネルの Public access token です（要件定義書 §7.5）。
- `SHOPIFY_API_VERSION`：Storefront API のバージョンです。空のままなら `env.ts` が `2026-10` を使います（設計書 §5.1）。
- 3つとも、名前に **`NEXT_PUBLIC_` を付けていません。**

**`NEXT_PUBLIC_` を付けない理由（要件定義書 §7.5 の例との違い）**

要件定義書 §7.5 では、トークンの変数名を `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` と例示しています。設計書 §0.4 ① で、これを `SHOPIFY_STOREFRONT_ACCESS_TOKEN`（`NEXT_PUBLIC_` なし）に変更しました。手順書は設計書に従います。

Next.js では、名前が `NEXT_PUBLIC_` で始まる環境変数は、ビルドのときに**値がそのままブラウザ用の JavaScript に書き込まれます**。つまり、サイトを見た人なら誰でも開発者ツールで読めます。このアプリは Shopify への問い合わせをすべて Next.js のサーバーで行い、ブラウザから直接 Storefront API を呼ぶ場面がありません（設計書 §2.1・§6.4）。だからトークンをブラウザに渡す必要がありません。Public access token は「見えてもよい前提」のトークンですが、見せなくて済むなら見せない方が、悪用される入口が小さくなります。

**つまずきやすい点**

- **このファイルに実際の値を書かないでください。** このファイルはコミットされ、GitHub で誰でも読めます。
- `=` の前後に空白を入れないでください。`KEY = value` と書くと、読み込む道具によってはキー名や値に空白が混ざります。

### 2.10 `vitest.config.mts`：テストの設定

新規作成します。リポジトリの直下に置きます。Vitest（Vite をもとにした高速なテストの道具）にテストの探し方と実行環境を教えます。

#### `vitest.config.mts`

```ts
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // tsconfig の "@/*" → "src/*" と同じ対応を Vitest にも教える
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" は Next.js の外で import すると例外を投げるので、テストでは空のモジュールに差し替える
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
```

**このファイルの役割**

`npm run test`（`vitest run`）が読む設定です。どのファイルをテストとして実行するか、どんな環境で動かすか、import の別名をどう解決するかを決めます。

**ブロックごとの説明**

- 拡張子 `.mts`
  **設計書からの変更点**：設計書 §3.1 は `vitest.config.ts` ですが、`.mts` にしています。`.mts` は「ESM で書いた TypeScript」を表す拡張子です。`package.json` に `"type"` が無いこのフォルダでは、`.ts` の設定ファイルが CommonJS 扱いなのか ESM 扱いなのかがあいまいになり、Vite が警告を出します。`.mts` で ESM だと明示すると、その警告が消えます。
- `import { fileURLToPath } from "node:url";` と `new URL("./src", import.meta.url)`
  ESM には CommonJS の `__dirname`（このファイルがあるフォルダ）がありません。代わりに `import.meta.url`（このファイル自身の URL）を基準に `./src` の URL を作り、`fileURLToPath` で `D:\...\src` のようなファイルのパスに直します。
- `resolve.alias` の `"@"`
  tsconfig の `"@/*": ["./src/*"]` は、TypeScript の型検査にしか効きません。Vitest がテストを実行するときにも `@/…` を `src/…` と読めるように、同じ対応をここにも書きます。
- `resolve.alias` の `"server-only"`
  テストのときだけ、`server-only` パッケージを `src/test/server-only-stub.ts`（中身が空のファイル）に差し替えます。理由は 2.11 で説明します。
- `test.environment: "node"`
  テストを Node.js の環境で動かします。Step 1 のテストは通信と環境変数だけで、画面（DOM）を使わないからです。設計書 §8.3 のとおり、コンポーネントのテスト（Step 4 以降）では、そのファイルの先頭に `// @vitest-environment jsdom` と書いて、ファイル単位で jsdom（Node.js の中でブラウザの DOM をまねる道具）に切り替えます。全部を jsdom にしないのは、DOM を使わないテストまで遅くしないためです。
- `test.include: ["src/**/*.test.{ts,tsx}"]`
  `src/` の下の `〜.test.ts` と `〜.test.tsx` だけをテストとして実行します。
- `test.setupFiles`
  各テストファイルの前に `src/test/setup.ts` を読み込みます（2.12）。
- `restoreMocks: true`・`unstubEnvs: true`・`unstubGlobals: true`
  テストが1つ終わるたびに、`vi.spyOn` などのモック、`vi.stubEnv` で差し替えた環境変数、`vi.stubGlobal` で差し替えたグローバルな値（`fetch` など）を元に戻します。前のテストの差し替えが次のテストに残ると、テストの順番によって結果が変わる、という見つけにくい不具合になるからです。

**つまずきやすい点**

- **テストを書いたのに `No test files found` と言われる**ときは、ファイル名が `〜.test.ts` になっているか、`src/` の下にあるかを確かめます。`〜.spec.ts` や、リポジトリの直下に置いたテストは対象外です。
- `@/…` の import がテストだけで「見つからない」と言われたら、`resolve.alias` の `"@"` の書き忘れです。エディタでエラーが出ていなくても、エディタは tsconfig、テストはこのファイルを見ているので、両方に書く必要があります。

### 2.11 `src/test/server-only-stub.ts`：テスト用の `server-only` の身代わり

新規作成します。`src/test/` フォルダを作り、その中に置きます。テストのときだけ `server-only` の代わりに読み込まれる、中身が空のファイルです。

#### `src/test/server-only-stub.ts`

```ts
// テスト専用：本物の "server-only" は Next.js の外で import されると例外を投げる。
// vitest.config.mts の alias でこのファイルに差し替え、サーバー用モジュールをテストできるようにする。
export {};
```

**このファイルの役割**

`import "server-only"` と書いたファイル（このステップでは `env.ts` と `client.ts`）を、Vitest でテストできるようにします。

**ブロックごとの説明**

- `server-only` とは
  サーバーでしか動いてはいけないファイルの先頭に `import "server-only";` と書くと、そのファイルがブラウザ用の JavaScript（Client Component から import される側）に入りそうになったとき、Next.js の**ビルドがエラーで止まります**。トークンを読むファイルがうっかりブラウザに配られる事故を、ビルドの時点で防ぐ仕組みです（設計書 §2.1 の R5、§6.4）。
  中身は単純で、Next.js がサーバー用にコードをまとめるときは「何もしないファイル」として読まれ、それ以外の場所で読まれると例外を投げるファイルとして読まれるようにできています。
- なぜ差し替えるのか
  Vitest は Next.js ではないので、`server-only` を読み込むと「サーバー以外の場所で読まれた」と判断され、例外が投げられます。そのままでは `env.ts` も `client.ts` もテストできません。そこで `vitest.config.mts` の `resolve.alias` で、テストのときだけこの空のファイルに差し替えます。
- `export {};`
  何も export しないファイルを「モジュール（import できるファイル）」として扱わせるための1行です。`isolatedModules` の設定では、import も export も無いファイルはエラーになるので、この1行が必要です。

**つまずきやすい点**

- **このファイルはテスト専用です。** アプリのコードから import しないでください。本番では本物の `server-only` が働く必要があります。
- 差し替えているのはテストのときだけなので、Client Component からサーバー用のファイルを import するまちがいは、テストでは見つからず `npm run build` で見つかります。ビルドを CI で必ず実行するのは、このためでもあります。

### 2.12 `src/test/setup.ts`：テストの前準備

新規作成します。`src/test/` に置きます。すべてのテストファイルの前に読み込まれます（`vitest.config.mts` の `setupFiles`）。

#### `src/test/setup.ts`

```ts
// toBeInTheDocument() などの DOM 用マッチャーを Vitest の expect に追加する
import "@testing-library/jest-dom/vitest";
```

**このファイルの役割**

`expect` に、DOM 用の判定（マッチャー）を追加します。

**ブロックごとの説明**

- `import "@testing-library/jest-dom/vitest";`
  `toBeInTheDocument()`（その要素が画面にあるか）、`toHaveAttribute()`（属性を持っているか）などのマッチャーを Vitest の `expect` に足し、その型も有効にします。Step 1 のテストでは使いませんが、コンポーネントのテストを書く Step 4 以降で毎回 import しなくて済むように、ここで一度だけ読み込みます。

**つまずきやすい点**

- import のパスは `@testing-library/jest-dom` ではなく、**`@testing-library/jest-dom/vitest`** です。末尾の `/vitest` が無いと、Jest 用の読み込み方になり、Vitest では型が効かなかったり `expect is not defined` のエラーになったりします。

## 3. 依存パッケージを入れる

設定ファイルがそろったので、`package.json` に書いた依存を入れます。ここで入れておくと、次の節からアプリのコードを書くときに、エディタの補完や型のエラー表示が効きます。依存を入れるのは、8ステップの中でこのステップの1回だけです。

```powershell
npm install
```

数十秒〜数分かかります。最後に `added ○○○ packages` と表示されれば成功です。

**結果の読み方**

- リポジトリの直下に `node_modules/` フォルダと **`package-lock.json`** ができます。
  - `package-lock.json` は、実際に入ったすべてのパッケージ（依存の依存まで）の正確なバージョンを記録したファイルです。**このファイルはコミットに含めます。** CI の `npm ci` はこのファイルのとおりに入れるので、手元と CI でまったく同じバージョンになります。コミットし忘れると、CI の `npm ci` が「`package-lock.json` が無い」というエラーで止まります。
  - `node_modules/` は `.gitignore` に入っているのでコミットされません。
- `npm warn deprecated eslint@9.39.5: …` のように、**ESLint 9.39.5 が非推奨（deprecated）だという警告**が出ます。これは「新しいメジャーバージョン（ESLint 10）が出ている」という案内です。2.0 の表のとおり、Next.js の ESLint 設定が使うプラグインがまだ ESLint 10 に対応していないので、意図して 9.39.5 を使っています。9.39.5 自体は問題なく動くので、この警告は気にしなくて大丈夫です。
- `npm warn EBADENGINE` が出たら、Node.js のバージョンが `engines`（22.12 以上 23 未満）から外れています。1.1 に戻って `node -v` を確かめてください。
- `ERESOLVE` のエラーで止まったら、`package.json` のバージョンの書きまちがい（特に `typescript` と `eslint`）を疑います。2.1 のファイルと一字ずつ見比べてください。
- `found 0 vulnerabilities` 以外が出ることがありますが、Step 1 では対応しません。依存の脆弱性の確認（`npm audit`）は Step 8 で行います。

## 4. アプリの最小のページを作る

次に、ブラウザで開ける最小のページを作ります。App Router では、`src/app/` の下のフォルダとファイルの名前がそのまま URL になります。`src/app/page.tsx` は `/`（トップ）に、`src/app/layout.tsx` はすべてのページを包む外枠になります。

### 4.1 `src/app/globals.css`：全体の最小のスタイル

新規作成します。`src/app/` フォルダを作り、その中に置きます。サイト全体に効く CSS です。

#### `src/app/globals.css`

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, sans-serif;
  line-height: 1.7;
}
```

**このファイルの役割**

ブラウザごとに違う初期のスタイルを、最小限だけそろえます。色・余白・フォントなどのデザイントークン（デザインの値に名前をつけた CSS 変数）は、画面を作る Step 4 でこのファイルに足します（設計書 §3.1）。

**ブロックごとの説明**

- `*, *::before, *::after { box-sizing: border-box; }`
  要素の幅に、内側の余白（padding）と枠線（border）を含めて計算させます。既定のままだと `width: 100%` に padding を足した要素が親からはみ出し、スマホ幅で横スクロールが出る原因になります。最初にそろえておくと、Step 4 以降のレイアウトが組みやすくなります。
- `body { margin: 0; }`
  ブラウザが `body` に付ける 8px ほどの余白を消します。余白はあとで自分の値で付けます。
- `font-family: system-ui, sans-serif;`
  その端末の標準の文字（Windows なら Yu Gothic UI など、iPhone なら San Francisco とヒラギノ）を使います。Step 4 で `next/font` を入れるまでの仮の指定です。
- `line-height: 1.7;`
  行の高さを文字の大きさの1.7倍にします。日本語は漢字とかなが詰まって見えやすいので、英語の文書より広めにして読みやすくします。

**つまずきやすい点**

- このファイルは `layout.tsx` で import しないと読み込まれません（4.2）。スタイルが効いていないと感じたら、import の書き忘れを疑います。
- `globals.css` という名前でも、自動で読み込まれるわけではありません。名前は慣習です。

### 4.2 `src/app/layout.tsx`：すべてのページを包む外枠

新規作成します。`src/app/` に置きます。App Router では、`src/app/layout.tsx`（ルートレイアウト）が**必ず1つ必要**で、`<html>` と `<body>` を出すのはこのファイルの仕事です。

#### `src/app/layout.tsx`

```tsx
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "MONO & CO.",
  description: "ミニマルでユニセックスなアパレルと雑貨のお店（学習用のヘッドレスEC）",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
```

**このファイルの役割**

すべてのページに共通の外枠（`<html lang="ja">` と `<body>`）を出し、サイト全体の `<title>` と説明文を決め、`globals.css` を読み込みます。Step 4 でヘッダー・フッターを、Step 7 でカートの状態を配る仕組みを、ここに足していきます。

**ブロックごとの説明**

- `import type { Metadata } from "next";`・`import type { ReactNode } from "react";`
  型だけを読み込みます。`import type` にすると、実行時のコードには何も残りません。
- `import "./globals.css";`
  CSS を読み込みます。何も受け取らない import は「そのファイルを読み込んで効かせる」という意味です。
- `export const metadata: Metadata = { … }`
  `metadata` という名前で export すると、Next.js がそれを読んで `<head>` に `<title>MONO & CO.</title>` と `<meta name="description" …>` を出します。型を `Metadata` にしておくと、`titel` のようなつづりのまちがいを型チェックで見つけられます。ここで決めたのはサイト全体の既定で、商品詳細などのページはあとのステップで自分の値に上書きします（要件定義書 §6.6）。
- `export default function RootLayout({ children }: Readonly<{ children: ReactNode }>)`
  `children` には、いま開いているページ（このステップでは `page.tsx` の中身）が入ります。`Readonly<…>` は、props を書き換えないという約束を型で表したものです。props は親から受け取った値なので、子が書き換えてはいけません。
- `<html lang="ja">`
  ページの言語が日本語だと宣言します。読み上げソフトが日本語の読み方を選べるようになり、ブラウザの翻訳の提案も正しく出ます（要件定義書 §6.2 のアクセシビリティ）。
- このファイルには `'use client'` を書いていません。App Router では、何も書かないコンポーネントは **Server Component**（サーバーで HTML を作り、その JavaScript はブラウザに送らないコンポーネント）になります。外枠はサーバーで作れば十分です。

**つまずきやすい点**

- **ルートレイアウトに `<html>` と `<body>` を書き忘れると、エラーになります。** App Router にはページの外枠を自動で作る仕組みが無く、このファイルが出す責任を持つからです。
- `metadata` の export は Server Component でしか使えません。将来このファイルに `'use client'` を書くと、`metadata` が使えなくなります。クライアントで動く部品は別のファイルに分け、このファイルはサーバーのままにします（Step 7 で扱います）。

### 4.3 `src/app/page.tsx`：トップページ（Step 1 の仮の表示）

新規作成します。`src/app/` に置きます。URL `/` で表示されるページです。

#### `src/app/page.tsx`

```tsx
export default function HomePage() {
  return (
    <main>
      <h1>MONO &amp; CO.</h1>
      <p>Step 1：Next.js・TypeScript・CI の基盤ができました。</p>
    </main>
  );
}
```

**このファイルの役割**

「Next.js が動いていて、ページが表示できる」ことを確かめるための、仮のトップページです。Step 4 で、おすすめ商品などを出す本物のトップページ（設計書 §7.1 の S-01）に置き換えます。

**ブロックごとの説明**

- `export default function HomePage()`
  `page.tsx` の default export が、そのURLのページの中身になります。名前（`HomePage`）は自由ですが、何のページか分かる名前にします。
- `<main>`
  ページの主な内容を表す要素です。読み上げソフトの利用者は「メインの内容へ移動」で直接ここに飛べます。`<div>` ではなく意味のある要素を使うのは、アクセシビリティのためです。
- `<h1>MONO &amp; CO.</h1>`
  ページの一番大きな見出しです。`&amp;` は `&` を表す書き方（HTML エンティティ）で、JSX でも使えます。画面には `MONO & CO.` と表示されます。
- このページは Shopify を呼びません。そのため、`.env.local` がまだ無くても表示できますし、`npm run build` のときに中身が決まる**静的なページ**になります（9.4 で確かめます）。

**つまずきやすい点**

- ファイル名は必ず `page.tsx` です。`index.tsx` や `Page.tsx` では URL として認識されません（Next.js の古い Pages Router とは決まりが違います）。
- `src/app/page.tsx` と、リポジトリの直下の `app/page.tsx` の両方があると、Next.js はどちらを使うか混乱します。このプロジェクトは `src/` の下に置くと決めています（設計書 §8.3）。

## 5. Shopify への接続部分を作る

ここからが、このステップの中心です。設計書 §2.1 の `services/shopify/` は、「GraphQL のドキュメント・環境変数・`fetch` を知っている唯一の場所」（R5）です。このステップでは、その土台になる3つのファイルとテストを作ります。

`src/services/shopify/` フォルダを作ってください。作る順番は、ほかから import される `errors.ts` と `env.ts` が先、両方を使う `client.ts` があとです。

### 5.1 `src/services/shopify/errors.ts`：失敗の種類を表す型

新規作成します。`src/services/shopify/` に置きます。Shopify との通信で起きる失敗を、判別共用体の型で表します（設計書 §5.4）。

#### `src/services/shopify/errors.ts`

```ts
/**
 * Shopify との通信で起きる失敗の種類（判別共用体）。
 * kind を見れば「何が起きたか」が1つに決まり、kind ごとに持てる情報も決まる。
 */
export type ShopifyError =
  | { readonly kind: "network"; readonly cause?: unknown }
  | { readonly kind: "http"; readonly status: number; readonly requestId?: string }
  | { readonly kind: "throttled"; readonly operation: string }
  | { readonly kind: "unauthorized"; readonly code: string }
  | { readonly kind: "invalid-response"; readonly detail: string }
  | { readonly kind: "user-error"; readonly code: string; readonly message: string };

/** ShopifyError を例外として投げるための入れ物 */
export class ShopifyRequestError extends Error {
  readonly error: ShopifyError;

  constructor(error: ShopifyError) {
    super(`Shopify request failed: ${error.kind}`);
    this.name = "ShopifyRequestError";
    this.error = error;
  }
}

export function isShopifyRequestError(value: unknown): value is ShopifyRequestError {
  return value instanceof ShopifyRequestError;
}
```

**このファイルの役割**

「何が起きて失敗したか」を、文字列のメッセージではなく**型**で表します。呼び出す側（Step 3 の `server/app-error.ts`）は `kind` を見るだけで、画面にどの文言を出すか、再試行するかを決められます。

**ブロックごとの説明**

- `export type ShopifyError = | { readonly kind: "network"; … } | …`
  6種類の失敗を `|`（または）でつないだ型です。どれも `kind` という共通のプロパティを持ち、その値（`"network"`・`"http"` など）で種類が1つに決まります。これが**判別共用体**です。
  - `network`：接続できなかった・タイムアウトした（設計書 §5.4 の①）。`cause` に元の例外を入れられます。
  - `http`：HTTP のステータスが失敗（5xx など。②）。`status` と、Shopify の問い合わせ番号 `requestId` を持ちます。
  - `throttled`：混み合っていて断られた（429・430、GraphQL の `THROTTLED`）。`operation` にどの問い合わせだったかを残します。
  - `unauthorized`：トークンや権限の問題。設定ミスなので、再試行しても直りません。
  - `invalid-response`：レスポンスの形が想定と違った（⑥）。`detail` に「どの項目がどう違ったか」を残します。
  - `user-error`：カート操作の `userErrors`（④）。Step 6 で使います。
  種類ごとに持てる情報が決まっているので、`kind` が `"network"` なのに `status` を読む、といったまちがいを型チェックで見つけられます。
- `readonly`
  一度作ったエラーの中身を、あとから書き換えられないようにします。エラーは「起きた事実の記録」なので、途中で変わってはいけません。
- `export class ShopifyRequestError extends Error`
  JavaScript で `throw` するときは、`Error` を継承したクラスにするのが基本です。スタックトレース（どこで投げられたかの記録）が付き、ログで追いやすいからです。中に `error: ShopifyError` を持たせて、型の情報を失わずに投げられるようにしています。
  - `super(\`Shopify request failed: ${error.kind}\`)`：メッセージには種類だけを入れます。トークンやレスポンスの中身は入れません（設計書 §6.4「エラー情報の露出」）。
  - `this.name = "ShopifyRequestError"`：ログに出るエラー名を、`Error` ではなくこのクラス名にします。
- `export function isShopifyRequestError(value: unknown): value is ShopifyRequestError`
  **型ガード**（`true` を返したとき、TypeScript に「この値はこの型だ」と教える関数）です。`catch (error)` の `error` は `unknown` 型なので、そのままでは `.error.kind` を読めません。この関数で確かめると、`if` の中では `ShopifyRequestError` として扱えます。Step 3 で使います。

**つまずきやすい点**

- **`catch` で受け取った値は `unknown` です。** TypeScript は「何が投げられたか分からない」と考えるので、`error.error.kind` と書くとエラーになります。`instanceof ShopifyRequestError` か `isShopifyRequestError(error)` で確かめてから読みます。
- 判別共用体を `switch (error.kind)` で分けるとき、`case` に書いた種類ごとに、TypeScript が使えるプロパティを絞ってくれます。逆に、`kind` を確かめる前に `error.status` を読もうとするとエラーになります。それは「`network` の失敗には `status` が無い」という事実を型が教えてくれているのです。

### 5.2 `src/services/shopify/env.ts`：環境変数を読んで検証する

新規作成します。`src/services/shopify/` に置きます。Shopify の接続に必要な3つの環境変数を読み、形を検証し、使いやすい形にまとめて返します。**トークンを読むのは、アプリの中でこのファイルだけです**（設計書 §6.4）。

#### `src/services/shopify/env.ts`

```ts
import "server-only";
import { z } from "zod";

/** Storefront API のバージョンはここ1か所だけで持つ（2026-12 時点の最新安定版） */
export const DEFAULT_SHOPIFY_API_VERSION = "2026-10";

const shopifyEnvSchema = z.object({
  SHOPIFY_STORE_DOMAIN: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/, "xxx.myshopify.com の形式で指定してください"),
  SHOPIFY_STOREFRONT_ACCESS_TOKEN: z.string().min(1),
  SHOPIFY_API_VERSION: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "2026-10 のような形式で指定してください")
    .default(DEFAULT_SHOPIFY_API_VERSION),
});

export interface ShopifyEnv {
  readonly storeDomain: string;
  readonly accessToken: string;
  readonly apiVersion: string;
  /** https://{storeDomain}/api/{apiVersion}/graphql.json */
  readonly endpoint: string;
}

/** 環境変数の不足・形式違い。メッセージにはキー名だけを入れ、値（トークン）は入れない */
export class ShopifyEnvError extends Error {
  readonly keys: readonly string[];

  constructor(keys: readonly string[]) {
    super(
      `Shopify の環境変数が不足しているか、形式が正しくありません: ${keys.join(", ")}（.env.local を確認してください）`,
    );
    this.name = "ShopifyEnvError";
    this.keys = keys;
  }
}

type EnvSource = Readonly<Record<string, string | undefined>>;

/** 空文字や空白だけの値は「未設定」として扱う（.env.example をコピーしただけの状態を見分けるため） */
function readValue(source: EnvSource, key: string): string | undefined {
  const value = source[key]?.trim();
  return value ? value : undefined;
}

/**
 * Shopify の接続設定を「呼ばれた時点で」検証して返す（遅延検証）。
 * import しただけでは何も検証しないので、環境変数のない CI でも next build が通る。
 */
export function getShopifyEnv(source: EnvSource = process.env): ShopifyEnv {
  const parsed = shopifyEnvSchema.safeParse({
    SHOPIFY_STORE_DOMAIN: readValue(source, "SHOPIFY_STORE_DOMAIN"),
    SHOPIFY_STOREFRONT_ACCESS_TOKEN: readValue(source, "SHOPIFY_STOREFRONT_ACCESS_TOKEN"),
    SHOPIFY_API_VERSION: readValue(source, "SHOPIFY_API_VERSION"),
  });

  if (!parsed.success) {
    const keys = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new ShopifyEnvError(keys);
  }

  const { SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_ACCESS_TOKEN, SHOPIFY_API_VERSION } =
    parsed.data;

  return {
    storeDomain: SHOPIFY_STORE_DOMAIN,
    accessToken: SHOPIFY_STOREFRONT_ACCESS_TOKEN,
    apiVersion: SHOPIFY_API_VERSION,
    endpoint: `https://${SHOPIFY_STORE_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`,
  };
}
```

**このファイルの役割**

`getShopifyEnv()` を呼ぶと、環境変数を検証して `{ storeDomain, accessToken, apiVersion, endpoint }` を返します。足りない・形が違うときは、どのキーが原因かを教える `ShopifyEnvError` を投げます。

**ブロックごとの説明**

- `import "server-only";`
  このファイルがブラウザ用の JavaScript に入りそうになったら、ビルドを止めます（2.11）。トークンを読むファイルなので、必ず付けます（設計書 §2.1 の R5）。
- `import { z } from "zod";`
  Zod を読み込みます。
- `export const DEFAULT_SHOPIFY_API_VERSION = "2026-10";`
  API のバージョンの既定値を、**ここ1か所だけ**で持ちます（設計書 §5.1）。バージョンを上げるときは、ここを変えるか、`.env.local` の `SHOPIFY_API_VERSION` で上書きします。
- `const shopifyEnvSchema = z.object({ … })`
  3つの環境変数の「正しい形」を Zod で書きます。
  - `SHOPIFY_STORE_DOMAIN`：正規表現 `^[a-z0-9][a-z0-9-]*\.myshopify\.com$` で、「英小文字・数字・ハイフンの名前＋`.myshopify.com`」だけを許します。`https://` を付けた値や、末尾の `/` は通りません。合わないときの説明文も日本語で付けています。
  - `SHOPIFY_STOREFRONT_ACCESS_TOKEN`：1文字以上の文字列です。
  - `SHOPIFY_API_VERSION`：`2026-10` のような「4桁-2桁」の形です。`.default(DEFAULT_SHOPIFY_API_VERSION)` で、値が無い（`undefined`）ときは `2026-10` を使います。
- `export interface ShopifyEnv { … }`
  `getShopifyEnv()` が返す値の型です。環境変数の名前（`SHOPIFY_STORE_DOMAIN`）ではなく、アプリの中で使いやすい名前（`storeDomain`）にしています。`endpoint`（`https://{storeDomain}/api/{apiVersion}/graphql.json`）もここで組み立てて返すので、使う側が URL を組み立てまちがえる心配がありません（設計書 §5.1）。
- `export class ShopifyEnvError extends Error`
  環境変数の問題を表すエラーです。メッセージには**キー名だけ**を入れ、値（トークン）は入れません。エラーメッセージはログや画面に出ることがあるので、そこからトークンが漏れないようにするためです。`keys` にも原因のキー名を配列で持たせ、テストやログで使えるようにしています。
- `type EnvSource = Readonly<Record<string, string | undefined>>;`
  「キーが文字列で、値が文字列か `undefined`」のオブジェクトの型です。`process.env` はこの形をしています。
- `function readValue(source, key)`
  値の前後の空白を取り（`trim()`）、空文字になったら `undefined` として扱います。`.env.example` をコピーしただけの `.env.local`（`SHOPIFY_STORE_DOMAIN=` のように値が空）を、「設定されていない」と正しく判定するためです。空文字のままだと、Zod の `.default()` が効かず（`undefined` のときだけ効くため）、バージョンの既定値が使われません。`source[key]?.trim()` の `?.` は、値が `undefined` のときに `trim()` を呼ばずに `undefined` を返す書き方です。
- `export function getShopifyEnv(source: EnvSource = process.env): ShopifyEnv`
  - 引数 `source` の既定値が `process.env` です。ふだんは引数なしで呼び、テストでは好きなオブジェクトを渡せます。テストで本物の環境変数を書き換えなくて済むように、こうしています。
  - `shopifyEnvSchema.safeParse(…)`：`parse` は失敗すると Zod のエラーを投げますが、`safeParse` は投げずに `{ success: true, data }` か `{ success: false, error }` を返します。失敗の内容を自分で `ShopifyEnvError` に作り直したいので `safeParse` を使います。
  - `parsed.error.issues.map((issue) => String(issue.path[0]))`：失敗したそれぞれの項目について、どのキーだったか（`path` の先頭）を取り出します。`new Set` で重複を除き、`[...]` で配列に戻します。
  - 成功したら、`parsed.data` から値を取り出して `ShopifyEnv` の形で返します。ここでの `parsed.data` は Zod が検証済みの値なので、型も `string` に決まっています。
- **遅延検証**（関数の上のコメント）
  このファイルは、**import されただけでは何も検証しません。** `getShopifyEnv()` が呼ばれたときに初めて検証します。もしファイルの一番外側（関数の外）で検証していたら、このファイルを import しているページを `next build` が読み込んだ瞬間に検証が走り、環境変数の無い CI ではビルドが失敗します。呼ばれたときに検証するので、Shopify のトークンを CI に置かなくてもビルドが通ります（設計書 §6.1「ビルド時に Shopify を呼ばない」）。

**つまずきやすい点**

- **「TypeScript で型を書いたのに、なぜ Zod で検証するのか」**
  TypeScript の型は、**実行する前の検査にだけ使われ、実行するときには消えます。** `process.env.SHOPIFY_STORE_DOMAIN` の型は `string | undefined` で、中身が `https://…` でも `.myshopify.com` で終わっていなくても、TypeScript には分かりません。環境変数・API のレスポンス・フォームの入力のように「プログラムの外から来る値」は、実行時に中身を確かめる必要があります。Zod はその検証と、検証済みの値の型を1か所で書けるので使っています（設計書 §1.2）。
- **`process.env.SHOPIFY_STORE_DOMAIN` を直接読むコードを、ほかのファイルに書かないでください。** 読む場所が散らばると、検証を通らない値が使われたり、トークンを読むファイルに `server-only` を付け忘れたりします。必要なところは `getShopifyEnv()` を呼びます。
- `ShopifyEnvError` のメッセージに「`.env.local` を確認してください」とあるのは、ローカルで開発しているときの最もよくある原因だからです。Vercel などにデプロイした場合は、その管理画面の環境変数を確かめます。

### 5.3 `src/services/shopify/env.test.ts`：環境変数の検証のテスト

新規作成します。`src/services/shopify/` に、`env.ts` と並べて置きます。テストを対象のファイルの隣に置くのは、どのファイルのテストかがすぐ分かり、ファイルを移動するときにも一緒に動かせるからです。

#### `src/services/shopify/env.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_SHOPIFY_API_VERSION, ShopifyEnvError, getShopifyEnv } from "./env";

const validSource = {
  SHOPIFY_STORE_DOMAIN: "mono-and-co.myshopify.com",
  SHOPIFY_STOREFRONT_ACCESS_TOKEN: "test-public-token",
};

describe("getShopifyEnv", () => {
  it("必要な値がそろっていれば、エンドポイントを組み立てて返す", () => {
    const env = getShopifyEnv({ ...validSource, SHOPIFY_API_VERSION: "2026-10" });

    expect(env).toEqual({
      storeDomain: "mono-and-co.myshopify.com",
      accessToken: "test-public-token",
      apiVersion: "2026-10",
      endpoint: "https://mono-and-co.myshopify.com/api/2026-10/graphql.json",
    });
  });

  it("SHOPIFY_API_VERSION が無い・空なら 2026-10 を使う", () => {
    expect(getShopifyEnv(validSource).apiVersion).toBe(DEFAULT_SHOPIFY_API_VERSION);
    expect(getShopifyEnv({ ...validSource, SHOPIFY_API_VERSION: "" }).apiVersion).toBe("2026-10");
  });

  it("未設定のキーがあると ShopifyEnvError になり、キー名を教えてくれる", () => {
    expect(() => getShopifyEnv({})).toThrow(ShopifyEnvError);

    try {
      getShopifyEnv({ SHOPIFY_STORE_DOMAIN: "mono-and-co.myshopify.com" });
      expect.unreachable("例外になるはず");
    } catch (error) {
      expect(error).toBeInstanceOf(ShopifyEnvError);
      expect((error as ShopifyEnvError).keys).toEqual(["SHOPIFY_STOREFRONT_ACCESS_TOKEN"]);
    }
  });

  it("空白だけの値も未設定として扱う", () => {
    expect(() => getShopifyEnv({ ...validSource, SHOPIFY_STOREFRONT_ACCESS_TOKEN: "   " })).toThrow(
      ShopifyEnvError,
    );
  });

  it("ドメインに https:// を付けるなど形式が違うと失敗する", () => {
    expect(() =>
      getShopifyEnv({ ...validSource, SHOPIFY_STORE_DOMAIN: "https://mono-and-co.myshopify.com" }),
    ).toThrow(ShopifyEnvError);
  });

  it("エラーメッセージにトークンの値を含めない", () => {
    try {
      getShopifyEnv({ ...validSource, SHOPIFY_STORE_DOMAIN: "wrong-domain" });
      expect.unreachable("例外になるはず");
    } catch (error) {
      expect((error as Error).message).not.toContain("test-public-token");
      expect((error as Error).message).toContain("SHOPIFY_STORE_DOMAIN");
    }
  });
});
```

**このファイルの役割**

`getShopifyEnv()` が、正しい値のときは正しく組み立て、まちがった値のときは分かりやすく失敗することを確かめます（設計書 §8.3「`env.ts`（未設定時に分かるエラーになる、既定バージョン）」）。テストは6件です。

**ブロックごとの説明**

- `import { describe, expect, it } from "vitest";`
  `describe` はテストのまとまり、`it` は1件のテスト、`expect` は「こうなるはず」という判定です。Vitest ではこれらを import して使います。
- `const validSource = { … }`
  正しい値の見本です。トークンは `"test-public-token"` という**本物ではない値**にしています。テストに本物のトークンを書くと、コミットされて GitHub で公開されてしまいます。
- 1件目「必要な値がそろっていれば、エンドポイントを組み立てて返す」
  `toEqual` で、返り値のオブジェクト全体が期待どおりかを比べます。`endpoint` が `https://mono-and-co.myshopify.com/api/2026-10/graphql.json` になることで、URL の組み立てが設計書 §5.1 どおりだと分かります。
- 2件目「`SHOPIFY_API_VERSION` が無い・空なら 2026-10 を使う」
  キーが無い場合と、空文字の場合の両方を確かめます。空文字のほうは `readValue` が `undefined` に直していることの確認です。
- 3件目「未設定のキーがあると `ShopifyEnvError` になり、キー名を教えてくれる」
  - `expect(() => getShopifyEnv({})).toThrow(ShopifyEnvError)`：例外を確かめるときは、関数を**呼ばずに** `() => …` で包んで渡します。`expect(getShopifyEnv({}))` と書くと、`expect` に渡す前に例外が投げられてテストが落ちます。
  - `try { …; expect.unreachable("例外になるはず"); } catch (error) { … }`：例外の中身（`keys`）まで確かめたいので、`try/catch` で受け取ります。`expect.unreachable` は「ここに来たらテスト失敗」という印で、例外が投げられなかったまちがいを見逃さないためのものです。
  - `(error as ShopifyEnvError).keys`：`catch` の `error` は `unknown` なので、直前の `toBeInstanceOf` で確かめたうえで型を指定しています。
- 4件目「空白だけの値も未設定として扱う」
  `"   "` のように空白だけのトークンも失敗することを確かめます。`.env.local` で `=` のあとに空白が入っただけの状態を、設定済みと誤解しないためです。
- 5件目「ドメインに `https://` を付けるなど形式が違うと失敗する」
  いちばんよくある書きまちがいを確かめます。`https://` が付いたまま通すと、`endpoint` が `https://https://…` になり、通信の時点で分かりにくいエラーになります。設定を読む時点で止めます。
- 6件目「エラーメッセージにトークンの値を含めない」
  ドメインがまちがっているときのメッセージに、トークンの値が含まれず（`not.toContain`）、原因のキー名は含まれる（`toContain`）ことを確かめます。設計書 §6.4 の「エラー情報の露出」の約束を、テストで固定しています。

**つまずきやすい点**

- テストの名前（`it` の第1引数）は、「何を入れたら、どうなるか」を日本語の文で書いています。テストが失敗したとき、この名前が表示されるので、何が壊れたのかがすぐ分かります。
- `getShopifyEnv` に引数を渡しているので、このテストは `process.env` を一切使いません。手元に `.env.local` があっても無くても、結果は同じです。

### 5.4 `src/services/shopify/client.ts`：Storefront API を呼ぶ関数

新規作成します。`src/services/shopify/` に置きます。Storefront API に GraphQL を投げて、結果を検証して返す `graphqlFetch` を作ります。Step 3 以降の商品・カートの取得は、すべてこの関数を通ります。

#### `src/services/shopify/client.ts`

```ts
import "server-only";
import { z } from "zod";
import { getShopifyEnv } from "./env";
import { ShopifyRequestError, type ShopifyError } from "./errors";

const REQUEST_TIMEOUT_MS = 8_000;
const THROTTLE_RETRY_DELAY_MS = 300;

/** fetch のキャッシュ指定。商品は revalidate、カートは no-store（設計書 §6.1） */
export type ShopifyCachePolicy =
  | { readonly kind: "no-store" }
  | { readonly kind: "revalidate"; readonly seconds: number; readonly tags: readonly string[] };

export interface GraphqlRequest<T> {
  /** GraphQL ドキュメント内の operation 名（例: "ProductByHandle"）。ログとエラーにも使う */
  readonly operationName: string;
  readonly document: string;
  readonly variables?: Readonly<Record<string, unknown>>;
  /** レスポンスの data をこのスキーマで実行時検証する */
  readonly schema: z.ZodType<T>;
  readonly cache: ShopifyCachePolicy;
  /** 読み取りクエリだけ true。THROTTLED のとき1回だけ再試行する（ミューテーションは再試行しない） */
  readonly retryOnThrottle?: boolean;
}

/** GraphQL のレスポンスの外枠（data と errors）。中身の data は呼び出し側のスキーマで検証する */
const graphqlEnvelopeSchema = z.object({
  data: z.unknown().optional(),
  errors: z
    .array(
      z.object({
        message: z.string(),
        extensions: z.object({ code: z.string().optional() }).optional(),
      }),
    )
    .optional(),
});

type GraphqlErrors = NonNullable<z.infer<typeof graphqlEnvelopeSchema>["errors"]>;

const UNAUTHORIZED_CODES = new Set(["ACCESS_DENIED", "UNAUTHORIZED", "FORBIDDEN", "SHOP_INACTIVE"]);

/**
 * Storefront API に GraphQL を1回投げ、data をスキーマで検証して返す。
 * 失敗はすべて ShopifyRequestError（中身は ShopifyError）として投げる。
 */
export async function graphqlFetch<T>(request: GraphqlRequest<T>): Promise<T> {
  try {
    return await executeOnce(request);
  } catch (error) {
    if (
      request.retryOnThrottle === true &&
      error instanceof ShopifyRequestError &&
      error.error.kind === "throttled"
    ) {
      await wait(THROTTLE_RETRY_DELAY_MS);
      return executeOnce(request);
    }
    throw error;
  }
}

async function executeOnce<T>(request: GraphqlRequest<T>): Promise<T> {
  const env = getShopifyEnv();

  let response: Response;
  try {
    response = await fetch(env.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": env.accessToken,
      },
      body: JSON.stringify({
        query: request.document,
        variables: request.variables ?? {},
        operationName: request.operationName,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...toFetchCacheOptions(request.cache),
    });
  } catch (cause) {
    // 接続失敗・DNS・タイムアウト（AbortSignal.timeout）はここに来る
    throw new ShopifyRequestError({ kind: "network", cause });
  }

  if (!response.ok) {
    throw new ShopifyRequestError(classifyHttpError(response, request.operationName));
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw invalidResponse(`${request.operationName}: レスポンスが JSON ではありません`);
  }

  const envelope = graphqlEnvelopeSchema.safeParse(json);
  if (!envelope.success) {
    throw invalidResponse(`${request.operationName}: GraphQL の形ではありません`);
  }

  // HTTP 200 でも errors が返ることがある（GraphQL の仕様）
  const errors = envelope.data.errors ?? [];
  if (errors.length > 0) {
    throw new ShopifyRequestError(classifyGraphqlErrors(errors, request.operationName));
  }

  const data = request.schema.safeParse(envelope.data.data);
  if (!data.success) {
    throw invalidResponse(`${request.operationName}: ${summarizeIssues(data.error)}`);
  }
  return data.data;
}

function toFetchCacheOptions(cache: ShopifyCachePolicy): Pick<RequestInit, "cache" | "next"> {
  if (cache.kind === "no-store") {
    return { cache: "no-store" };
  }
  return { next: { revalidate: cache.seconds, tags: [...cache.tags] } };
}

function classifyHttpError(response: Response, operationName: string): ShopifyError {
  // 429 = 回数制限、430 = Shopify Security Rejection（混み合い扱いにする）
  if (response.status === 429 || response.status === 430) {
    return { kind: "throttled", operation: operationName };
  }
  if (response.status === 401 || response.status === 403) {
    return { kind: "unauthorized", code: `HTTP_${response.status}` };
  }
  const requestId = response.headers.get("x-request-id") ?? undefined;
  return requestId === undefined
    ? { kind: "http", status: response.status }
    : { kind: "http", status: response.status, requestId };
}

function classifyGraphqlErrors(errors: GraphqlErrors, operationName: string): ShopifyError {
  const code = errors[0]?.extensions?.code ?? "UNKNOWN";
  if (code === "THROTTLED") {
    return { kind: "throttled", operation: operationName };
  }
  if (UNAUTHORIZED_CODES.has(code)) {
    return { kind: "unauthorized", code };
  }
  return { kind: "invalid-response", detail: `${operationName}: GraphQL error ${code}` };
}

/** Zod の失敗内容を「どの項目が・どんな理由で」だけに要約する（値そのものはログに出さない） */
function summarizeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 3)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.code}`)
    .join(", ");
}

function invalidResponse(detail: string): ShopifyRequestError {
  return new ShopifyRequestError({ kind: "invalid-response", detail });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
```

**このファイルの役割**

`graphqlFetch(request)` は、次のことを1か所でまとめて行います（設計書 §5.1・§5.4・§6.1）。

1. 環境変数を読んで、エンドポイントとトークンを決める
2. ヘッダ・タイムアウト（8秒）・キャッシュの指定を付けて `fetch` する
3. 失敗を `ShopifyError` のどれかに分類して投げる
4. 成功したら、`data` を呼び出し側の Zod スキーマで検証して返す
5. 読み取りのときだけ、`THROTTLED` を1回だけ再試行する

**ブロックごとの説明**

- 先頭の import
  `server-only`（トークンを扱うので必須）、Zod、`getShopifyEnv`、`ShopifyRequestError` と `ShopifyError` の型です。`type ShopifyError` のように、型だけのものには `type` を付けています。
- `const REQUEST_TIMEOUT_MS = 8_000;`・`const THROTTLE_RETRY_DELAY_MS = 300;`
  タイムアウトの8秒と、再試行の前に待つ300ミリ秒です（設計書 §5.1・§5.4）。数字に名前を付けると、コードの中で何の数字かが分かり、変えるときも1か所で済みます。`8_000` の `_` は桁の区切りで、`8000` と同じ値です。
- `export type ShopifyCachePolicy = | { kind: "no-store" } | { kind: "revalidate"; seconds; tags }`
  キャッシュの指定を判別共用体で表します。`revalidate` を選んだときだけ `seconds` と `tags` が**必須**になるので、「キャッシュするのに秒数を書き忘れた」という状態を型で作れません。商品は `revalidate`、カートは `no-store`、と設計書 §6.1 の表のとおりに使い分けます。
- `export interface GraphqlRequest<T>`
  `graphqlFetch` に渡す引数の型です。`<T>` は**型引数**（使うときに決まる型）で、ここでは「検証が終わったあとの `data` の型」を表します。
  - `operationName`：GraphQL の問い合わせの名前（例：`"ProductByHandle"`）。エラーの記録にも使います。
  - `document`：GraphQL の問い合わせの本文です。
  - `variables`：問い合わせに渡す変数です。`?` が付いているので省略できます。
  - `schema: z.ZodType<T>`：レスポンスの `data` を検証する Zod のスキーマです。**このスキーマの型 `T` が、そのまま `graphqlFetch` の返り値の型になります。** スキーマを渡すことを必須にしているので、「検証せずに使う」呼び出し方ができません。
  - `cache`：上の `ShopifyCachePolicy` です。省略できないので、呼ぶ側は毎回キャッシュをどうするかを決めることになります。
  - `retryOnThrottle`：読み取りのときだけ `true` にします。
- `const graphqlEnvelopeSchema = z.object({ data, errors })`
  GraphQL のレスポンスは、どの問い合わせでも `{ data, errors }` という外枠を持ちます。その外枠だけをここで検証します。`data` の中身は問い合わせごとに違うので `z.unknown()` にしておき、あとで呼び出し側のスキーマで検証します。`errors` は、`message` と、`extensions.code`（`THROTTLED` などの分類のコード）を持つ配列です。
- `type GraphqlErrors = NonNullable<z.infer<typeof graphqlEnvelopeSchema>["errors"]>;`
  `z.infer` はスキーマから TypeScript の型を取り出す仕組みです。外枠の型から `errors` の型だけを取り出し、`NonNullable` で `undefined` を除きます。型を手で書き直さずにスキーマから作るので、スキーマを変えれば型も自動で変わります。
- `const UNAUTHORIZED_CODES = new Set([...])`
  権限・設定の問題を表すエラーコードの一覧です。`Set` にすると、`has()` で含まれているかをすぐ調べられます。
- `export async function graphqlFetch<T>(request)`
  外から呼ばれる唯一の関数です。中身は「1回実行してみて、`retryOnThrottle` が `true` で、失敗が `throttled` だったときだけ、300ミリ秒待ってからもう1回だけ実行する」です。
  - 再試行は**1回だけ**です。2回目も失敗したら、その例外をそのまま投げます。何度も再試行すると、混み合っている Shopify にさらに負担をかけるからです。
  - **カート操作（ミューテーション）では再試行しません。** 1回目のリクエストが実は Shopify に届いて処理されていた場合、再試行するとカートに商品が2回入ってしまうおそれがあるからです（設計書 §5.4「再試行の方針」）。そのため `retryOnThrottle` は省略時に再試行しない側になるようにしています。
- `async function executeOnce<T>(request)` の前半：`fetch` するまで
  - `const env = getShopifyEnv();`：ここで初めて環境変数を検証します（遅延検証）。
  - `method: "POST"`：GraphQL は問い合わせの本文を送るので POST を使います。
  - `headers`：`Content-Type: application/json` と、トークンを入れる `X-Shopify-Storefront-Access-Token` です（設計書 §5.1）。トークンはサーバーの中でだけヘッダに付けられ、ブラウザには出ません。
  - `body: JSON.stringify({ query, variables, operationName })`：`variables` を省略されたときは `{}` を送ります（`??` は左が `null` か `undefined` のときに右を使う演算子です）。
  - `signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)`：8秒たっても返事が無ければ、`fetch` を打ち切ります。打ち切らないと、Shopify が応答しないときにページの表示がいつまでも終わりません。
  - `...toFetchCacheOptions(request.cache)`：キャッシュの指定を、`fetch` のオプションの形に直して広げます（下で説明）。
  - `try { … } catch (cause) { throw new ShopifyRequestError({ kind: "network", cause }); }`：`fetch` が例外を投げるのは、接続できない・DNS でドメインが見つからない・タイムアウトした、のように**返事そのものが来なかった**ときです。これをまとめて `network` にします（設計書 §5.4 の①）。
- `executeOnce` の後半：返事が来てから
  - `if (!response.ok)`：HTTP のステータスが 200 番台でなければ、`classifyHttpError` で分類して投げます（②）。
  - `json = await response.json()`：本文を JSON として読みます。JSON でなければ `invalid-response` にします。
  - `graphqlEnvelopeSchema.safeParse(json)`：外枠の形を検証します。
  - `const errors = envelope.data.errors ?? [];`：**GraphQL では、HTTP 200 でも `errors` が返ることがあります**（③）。だから `response.ok` だけで成功と判断せず、`errors` も確かめます。
  - `request.schema.safeParse(envelope.data.data)`：最後に、呼び出し側のスキーマで `data` を検証します。形が違えば `invalid-response` にします（⑥「黙って通さない」）。成功したら `data.data`（検証済みで、型が `T` の値）を返します。
- `function toFetchCacheOptions(cache): Pick<RequestInit, "cache" | "next">`
  - `no-store` なら `{ cache: "no-store" }`：毎回 Shopify に問い合わせ、結果を保存しません。カートに使います。
  - `revalidate` なら `{ next: { revalidate: 秒数, tags: [...] } }`：Next.js が結果を保存し、指定の秒数がたったら取り直します。`tags` は、あとで「この印の付いたものだけ捨てる」ための目印です。
  - `[...cache.tags]` と配列をコピーしているのは、`tags` が `readonly`（書き換え不可）の配列で、`fetch` の型は書き換え可能な配列を求めるからです。
  - 返り値の型 `Pick<RequestInit, "cache" | "next">` は、「`fetch` のオプションのうち `cache` と `next` だけ」という意味です。`RequestInit` に `next` があるのは、Next.js が `fetch` を拡張していて、その型を `next-env.d.ts` 経由で足しているからです（2.1 の `next typegen`）。
- `function classifyHttpError(response, operationName): ShopifyError`
  - 429（回数制限）と 430（Shopify Security Rejection）は `throttled` にします（設計書 §5.4 の②）。
  - 401・403 は `unauthorized` にし、`code` を `HTTP_401` のようにします。トークンのまちがいや権限不足です。
  - それ以外は `http` にし、Shopify が返す `x-request-id` があれば残します。Shopify のサポートに問い合わせるときの手がかりになります。`requestId` が無いときは、プロパティごと付けません。こうすると、`requestId: undefined` という中身の無い項目ができません。
- `function classifyGraphqlErrors(errors, operationName): ShopifyError`
  `errors[0]?.extensions?.code ?? "UNKNOWN"` で、最初のエラーのコードを取り出します。`errors[0]` が `undefined` になりうるのは `noUncheckedIndexedAccess` のため（2.3）、`extensions` が無いこともあるので `?.` でたどります。`THROTTLED` は `throttled`、権限系は `unauthorized`、それ以外は `invalid-response` にします。
- `function summarizeIssues(error: z.ZodError): string`
  Zod の失敗を「どの項目が・どんな理由で」（例：`shop.name: invalid_type`）だけに要約します。最初の3件までです。**値そのものはログに出しません。** レスポンスにはカート ID の秘密の部分（`?key=…`）が含まれることがあり、それをログに残さないためです（設計書 §6.4）。
- `function invalidResponse(detail)`・`function wait(ms)`
  `invalid-response` のエラーを作る小さな関数と、指定のミリ秒だけ待つ関数です。

**つまずきやすい点**

- **`fetch` のキャッシュは、何も書かないと「キャッシュしない」です。** Next.js 15 から、`fetch` は既定でキャッシュされなくなりました（設計書 §6.1）。昔の Next.js の解説記事には「既定でキャッシュされる」と書かれていることがあるので注意します。このプロジェクトでは `cache` を必須の引数にして、毎回「キャッシュするか・しないか」を呼ぶ側に決めさせています。特に**カートは絶対にキャッシュしません**。キャッシュすると、別の人のカートの中身が見えたり、追加したのに数が増えなかったりします。
- **GraphQL の失敗は HTTP 200 で返ってくることがあります。** `response.ok` だけを見て成功扱いにすると、`data` が `null` のまま先に進み、まったく関係のない場所で「`null` のプロパティは読めない」というエラーになります。`errors` を確かめ、`data` を Zod で検証することで、原因の近くで止めています。
- **`schema` を `z.any()` にしないでください。** 型の上では通りますが、検証をしていないのと同じになり、このファイルを作った意味が無くなります。
- `graphqlFetch` は `server-only` なので、Client Component（`'use client'` のファイル）から import するとビルドが失敗します。これはまちがいを防ぐための正しい動きです。

### 5.5 `src/services/shopify/client.test.ts`：通信とエラー分類のテスト

新規作成します。`src/services/shopify/` に、`client.ts` と並べて置きます。本物の Shopify には問い合わせず、`fetch` を偽物（モック）に差し替えてテストします。

#### `src/services/shopify/client.test.ts`

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { graphqlFetch, type GraphqlRequest } from "./client";
import { ShopifyRequestError, type ShopifyError } from "./errors";

const shopSchema = z.object({ shop: z.object({ name: z.string() }) });

const baseRequest: GraphqlRequest<z.infer<typeof shopSchema>> = {
  operationName: "ShopName",
  document: "query ShopName { shop { name } }",
  schema: shopSchema,
  cache: { kind: "no-store" },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** graphqlFetch が投げた ShopifyError を取り出す */
async function captureError(promise: Promise<unknown>): Promise<ShopifyError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ShopifyRequestError) return error.error;
    throw error;
  }
  throw new Error("例外になるはずが成功した");
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("SHOPIFY_STORE_DOMAIN", "mono-and-co.myshopify.com");
  vi.stubEnv("SHOPIFY_STOREFRONT_ACCESS_TOKEN", "test-public-token");
  vi.stubEnv("SHOPIFY_API_VERSION", "2026-10");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.useRealTimers();
});

describe("graphqlFetch", () => {
  it("200 で data がスキーマに合えば、検証済みの data を返す", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "MONO & CO." } } }));

    await expect(graphqlFetch(baseRequest)).resolves.toEqual({ shop: { name: "MONO & CO." } });
  });

  it("エンドポイント・ヘッダ・本文を正しく組み立てる", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "x" } } }));

    await graphqlFetch({ ...baseRequest, variables: { first: 3 } });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://mono-and-co.myshopify.com/api/2026-10/graphql.json");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": "test-public-token",
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      query: baseRequest.document,
      variables: { first: 3 },
      operationName: "ShopName",
    });
    expect(init?.cache).toBe("no-store");
  });

  it("revalidate 指定は next.revalidate と next.tags に変換する", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "x" } } }));

    await graphqlFetch({
      ...baseRequest,
      cache: { kind: "revalidate", seconds: 300, tags: ["products"] },
    });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.next).toEqual({ revalidate: 300, tags: ["products"] });
    expect(init?.cache).toBeUndefined();
  });

  it("GraphQL の errors に THROTTLED があれば throttled", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
    );

    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "throttled",
      operation: "ShopName",
    });
  });

  it("GraphQL の errors に ACCESS_DENIED があれば unauthorized（設定ミス）", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ errors: [{ message: "denied", extensions: { code: "ACCESS_DENIED" } }] }),
    );

    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "unauthorized",
      code: "ACCESS_DENIED",
    });
  });

  it("HTTP 500 は http、429 は throttled、401 は unauthorized", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response("error", { status: 500, headers: { "x-request-id": "req-1" } }),
    );
    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "http",
      status: 500,
      requestId: "req-1",
    });

    fetchMock.mockResolvedValueOnce(new Response("slow down", { status: 429 }));
    await expect(captureError(graphqlFetch(baseRequest))).resolves.toMatchObject({
      kind: "throttled",
    });

    fetchMock.mockResolvedValueOnce(new Response("no", { status: 401 }));
    await expect(captureError(graphqlFetch(baseRequest))).resolves.toEqual({
      kind: "unauthorized",
      code: "HTTP_401",
    });
  });

  it("fetch 自体の失敗（タイムアウト等）は network", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));

    await expect(captureError(graphqlFetch(baseRequest))).resolves.toMatchObject({
      kind: "network",
    });
  });

  it("data の形がスキーマと違えば invalid-response（黙って通さない）", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { shop: { title: "形が違う" } } }));

    const error = await captureError(graphqlFetch(baseRequest));
    expect(error.kind).toBe("invalid-response");
  });

  it("retryOnThrottle が true なら、THROTTLED のとき 300ms 待って1回だけ再試行する", async () => {
    vi.useFakeTimers();
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { shop: { name: "retry ok" } } }));

    const promise = graphqlFetch({ ...baseRequest, retryOnThrottle: true });
    await vi.advanceTimersByTimeAsync(300);

    await expect(promise).resolves.toEqual({ shop: { name: "retry ok" } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retryOnThrottle を指定しない（ミューテーション）なら再試行しない", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }] }),
    );

    const error = await captureError(graphqlFetch(baseRequest));
    expect(error.kind).toBe("throttled");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
```

**このファイルの役割**

`graphqlFetch` が、さまざまな返事（成功・GraphQL のエラー・HTTP のエラー・接続の失敗・形の違い）を、設計書 §5.4 の表どおりに分類することを確かめます（設計書 §8.3「`fetch` モックで 200・GraphQL `errors`・HTTP 500・タイムアウトの分類」）。テストは10件です。

**ブロックごとの説明**

- 準備の部分
  - `const shopSchema = z.object({ shop: z.object({ name: z.string() }) });`：テスト用の小さなスキーマです。`{ shop: { name } }` の形だけを受け付けます。
  - `const baseRequest: GraphqlRequest<z.infer<typeof shopSchema>> = { … }`：ほとんどのテストで使う基本のリクエストです。`cache` は `no-store` にしています。
  - `function jsonResponse(body, status = 200)`：本物の `Response` オブジェクトを作る小さな関数です。Node.js 22 には `Response` が標準で入っているので、そのまま作れます。
  - `async function captureError(promise)`：`graphqlFetch` が投げた例外から、中身の `ShopifyError` を取り出します。例外が投げられなかったら、それ自体を失敗として投げます。テストごとに `try/catch` を書かずに済むようにするためです。
  - `const fetchMock = vi.fn<typeof fetch>();`：`fetch` と同じ型の偽物の関数です。`vi.fn` は、呼ばれた回数や引数を記録し、何を返すかを自由に決められる関数を作ります。
- `beforeEach` と `afterEach`
  - `vi.stubEnv(…)`：テストの間だけ、環境変数に偽物の値を入れます。`client.ts` の中の `getShopifyEnv()` は引数なしで呼ばれ `process.env` を読むので、こちらは本物の環境変数を差し替える必要があります。
  - `vi.stubGlobal("fetch", fetchMock)`：グローバルの `fetch` を偽物に差し替えます。これで本物のネットワークに出ていきません。
  - 差し替えは `vitest.config.mts` の `unstubEnvs` と `unstubGlobals` で、テストごとに自動で元に戻ります。`afterEach` では、偽物の `fetch` の記録（`mockReset`）と、偽物の時計（`useRealTimers`）を戻します。
- 1件目：200 で `data` がスキーマに合えば、検証済みの `data` を返す
  `mockResolvedValueOnce` で、次の1回だけ決まった返事を返します。`resolves.toEqual` で、Promise の結果を確かめます。
- 2件目：エンドポイント・ヘッダ・本文を正しく組み立てる
  `fetchMock.mock.calls[0]` に、1回目に呼ばれたときの引数（URL とオプション）が記録されています。URL、`POST`、2つのヘッダ、本文の JSON、`cache: "no-store"` を確かめます。`?? []` は、`noUncheckedIndexedAccess` で `calls[0]` が `undefined` になりうるためです。
- 3件目：`revalidate` の指定は `next.revalidate` と `next.tags` に変換する
  `next` が `{ revalidate: 300, tags: ["products"] }` になり、`cache` は付かない（`toBeUndefined`）ことを確かめます。`cache` と `next.revalidate` を同時に付けると、Next.js がどちらを使うか分かりにくくなるからです。
- 4件目・5件目：GraphQL の `errors` の分類
  HTTP は 200 のまま、`errors` に `THROTTLED` があれば `throttled`、`ACCESS_DENIED` があれば `unauthorized` になることを確かめます。
- 6件目：HTTP のステータスの分類
  500 は `http`（`x-request-id` も残る）、429 は `throttled`、401 は `unauthorized`（`HTTP_401`）。1件の中で3回 `mockResolvedValueOnce` を使い、返事を順番に変えています。
- 7件目：`fetch` 自体の失敗は `network`
  `mockRejectedValueOnce` で、`fetch` が例外を投げる状況を作ります。`DOMException("timed out", "TimeoutError")` は、`AbortSignal.timeout` で打ち切られたときに実際に投げられるものと同じ種類の例外です。
- 8件目：`data` の形がスキーマと違えば `invalid-response`
  `name` ではなく `title` を返したとき、黙って通さずに失敗することを確かめます。
- 9件目：`retryOnThrottle` が `true` なら、300ms 待って1回だけ再試行する
  - `vi.useFakeTimers()`：`setTimeout` などの時計を偽物にします。本当に300ミリ秒待つと、テストが遅くなるからです。
  - 1回目は `THROTTLED`、2回目は成功、と2つの返事を順番に用意します。
  - `graphqlFetch(…)` を呼んだあと、**`await` せずに** Promise を変数に入れておき、`vi.advanceTimersByTimeAsync(300)` で偽物の時計を300ミリ秒進めます。これで `wait(300)` が終わり、2回目の `fetch` が呼ばれます。
  - 最後に、結果が2回目の成功の値であることと、`fetch` がちょうど2回呼ばれたことを確かめます。
- 10件目：`retryOnThrottle` を指定しない（ミューテーション）なら再試行しない
  `mockResolvedValue`（`Once` なし）で、何回呼ばれても `THROTTLED` を返すようにします。それでも `fetch` が**1回だけ**しか呼ばれないことで、再試行していないと分かります。二重追加を防ぐ約束（設計書 §5.4）を、テストで固定しています。

**つまずきやすい点**

- **偽物の時計を使うテストで、先に `await graphqlFetch(…)` と書くと、テストが止まって終わりません。** `graphqlFetch` は `wait(300)` で時計が進むのを待っていますが、時計を進める `advanceTimersByTimeAsync` はその `await` が終わるまで実行されないからです。Promise を変数に入れて、時計を進めてから `await` する順番が大切です。
- `mockResolvedValueOnce` は「次の1回だけ」、`mockResolvedValue` は「毎回」です。再試行のテストで `Once` を付け忘れると、2回目も同じ返事になり、テストの意味が変わります。
- このテストは `vi.stubEnv` で環境変数を入れているので、手元に `.env.local` が無くても通ります。CI でも同じです。
- 別のテストで差し替えた `fetch` や環境変数が残っていると、テストの順番によって結果が変わります。`vitest.config.mts` の `unstubEnvs`・`unstubGlobals`・`restoreMocks` は、それを防ぐための設定です。

## 6. 実際の開発ストアにつながるか確かめる

テストは偽物の `fetch` で通しました。最後に、本物の開発ストアに問い合わせて、ドメインとトークンが正しいかを確かめます。

### 6.1 `scripts/shopify-ping.mjs`：疎通確認のスクリプト

新規作成します。リポジトリの直下に `scripts/` フォルダを作り、その中に置きます。要件定義書 §7.7 の `curl` による疎通確認を、Node.js のスクリプトにしたものです。

#### `scripts/shopify-ping.mjs`

```js
// Shopify Storefront API への疎通確認（npm run shopify:ping）
// .env.local を Node.js の --env-file で読み込み、ストア名と商品を3件だけ問い合わせる。
// アプリ本体のコードは使わない、確認専用の小さなスクリプト。CI では実行しない。

const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
const token = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
const version = process.env.SHOPIFY_API_VERSION?.trim() || "2026-10";

if (!domain || !token) {
  console.error(
    "SHOPIFY_STORE_DOMAIN と SHOPIFY_STOREFRONT_ACCESS_TOKEN を .env.local に設定してください。",
  );
  process.exit(1);
}

const query = `query Ping {
  shop { name }
  products(first: 3) { nodes { title handle } }
}`;

const response = await fetch(`https://${domain}/api/${version}/graphql.json`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Shopify-Storefront-Access-Token": token,
  },
  body: JSON.stringify({ query, operationName: "Ping" }),
  signal: AbortSignal.timeout(8000),
});

const json = await response.json().catch(() => null);

if (!response.ok || json === null || json.errors) {
  console.error(`疎通に失敗しました（HTTP ${response.status}）`);
  console.error(JSON.stringify(json?.errors ?? json, null, 2));
  process.exit(1);
}

console.log(`疎通OK: ストア名 = ${json.data.shop.name}（API ${version}）`);

const products = json.data.products.nodes;
if (products.length === 0) {
  console.warn(
    "商品が0件です。商品のステータスが「有効」か、Headless チャネルに出版されているかを確認してください。",
  );
} else {
  for (const product of products) {
    console.log(`- ${product.title}（handle: ${product.handle}）`);
  }
}
```

**このファイルの役割**

`.env.local` の値で Storefront API に問い合わせ、ストア名と商品を3件表示します。設計書 §8.3 の「実ストアに `{ shop { name } }` を投げるスクリプト」です。PowerShell の `curl` は Windows では別のコマンドの別名になっていて、要件定義書 §7.7 の書き方がそのままでは動かないことがあります。Node.js のスクリプトなら、どのパソコンでも同じように動きます。

**ブロックごとの説明**

- 先頭のコメント
  アプリ本体のコード（`env.ts` や `client.ts`）を使わない、確認専用のスクリプトだと書いています。アプリのコードは TypeScript で、`server-only` も付いているので、Node.js からそのまま実行できません。確認のためだけに仕組みを増やすより、50行ほどの独立したスクリプトにした方が単純だからです。**CI では実行しません。** CI にはトークンを置かないからです（設計書 §6.1）。
- 拡張子 `.mjs`
  ESM として書くための拡張子です（2.5 と同じ理由）。ESM では、関数の外で `await` を書けます（トップレベル await）。だから `fetch` の結果を `await` で待つコードを、関数で包まずに書けています。
- `process.env.SHOPIFY_STORE_DOMAIN?.trim()` など
  `npm run shopify:ping` は `node --env-file=.env.local …` で実行されるので、`.env.local` の値が `process.env` に入っています。バージョンが空なら `2026-10` を使います。
- `if (!domain || !token) { …; process.exit(1); }`
  必要な値が無ければ、分かりやすいメッセージを出して終わります。`exit(1)` は「失敗で終わった」という合図です。
- `const query = \`query Ping { shop { name } products(first: 3) { nodes { title handle } } }\``
  ストア名と、商品を3件だけ（名前と handle）問い合わせます。handle は商品の URL に使う名前（例：`organic-cotton-tee`）です。
- `fetch(…)`
  `client.ts` と同じエンドポイント・ヘッダ・8秒のタイムアウトです。
- `if (!response.ok || json === null || json.errors) { … }`
  HTTP の失敗、JSON でない返事、GraphQL の `errors` のどれかなら、ステータスと `errors` の中身を表示して終わります。
- 成功したら、ストア名と API のバージョン、商品の一覧を表示します。商品が0件なら、Headless チャネルへの出版を確かめるように警告します（要件定義書 §7.9 で一番多いつまずき）。

**つまずきやすい点**

- このスクリプトは `.env.local` が無いと動きません。次の 6.2 で `.env.local` を作ってから実行します。
- 失敗したときに `errors` の中身を表示しますが、トークンの値は表示しません。画面を撮って記事に載せるときも、トークンが写らないことを確かめてください（要件定義書 §7.8）。

### 6.2 `.env.local` を作って値を入れる

`.env.example` をコピーして、実際の値を入れる `.env.local` を作ります。コピーから作るのは、キー名を打ちまちがえないためです。

```powershell
Copy-Item .env.example .env.local
```

何も表示されなければ成功です。リポジトリの直下に `.env.local` ができます。

エディタで `.env.local` を開き、`=` のあとに値を入れます。

- `SHOPIFY_STORE_DOMAIN=` のあとに、開発ストアのドメイン（例：`mono-and-co.myshopify.com`）。`https://` も末尾の `/` も付けません。
- `SHOPIFY_STOREFRONT_ACCESS_TOKEN=` のあとに、要件定義書 §7.5 でコピーした Headless チャネルの **Public access token**。Private access token ではありません。
- `SHOPIFY_API_VERSION=` は空のままでかまいません（`2026-10` が使われます）。

値は引用符で囲まず、`=` の前後に空白を入れずに書きます。

**`NEXT_PUBLIC_` を付けない理由をもう一度**：要件定義書 §7.5 の手順5には `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN=` と書かれていますが、**その名前では書かないでください。** 設計書 §0.4 ① で、トークンの変数名を `SHOPIFY_STOREFRONT_ACCESS_TOKEN`（`NEXT_PUBLIC_` なし）に変えています。`NEXT_PUBLIC_` で始まる変数は、ビルドのときに値がブラウザ用の JavaScript に書き込まれ、誰でも読めるようになります。このアプリはブラウザから Shopify を直接呼ばないので、トークンをサーバーの中だけに置きます（2.9）。もし `NEXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN` という名前で書くと、`env.ts` はそのキーを読まないので「`SHOPIFY_STOREFRONT_ACCESS_TOKEN` が不足している」というエラーになります。

保存したら、`.env.local` が Git の対象になっていないことを確かめます。

```powershell
git status
```

`Untracked files:` の一覧に `.env.local` が**出ていなければ**大丈夫です（`.env.example` は出ていて正しい）。`.env.local` が出ていたら、`.gitignore` の `.env*.local` の行を見直してください。

### 6.3 `npm run shopify:ping` で疎通を確かめる

`.env.local` の値で、本物の開発ストアに問い合わせます。

```powershell
npm run shopify:ping
```

**成功したときの見え方**

```text
疎通OK: ストア名 = 〈あなたのストア名〉（API 2026-10）
- 〈商品名1〉（handle: 〈handle1〉）
- 〈商品名2〉（handle: 〈handle2〉）
- 〈商品名3〉（handle: 〈handle3〉）
```

〈 〉の部分には、自分の開発ストアのストア名と、登録した商品の名前・handle が出ます（どの3件が出るかは Shopify が決めます）。これで、ドメインとトークンが正しく、商品が Headless チャネルに出版されていることが確かめられました。設計書 §8.3 の完了条件「`.env.local` を入れるとストア名が取れる」は、ここで確認できます。

**うまくいかないときの読み方**

- `疎通OK` のあとに **「商品が0件です。…」** と出た
  接続はできていますが、Storefront API から商品が見えていません。Shopify の管理画面で、① 商品のステータスが「有効」か、② 商品の「販売チャネル」で **Headless にチェックが入っているか**を確かめます（要件定義書 §7.3・§7.9）。いちばん多い原因は②です。
- **`疎通に失敗しました（HTTP 401）`** または **`（HTTP 403）`**
  トークンがまちがっているか、権限が足りません。`.env.local` のトークンが **Public access token** か（Private access token を入れていないか）、コピーのときに先頭や末尾が欠けていないかを確かめます。Headless チャネルの Storefront API permissions（要件定義書 §7.5 の手順4）も確かめます。
- **`疎通に失敗しました（HTTP 404）`**
  URL がまちがっています。`SHOPIFY_API_VERSION` に存在しないバージョンを書いていないか、ドメインのつづりを確かめます。
- **`fetch failed` を含む長いエラー（スタックトレース）**
  返事そのものが来ていません。ドメインのつづりちがい、`https://` を付けてしまった（URL が `https://https://…` になる）、ネットワークにつながっていない、のどれかを疑います。
- **`SHOPIFY_STORE_DOMAIN と SHOPIFY_STOREFRONT_ACCESS_TOKEN を .env.local に設定してください。`**
  値が空です。`.env.local` を保存したか、値を `=` のあとに書いたかを確かめます。
- **`.env.local: not found`** のようなエラー
  `.env.local` が無いか、リポジトリの直下ではない場所で実行しています。`--env-file` は、指定したファイルが無いと止まります。

## 7. CI を用意する

### 7.1 `.github/workflows/ci.yml`：プルリクエストごとの自動チェック

新規作成します。リポジトリの直下に `.github/` フォルダ、その中に `workflows/` フォルダを作り、その中に置きます。GitHub Actions（GitHub が用意している、リポジトリの出来事をきっかけに処理を自動で実行する仕組み）の設定です。

#### `.github/workflows/ci.yml`

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - name: リポジトリを取得
        uses: actions/checkout@v7

      - name: Node.js を用意（.nvmrc のバージョン）
        uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm

      - name: 依存をロックファイルどおりに入れる
        run: npm ci

      - name: Lint
        run: npm run lint

      - name: 型チェック
        run: npm run typecheck

      - name: テスト
        run: npm run test

      # Shopify のトークンは CI に置かない。getShopifyEnv() が遅延検証なので、ビルドは環境変数なしで通る
      - name: ビルド
        run: npm run build
        env:
          NEXT_TELEMETRY_DISABLED: "1"
```

**このファイルの役割**

プルリクエストを作ったとき・更新したときと、`main` に push したときに、GitHub のサーバーの上で「依存を入れる → lint → 型チェック → テスト → ビルド」を自動で実行します。どれか1つでも失敗したら、プルリクエストに赤い印が付きます。要件定義書 §6.5「PR ごとに lint／型チェック／テスト／ビルドが通る」と §4.3「TypeScript のエラー 0、lint・テスト・ビルドが CI で通る」を、機械で守るためのファイルです（設計書 §1.1）。

**ブロックごとの説明**

- `name: CI`
  GitHub の画面に出る名前です。
- `on: pull_request:` と `push: branches: [main]`
  すべてのプルリクエストと、`main` への push（マージしたときを含む）で実行します。作業用のブランチへの push だけでは実行せず、プルリクエストを作った時点から実行します。
- `permissions: contents: read`
  この CI が持つ権限を「リポジトリを読むだけ」に絞ります。CI はコードを読んで検査するだけなので、書き込みの権限は要りません。必要なものだけを持たせるのは、要件定義書 §6.4 の「扱う範囲を最小にする」と同じ考え方です。
- `concurrency: group: ci-${{ github.ref }}`・`cancel-in-progress: true`
  同じブランチで新しい push があったら、まだ実行中の古い CI を止めます。古いコミットの結果を待っても意味が無く、時間の無駄になるからです。
- `jobs: verify:`、`runs-on: ubuntu-latest`、`timeout-minutes: 15`
  `verify` という名前の仕事を、GitHub が用意する Linux（Ubuntu）の上で実行します。15分を超えたら打ち切ります。何かの原因で処理が止まったとき、無料の実行時間をいつまでも使い続けないためです。
- `actions/checkout@v7`
  リポジトリのコードを取ってきます。
- `actions/setup-node@v7` と `node-version-file: .nvmrc`・`cache: npm`
  `.nvmrc` に書いたバージョン（22 系）の Node.js を入れます。バージョンを CI の設定に直接書かず `.nvmrc` から読むので、手元と CI で同じバージョンを1か所で管理できます。`cache: npm` は、npm がダウンロードしたものを次回のために残し、2回目以降を速くします。
- `npm ci`
  `npm install` ではなく `npm ci` を使います。`npm ci` は `package-lock.json` のとおりに**そのまま**入れ、`package.json` と食い違っていたら失敗します。手元と CI で入るバージョンが変わらないことが保証されます。
- `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build`
  速く終わるものから順に並べています。lint や型チェックで失敗すれば、時間のかかるビルドまで進まずに早く結果が分かります。
- ビルドの手順のコメントと `env: NEXT_TELEMETRY_DISABLED: "1"`
  **Shopify のトークンを CI に置いていません。** それでもビルドが通るのは、`getShopifyEnv()` が遅延検証だからです（5.2）。`NEXT_TELEMETRY_DISABLED` は、Next.js が利用状況の匿名データを送る機能を止める設定です。

**つまずきやすい点**

- **フォルダの名前は `.github/workflows/` です。** `.github/workflow/`（s が無い）や `github/workflows/`（先頭の `.` が無い）だと、GitHub は CI のファイルとして認識せず、何も実行されません。
- **YAML はインデント（字下げ）で構造を表します。** スペース2つでそろえ、タブを使わないでください。インデントがずれると、GitHub の Actions タブに「Invalid workflow file」と出ます。
- CI で `npm ci` が失敗し、`package-lock.json` が無い・`package.json` と合わない、と言われたら、`package-lock.json` をコミットし忘れているか、`package.json` を変えたあとに `npm install` をし直していません。

## 8. README を書く

### 8.1 `README.md`：リポジトリの入口の説明

新規作成します。リポジトリの直下に置きます。GitHub のリポジトリのページを開くと、最初に表示されるファイルです。

#### `README.md`

```markdown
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
```

**このファイルの役割**

このリポジトリが何で、どうすれば手元で動かせるかを、初めて見た人（未来の自分を含む）に伝えます。このステップでは起動に必要な最小限だけを書き、構成図・スクリーンショット・要件定義書と設計書へのリンクは Step 8 で足します（要件定義書 §6.5、設計書 §8.2）。

**ブロックごとの説明**

- 見出しと1行の説明：何を、何で作っているかです。
- 「必要なもの」：Node.js のバージョンは `.nvmrc` を見ればよいこと、Shopify の開発ストアとトークンが要ることを書きます。
- 「はじめかた」：このステップで実際に行った順番（`.env.local` を作る → `npm install` → 疎通確認 → 開発サーバー）です。手順を書いた本人がその順で動かせたことを確かめてから書いています。
- 「スクリプト」の表：`package.json` の主なスクリプトと、その意味です。`npm run build` に「環境変数なしでも通る」と書いておくと、CI にトークンが無い理由を読む人が理解できます。

**つまずきやすい点**

- README に、トークンやストアの管理画面の URL などの秘密を書かないでください。README は公開されます。
- 表の縦線（`|`）の位置がそろっているのは Prettier が整えた結果です。手で書くときはそろっていなくても、Markdown の表として正しく表示されます。

## 9. 動作確認

ここまでで23ファイルがそろいました。CI と同じ4つのコマンドを、手元で順番に実行します。CI で失敗してから直すより、手元で先に通しておく方が早く直せます。

### 9.1 型チェック

`next typegen` で Next.js の型を作ってから、プロジェクト全体の型を検査します。

```powershell
npm run typecheck
```

**期待する結果**：`next typegen` が型を作ったことを知らせる短い出力のあと、`tsc --noEmit` は**何も表示せずに終わります。** TypeScript は、エラーが無いときは何も出しません。エラーがあると `src/services/shopify/client.ts(59,10): error TS2532: …` のように、ファイル名・行・列と理由が表示されます。リポジトリの直下に `next-env.d.ts` ができていますが、`.gitignore` に入っているのでコミットされません。

### 9.2 lint

ESLint でコードの書き方の問題を検査します。

```powershell
npm run lint
```

**期待する結果**：何も表示されずに終わります。ESLint も、問題が無いときは何も出しません。問題があれば、ファイル名の下に `行:列  error  理由  ルール名` の形で並びます。参考実装のフォルダや `.next/` のファイルが表示されたら、`eslint.config.mjs` の `globalIgnores` を見直してください。

### 9.3 テスト

Vitest で、すべてのテストを1回実行します。

```powershell
npm run test
```

**期待する結果**：最後に次のように表示されます。

```text
 Test Files  2 passed (2)
      Tests  16 passed (16)
```

テストファイルは `env.test.ts` と `client.test.ts` の2つ、テストは `env.test.ts` の6件と `client.test.ts` の10件で、合わせて16件です。`failed` があれば、その上にどのテストが・どの `expect` で失敗したかが表示されます。`Error: This module cannot be imported from a Client Component module.` のようなエラーが出たら、`vitest.config.mts` の `server-only` の差し替え（`resolve.alias`）を見直してください。

### 9.4 ビルド

本番用にビルドします。

```powershell
npm run build
```

**期待する結果**：`✓ Compiled successfully` のような成功の表示のあと、ルート（URL）の一覧が出ます。**`/` の行の先頭に `○` が付いていれば成功です。** 一覧の下の凡例にあるとおり、`○` は「Static」、つまりビルドのときに HTML を作っておく**静的なページ**です。Step 1 のトップページは Shopify も Cookie も使わないので、毎回サーバーで作り直す必要がありません。

**環境変数なしでもビルドが通る理由**：このビルドは、`.env.local` が無くても成功します。試しに `.env.local` の名前を一時的に変えて `npm run build` しても通ります（確かめたら名前を戻してください）。理由は2つあります。

1. Step 1 のページは、まだ `env.ts` も `client.ts` も import していません。
2. Step 3 以降でページがそれらを import するようになっても、`env.ts` は **import された時点では検証せず、`getShopifyEnv()` が呼ばれた時点で検証する**（遅延検証）ので、ビルドは止まりません。

これで、CI（トークンを置いていない）でもビルドが通ります（設計書 §6.1）。ただし、`.env.local` が無い状態で Shopify を呼ぶページを開くと、その時点で `ShopifyEnvError` になり、エラー画面が出ます。これは Step 4 以降で確かめられます。

### 9.5 ブラウザで確かめる

開発サーバーを起動します。

```powershell
npm run dev
```

`Local: http://localhost:3000` と表示されたら、ブラウザで http://localhost:3000 を開きます。

**見えるべきもの**

- 大きな見出し「MONO & CO.」
- その下に「Step 1：Next.js・TypeScript・CI の基盤ができました。」
- ブラウザのタブのタイトルが「MONO & CO.」

確かめたら、PowerShell で Ctrl＋C を押して開発サーバーを止めます。止めたあと `git status` を実行し、`AGENTS.md` や `tsconfig.json` の変更が**出ていない**ことも確かめてください。出ていたら、2.4 の `agentRules` か、2.3 の `allowJs` の書き忘れです。

**`.env.local` を変えたときの注意**：開発サーバーは、起動したときに `.env.local` を読み込んで `process.env` に入れます。サーバーを動かしたまま `.env.local` を書き換えても、確実に反映させるには、Ctrl＋C で止めて `npm run dev` で起動し直してください。Step 3 以降で「`.env.local` を直したのにエラーが消えない」ときは、まずこれを疑います。一方、`npm run shopify:ping` は実行するたびにファイルを読むので、再起動は要りません。

### 9.6 受け入れ条件との対応

要件定義書 §4.3「TypeScript のエラー 0、lint・テスト・ビルドが CI で通る」のうち、**手元で4つが通る部分**がここで確認できました。**CI で通る部分**は、次の節でプルリクエストを作ったときに確かめます。ほかの受け入れ条件（画面の操作・カート・チェックアウト）は、Step 4 以降で扱います。

## 10. コミットとプルリクエスト

### 10.1 変更を確かめる

まず、何が変わったかを確かめます。

```powershell
git status
```

`Untracked files:` に、このステップで作ったファイルとフォルダ（`.env.example`・`.github/`・`.gitignore`・`.nvmrc`・`.prettierignore`・`.prettierrc`・`README.md`・`eslint.config.mjs`・`next.config.ts`・`package-lock.json`・`package.json`・`scripts/`・`src/`・`tsconfig.json`・`vitest.config.mts`）が並んでいれば大丈夫です。**`.env.local`・`node_modules/`・`.next/`・`next-env.d.ts` が並んでいないこと**を必ず確かめてください。並んでいたら `.gitignore` を見直し、それまではコミットしません。

### 10.2 コミットを4つに分ける

変更を、意味のまとまりごとに4つのコミットに分けます。あとで履歴を見たとき、「どのコミットで何を入れたか」が分かり、問題があったときに戻しやすくなるからです。コミットのメッセージは Conventional Commits（`種類: 要約` の形で書く決まり）にし、要約は日本語で書きます（種類の `chore`・`feat` などは英語のまま）。

| 順 | コミット | 入れるファイル |
| --- | --- | --- |
| ① | `chore: Next.js と TypeScript の開発環境を用意` | `package.json`・`package-lock.json`・`.nvmrc`・`tsconfig.json`・`next.config.ts`・`eslint.config.mjs`・`.prettierrc`・`.prettierignore`・`.gitignore`・`vitest.config.mts`・`src/test/`・`src/app/` |
| ② | `feat: Shopify Storefront API の接続部分を追加` | `.env.example`・`src/services/`・`scripts/` |
| ③ | `ci: GitHub Actions で lint・型チェック・テスト・ビルドを実行` | `.github/` |
| ④ | `docs: README を追加` | `README.md` |

`.env.example` を②に入れるのは、Shopify の接続に必要なキーの見本で、`env.ts` と一緒に読むと意味が分かるファイルだからです。

**① 開発環境**

設定ファイルを追加します。

```powershell
git add package.json package-lock.json .nvmrc tsconfig.json next.config.ts eslint.config.mjs .prettierrc .prettierignore .gitignore vitest.config.mts
```

テスト用のファイルと、最小のページを追加します。

```powershell
git add src/test src/app
```

追加したものを確かめます。

```powershell
git status
```

`Changes to be committed:` に上の表の①のファイルだけが並んでいれば大丈夫です。

```powershell
git commit -m "chore: Next.js と TypeScript の開発環境を用意"
```

`[feat/step-01-foundation xxxxxxx] chore: …` と、追加したファイルの数が表示されれば成功です。

**② Shopify への接続**

```powershell
git add .env.example src/services scripts
```

```powershell
git commit -m "feat: Shopify Storefront API の接続部分を追加"
```

**③ CI**

```powershell
git add .github
```

```powershell
git commit -m "ci: GitHub Actions で lint・型チェック・テスト・ビルドを実行"
```

**④ README**

```powershell
git add README.md
```

```powershell
git commit -m "docs: README を追加"
```

すべてコミットできたか確かめます。

```powershell
git status
```

`nothing to commit, working tree clean` と表示されれば、全部のファイルがコミットに入っています（`.env.local` は `.gitignore` で無視されているので表示されません）。何か残っていたら、表を見て該当するコミットの種類で追加でコミットします。

コミットの並びを確かめます。

```powershell
git log --oneline
```

上から ④ → ③ → ② → ① → 最初の `docs: 要件定義書・設計書・手順書を追加` の5行が並んでいれば大丈夫です。

### 10.3 push してプルリクエストを作る

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-01-foundation
```

`branch 'feat/step-01-foundation' set up to track 'origin/feat/step-01-foundation'.` と表示されれば成功です。

ブラウザで GitHub のリポジトリを開くと、上のほうに「feat/step-01-foundation had recent pushes」と「**Compare & pull request**」ボタンが出ています。押して、プルリクエストを作ります。base が `main`、compare が `feat/step-01-foundation` になっていることを確かめてください。

**プルリクエストのタイトル**

```
chore: Next.js・TypeScript・CI の基盤と Shopify GraphQL クライアントを用意
```

**プルリクエストの本文**

```markdown
## 変更内容

- Next.js 16.5（App Router・`src/`）＋ TypeScript 6.0（strict・`noUncheckedIndexedAccess`）のプロジェクトを作成
- ESLint 9（flat config：eslint-config-next ＋ eslint-config-prettier）、Prettier、Vitest の設定を追加
- `src/services/shopify/` に Storefront API の接続部分を追加
  - `env.ts`：環境変数を Zod で遅延検証（`server-only`、`NEXT_PUBLIC_` なし、既定バージョン 2026-10）
  - `client.ts`：`graphqlFetch`（8 秒のタイムアウト、エラー分類、`data` の Zod 検証、読み取りだけ THROTTLED を 1 回再試行）
  - `errors.ts`：判別共用体 `ShopifyError`
- 疎通確認スクリプト `npm run shopify:ping` を追加
- GitHub Actions（npm ci → lint → typecheck → test → build）を追加
- README を追加

## 確認したこと

- [x] `npm run typecheck` がエラーなし
- [x] `npm run lint` がエラーなし
- [x] `npm run test`：Test Files 2 passed (2) / Tests 16 passed (16)
- [x] `npm run build` が `.env.local` なしでも成功し、`/` が静的（○）
- [x] `npm run shopify:ping` で開発ストアのストア名と商品が表示された
- [x] `npm run dev` で http://localhost:3000 に Step 1 のページが表示された
- [x] `.env.local` がコミットに含まれていない

## 対応する設計書の節

- §1（技術選定）、§2.1（層と依存の向き：R5）、§3（ディレクトリ構成）
- §5.1（接続の基本）、§5.4（エラー設計）、§6.1（キャッシュ方針・遅延検証）、§6.4（セキュリティ境界）
- §8.3 Step 1
- 設計書からの変更点：TypeScript 6.0.3・ESLint 9.39.5 に固定、`next.config.ts` の `agentRules: false`、`next lint` 廃止に伴う `eslint .`、`next typegen`、tsconfig の `types: ["node"]` と `allowJs`、`vitest.config.mts`

## レビューで見てほしい点

- トークンを読む場所が `env.ts` だけになっていて、`server-only` が付いているか
- エラーメッセージやログに、トークンやレスポンスの値が出ないようになっているか
- ミューテーションで再試行しない（`retryOnThrottle` の既定が再試行しない側）になっているか
- `fetch` のキャッシュ指定が、呼ぶ側に必ず選ばせる形になっているか
```

「Create pull request」を押します。

### 10.4 CI が緑になるのを待ってマージする

プルリクエストの画面の下のほうに、CI の実行状況（`CI / verify`）が表示されます。数分待って、**緑のチェック**になれば、GitHub のサーバーの上でも lint・型チェック・テスト・ビルドがすべて通ったということです。ここで、要件定義書 §4.3「lint・テスト・ビルドが CI で通る」の CI の部分が確認できます。

赤い×になったら、「Details」を押して、どの手順で失敗したかを見ます。

- 「依存をロックファイルどおりに入れる」で失敗：`package-lock.json` のコミット漏れか、`package.json` との食い違いです。
- 「Node.js を用意」で失敗：`.nvmrc` のコミット漏れか、ファイル名のまちがいです。
- 手元では通るのに CI の lint・型チェック・テストで失敗：コミットし忘れたファイルがある可能性が高いです。`git status` で確かめます。

直したら、もう一度コミットして `git push` すると、CI が自動でやり直します。

緑になったら、「Merge pull request」の横の ▼ で **「Create a merge commit」** を選んでマージします（設計書 §8.1：PR はマージコミット）。マージコミットにすると、`main` の履歴に「このステップのプルリクエストをここで取り込んだ」という印が残り、ステップごとの区切りが分かりやすくなります。マージすると `main` への push として CI がもう一度実行されます。

### 10.5 手元の `main` を最新にする

手元を `main` ブランチに戻します。

```powershell
git switch main
```

`Switched to branch 'main'` と表示されれば成功です。

GitHub でマージした内容を、手元の `main` に取り込みます。

```powershell
git pull
```

`Fast-forward` と、このステップのファイルの一覧が表示されれば成功です。これで、Step 2 のブランチをこの `main` から作れます。

## このステップのまとめ

- Next.js 16.5 ＋ TypeScript 6.0 ＋ ESLint 9 ＋ Prettier ＋ Vitest のプロジェクトを、バージョンを固定して作りました。設計書からの変更点として、TypeScript と ESLint のバージョンの固定、`agentRules: false`、`next lint` の代わりの `eslint .`、型チェックの前の `next typegen`、tsconfig の `types: ["node"]` と `allowJs`、`vitest.config.mts` を入れました。
- Shopify のトークンは `NEXT_PUBLIC_` を付けずにサーバーの中だけに置き、読むのは `import "server-only"` を付けた `env.ts` だけにしました（設計書 §0.4 ①・§6.4）。
- TypeScript の型は実行時に消えるので、環境変数と API のレスポンスは Zod で実行時に検証します。環境変数は「使うときに」検証するので、トークンの無い CI でもビルドが通ります（設計書 §6.1）。
- `graphqlFetch` は、8秒のタイムアウト・失敗の分類（判別共用体 `ShopifyError`）・`data` の検証・読み取りだけの1回の再試行を1か所で受け持ちます（設計書 §5.4）。キャッシュの指定は呼ぶ側に毎回選ばせます。
- テストは `fetch` と環境変数を差し替えて、ネットワークなしで2ファイル・16件を通しました。`server-only` はテストのときだけ空のファイルに差し替えています。
- `npm run shopify:ping` で、本物の開発ストアにつながることを確かめました。
- GitHub Actions が、プルリクエストごとに lint・型チェック・テスト・ビルドを実行するようになりました。

次の Step 2 では、このステップの `client.ts` が返す「Shopify の形のデータ」を、アプリの言葉（ドメイン型）に変換する層を作ります。
