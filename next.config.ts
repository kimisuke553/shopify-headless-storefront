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
