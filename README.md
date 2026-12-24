# 🕮 Bibtex Normalizer

Bibtex-normalizer is an open source project to validate and normalize Bibtex entries online. This tool uses a defined standard to organize your references in a single way, making it easier to read.

<p align="center">
<img src="public/images/screenshot.png" height="350px" />
</p>
<p align="center">
<a href="https://hsborges.github.io/bibtex-normalizer">https://hsborges.github.io/bibtex-normalizer</a>
</p>

## Development

Requires Node.js 24 or later and npm.

```bash
npm ci
npm run dev
```

The app runs at http://localhost:3000. Before opening a pull request, run the same checks as the CI:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org). To release, run `npm run release`, which updates the version and the changelog and creates a tag; pushing the tag deploys the site to GitHub Pages.

See [AGENTS.md](AGENTS.md) for the architecture, conventions and known pitfalls.

## Authors

- [@hsborges](https://www.github.com/hsborges)
- [@paulo-carvalho](https://www.github.com/paulo-carvalho)

## Feedback

If you have any feedback, please open an issue on this repository.

## Related

BibTeX Tidy - https://github.com/FlamingTempura/bibtex-tidy
