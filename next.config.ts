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
