const basePath = process.env.NODE_ENV === 'production' ? '/bibtex-normalizer' : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'export',
  basePath,
  assetPrefix: basePath,
};

module.exports = nextConfig;
