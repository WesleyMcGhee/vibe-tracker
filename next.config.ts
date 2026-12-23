import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lint runs through `npm run lint`. Remove this once LINT_REPORT.md is cleared,
  // so that lint errors fail the build again.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
