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
