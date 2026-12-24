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
