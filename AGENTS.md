# AGENTS.md

BibTeX Normalizer is a web app that lints and normalizes BibTeX entries in the browser. It is a static site on GitHub Pages: https://hsborges.github.io/bibtex-normalizer.

Stack: Next.js 16 (pages router, static export), React 19, TypeScript 7 (non-strict), Stitches, CodeMirror 6, Radix UI, driver.js (guided tour), Biome, Vitest. Node >= 24, npm.

## Commands

| Command             | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | Dev server at http://localhost:3000 (no base path)                   |
| `npm run build`     | Static export to `out/`, then `next-sitemap` through `postbuild`     |
| `npm run lint`      | Biome lint and format check; warnings fail                           |
| `npm run format`    | Apply Biome formatting and safe fixes                                |
| `npm run typecheck` | `next typegen`, then `tsc --noEmit`                                  |
| `npm test`          | All tests once; one file: `npx vitest run lib/bibtex/parser.test.ts` |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, test and build on pull requests and on pushes to `master`.

## Architecture

Data flow, wired together in `pages/editor/index.tsx`:

1. `generateAST(text)` in `lib/bibtex/parser.ts` returns a `RootNode`, or throws `BibTeXSyntaxError` on some malformed input.
2. `lint(ast, config.entries)` in `lib/bibtex/linter.ts` returns CodeMirror diagnostics. It runs as the editor's linter extension.
3. The Normalize button fills missing required fields from the session cache, then `normalize(ast, config)` in `lib/bibtex/normalizer.ts` returns the new text, which replaces the editor content.

State lives in two React contexts, mounted in `pages/_app.tsx`:

- `providers/ConfigProvider.tsx`: normalizer options and per-entry rules, in localStorage under `BN_NORMALIZER_CONFIG`.
- `providers/SessionProvider.tsx`: the editor text (memory only) and a sessionStorage cache of entries seen on Normalize. Each cache key is the bare citation key, with no prefix; entries sharing a key are told apart by title similarity.

`lib/bibtex/entries.ts` and `fields.ts` are the source of truth for known types, required and optional fields, and validators. `providers/ConfigProfiles.tsx` builds the config from them: `MINIMAL` uses the definitions as they are, and `DEFAULT` (the one in use) adds more required fields for some entries.

- A pair such as `['author', 'editor']` means that either field is enough.
- To add an entry or field type, extend the union in `definitions.ts` and export a constant named like the type with only the first letter in upper case (`Mastersthesis`). The linter and the settings look it up by that name.
- `optionalFields` also sets the order of fields in the normalized output.

## Conventions

- Commit messages follow Conventional Commits. A husky `commit-msg` hook runs commitlint; the changelog is generated from them.
- Tests sit next to the code as `*.test.ts`.
- Biome is the only linter and formatter. Do not add ESLint or Prettier.
- Style with `styled` from `stitches.config.ts` and its Radix color tokens (`$teal9`). `@sm` and `@md` are max-width queries, so base styles are for desktop.
- Stitches is unmaintained and kept on purpose. Do not replace it without a decision from the maintainers.

## Pitfalls

- Everything runs client-side. The static export allows no API routes, middleware or other server code at request time.
- User bibliography content must never leave the browser. Analytics events (`lib/gtag.ts`) carry only fixed labels, counts and lengths; keep it that way.
- The base path is `/bibtex-normalizer` in production and empty in dev. Next adds it to its own links and routes, but plain `src` and `href` values need the `basePath` prefix, as in `pages/about.tsx`. A missing prefix only shows up in the production build.
- `next.config.js` is imported by `pages/_app.tsx` and `pages/about.tsx`, so it is bundled for the browser. Keep Node-only code and secrets out of it.
- `pages/editor/settings.tsx` is a component, not a page. Its `getStaticProps` returns `notFound` so that no route is exported; keep that function.
- `normalize()` sorts `EntryNode.fields` in place, and the Normalize handler adds fields to the same AST. Parse again if you need the original order.
- `lint()` types its config as optional but throws without it when the input has a known entry type.
- The tests in `lib/bibtex` pin current behaviour, including known bugs (marked `// Bug:`). A failing test may mean you fixed one: if that was the intent, update the test in the same commit; if not, revert the change.
- The tour in `pages/editor/index.tsx` finds elements by their `bn-editor-*` ids and runs actions by step index. Update both when you rename an id or reorder steps. It runs once per browser; delete `BN_TOUR_EDITOR` from localStorage to see it again.

Known bugs outside the tests; do not mistake them for regressions:

- Saved settings are lost on reload. In `ConfigProvider`, the effect that saves runs before the one that loads, so the defaults overwrite the stored config.
- Before fixing that, handle old data: the stored config has no version, `RegExp` values are serialised as `{ "$regexp": "/.../" }`, and the reviver throws on `null`, which is what a cleared validator is saved as.
- `settings.tsx` sorts the shared `optionalFields` arrays in place while rendering, so field order in the browser can differ from the order in the tests.

## Definition of done

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass.
- UI changes are checked in a browser.
- Do not push, tag or run `npm run release` unless asked. The release script bumps the version, updates `CHANGELOG.md`, commits and creates a tag, and pushing any tag deploys to production (`.github/workflows/deploy-gh-pages.yml`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
