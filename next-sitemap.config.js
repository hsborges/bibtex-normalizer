/** @type {import('next-sitemap').IConfig} */

module.exports = {
  siteUrl: 'https://hsborges.github.io/bibtex-normalizer',
  outDir: 'out',
  exclude: ['/editor/settings*'],
  // Only the home page is served with a slash at the end. Without it, the address redirects.
  transform: (_config, path) => ({ loc: path, trailingSlash: path === '/' }),
};
