import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Don't generate AGENTS.md
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
