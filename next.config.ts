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
