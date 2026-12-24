const basePath = process.env.NODE_ENV === 'production' ? '/bibtex-normalizer' : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'export',
  basePath,
  assetPrefix: basePath,
  // Stops `next dev` from telling agents, through AGENTS.md, to act on upgrade prompts.
  experimental: { agentUpgrade: false },
};

module.exports = nextConfig;
