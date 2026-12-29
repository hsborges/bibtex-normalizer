# AGENTS.md

BibTeX Normalizer is a web app that lints and normalizes BibTeX entries in the browser. It is a static site on GitHub Pages: https://hsborges.github.io/bibtex-normalizer. The site also serves `cli.mjs`, the same rules as a Node command.

Stack: Next.js 16 (pages router, static export), React 19, TypeScript 7 (non-strict), Stitches, CodeMirror 6, Radix UI, driver.js (guided tour), Biome, Vitest. Node >= 24, npm.

## Commands

| Command               | What it does                                                         |
| --------------------- | -------------------------------------------------------------------- |
| `npm run dev`         | Dev server at http://localhost:3000 (no base path)                   |
| `npm run build`       | Static export to `out/`, then `next-sitemap` and `build:cli`         |
| `npm run build:cli`   | Bundle `cli/` into `out/cli.mjs`; also runs on `npm ci` (`prepare`)  |
| `npm run build:skill` | Bundle `cli/` into `skills/`; also runs with `build:cli`             |
| `npm run lint`        | Biome lint and format check; warnings fail                           |
| `npm run format`      | Apply Biome formatting and safe fixes                                |
| `npm run typecheck`   | `next typegen`, then `tsc --noEmit`                                  |
| `npm test`            | All tests once; one file: `npx vitest run lib/bibtex/parser.test.ts` |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, test and build on pull requests and on pushes to `master`.

## Architecture

Data flow, wired together in `pages/editor/index.tsx`:

1. `generateAST(text)` in `lib/bibtex/parser.ts` returns a `RootNode`, or throws `BibTeXSyntaxError` on some malformed input.
2. `lint(ast, config.entries)` in `lib/bibtex/linter.ts` returns CodeMirror diagnostics. It runs as the editor's linter extension.
3. The Normalize button restores missing or empty required fields from the entry cache (`lib/entry-cache.ts`), then `normalize(ast, config)` in `lib/bibtex/normalizer.ts` returns the new text, which replaces the editor content. Author names and preserved names are handled in `lib/bibtex/names.ts`.

The Complete button searches the web, with `lib/web-lookup.ts`, for the fields of the entries that are still incomplete. As soon as each one is searched, `completionChanges` writes it in the editor, normalized, and leaves the rest of the text alone, because the user may be editing it. The CLI normalizes the whole file at the end. With `addDoi`, on by default in the settings, a missing DOI also makes an entry incomplete, but it is not a required field: the linter never asks for it. The CLI shares this code (`lookupEntries`, `searchWorks` and `addFoundFields`). It searches doi.org (only with a DOI), Crossref, DBLP (only without a DOI) and OpenAlex, in this order, and stops as soon as the entry is complete. An entry that only lacks a DOI is searched only in Crossref, and OpenAlex, which has a daily quota, is never asked only for a DOI. A source that fails does not stop the others. Requests go one at a time, with a pause, to respect the rate limit of Crossref.

`cli/main.ts` runs the same steps on files, always with `DEFAULT`, except that `--keep-fields` turns `clearEntries` off, and without the entry cache. It searches the web only with `--complete` or, with `addDoi` off, `--find-missing`. `cli/index.ts` is only the entry point of the bundle. Code that the CLI imports must not depend on React or the DOM.

`npx github:hsborges/bibtex-normalizer` builds the bundle through `prepare` and installs only the `files` of `package.json`. Every package is a dev dependency, because the site and the CLI are both bundled: anything in `dependencies` would be installed by each `npx` user.

`skills/normalize-bibtex/` is an agent skill ([Agent Skills](https://agentskills.io/specification)), and `plugin.json` makes the repository an [agent plugin](https://github.com/agentplugins/agent-plugins-spec). The skill is installed straight from `master`, without a build step, so its bundles are in git: `assets/cli.mjs`, from `cli/index.ts`, and `scripts/venues.mjs`, from `cli/venues-index.ts`. Do not edit them. `npm ci`, `npm run build` and `npm run build:skill` write them again; commit the result with the change, dependency updates included, or CI fails. To solve a merge conflict in them, build again. `cli/venues.ts` replaces the `booktitle` and `journal` values chosen by the agent and must refuse any other change. The skill tells the agent to change a venue only with a high degree of certainty, without searching the web.

State lives in two React contexts, mounted in `pages/_app.tsx`:

- `providers/ConfigProvider.tsx`: normalizer options and per-entry rules. `ConfigStorage.ts` saves them in localStorage under `BN_NORMALIZER_CONFIG_V2`, leaving out entries equal to `DEFAULT` so that they follow future defaults.
- `providers/SessionProvider.tsx`: the editor text and the name of the opened file, saved in sessionStorage under `BN_EDITOR_CONTENT` and `BN_EDITOR_FILE_NAME` when the page is hidden, and access to the entry cache. The cache holds the entries seen on Normalize under `BN_ENTRY:<citation key>`; entries sharing a key are told apart by title or, without one, by their other fields.

`lib/bibtex/entries.ts` and `fields.ts` are the source of truth for known types, required and optional fields, and validators. `providers/ConfigProfiles.tsx` builds the config from them: `MINIMAL` uses the definitions as they are, and `DEFAULT` (the one in use) adds more required fields for some entries.

- A group such as `['author', 'editor']` means that any of its fields is enough. To be selectable in the settings, a group that `DEFAULT` requires must also be in `optionalFields`.
- `keptFields` are never asked for, but neither reported nor removed when present, whatever the config. `kept-fields.ts` adds the ones kept in every entry.
- To add an entry or field type, extend the union in `definitions.ts` and export a constant named like the type with only the first letter in upper case (`Mastersthesis`). The linter and the settings look it up by that name.
- `optionalFields` also sets the order of fields in the normalized output.

## Workflow

Development follows [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow). A ruleset protects `master` for everyone, admins included: changes land only through a pull request with the `ci` check passing, and force pushes and deletion are blocked.

1. Update `master` and create a branch from it, named `<type>/<short-description>` with a Conventional Commits type (`fix/crossref-booktitle`). Keep one concern per branch.
2. Commit on the branch and open a pull request against `master`, with a Conventional Commits title and the sections of `.github/PULL_REQUEST_TEMPLATE.md` filled in (`gh pr create --body` does not add them).
3. Have the pull request reviewed, preferably by an agent and a model other than the ones that wrote the change. The reviewer does not edit the code: it records its findings on the pull request, or its approval if there are none. Use a comment when GitHub refuses a formal review because both agents share the author's account.
4. If the reviewer asks for corrections, hand the findings back to the agent that wrote the change, which pushes the fixes to the same branch. Then request a new review, and repeat until the reviewer approves.
5. Once `ci` passes and the reviewer has approved the latest commit, merge with a merge commit, so that the changelog sees each commit, and with an empty body, or the changelog repeats the title of the pull request: `gh pr merge <number> --merge --body ''`. GitHub then deletes the branch.

`master` must always be releasable. On each push to it, `.github/workflows/release-please.yml` opens or updates a release pull request, which bumps the version and updates `CHANGELOG.md` with the `feat` and `fix` commits since the last release. To release, approve the run of `ci` in that pull request (**Approve workflows to run**), which GitHub holds because a workflow opened it, and merge it like any other change: the workflow then creates the tag and the GitHub release, and starts the deploy to production (`.github/workflows/deploy-gh-pages.yml`).

- Do not bump the version, edit the changelog or create tags by hand. Pushing any tag also deploys.
- The workflow starts the deploy itself, because a tag created with `GITHUB_TOKEN` does not trigger other workflows. If the deploy did not start, run it by hand: `gh workflow run deploy-gh-pages.yml --ref v<version>`.

## Conventions

- Commit messages follow Conventional Commits. A husky `commit-msg` hook runs commitlint; the changelog is generated from them.
- Tests sit next to the code as `*.test.ts`.
- Every page renders `PageHead` (`components/page-head.tsx`), with its own title, description and path, and has one `h1`.
- `public/llms.txt` tells agents how to use the site and the CLI, and repeats part of `README.md` and of the `--help` text in `cli/main.ts`, as `skills/normalize-bibtex/SKILL.md` also does. Update them together.
- Biome is the only linter and formatter. Do not add ESLint or Prettier.
- Style with `styled` from `stitches.config.ts` and its Radix color tokens (`$teal9`). `@sm` and `@md` are max-width queries, so base styles are for desktop.
- Stitches is unmaintained and kept on purpose. Do not replace it without a decision from the maintainers.

## Performance

The site must stay fast on phones. Compare Lighthouse before and after any change to the pages, the shared components or the dependencies of the site, and put both in the pull request.

- Measure the production export (`npm run build`), served compressed under `/bibtex-normalizer`, with `npx lighthouse <url>` on its default mobile settings. Run it one at a time and use the median of at least 3 runs per page. In the editor use at least 10, because its LCP jumps between two values about 1 s apart. Do not add Lighthouse as a dependency.
- By default Lighthouse only estimates a slow network, and misses files that wait for each other. For changes in what is loaded and when, measure also with `--throttling-method=devtools`.
- Create components with `styled` outside other components. Inside, they are new on every render, and React mounts all their children again.
- Render content in the first HTML, not only after hydration. Give images `alt`, `width` and `height`, so that nothing moves when they load, and compress them for the size in which they appear.
- Load third-party scripts with `lazyOnload`. Only the inline queue of the analytics, which `lib/gtag.ts` needs, is `afterInteractive`.
- Load with `import()` what most visits do not use, as `components/tour.tsx` does with driver.js. Start the download as soon as it is known to be needed, not after a timer.
- The editor is the heaviest page, because of CodeMirror. Check the compressed size that a new dependency adds to it.
- On the first visit, the largest element of the editor is the example inserted by the tour. Do not delay or hide the tour to raise the score.

## Pitfalls

- Everything runs client-side. The static export allows no API routes, middleware or other server code at request time.
- User bibliography content must not leave the browser, or the machine that runs the CLI, with one exception: Complete sends the DOI, or the title and authors, of incomplete entries to doi.org (which forwards the DOI to its registration agency), Crossref, DBLP (only the title, and only without a DOI) and OpenAlex, only on click and after the user accepts it or, in the CLI, only with `--complete` or `--find-missing`. Do not add other exceptions, run it automatically or send an email or API key to the sources. If the sources or the entries that are sent change, change the consent text and its key, `LOOKUP_ACCEPTED_KEY`, in `components/lookup-dialog.tsx`, the `--help` text in `cli/main.ts`, `public/llms.txt` and `skills/normalize-bibtex/SKILL.md` too. Analytics events (`lib/gtag.ts`) carry only fixed labels, counts and lengths; keep it that way.
- The base path is `/bibtex-normalizer` in production and empty in dev. Next adds it to its own links and routes, but plain `src` and `href` values need the `basePath` prefix, as in `pages/about.tsx`. A missing prefix only shows up in the production build.
- `next.config.js` is imported by `pages/_app.tsx` and `pages/about.tsx`, so it is bundled for the browser. Keep Node-only code and secrets out of it.
- `public/google*.html` proves to Google Search Console who owns the site. Google checks it again from time to time, so do not remove or change it.
- `pages/editor/settings.tsx` is a component, not a page. Its `getStaticProps` returns `notFound` so that no route is exported; keep that function.
- `normalize()` must be idempotent, and its output must parse back. Values it cannot safely rewrite (`#` concatenations, `@string` references, unknown months, non-numeric volumes) keep their form.
- Stored data is read in effects, never during the first render, which must match the prerendered HTML. Reads and writes must tolerate missing, corrupt, full or blocked storage.
- The Normalize handler adds fields to the AST that it normalizes. Parse again if you need the original fields.
- `lint()` types its config as optional but throws without it when the input has a known entry type.
- The tour in `pages/editor/index.tsx` finds elements by their `bn-editor-*` ids and runs actions by step index. Update both when you rename an id or reorder steps. It runs once per browser; delete `BN_TOUR_EDITOR` from localStorage to see it again.

## Definition of done

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` all pass.
- UI changes are checked in a browser.
- Do not push, merge or tag unless asked. Merging the release pull request deploys to production.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
