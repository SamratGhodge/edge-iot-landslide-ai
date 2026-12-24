import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Don't generate AGENTS.md
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The online demo is a set of static files served from /edge-iot-landslide-ai
  ...(process.env.NEXT_PUBLIC_DEMO === "true" && { output: "export", basePath: "/edge-iot-landslide-ai" }),
};

export default nextConfig;
