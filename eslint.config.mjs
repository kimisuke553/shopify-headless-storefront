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
