# Step 8：仕上げ（セキュリティヘッダ・層の検査・a11y・Lighthouse・README）

> ブランチ：`feat/step-08-polish`
> 対応する設計書：§2.1, §6.1, §6.4, §8.3（Step 8） ／ 要件定義書：§4.3, §5, §6

## このステップの目的

Step 7 で「商品を選ぶ → カートに入れる → Shopify のチェックアウトに渡す」までの流れがすべて動くようになりました。Step 8 では、新しい機能は足しません。代わりに、できあがったものを**人に見せられる状態**にします。

- すべてのページに**セキュリティヘッダ**を付け、`X-Powered-By` を消す（設計書 §6.4）。
- 設計書 §2.1 の層の依存ルールのうち R1・R3・R4 を、**ESLint で機械的に検査**する。
- エラー画面にタブのタイトルを付ける。
- アクセシビリティ（a11y）を見直し、**Lighthouse** で計測し、`npm audit` で依存パッケージを確認する。
- README を、第三者が読んで起動・理解できる形に仕上げる。
- 要件定義書 §4.3 の受け入れ条件 10 項目を、全部チェックする。

変更するファイルは4つ（`next.config.ts`・`eslint.config.mjs`・`src/app/error.tsx`・`README.md`）だけで、すべて「変更」です。新しいファイルは作りません。

## 学べること

- HTTP の**レスポンスヘッダ**でブラウザにしてもらう防御（`nosniff`・`Referrer-Policy`・`X-Frame-Options`・`Permissions-Policy`）と、`next.config.ts` の `headers()` の書き方。
- CSP（Content-Security-Policy）を「今はやらない」と決めた理由を説明できるようになる。
- ESLint の flat config で、**フォルダごとに違うルール**を掛ける書き方（`files`・`ignores`）。設計のルールを「レビューで気をつける」から「機械が止める」に変える考え方。
- Client Component でタブのタイトルを付ける方法（React 19 の `<title>`）。
- 「計測してから直す」の進め方：Lighthouse の読み方、届かないときにどこを見るか。
- `npm audit` の結果の読み方。
- README で設計を伝える書き方。

## なぜこの順番なのか

設計書 §8.1 の順番は「通信と型（1〜3）→ 画面（4）→ ルール（5）→ セキュリティ境界（6）→ UI（7）→ 仕上げ（8）」です。仕上げが最後なのは、**計測や見直しは、測る対象が全部そろってからでないと意味がない**からです。たとえば Lighthouse の点数は、カートのドロワー（Step 7）の JavaScript が入ってから測らないと、本番に近い数字になりません。README の構成図も、全部の層ができてから描くのがいちばん正確です。

このステップの中の順番は、次のとおりです。

1. **セキュリティヘッダ**（`next.config.ts`）：設定ファイルの変更だけで、ほかのファイルに影響しない。先に入れておくと、あとの Lighthouse の計測にも反映される。
2. **ESLint の層の検査**（`eslint.config.mjs`）：入れた時点で、いまのコードが R1・R3・R4 を守れているかが分かる。a11y の見直しでコードを触る前に入れておけば、見直し中にうっかり層を破っても止めてくれる。
3. **エラー画面のタイトル**（`src/app/error.tsx`）：a11y の見直し（ページにタイトルがあるか）で見つかる穴をふさぐ。
4. **a11y の見直し → Lighthouse → `npm audit`**：コードがそろってから測る。
5. **README**：最後に、ここまでの結果（構成・反映時間・スクリーンショット）をまとめる。

## 完了チェックリスト

- [ ] `feat/step-08-polish` ブランチを main から作った
- [ ] `next.config.ts` にセキュリティヘッダと `poweredByHeader: false` を入れ、DevTools の Network でレスポンスヘッダを確かめた（`X-Powered-By` が無いことも）
- [ ] `eslint.config.mjs` に R1・R3・R4 の検査を入れた
- [ ] わざと `src/components/` に違反の import を書いて `npm run lint` が R1 のエラーになるのを見た → そのファイルを消して `npm run lint` が通るのを見た
- [ ] `src/app/error.tsx` に `<title>` を入れ、エラー画面のタブに「エラー | MONO & CO.」と出るのを確かめた
- [ ] a11y の見直し（コントラスト・フォーカスリング・タップ 44×44px・見出しの順番・ランドマーク）をした
- [ ] 本番ビルド（`npm run build` → `npm run start`）で Lighthouse（モバイル）を測り、点数を記録した
- [ ] `npm audit` の結果を読んだ
- [ ] README を仕上げ、実ストアで撮ったスクリーンショットを `docs/screenshots/` に置いて貼った
- [ ] `npm run typecheck`・`npm run lint`・`npm run test`（18 ファイル / 142 件）・`npm run build` が通った
- [ ] 要件定義書 §4.3 の受け入れ条件 10 項目をすべてチェックした
- [ ] 「やらないこと」を5分で説明する練習をした
- [ ] 4つのコミットに分けて push し、PR を作った
- [ ] CI が緑になったのを確かめ、「Create a merge commit」でマージした
- [ ] `git switch main` → `git pull` で手元の main を最新にした

## 1. ブランチを作る

Step 7 の PR をマージした main から、Step 8 のブランチを作ります。まず main に移ります。

```powershell
git switch main
```

`Switched to branch 'main'` と出れば成功です。`error: Your local changes ...` と出たら、まだコミットしていない変更が残っています。`git status` で何が残っているかを見てから片づけてください。

GitHub の main（Step 7 をマージしたもの）を手元に取り込みます。

```powershell
git pull
```

`Fast-forward` と変更されたファイルの一覧、または `Already up to date.` と出れば成功です。

Step 8 のブランチを作って移ります。

```powershell
git switch -c feat/step-08-polish
```

`Switched to a new branch 'feat/step-08-polish'` と出れば成功です。

## 2. セキュリティヘッダを付ける

### 2.1 すべてのページにセキュリティヘッダを付ける

リポジトリ直下の `next.config.ts` を変更します。Next.js 全体の設定ファイルで、ここに書いたレスポンスヘッダは、すべてのページの応答に付きます。

**変更点**

- `securityHeaders`（4つのセキュリティヘッダの配列）を追加した。
- `poweredByHeader: false` を追加した（`X-Powered-By: Next.js` を付けない）。
- `async headers()` を追加し、`source: "/:path*"`（すべてのパス）に `securityHeaders` を付けるようにした。
- それ以外（`reactStrictMode`・`agentRules`・`experimental.agentUpgrade`・`images.remotePatterns`）は Step 7 のまま。

#### `next.config.ts`

```ts
import type { NextConfig } from "next";

/**
 * すべてのページに付けるセキュリティヘッダ（設計書 §6 の【仮】）。
 * CSP（Content-Security-Policy）は Next.js のインラインスクリプトへの対応が要るので Phase 2。
 */
const securityHeaders = [
  // 送られてきた Content-Type を勝手に推測させない（画像を HTML として実行される等を防ぐ）
  { key: "X-Content-Type-Options", value: "nosniff" },
  // 他サイトへ移るとき、送る Referer をオリジン（ドメイン）までにする
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // 他サイトの iframe に埋め込ませない（クリックジャッキング対策）
  { key: "X-Frame-Options", value: "DENY" },
  // 使わないブラウザの機能（カメラ・マイク・位置情報）を無効にしておく
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // レスポンスに「X-Powered-By: Next.js」を付けない（使っている技術をわざわざ教えない）
  poweredByHeader: false,
  // next dev が AI エージェント向けの AGENTS.md を自動で作らないようにする（このリポジトリでは使わない）
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    // next/image で最適化してよい外部画像は Shopify の CDN だけ
    remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com", pathname: "/**" }],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
```

**このファイルの役割**

Next.js のサーバー全体の振る舞いを決める設定です。Step 1 で `agentRules` などを、Step 4 で `images.remotePatterns`（`next/image` で最適化してよい外部画像を `cdn.shopify.com` だけに絞る）を入れました。Step 8 では、ここに「ブラウザに守ってもらうための指示」をヘッダとして足します。

**ブロックごとの説明**

- **`securityHeaders` の配列**：レスポンスヘッダ（サーバーが HTML などと一緒に返す、名前と値の組）を4つ並べています。どれも「ブラウザに、この動きはしないでと頼む」ものです。設計書 §6.4 の「セキュリティヘッダ【仮】」の行に書いた4つと同じです。
  - `X-Content-Type-Options: nosniff`：ブラウザには、サーバーが言った種類（`Content-Type`）を無視して中身から種類を推測する「MIME スニッフィング」という動きがあります。これを止めます。止めるのは、たとえば画像のつもりのファイルの中身が HTML や JavaScript に見えたとき、ブラウザがそれを実行してしまう、という攻撃の入口をふさぐためです。
  - `Referrer-Policy: strict-origin-when-cross-origin`：リンクで他のサイトへ移るとき、移動先に「どこから来たか」（Referer）として送るのを、オリジン（`https://example.com` のようなドメインまで）だけにします。パスやクエリ（`/products/xxx?category=tops`）は送りません。同じサイトの中では全部送り、HTTPS から HTTP へ移るときは何も送りません。URL に余計な情報を外へ出さないための設定です。
  - `X-Frame-Options: DENY`：このサイトを、他のサイトの `<iframe>` の中に表示させません。透明な iframe にこのサイトを重ねて、ユーザーに気づかれずに「カートに追加」などを押させる**クリックジャッキング**を防ぎます。このサイトを iframe で埋め込む使い道は無いので、`SAMEORIGIN`（同じサイトなら許す）ではなく `DENY`（全部禁止）にしています。
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`：カメラ・マイク・位置情報の機能を、このページでは誰にも使わせない、と宣言します。`()` は「許可する相手は空」という意味です。このサイトはどれも使わないので、万一スクリプトが紛れ込んでも使えないように、最初から閉じておきます。
- **ファイル先頭のコメント（CSP は Phase 2）**：CSP（Content-Security-Policy。「このページで実行してよいスクリプトや読み込んでよい画像の出どころ」をブラウザに伝えるヘッダ）は、XSS への防御としてはいちばん強力です。それでも今回入れないのは、Next.js が HTML の中に**インラインスクリプト**（`<script>` タグに直接書かれたスクリプト。ページの初期データやハイドレーション用）を出すからです。CSP で「出どころが自分のサイトのスクリプトだけ」と決めると、このインラインスクリプトも止まってページが動かなくなります。許すには、リクエストごとに使い捨ての値（nonce）を作ってヘッダとスクリプトの両方に付ける仕組みが要り、新しい概念がいくつも増えます。要件定義書 §5.2 の線引き「新しい概念が2つ以上増えるなら Phase 2 に回す」に当てはまるので、設計書 §6.4 で Phase 2 と決めました。なお、XSS の入口になりうる商品説明 HTML は、Step 2 の `sanitize-html` の許可リストと `SafeHtml` 型で、すでに守っています。
- **`poweredByHeader: false`**：Next.js は何も設定しないと、すべての応答に `X-Powered-By: Next.js` というヘッダを付けます。これがあると、外から「このサイトは Next.js で動いている」と分かり、Next.js の既知の弱点を狙う相手に手がかりを与えます。消しても機能は何も変わらないので、わざわざ教えないようにします。
- **`async headers()`**：Next.js がサーバーの起動時に呼ぶ関数で、「どのパスに、どのヘッダを付けるか」の配列を返します。`async` なのは、Next.js がこの関数を Promise を返すものとして扱う決まりだからです（中で await するものが無くても `async` で書きます）。
- **`source: "/:path*"`**：どのパスに付けるかの指定です。`:path` は「名前の付いた、パスの一部」、末尾の `*` は「0個以上の区切り（`/`）」を意味します。0個も含むので、`/` そのもの、`/products`、`/products/xxx`、`/cart` のどれにも当てはまります。つまり「すべてのパス」です。ページごとに付け忘れが起きないよう、1か所でまとめて付けます。

**つまずきやすい点**

- **`next.config.ts` を変えたのに、ヘッダが付かない**：`next.config.ts` は開発サーバーの起動時に読まれます。`npm run dev` を動かしたまま書き換えると、Next.js が自動で再起動することもありますが、ターミナルの表示が変わらないときは、`Ctrl + C` で止めて起動し直してください。
- **`source` を `"/(.*)"` や `"/*"` と書いてしまう**：`source` の書き方は Next.js 独自のパスの書き方（path-to-regexp という形式）で、ふつうの正規表現やワイルドカードとは違います。`"/*"` は意図どおりに当たりません。迷ったら `"/:path*"` と書けば「すべて」です。
- **CSP を「とりあえず」入れてしまう**：ネットで見つけた CSP をそのまま貼ると、インラインスクリプトが止まり、カートのボタンが押しても反応しない、のような「動くけど壊れている」状態になります。ブラウザのコンソールに `Refused to execute inline script` と出ます。今回は入れない、と決めています。

### 2.2 DevTools の Network でレスポンスヘッダを確かめる

開発サーバーを起動します。`.env.local` に実ストアの値が入っている前提です。

```powershell
npm run dev
```

`Local: http://localhost:3000` と出たら起動できています。`Ready` が出る前にブラウザを開くと、最初の表示に時間がかかることがあります。

Chrome で http://localhost:3000 を開き、次の順に確かめます。

1. `F12` で DevTools を開き、**Network** タブを選ぶ。
2. `F5` でページを読み込み直す（DevTools を開く前の通信は記録されないため）。
3. 一覧のいちばん上の `localhost`（種類が `document` のもの）をクリックし、右側の **Headers** タブの **Response Headers** を見る。
4. 次の4つがあることを確かめる。
   - `x-content-type-options: nosniff`
   - `referrer-policy: strict-origin-when-cross-origin`
   - `x-frame-options: DENY`
   - `permissions-policy: camera=(), microphone=(), geolocation=()`
5. `x-powered-by` という行が**無い**ことを確かめる。
6. http://localhost:3000/products や http://localhost:3000/cart でも同じように見て、どのページにも付いていることを確かめる。

ヘッダ名の大文字・小文字が `next.config.ts` の書き方と違って表示されることがありますが、HTTP のヘッダ名は大文字・小文字を区別しないので同じものです。ヘッダが見えないときは、2.1 の「つまずきやすい点」のとおり開発サーバーを起動し直してください。

## 3. 層の依存ルールを ESLint で検査する

### 3.1 R1・R3・R4 を `no-restricted-imports` で検査する

リポジトリ直下の `eslint.config.mjs` を変更します。Step 1 で作った ESLint の設定（flat config。設定を配列で並べる ESLint 9 の書き方）に、設計書 §2.1 の依存ルールのうち R1・R3・R4 を機械的に検査する設定を足します。

**変更点**

- エラーの形を作る小さな関数 `restrict(patterns)` を追加した。
- `src/components/` に R1 の検査を追加した。
- `src/domain/`（テストを除く）に R3 の検査を追加した。
- `src/mappers/`（テストを除く）に R4 の検査を追加した。
- それ以外（`nextVitals`・`nextTs`・`prettier`・`globalIgnores`）は Step 7 のまま。

#### `eslint.config.mjs`

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

/** 層をまたぐ import を禁止するときの決まり文句（エラーメッセージに設計書のルール番号を出す） */
function restrict(patterns) {
  return ["error", { patterns }];
}

export default defineConfig([
  ...nextVitals,
  ...nextTs,

  // ---- 設計書 §2.1 の依存ルール（R1・R3・R4）を機械的にチェックする ----
  {
    // R1: components は services/shopify・mappers・server を import しない
    //     （例外のカート操作の Server Action は app/actions/cart にあるので、ここには掛からない）
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict([
        {
          group: ["@/services/*", "@/mappers/*", "@/server/*"],
          message:
            "R1: components から services/mappers/server は使えません。props で domain の型を受け取ってください。",
        },
      ]),
    },
  },
  {
    // R3: domain は React・Next.js・ほかの層に依存しない純粋な TypeScript
    files: ["src/domain/**/*.ts"],
    ignores: ["src/domain/**/*.test.ts"],
    rules: {
      "no-restricted-imports": restrict([
        {
          group: ["react", "react-dom", "next", "next/*", "server-only", "zod", "@/*"],
          message: "R3: domain は何にも依存しません（同じ domain 内の相対 import だけ使えます）。",
        },
      ]),
    },
  },
  {
    // R4: mappers は schemas の型と domain だけに依存する純粋関数（fetch・環境変数・Cookie を持たない）
    files: ["src/mappers/**/*.ts"],
    ignores: ["src/mappers/**/*.test.ts"],
    rules: {
      "no-restricted-imports": restrict([
        {
          group: [
            "react",
            "next",
            "next/*",
            "@/server/*",
            "@/components/*",
            "@/services/shopify/client",
            "@/services/shopify/env",
            "@/services/shopify/documents/*",
          ],
          message: "R4: mappers が使えるのは services/shopify/schemas の型と domain だけです。",
        },
      ]),
    },
  },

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

`npm run lint`（中身は `eslint .`）で使われる ESLint の設定です。これまでは Next.js が用意したルール（Core Web Vitals に関わるものと TypeScript 向けのもの）と、Prettier とぶつかるルールの無効化だけでした。Step 8 で、**このプロジェクト独自の設計ルール**を足します。

設計書 §2.1 の補足には「R1〜R6 は PR レビューで見る。余力があれば ESLint の `no-restricted-imports` で機械的にチェックしてもよい」と書きました。レビューは人の目なので、見落とします。とくに、ファイルの先頭の import 1行は、差分の中で目立ちません。ESLint に入れておけば、ルールを破った import は `npm run lint` で、そして CI で必ず止まります。

**ブロックごとの説明**

- **`no-restricted-imports` とは**：ESLint に最初から入っているルールで、「この名前の import は禁止」と指定できます。`patterns` の中の `group` に、禁止する import 先のパターン（`.gitignore` と同じ書き方。`*` は「`/` を含まない任意の文字列」）を並べ、`message` にエラーのときに出す文を書きます。
- **`restrict(patterns)` 関数**：`["error", { patterns }]` という、ルールの設定の決まった形を返すだけの関数です。3か所で同じ形を書くので、関数にまとめて書き間違いを防いでいます。`"error"` は「違反したら lint を失敗させる」という強さです（`"warn"` だと警告だけで、CI は通ってしまいます。設計のルールは必ず守るものなので `"error"` にします）。`eslint.config.mjs` はふつうの JavaScript のファイルなので、こうした関数を書いて使えます。
- **ルール番号をエラーメッセージに入れる理由**：`message` はどれも `R1:`・`R3:`・`R4:` で始まります。エラーを見た人が「なぜ禁止なのか」を設計書 §2.1 の表で引けるようにするためです。ESLint の既定のメッセージは「この import は禁止されています」としか言わず、理由も直し方も分かりません。R1 のメッセージには「props で domain の型を受け取ってください」と**直し方**まで書いています。半年後の自分や、初めてこのリポジトリを触る人でも、メッセージだけで次の一手が分かるようにしています。
- **R1 のブロック（`src/components/`）**：
  - `files: ["src/components/**/*.{ts,tsx}"]`：この設定を当てるファイルを指定します。`**` は「0個以上のフォルダ」、`{ts,tsx}` は「`ts` か `tsx`」です。`src/components/` の直下のファイルも、`src/components/cart/` などの下のファイルも当たります。
  - `group: ["@/services/*", "@/mappers/*", "@/server/*"]`：components から `services`・`mappers`・`server` を import するのを禁止します。破ると「Shopify の生の形やトークンが UI に漏れる」からです（設計書 §2.1 の R1 の行）。
  - R1 には「カート操作の Server Action `app/actions/cart` の呼び出しだけ例外」という但し書きがあります。例外の import 先は `@/app/actions/cart` で、`group` のどれにも当たらないので、特別な書き方をしなくても許されます。コメントの「ここには掛からない」はこのことです。
- **R3 のブロック（`src/domain/`）**：
  - `group` に `react`・`react-dom`・`next`・`next/*`・`server-only`・`zod`・`@/*` を並べています。domain は「何も import しない純粋な TypeScript」（R3）なので、外のパッケージも、`@/` で始まるほかの層も全部禁止です。`@/*` を禁止しているので、domain の中どうしでも `@/domain/money` ではなく `./money` のような**相対 import** で書きます（Step 2 からそう書いてあります）。
  - `next` と `next/*` を両方書くのは、`.gitignore` の書き方では `next/*` が `next` そのものには当たらないからです。
- **R4 のブロック（`src/mappers/`）**：
  - mappers が使ってよいのは `services/shopify/schemas.ts` の型と domain だけです（R4）。だから `group` には、`services/shopify` の中でも schemas **以外**（`client`・`env`・`documents/*`）と、`server`・`components`・`react`・`next` を並べています。`@/services/*` とまとめて書かないのは、それだと許したい `@/services/shopify/schemas` まで禁止してしまうからです。
  - `sanitize-html` は禁止していません。`mappers/sanitize.ts` が商品説明の HTML を消毒するために使う、正当な依存だからです（Step 2）。
- **`ignores: ["src/domain/**/*.test.ts"]` と `ignores: ["src/mappers/**/*.test.ts"]`**：`files` と同じ設定の中に書いた `ignores` は、「`files` に当てはまっても、この設定だけは当てない」という意味です。テストを外すのは、テストは層のルールの外にいるからです。テストは `vitest` を import しますし、`src/domain/selection.test.ts` は `@/test/products`（テスト用の商品データ）を、`src/mappers/product.test.ts` は `@/test/fixtures/shopify/load` を import します。テストは「その層を外から確かめる道具」なので、層の内側のルールを当てると、正しいテストまでエラーになります。
- **`globalIgnores` との違い**：ファイルの最後の `globalIgnores([...])` は「ESLint 全体として、このファイルは見ない」です。`ignores` は「この設定オブジェクトだけ当てない」です。テストは lint そのものからは外したくない（Next.js のルールや TypeScript のルールは当てたい）ので、`globalIgnores` ではなく、層のルールの設定の中の `ignores` を使います。
- **R2・R5・R6 を入れない理由**：R2（props は domain の型だけ）は「何を import したか」ではなく「props の型が何か」のルールなので、import の検査では見られません。R5（`services/shopify` が `server-only` を import する）と R6（`server` が `server-only` を import する）は、すでに `server-only` がビルドで守っています。Client Component から import されると `npm run build` がエラーになるので（Step 1・Step 6 で説明しました）、ESLint で二重に見る必要はありません。

**つまずきやすい点**

- **同じルールを、同じファイルに2回設定すると、後のほうが勝つ**：flat config は配列を上から順に重ねます。あるファイルに `no-restricted-imports` を設定したオブジェクトが2つ当たると、後ろのオブジェクトの設定が**前の設定を丸ごと置き換え**ます（足し算にはなりません）。今回の3つのブロックは `files` が `src/components/`・`src/domain/`・`src/mappers/` で重ならないので問題ありません。もし「全体に掛ける禁止」と「フォルダごとの禁止」を両方作りたくなったら、フォルダ側にも全体の禁止を書き直す必要があります。
- **`files` のパスは `eslint.config.mjs` の場所から見た相対パス**：`./src/components/...` や `/src/components/...` と書くと当たりません。`src/` から書きます。
- **いまのコードで lint がエラーになったら**：Step 1〜7 のとおりに作っていれば、どこにも違反はありません。エラーが出たら、それは本当に層を破っている場所です。メッセージの R 番号を設計書 §2.1 の表で引き、`components` なら「ページで取得して props で渡す」形に直してください（Step 4 の `RecommendedProducts` がその例です）。

### 3.2 わざと違反して、エラーになるのを確かめる

設定を書いただけでは、本当に効いているか分かりません。パターンを1文字間違えるだけで、何も検査しない設定になってしまうからです。そこで、**わざと R1 を破るファイルを作って**、エラーになるのを見ます。

1. エディタ（VS Code など）で、`src/components/` の直下に一時ファイル `lint-check.ts` を作る。
2. 中身を次の2行にして保存する。

```ts
import { getCart } from "@/server/cart";
export const check = getCart;
```

2行目は、1行目の import が「使われていない」という別の警告を出さないようにするための行です（見たいのは R1 のエラーだけなので）。

lint を実行します。

```powershell
npm run lint
```

失敗するのが正解です。次のような形で出ます（パスの表示や桁位置は環境で変わります）。

```text
src\components\lint-check.ts
  1:1  error  '@/server/cart' import is restricted from being used by a pattern. R1: components から services/mappers/server は使えません。props で domain の型を受け取ってください。  no-restricted-imports

✖ 1 problem (1 error, 0 warnings)
```

`R1:` で始まる文が出ていれば、検査が効いています。エラーにならず何も出ないときは、`eslint.config.mjs` の `files` か `group` の書き間違いを疑ってください（3.1 の「つまずきやすい点」）。

確かめたら、エディタで `src/components/lint-check.ts` を**削除**します。残すとコミットに入ってしまい、CI が失敗します。

消したあと、もう一度 lint を実行します。

```powershell
npm run lint
```

何も出ずに終われば成功です（ESLint は問題が無いと何も表示しません）。まだ `lint-check.ts` のエラーが出るときは、ファイルが消えていません。エディタのエクスプローラーで確かめてください。

## 4. エラー画面にタイトルを付ける

### 4.1 `error.tsx` に `<title>` を置く

`src/app/error.tsx` を変更します。Step 4 で作った、API の障害や通信の失敗のときに出るエラー画面（設計書の E-02）です。

**変更点**

- `<h1>` の直前に、`<title>エラー | MONO &amp; CO.</title>` と、その理由のコメントを追加した。
- それ以外（`"use client"`・props の `{ error, retry }`・文言・ボタン）は Step 7 のまま。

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
      {/* error.tsx は Client Component なので metadata を書けない。React 19 では <title> を置けば <head> に入る */}
      <title>エラー | MONO &amp; CO.</title>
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

ページの描画中に例外が起きたとき、Next.js がそのページの代わりに表示するエラー画面です。Step 4 で説明したとおり、エラーバウンダリ（子の描画中の例外を受け止める React の仕組み）は Client Component である必要があるので、先頭に `"use client"` があります。props は `{ error, retry }` です（Next.js 16.5 では `reset` ではなく `retry`）。

**ブロックごとの説明**

- **`<title>` を足した理由**：これまで、エラー画面のブラウザのタブには、エラーだと分かるタイトルが出ていませんでした。WCAG（Web のアクセシビリティの国際的な指針）には「ページにはその内容を表すタイトルを付ける」という項目があります。スクリーンリーダーの利用者は、ページが変わったときにまずタイトルを聞いて「どこに来たか」を知るので、タイトルが内容と合っていないと、エラーが起きたことに気づくのが遅れます。
- **なぜ `metadata` ではなく `<title>` なのか**：ほかのページでは、タイトルを `export const metadata` や `generateMetadata` で付けてきました（Step 4）。しかしこれは **Server Component からしか export できない**決まりで、`"use client"` のファイルに書くとビルドエラーになります。そこで React 19 の機能を使います。React 19 では、コンポーネントのどこに `<title>` を書いても、React がそれを `<head>` の中へ移してくれます。だから、`<div>` の中に書いてあっても、画面の本文には出ず、タブのタイトルになります。
- **`MONO &amp; CO.`**：JSX の文字の中では、HTML と同じく `&amp;` が `&` になります。ほかのページのタイトルは layout の `template: "%s | MONO & CO."` で「〜 | MONO & CO.」の形にしているので、エラー画面も同じ形にそろえています。`<title>` は layout の `template` を通らないので、「| MONO & CO.」まで自分で書きます。
- **`role="alert"` と `<h1>`**：Step 4 からのままです。`role="alert"` で、エラーが出たことがスクリーンリーダーにすぐ読み上げられます。

**つまずきやすい点**

- **`<title>` を Server Component のページにも書き足してしまう**：Server Component では `metadata` を使います。同じページで `metadata` と `<title>` の両方を使うと、どちらのタイトルが出るのか読み手に分かりにくくなります。`<title>` を直接書くのは、`metadata` を使えない Client Component の画面だけにします。
- **確かめるには、わざとエラーを起こす必要がある**：エラー画面は、ふだんは出ません。確かめ方は「10. 動作確認」の受け入れ条件の表（5番）に書きます。

## 5. アクセシビリティ（a11y）を見直す

要件定義書 §6.2 の目標は「WCAG 2.2 AA 相当」です。Step 4〜7 で作りながら守ってきたことを、ここで**ブラウザで実物を見て**確かめます。設計書 §8.3 の Step 8 の「a11y パス」に挙げた5つ（コントラスト 4.5:1、フォーカスリング、タップ 44×44px、見出しの順番、ランドマーク）を順に見ます。コードの変更はありません（見直しで問題が見つからない前提です。見つかったら、そのファイルを直してください）。

`npm run dev` を起動し、Chrome で http://localhost:3000 を開いて確かめます。

### 5.1 コントラスト 4.5:1

コントラスト比は、文字の色と背景の色の明るさの差を数字にしたものです（1:1 が同じ色、21:1 が白と黒）。要件定義書 §6.2 は本文で 4.5:1 以上を求めています。

`src/app/globals.css` の色の組み合わせは、次の値になります（WCAG の計算式で求めた値。DevTools の表示とは小数点以下が少しずれることがあります）。

| 文字の色 | 背景の色 | コントラスト比 | 使っている所の例 |
| --- | --- | --- | --- |
| `--color-text`（`#1c1917`） | `--color-bg`（`#ffffff`） | 約 17.5 : 1 | 本文 |
| `--color-text`（`#1c1917`） | `--color-surface`（`#f5f5f4`） | 約 16.0 : 1 | 薄いグレーの面の上の文字 |
| `--color-text-muted`（`#57534e`） | `--color-bg`（`#ffffff`） | 約 7.6 : 1 | 補足の文字 |
| `--color-text-muted`（`#57534e`） | `--color-surface`（`#f5f5f4`） | 約 7.0 : 1 | グレーの面の上の補足 |
| `--color-accent-contrast`（`#ffffff`） | `--color-accent`（`#9a3412`） | 約 7.3 : 1 | アクセント色のボタンの文字 |
| `--color-danger`（`#b91c1c`） | `--color-bg`（`#ffffff`） | 約 6.5 : 1 | エラーの文言 |

どれも 4.5:1 を満たしています。`--color-border`（`#d6d3d1`）は罫線の色で、文字には使わないので、この表には入れていません。フォーカスリングの `--color-focus`（`#2563eb`）は文字ではない部品の色で、WCAG の基準は 3:1 です。白の背景に対して約 5.2:1 あります。

DevTools で実物を確かめる方法は次のとおりです。

1. 確かめたい文字（たとえば商品カードの価格）を右クリックして「検証」を選ぶ。Elements パネルでその要素が選ばれる。
2. 右側の **Styles** で `color` の行を探し、色の値の左にある小さな四角（色見本）をクリックする。
3. 開いたカラーピッカーに **Contrast ratio** が出る。数字と、AA の基準を満たしていればチェックの印が付く。

もっと手軽には、DevTools の左上の矢印アイコン（要素を選ぶモード）で文字にマウスを乗せると、出てくる吹き出しに **Contrast** の値が出ます。商品カード・ヘッダーのナビ・在庫なしの選択肢・エラーの文言・カートの小計など、色の違う文字を一通り見てください。

### 5.2 フォーカスリング

フォーカスリングは、キーボードで操作しているとき「いまどこを操作しているか」を示す枠です。`globals.css` で次のように指定しています（Step 4）。

```css
:focus-visible {
  outline: 3px solid var(--color-focus);
  outline-offset: 2px;
}
```

`:focus-visible` は「キーボードで移動してきたときのフォーカス」にだけ当たるので、マウスでクリックしたときには枠が出ず、キーボードのときだけ太い青の枠が出ます。`outline: none` でフォーカスリングを消している所が無いかも確かめます。

確かめ方：ページを開いて、アドレスバーではなくページの中をクリックしてから `Tab` を押していきます。最初に「本文へスキップ」のリンクが出て、次にロゴ・ナビ・カートボタン……と、**押すたびに青い枠が見える**ことを確かめます。商品詳細のカラー・サイズのボタン、「カートに追加」、ドロワーの中の −／＋・削除・「購入に進む」・閉じるボタンも同じです。枠が見えない所があったら、その部品の CSS で `outline` を消していないかを探します。

### 5.3 タップの大きさ 44×44px

要件定義書 §6.1 は「タップで操作する要素は 44×44px 以上」を求めています。`globals.css` に `--tap-min: 44px;` があり、ボタンやリンクの CSS で `min-height: var(--tap-min)`（必要な所は `width`・`height` も）を指定してきました。

確かめ方：

1. DevTools の左上の**デバイスツールバー**（スマホとタブレットのアイコン。`Ctrl + Shift + M`）を押し、幅を 375 にする。
2. 要素を選ぶモード（左上の矢印アイコン）で、ボタンやリンクにマウスを乗せる。吹き出しに `幅 × 高さ` が出る。
3. ヘッダーのカートボタン、ナビのリンク、カテゴリの絞り込み、カラー・サイズのボタン、数量の −／＋、削除、ドロワーの閉じるボタンが、どれも縦横 44 以上であることを確かめる。

### 5.4 見出しの順番

見出し（`h1`〜`h6`）は、スクリーンリーダーの利用者がページの中を飛ぶための目次になります。1ページに `h1` が1つあり、`h2` → `h3` と順に下がっていく（`h1` の次にいきなり `h3` にならない）ことを確かめます。

このアプリの見出しは次の形です。

- トップ：`h1`（ヒーロー）→ `h2`（カテゴリ・おすすめ）→ おすすめの商品カードは `h3`（`RecommendedProducts` が `headingLevel="h3"` を渡している）
- 商品一覧：`h1`（「商品一覧」かカテゴリ名）→ 商品カードは `h2`
- 商品詳細：`h1`（商品名）→ `h2`（商品説明）
- カート：`h1`（「カート」）。ドロワーの見出しは `h2`
- 404・エラー：`h1`

確かめ方：DevTools の **Elements** パネルで `Ctrl + F` を押し、`h1`・`h2`・`h3` で検索して、順番と数を見ます。Lighthouse（次の 6 節）の Accessibility にも「見出しが順番どおりか」の項目があるので、そこでも確かめられます。

### 5.5 ランドマーク

ランドマークは、ページの大きな区切り（ヘッダー・ナビ・本文・フッター）を示す要素です。スクリーンリーダーでは「本文へ移動」のように区切り単位で飛べます。`src/app/layout.tsx` で、すべてのページに次の4つがそろっています。

- `<header>`（`Header`）
- `<nav aria-label="メイン">`（`SiteNav`。`aria-label` で「何のナビか」の名前を付けている）
- `<main id="main">`（各ページの中身。「本文へスキップ」のリンクの飛び先）
- `<footer>`（`Footer`）

確かめ方：DevTools の **Elements** パネルの右側にある **Accessibility** タブを開き、「Enable full-page accessibility tree」をオンにすると、ページをアクセシビリティツリー（スクリーンリーダーが見ている形）で見られます。`banner`（header）・`navigation`・`main`・`contentinfo`（footer）が並んでいれば OK です。

## 6. Lighthouse で計測する

Lighthouse は Chrome に入っている計測ツールで、ページを読み込んで Performance（速さ）・Accessibility・Best Practices（安全で今どきの作りか）・SEO の4つを 100 点満点で採点します。要件定義書 §6.3 の目標は、**モバイルで Performance 85・Accessibility 90・Best Practices 90・SEO 90 以上**です。

### 6.1 本番ビルドで測る理由

`npm run dev`（開発サーバー）で測ってはいけません。開発サーバーは、書き換えをすぐ反映するための仕組みや、React の開発用のチェックを JavaScript に含めていて、圧縮もしていません。そのため Performance がずっと低く出て、本番の速さとはかけ離れます。**利用者が受け取るのと同じもの**を測るために、本番ビルドを作って起動します。

開発サーバーが動いていたら、ターミナルで `Ctrl + C` を押して止めます（同じ 3000 番を使うため）。そのうえで本番ビルドを作ります。

```powershell
npm run build
```

最後にルートの一覧が出て、エラーが無ければ成功です。Step 7 と同じく、すべてのルートが `ƒ`（動的）になります。

ビルドしたものを起動します。

```powershell
npm run start
```

`Local: http://localhost:3000` と出たら起動できています。`next start` も `.env.local` を読むので、実ストアの商品が表示されます。`Could not find a production build` と出たら、`npm run build` が成功していません。

本番モードでは、カートの Cookie に `Secure` が付きます（`server/cart-cookie.ts` の `secure: process.env.NODE_ENV === "production"`）。`Secure` は「HTTPS のときだけ送る」という印ですが、Chrome は `http://localhost` を安全な場所として扱うので、手元ではそのままカートも動きます。

### 6.2 計測のしかた

1. Chrome で**シークレットウィンドウ**（`Ctrl + Shift + N`）を開き、http://localhost:3000 を開く。シークレットにするのは、Chrome の拡張機能がページに入り込んで点数を下げるのを避けるためです。
2. `F12` で DevTools を開き、**Lighthouse** タブを選ぶ（見当たらなければ `»` の中にある）。
3. **Mode** は `Navigation`、**Device** は `Mobile` を選び、**Categories** の4つ（Performance・Accessibility・Best practices・SEO）にチェックを入れる。
4. **Analyze page load** を押す。1分ほどで結果が出る。
5. トップ（`/`）・商品一覧（`/products`）・商品詳細（`/products/〈どれか1つの handle〉`）・カート（`/cart`）を、それぞれ測る。

`Mobile` を選ぶと、Lighthouse は遅いスマホと遅い回線をまねて測ります。だからパソコンで体感するより低い点数になりますが、要件定義書が「モバイル」の点数を目標にしているのは、利用者の多くがスマホだからです。点数は測るたびに数点ぶれるので、2〜3回測って、いちばん多く出る値を記録します。

### 6.3 届かないときに見る所

結果の画面を下へ進むと、点数を下げている項目が「Diagnostics」などに並んでいます。このアプリで見るべき所は次のとおりです。

- **画像の `sizes`**：`next/image` は `sizes` を元に、画面の幅に合った大きさの画像を選んで配ります（Step 4）。`sizes` が実際の表示幅より大きいと、スマホに必要以上に大きな画像を送ってしまいます。いまは `ProductCard` が `sizes="(min-width: 768px) 25vw, 50vw"`（スマホでは画面の半分の幅）、`ProductGallery` のメイン画像が `sizes="(min-width: 768px) 50vw, 100vw"` です。Lighthouse に「Properly size images」が出たら、レイアウトを変えたのに `sizes` を直し忘れていないかを見ます。
- **`preload`**：LCP（Largest Contentful Paint。画面でいちばん大きな要素が描かれるまでの時間）の対象は、ふつう最初に見える商品画像です。この画像だけは、早めに読み込むよう `preload` を付けています（`ProductGrid` の最初の2枚、`ProductGallery` の最初の画像。Next.js 16 では `priority` ではなく `preload`）。Lighthouse の「Largest Contentful Paint element」に出た画像に `preload` が付いているかを見ます。逆に、全部の画像に `preload` を付けると、どれも優先されず遅くなります。
- **フォント**：`next/font` で英数字の Inter だけを取り込み、自分のサーバーから配っています（`layout.tsx`。`display: "swap"` で、フォントが届く前も端末のフォントで文字を出す）。日本語は端末のフォントに任せているので、大きな日本語フォントのダウンロードはありません。フォントを足したくなったら、ここが重くなる、と覚えておきます。
- **使っていない JavaScript**（「Reduce unused JavaScript」）：ブラウザに送る JavaScript は、`'use client'` を書いたファイルと、そこから import したものです。Step 5・7 で `'use client'` を「境界の入口」だけに絞ったのは、このためです。この項目が出たら、Server Component でよい部品に `'use client'` を書いていないかを見ます。
- **サーバーの応答時間**（「Reduce initial server response time」）：ルートレイアウトが Cookie を読むので、全ページが動的レンダリングです（設計書 §6.1）。商品データは `fetch` のデータキャッシュに乗るので速いですが、初回の読み込みやキャッシュが切れた直後は Shopify の応答を待つ分だけ遅くなります。何度か測って安定した値を見ます。根本的に縮めるなら PPR（Partial Prerendering）ですが、設計書 §6.1 で Phase 2 と決めています。

Best Practices の結果には、CSP が無いことについての項目が出ることがあります。これは点数に入らない参考情報の欄に出るもので、2.1 で説明したとおり Phase 2 と決めているものです。Accessibility で 90 に届かないときは、項目をクリックすると、どの要素が引っかかったかが出るので、5 節の見直しに戻ります。

測った点数は、PR の本文の「確認したこと」に書きます。要件定義書 §4.3 で Lighthouse は「目標値」です。届かなかった場合は、届かなかったページと点数、どの項目が原因と見ているかを正直に書きます。

測り終えたら、ターミナルで `Ctrl + C` を押して `npm run start` を止めます。

## 7. `npm audit` で依存パッケージを確認する

`npm audit` は、インストールしているパッケージ（間接的に入っているものも含む）に、知られている脆弱性（セキュリティの弱点）が無いかを、npm の脆弱性データベースと照らし合わせて調べるコマンドです。要件定義書 §6.4 の「依存関係：`npm audit` などで定期的に確認する」に当たります。調べるだけで、何も書き換えません。

```powershell
npm audit
```

**結果の読み方**

- `found 0 vulnerabilities` と出たら OK です。何もしません。
- 脆弱性が見つかると、パッケージごとに次のような情報が出ます。
  - パッケージ名と、深刻度（`low`・`moderate`・`high`・`critical`）
  - どんな脆弱性か（説明の1行と、詳しい情報の URL）
  - どのパッケージ経由で入っているか（`Depends on vulnerable versions of 〜` や `node_modules/` のパス）
  - 直し方（`` fix available via `npm audit fix` `` など）

**出たときに、`npm audit fix` の前にすること**

すぐに `npm audit fix` を実行せず、まず内容を読みます。読むのは次の3点です。

1. **本番で動くパッケージか、開発のときだけ使うパッケージか**：`next`・`react`・`zod`・`sanitize-html` など `dependencies` に入っているもの（とその下）は、利用者に届くコードです。`eslint`・`vitest` など `devDependencies` だけで使うものは、利用者には届きません。本番に関わるものだけを見たいときは、`npm audit --omit=dev` で絞れます。
2. **このアプリでその使い方をしているか**：説明の URL を開き、どんな条件で問題になるのかを読みます。
3. **直すと何が変わるか**：`npm audit fix` は、`package.json` で決めた範囲の中で、直ったバージョンに入れ替えます。Step 1 でバージョンを固定しているので、主に間接的な依存（`package-lock.json` の中）が入れ替わります。`npm audit fix --force` は、互換性が壊れるかもしれない大きなバージョンへも入れ替えるので、使いません（Next.js などが別のメジャーバージョンになると、手順書のコードが動かなくなることがあります）。

直すと決めて `npm audit fix` を実行した場合は、`package-lock.json` などの変更を、このステップの4つのコミットとは別のコミット（例：`chore: 依存パッケージの脆弱性を修正`）にし、その後に 10 節の動作確認を全部やり直します。依存が変わると、ほかが壊れていないかを確かめ直す必要があるからです。

## 8. README を仕上げる

### 8.1 README に何を書いたか

リポジトリ直下の `README.md` を変更します。GitHub でリポジトリを開いたとき最初に表示される、このプロジェクトの入口の文書です。要件定義書 §4.3 の「README に起動方法・環境変数・構成図・スクリーンショットがある」と、§6.5 の「README に…要件定義書と設計書へのリンク」を満たすように書き直しました。

**変更点**

- 冒頭の説明に「何を作ったか」「どこまでの流れを作ったか」を足し、要件定義書・設計書・手順書へのリンクを足した。
- 「スクリーンショット」の節を足した（置き場所 `docs/screenshots/` と、撮る画面とファイル名の表）。
- 「使っている技術」の表を足した。
- 「動かし方」を、コマンドごとのコードブロックつきの手順にした。
- 「環境変数」の節を足した（名前・必須かどうか・例・説明の表と、扱いの注意）。
- 「スクリプト」の表に `npm run start`・`npm run format` を足し、`lint` に「層の依存ルール R1・R3・R4 も検査」と書いた。
- 「構成」（構成図）・「Shopify で商品を変えたときの反映」・「うまく動かないとき」・「デプロイ（任意：Vercel）」・「あえてやらないこと」の節を足した。

#### `README.md`

````markdown
# MONO & CO. ヘッドレスストア

Shopify の **Storefront API** と **Next.js（App Router）＋ TypeScript** で作った、学習用のヘッドレスECです。
「商品を選ぶ → カートに入れる → Shopify のチェックアウトに渡す」までの一続きの流れだけを、型安全に作っています。

- 要件定義書：[docs/01-requirements.md](docs/01-requirements.md)
- 設計書：[docs/02-design.md](docs/02-design.md)
- 作り方の手順書：[steps/README.md](steps/README.md)

## スクリーンショット

実ストアにつないで撮影したものを `docs/screenshots/` に置き、この節に貼ってください（モバイル幅 375px 推奨）。

| 画面                                 | ファイル（例）                     |
| ------------------------------------ | ---------------------------------- |
| トップ                               | `docs/screenshots/top.png`         |
| 商品一覧                             | `docs/screenshots/products.png`    |
| 商品詳細（在庫なしの選択肢が見える） | `docs/screenshots/product.png`     |
| カートドロワー                       | `docs/screenshots/cart-drawer.png` |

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
- カート ID は **HttpOnly Cookie（`mono_cart`、30日）** にだけ置き、ブラウザの JavaScript・Server Action の引数・返り値には出しません。
- 商品説明の HTML は `sanitize-html` の許可リストで消毒してから表示します（`dangerouslySetInnerHTML` は `ProductDescription` の1か所だけ）。

## Shopify で商品を変えたときの反映

Webhook は使わず、時間で反映します。

| データ                       | 反映までの時間                |
| ---------------------------- | ----------------------------- |
| 商品詳細                     | 最大 60 秒                    |
| 商品一覧・カテゴリ・おすすめ | 最大 5 分                     |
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
````

**このファイルの役割**

README は「このリポジトリを初めて見た人」が読む文書です。読み手は、手順書を読んでいない人（面接官・レビュアー・半年後の自分）です。だから、手順書のように作り方を書くのではなく、「何ができて、どう動かして、どういう作りなのか」を短く伝えます。詳しいことは要件定義書・設計書へリンクで渡します。

**ブロックごとの説明**

- **冒頭とリンク**：1文目で「何で・何を作ったか」、2文目で「どこまでの流れか」を言い切ります。読み手が最初の2行で、この先を読むかどうかを決められるようにするためです。要件定義書・設計書・手順書へのリンクは、README を長くしすぎず、詳しく知りたい人だけが進めるようにするためです。
- **スクリーンショット**：画面のあるアプリは、文章より画像のほうが一瞬で伝わります。置き場所（`docs/screenshots/`）と撮る画面を表で決めておき、実ストアで撮った画像を貼ります（撮り方と貼り方は 8.2）。商品詳細は「在庫なしの選択肢が見える」状態を撮るよう指定しているのは、このアプリでいちばん見せたい工夫（在庫切れでも迷わない）が1枚で伝わるからです。
- **使っている技術**：分類と技術の表です。採用理由までは書かず、理由は設計書 §1 に任せます。
- **動かし方**：`npm install` → `.env.local` を作る → `npm run shopify:ping` → `npm run dev` の順です。疎通確認（`shopify:ping`）を開発サーバーの前に置いているのは、トークンの間違いを画面より先に、分かりやすい形で見つけるためです（Step 1）。
- **環境変数**：3つの変数を表にし、`SHOPIFY_STOREFRONT_ACCESS_TOKEN` に「`NEXT_PUBLIC_` を付けない（サーバー専用）」と太字で書いています。ここを間違えるとトークンがブラウザ向けの JavaScript に入ってしまうので、いちばん目立たせています。読むのは `src/services/shopify/env.ts` だけであること、`.env.local` は Git に入らないこと、ビルドは環境変数なしで通ること（Step 1 の遅延検証）も書いています。
- **スクリプト**：`package.json` の scripts の一覧です。`lint` の説明に「層の依存ルール R1・R3・R4 も検査」と書いたのは、Step 8 の ESLint の変更を、README だけ読む人にも伝えるためです。
- **構成**：ブラウザ → Next.js（各フォルダ）→ Shopify Storefront API の流れを、文字の図で描いています。設計書 §2.1 の図を、README 用にフォルダの一覧の形へ縮めたものです。その下の3行で、このアプリの設計の芯（依存は一方通行・カート ID は HttpOnly Cookie だけ・商品説明 HTML の消毒）を言い切っています。
- **Shopify で商品を変えたときの反映**：設計書 §6.1 で「詳細は最大 60 秒、一覧は最大 5 分で反映される、と README に書く」と決めた内容です。Webhook を使わない（要件定義書 §5 #8）ので、管理画面で商品を変えてもすぐには画面に出ません。知らないと「バグだ」と思ってしまうので、表で書いておきます。カートは毎回 Shopify から取るので、すぐ反映されます。
- **うまく動かないとき**：Step 1 以降でよく起きる症状と、確認する所の表です。どれも要件定義書 §7.9 や各ステップで出てきたつまずきです。
- **デプロイ（任意：Vercel）**：8.3 で説明します。
- **あえてやらないこと**：「この機能は無いの？」と聞かれる前に、やらないことと、理由の置き場所（要件定義書 §5）を示します。やらないことを書くのは、作り忘れではなく**決めて外した**ことを伝えるためです。

**つまずきやすい点**

- **README の相対リンク**：`[docs/01-requirements.md](docs/01-requirements.md)` は README の場所（リポジトリ直下）から見たパスです。GitHub の画面でクリックして、ちゃんと開けるかを確かめてください。`steps/README.md` が無い状態だと、手順書のリンクは開けません。
- **Markdown の表の列がそろっていなくても表示は同じ**：README の表は Prettier（`npm run format`）で列をそろえた形です。手で書き足して列がずれても GitHub の表示は崩れませんが、そろえたいときは `npm run format` を使います（Step 1）。

### 8.2 スクリーンショットを撮って貼る

スクリーンショットは**実ストアにつないだ画面**で撮ります（商品の写真と名前が入った、本物の見た目を見せるため）。`.env.local` に実ストアの値が入った状態で `npm run dev` を起動しておきます。

1. エディタで、リポジトリ直下に `docs/screenshots/` フォルダを作る。
2. Chrome で http://localhost:3000 を開き、DevTools のデバイスツールバー（`Ctrl + Shift + M`）で幅を **375** にする（README の「モバイル幅 375px 推奨」。要件定義書 §6.1 の基準の幅です）。
3. DevTools の中で `Ctrl + Shift + P` を押し、出てきた入力欄に `screenshot` と入れて **Capture screenshot**（見えている範囲）を選ぶ。ページ全体を撮りたいときは **Capture full size screenshot** を選ぶ。画像がダウンロードフォルダに保存される。
4. 保存された画像を `docs/screenshots/` に移し、README の表のファイル名（`top.png`・`products.png`・`product.png`・`cart-drawer.png`）に名前を変える。
5. 商品詳細は、在庫なしの選択肢が見える商品（Tシャツなど）を開いて撮る。カートドロワーは、商品を1つ追加してドロワーが開いた状態で撮る。
6. README の「スクリーンショット」の表の下に、画像を貼る行を書き足す。たとえばトップなら次の1行です（`!` から始まるのが画像の書き方。`[]` の中は代替テキスト）。

```markdown
![トップ（モバイル幅 375px）](docs/screenshots/top.png)
```

4枚とも書き足したら、GitHub に push したあと、リポジトリのトップで画像が表示されるかを確かめます。

注意すること（要件定義書 §7.8 のスクリーンショットの注意と同じ考え方です）：

- **アドレスバーやタブ、ブックマークバーを写さない**。Capture screenshot はページの中だけを撮るので、この点で安全です。
- **トークン・氏名・メールアドレスを写さない**。このアプリの画面には出ませんが、DevTools を開いたままウィンドウごと撮ると写ることがあります。
- 画像のファイルが大きすぎると、リポジトリが重くなります。1枚が数百 KB 程度に収まっていれば十分です。

この README の画像の行は、手元で撮った画像に合わせて自分で足すものなので、この手順書に載せた `README.md` の全文には入っていません。ここだけは、あなたのファイルが手順書の全文と違ってかまいません。

### 8.3 （任意）Vercel へデプロイする

このステップの本線は**ローカルで完成させること**です。公開して人に見せたいときだけ、README の「デプロイ（任意：Vercel）」の手順で行います（設計書 §9 #10。要件定義書 §6.7 の Vercel Hobby は無料・商用不可）。

- **1. 「Add New… → Project」で取り込む**：Vercel に GitHub のリポジトリを読ませます。Next.js だと自動で判定されるので、ビルドの設定はそのままで動きます。
- **2. 「Environment Variables」に入れる**：`.env.local` は Git に入れていないので、Vercel はトークンを知りません。Vercel の画面で、`SHOPIFY_STORE_DOMAIN`・`SHOPIFY_STOREFRONT_ACCESS_TOKEN`（必要なら `SHOPIFY_API_VERSION`）を入れます。ここでも名前に `NEXT_PUBLIC_` を付けません。付けると、ブラウザ向けの JavaScript にトークンが埋め込まれてしまいます。
- **3. Deploy して、受け入れ条件をもう一度確認する**：公開 URL は HTTPS なので、カートの Cookie に `Secure` が付いた状態で動きます。ローカルと本番で Cookie の属性が変わる（設計書 §6.3）ので、カートの追加・リロード・チェックアウトを公開 URL でももう一度通します。

公開したあと、トークンを作り直したいとき（漏れた心配があるときなど）は、Shopify の Headless チャネルで発行し直し、`.env.local` と Vercel の両方を書き換えます。

## 9. 設計書からの変更点

このステップには、設計書から変えた点が2つあります。

**1. 商品詳細の JSON-LD は入れない**（設計書 §8.3 の Step 8、要件定義書 §6.6 では「任意」）

JSON-LD は、検索エンジン向けに「このページは商品で、名前は〜、価格は〜」とデータで伝える書き方です。入れるには `<script type="application/ld+json">` の中身として JSON を埋め込む必要があり、React では `dangerouslySetInnerHTML` を使うことになります。このアプリでは「`dangerouslySetInnerHTML` を使うのは `ProductDescription` の1か所だけ」と決めています（要件定義書 §6.4・設計書 §6.4）。2か所目を作ると、「HTML をそのまま埋め込む場所はここだけ」とレビューで言い切れなくなり、守りの約束が弱くなります。任意の項目のために約束を崩す価値は無いと判断して、入れませんでした。

**2. ESLint の `no-restricted-imports` で R1・R3・R4 を検査する**（設計書 §2.1 の補足では「余力があれば」）

設計書は「R1〜R6 は PR レビューで見る」としていましたが、レビューの目は import 1行を見落とします。設定ファイル1つの変更で、見落としを機械が確実に止めてくれるので、手間に対して得るものが大きいと判断して入れました（3 節）。R2・R5・R6 は import の検査に向かない、または `server-only` がすでに守っているので、入れていません（3.1）。

## 10. 動作確認

### 10.1 4つのコマンド

型チェックをします。

```powershell
npm run typecheck
```

`next typegen` の出力のあと、`tsc --noEmit` が何も出さずに終われば成功です。Step 8 で TypeScript のファイルは `error.tsx` しか変えていないので、ここでエラーが出たら `<title>` の書き間違い（閉じタグ忘れなど）を疑います。

lint をします。

```powershell
npm run lint
```

何も出ずに終われば成功です。R1・R3・R4 の検査も含まれています。`lint-check.ts` のエラーが出たら、3.2 の一時ファイルが消えていません。

テストをします。

```powershell
npm run test
```

最後に `Test Files  18 passed (18)` と `Tests  142 passed (142)` が出れば成功です。Step 7 と同じ数です。Step 8 の変更は設定とドキュメントとタイトルだけで、ロジックを変えていないので、テストは増えません。ESLint の検査が効いているかは、テストではなく 3.2 のわざと違反する手順で確かめました。

本番ビルドをします。

```powershell
npm run build
```

エラーなく終わり、ルートの一覧で `/`・`/cart`・`/products`・`/products/[handle]` を含むすべてのルートが `ƒ`（動的）になっていれば成功です（Step 7 と同じ）。ビルドは環境変数なしでも通ります。

### 10.2 ブラウザでの確認

`npm run dev` を起動し、Chrome で次を確かめます。

1. http://localhost:3000 を開き、DevTools の Network でセキュリティヘッダが4つ付き、`x-powered-by` が無い（2.2）。
2. エラー画面を出し（下の表の5番の方法）、タブのタイトルが「エラー | MONO & CO.」になっている。
3. 5 節の a11y の見直しが済んでいる。
4. 6 節の Lighthouse の点数を記録してある。
5. README を GitHub のプレビュー（VS Code なら `Ctrl + Shift + V`）で開き、リンクと画像が表示される。

### 10.3 要件定義書 §4.3 の受け入れ条件を全部チェックする

最後のステップなので、要件定義書 §4.3 の10項目を全部確かめます。どのステップで作ったかを知っておくと、うまくいかないときにどこを見直せばよいかが分かります。ブラウザでの確認は、実ストアにつないだ `npm run dev`（Lighthouse だけは 6 節の本番ビルド）で行います。

| # | 受け入れ条件 | 作ったステップ | 確かめ方 |
| --- | --- | --- | --- |
| 1 | トップ → 一覧 → 詳細 → カート追加 → ドロワー → `/cart` → チェックアウト → テスト決済で注文完了、までモバイル幅 375px で迷わず通せる | Step 4（画面）・5（選択）・6（カートのサーバー側）・7（カートの UI とチェックアウト） | DevTools のデバイスツールバーで幅 375 にして、トップから一通り進む。チェックアウトでは Test payment gateway（Bogus）で、カード番号 `1`、Name on card `Test payment gateway`、CVV は任意の3桁、有効期限は未来の日付（要件定義書 §7.6）。注文完了の画面が出て、Shopify 管理画面の注文一覧に入っていれば OK |
| 2 | 在庫切れの組み合わせは選べない／「在庫なし」と分かる（テキストでも） | Step 5 | 在庫0のバリエーションがある商品（Tシャツなど）を開く。選択肢のボタンに「在庫なし」の文字があり、その組み合わせを選ぶと「この組み合わせは在庫切れです」が出て「カートに追加」が押せない（設計書 §9 #2 で「押せるが追加できない」と読み替えた） |
| 3 | カートに追加した状態でリロードしても内容が残っている | Step 6（HttpOnly Cookie）・Step 7（表示） | 商品を追加してから `F5`。バッジの数とドロワー・`/cart` の中身が残っている |
| 4 | 数量変更・削除が Shopify のカートに反映される（Shopify 管理画面の下書きカートと一致する） | Step 6（Server Actions）・Step 7（−／＋・削除） | `/cart` で数量を変え、削除してから `F5`。リロード後の表示は Shopify から取り直したもの（`no-store`）なので、操作どおりなら Shopify 側に反映されている。管理画面との突き合わせは Step 6 で確かめたのと同じ方法で行う |
| 5 | 存在しない商品 URL で 404 が出る。API を止めたときにエラー画面が出る | Step 4（`not-found.tsx`・`error.tsx`）・Step 8（エラー画面のタイトル） | http://localhost:3000/products/does-not-exist を開き「ページが見つかりません」が出る（HTTP ステータスが 200 になる理由は Step 4 の「設計書からの変更点」）。エラー画面は、開発サーバーを止め、`.env.local` の `SHOPIFY_STORE_DOMAIN` を一時的に存在しないドメインに書き換えて起動し直し、http://localhost:3000/products を開く。「ページを表示できませんでした」とタブの「エラー \| MONO & CO.」が出る。前に開いた内容がデータキャッシュ（Step 3）に残っていると、最大5分は前の結果が出ることがある。確かめたら**必ず元の値に戻して**起動し直す |
| 6 | キーボードだけで「商品選択 → カート追加 → 数量変更 → 購入に進む」まで到達できる | Step 5（選択肢のボタン）・Step 7（ドロワーのフォーカス管理） | マウスを使わず、`Tab`・`Shift + Tab`・`Enter`・`Space`・`Esc` だけで、商品詳細でカラーとサイズを選ぶ → 「カートに追加」→ ドロワーで数量を＋ → 「購入に進む」で Shopify のチェックアウトへ移る。途中でフォーカスリングが見えなくなる所が無い（5.2） |
| 7 | Lighthouse（モバイル）で Performance 85 以上、Accessibility 90 以上（目標値） | Step 4〜7 の積み重ね・Step 8 で計測 | 6 節の手順。本番ビルドで、トップ・一覧・詳細・カートを測る。要件定義書 §6.3 の Best Practices 90・SEO 90 も合わせて見る |
| 8 | TypeScript のエラー 0、lint・テスト・ビルドが CI で通る | Step 1（CI）〜Step 8 | 10.1 の4つのコマンドが通る。この PR で GitHub Actions の CI が緑になる |
| 9 | README に起動方法・環境変数・構成図・スクリーンショットがある | Step 8 | 8 節。GitHub のリポジトリのトップで「動かし方」「環境変数」「構成」「スクリーンショット」（画像が表示される）がそろっている |
| 10 | 「やらないこと」と理由を 5 分で口頭説明できる | Step 8（練習） | 下の 10.4 |

### 10.4 「やらないこと」を5分で説明する練習

要件定義書 §5 を開き、声に出して説明してみます。目標は5分です。全14項目を1つずつ読み上げると5分を超えるので、§5.2 の「なぜ？」にある**3つの理由**で束ねて話すと収まります。

1. **責任を持てないものを持たない**：会員登録・ログイン（#1）、自社決済フォーム（#2。カード番号を扱うと PCI DSS の対象になる）、本番販売・実決済（#10）。個人情報やカード番号は Shopify に任せる。
2. **学びたいテーマに集中する**：多言語・多通貨（#3）、検索・並び替え（#5。商品が6〜8点なら一画面に収まる）、テーマのカスタマイズ（#12）、ダークモードや PWA（#13）。
3. **同じものを2か所に持たない**：自前の商品管理・DB・注文機能・Webhook（#8）、注文完了画面・注文履歴（#9）、在庫数の実数表示（#6）。正しい状態は Shopify にだけ置く。

話す順番の例：「MVP に残したのは、商品を選んでカートに入れ、Shopify のチェックアウトに渡す一続きの流れだけです」（要件定義書 §4.3 の「なぜ？」）→ 3つの理由 → それぞれの例を2〜3個 → 「新しい機能を足すかは、§5.2 の3つの質問で決めます」。

スマホのタイマーで5分を測り、言葉に詰まった項目は §5.1 の表の「やらない理由」の列を読み直します。面接で「なぜ検索が無いのか」と聞かれたときに、そのまま答えられるようにするのがこの練習の目的です。

## 11. コミットとプルリクエスト

### 11.1 変更を確かめる

コミットする前に、変更したファイルを確かめます。

```powershell
git status
```

`modified:` に `README.md`・`eslint.config.mjs`・`next.config.ts`・`src/app/error.tsx` の4つ、`Untracked files:` に `docs/screenshots/` が出ていれば正しい状態です。`src/components/lint-check.ts` が出ていたら、3.2 の一時ファイルが残っています。エディタで消してから進みます。

### 11.2 4つのコミットに分ける

変更の理由ごとに4つのコミットに分けます。あとで履歴を見たとき「何のための変更か」がコミット単位で分かるようにするためです。

**① セキュリティヘッダ**

```powershell
git add next.config.ts
```

```powershell
git commit -m "chore: セキュリティヘッダを追加"
```

**② 層の依存ルールの検査**

```powershell
git add eslint.config.mjs
```

```powershell
git commit -m "chore: 層の依存ルールを ESLint で検査"
```

**③ エラー画面のタイトル**

```powershell
git add src/app/error.tsx
```

```powershell
git commit -m "fix: エラー画面にタイトルを付ける"
```

`fix` にするのは、エラー画面のタブにエラーだと分かるタイトルが無かったのは、a11y の見直しで見つかった不具合だからです。

**④ README とスクリーンショット**

```powershell
git add README.md
```

```powershell
git add docs/screenshots
```

```powershell
git commit -m "docs: README を仕上げる"
```

それぞれの `git commit` のあと、`1 file changed` のような要約が出れば成功です。④は README と画像4枚で `5 files changed` 前後になります。

### 11.3 push して PR を作る

ブランチを GitHub に送ります。

```powershell
git push -u origin feat/step-08-polish
```

`branch 'feat/step-08-polish' set up to track 'origin/feat/step-08-polish'` と出れば成功です。

GitHub でリポジトリを開くと、上に「feat/step-08-polish had recent pushes」と「Compare & pull request」のボタンが出ます。押して、base が `main`、compare が `feat/step-08-polish` になっていることを確かめ、次のタイトルと本文で PR を作ります。

PR タイトル：

```
chore: 仕上げ（セキュリティヘッダ・層の依存ルールの検査・エラー画面のタイトル・README）
```

PR 本文：

```markdown
## 変更内容

- `next.config.ts`：全パス（`/:path*`）にセキュリティヘッダ（`X-Content-Type-Options: nosniff`・`Referrer-Policy: strict-origin-when-cross-origin`・`X-Frame-Options: DENY`・`Permissions-Policy`）を付け、`poweredByHeader: false` で `X-Powered-By` を消した。CSP は Phase 2
- `eslint.config.mjs`：`no-restricted-imports` で設計書 §2.1 の R1（components）・R3（domain）・R4（mappers）を検査。テストは各層のルールから除外。エラーメッセージに R 番号を入れた
- `src/app/error.tsx`：React 19 の `<title>` でタブのタイトル「エラー | MONO & CO.」を付けた（Client Component なので metadata が使えない）
- `README.md`：起動方法・環境変数・構成図・反映時間・トラブル対応・デプロイ（任意）・やらないこと・スクリーンショット（`docs/screenshots/`）
- 設計書からの変更：JSON-LD は入れない（`dangerouslySetInnerHTML` を `ProductDescription` の1か所に保つため）

## 確認したこと

- `npm run typecheck` / `npm run lint` / `npm run build` が通る。`npm run test` は 18 ファイル / 142 件が通る
- `src/components/` にわざと `@/server/cart` の import を書くと `npm run lint` が R1 のエラーになり、消すと通る
- DevTools の Network で、各ページのレスポンスヘッダに4つのヘッダがあり、`x-powered-by` が無い
- a11y：コントラスト（すべて 4.5:1 以上）・フォーカスリング・タップ 44×44px・見出しの順番・ランドマーク
- Lighthouse（モバイル・本番ビルド）：Performance 〇〇 / Accessibility 〇〇 / Best Practices 〇〇 / SEO 〇〇（ページごとの値を書く）
- `npm audit`：〇〇（結果を書く）
- 要件定義書 §4.3 の受け入れ条件 10 項目をすべてチェックした

## 対応する設計書の節

- §2.1（依存のルール R1〜R6）
- §6.1（Shopify で商品を変えたときの反映時間を README に書く）
- §6.4（セキュリティヘッダ・CSP は Phase 2）
- §8.3 Step 8

## レビューで見てほしい点

- R4 の禁止リストで、`@/services/shopify/schemas` だけを許す書き方になっているか
- テストを層のルールから外す `ignores` の範囲が広すぎないか
- README だけを読んで、起動と設計の概要が分かるか
```

`〇〇` の所は、自分が測った値や結果に書き換えてから PR を作ります。

### 11.4 CI を待ってマージする

PR を作ると、GitHub Actions の CI（lint・型チェック・テスト・ビルド）が動きます。PR の画面の下のほうで、チェックが全部緑の印になるまで待ちます。赤くなったら「Details」から失敗したステップのログを開き、手元で同じコマンドを実行して直し、コミットして push し直します。

緑になったら、「Merge pull request」の横の ▼ で **Create a merge commit** を選び、マージします。

手元の main に戻ります。

```powershell
git switch main
```

`Switched to branch 'main'` と出れば成功です。

マージした内容を手元に取り込みます。

```powershell
git pull
```

Step 8 の4つのコミットとマージコミットが取り込まれれば完了です。これで全ステップが main に入りました。

## このステップのまとめ

- **セキュリティヘッダ**は、ブラウザに「この動きはしないで」と頼む設定です。`next.config.ts` の `headers()` に `source: "/:path*"` で1か所にまとめて書き、全ページに付けました。`poweredByHeader: false` で使っている技術を教えないようにしました。CSP は、Next.js のインラインスクリプトに対応する仕組み（nonce）が要るので Phase 2 です。
- **設計のルールを機械に守らせる**：`no-restricted-imports` で R1・R3・R4 を検査し、エラーメッセージに R 番号と直し方を入れました。設定が効いているかは、わざと違反して確かめました。テストは `ignores` で層のルールから外しました。
- **Client Component のタイトル**は、`metadata` が使えないので React 19 の `<title>` で付けました。
- **計測してから直す**：a11y の5項目と Lighthouse（本番ビルド・モバイル）、`npm audit` で、できあがったものを数字と実物で確かめました。
- **README** で、起動方法・環境変数・構成・反映時間・やらないことを第三者に伝えられるようにしました。
- 要件定義書 §4.3 の受け入れ条件 10 項目をすべてチェックしました。

### 全ステップ完了：ここまでで作ったもの

Step 1〜8 で作ったものを、層ごとにまとめると次のとおりです。

```text
ブラウザ
  │  ページの表示（Server Components）／カート操作（Server Actions：同じオリジンへの POST）
  ▼
Next.js
  ├─ src/app/               Step 4・7  ページ・layout・loading・not-found・error（Step 8 でタイトル）
  │   └─ actions/cart.ts    Step 6     Server Actions（入力を Zod で検証 → ActionResult）
  ├─ src/components/        Step 4・5・7  描画だけ。props は domain の型（Step 8 で R1 を ESLint が検査）
  ├─ src/server/            Step 3・6  catalog（キャッシュ）・cart（cache＋no-store）・cart-cookie（HttpOnly）・app-error
  ├─ src/mappers/           Step 2・3・6  Raw → domain の純粋関数・sanitize（Step 8 で R4 を検査）
  ├─ src/services/shopify/  Step 1〜3・6  env（server-only）・client（タイムアウト・THROTTLED を1回再試行）・schemas（Zod）・documents
  └─ src/domain/            Step 2・5・6  ブランド型・金額・選択ルール・カートのルール（Step 8 で R3 を検査）
  │
  ▼  HTTPS（トークンはサーバーからだけ）
Shopify Storefront API 2026-10 ──▶ Shopify のチェックアウト（テスト決済で注文完了）

まわりの仕組み：CI（Step 1：lint・型チェック・テスト・ビルド）／セキュリティヘッダ（Step 8）／README（Step 8）
```

振り返ると、守ってきた約束は3つに集約できます。

- **外から来るものは信じない**：Shopify の応答・Server Action の入力・環境変数は Zod で検証し、商品説明の HTML は許可リストで消毒しました。
- **秘密はサーバーから出さない**：トークンは `NEXT_PUBLIC_` を付けずに `server-only` の中だけ、カート ID は HttpOnly Cookie の中だけに置きました。
- **層を一方通行にする**：Shopify の形は mappers で domain の形に変え、UI は domain だけを知るようにしました。Step 8 で、この約束の一部を ESLint が見張るようになりました。

### 次にやるなら（Phase 2 の例）

設計書・要件定義書で「Phase 2」「余力があれば」「将来やるなら」とした項目から選べます。

- **CSP（Content-Security-Policy）**：リクエストごとに nonce を作り、Next.js のインラインスクリプトにも付けて、許したスクリプト以外を実行させないようにする（設計書 §6.4）。
- **PPR（Partial Prerendering）**：ページの大部分を事前に作っておき、ヘッダーのカートのバッジだけを動的な「穴」にする。いまはルートレイアウトが Cookie を読むので全ページが動的レンダリングになっており、それを速くする手段です（設計書 §6.1、§9 #7）。
- **`sitemap.xml` / `robots.txt`**：検索エンジン向けのファイル（要件定義書 §6.6 で「余力があれば」）。
- **要件定義書 §5.1 の「将来やるなら」**：商品が 30 点を超えたら検索・並び替え・ページネーション、会員機能なら Shopify の Customer Account API、多言語・多通貨なら next-intl と Shopify Markets、など。足す前に、§5.2 の3つの質問で本当に必要かを決めます。

ここまでで、要件定義書の MVP は完成です。お疲れさまでした。
