# BibTeX Normalizer

[![CI](https://github.com/hsborges/bibtex-normalizer/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/hsborges/bibtex-normalizer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/hsborges/bibtex-normalizer)](LICENSE)

A web app that checks BibTeX entries for problems and rewrites them in one consistent format. There is nothing to install, and your references stay in the browser unless you ask to [search for missing fields](#privacy). It also runs from the [command line](#command-line) and as a [skill for coding agents](#agent-skill).

**[Open the app](https://hsborges.github.io/bibtex-normalizer)**

<p align="center">
  <a href="https://hsborges.github.io/bibtex-normalizer/editor">
    <img src="public/images/screenshot.png" alt="The editor with a BibTeX entry, its problems marked in the margin, the Normalize, Complete, Settings, Open, Copy, Download and Clear buttons, and the issue counts" width="700" />
  </a>
</p>

## Example

Before:

```bibtex
@Article{borges2019developers,
  title="How do developers promote open source projects on GitHub?",
  author={Hudson Silva Borges and Marco Tulio Valente},
  journal={Computer}, pages={27--33},
  year={2019},
  Volume="52", number={8}
}
```

After:

```bibtex
@article {borges2019developers,
  author       = { Borges, Hudson Silva and Valente, Marco Tulio },
  title        = { How do developers promote open source projects on {GitHub}? },
  journal      = { Computer },
  year         = 2019,
  volume       = 52,
  number       = 8,
  pages        = { 27--33 }
}
```

## Features

- **Linting as you type**: reports missing required fields, unknown entry types and fields, duplicated keys and fields, and invalid values. For an arXiv preprint without fields such as `volume` and `pages`, it only recommends to check whether the work was published.
- **Missing fields from the web** (only when you ask): searches [doi.org](https://www.doi.org), [Crossref](https://www.crossref.org), [DBLP](https://dblp.org) and [OpenAlex](https://openalex.org) for the required fields that an entry does not have, and Crossref for its DOI. You can turn off the DOI in **Settings**.
- **Consistent formatting**: aligns and sorts fields, puts entry and field names in lowercase and replaces quotes with braces.
- **Author and editor names**: rewrites them as `Last, First`.
- **Event names**: removes the `Proceedings of the` that starts a `booktitle`. You can turn it off in **Settings**, together with the formatting of author and editor names.
- **Proper names in titles**: wraps names such as `GitHub` in braces, so that BibTeX styles keep their capitalization. You choose the list of names.
- **Field cleanup**: removes the fields that are not required for the entry type, such as `abstract`, `keywords` and `file`, but keeps useful ones such as `doi`, `eprint` and the `number` of an article. A DOI that is only in the `url` is moved to `doi`. You can turn it off in **Settings**.
- **Custom rules**: sets the required fields and the validation patterns of each entry type.

## Usage

1. Open the [app](https://hsborges.github.io/bibtex-normalizer) and choose or drop a `.bib` file, or paste your references into the [editor](https://hsborges.github.io/bibtex-normalizer/editor).
2. Review the problems marked in the editor. Hover over a mark to see its description, or click the issue counts to list them all.
3. Click **Normalize**. Click **Complete** to search the web for missing required fields and DOIs, and check the values it adds. Each entry changes in the editor as soon as it is found, and you can keep editing or cancel the search without losing them.
4. Fix what is left by hand.
5. **Copy** the result or **Download** it as a `.bib` file, named after the file you opened (`refs.bib` becomes `refs-normalized.bib`).

Use **Settings** to change the rules. They are saved in your browser.

## Command line

The same checks run without the browser, on your machine or in a CI job. Download [`cli.mjs`](https://hsborges.github.io/bibtex-normalizer/cli.mjs), a single file that needs only [Node.js](https://nodejs.org) 24 or later:

```bash
curl -fsSLO https://hsborges.github.io/bibtex-normalizer/cli.mjs

node cli.mjs refs.bib           # print the normalized text
node cli.mjs --write refs.bib   # save it in the file
node cli.mjs --check refs.bib   # list the problems and change nothing
```

The command also removes the fields that are not required, `note`, `month` and `url` included, and `--write` cannot be undone. Add `--keep-fields` to any of these commands to keep them all.

To search the web for missing required fields and DOIs, as **Complete** does in the app, add `--complete` when printing or with `--write`:

```bash
node cli.mjs --complete --write refs.bib
```

This sends data of the entries with missing required fields or without a DOI to [other services](#privacy), without asking again. It waits a second between requests, up to three for each entry, and Crossref may take several seconds to answer each one, so a large file may take many minutes. To search only for the required fields, use `--find-missing` instead. The progress, the entries that are still incomplete and the services that did not answer are shown in the standard error, and do not change the exit code. Check the values it adds.

Or let `npx` build it from this repository, without downloading anything by hand:

```bash
npx github:hsborges/bibtex-normalizer --check refs.bib
```

The first run takes a while, because npm installs the development tools to build the command. Since version 12, npm blocks packages from git unless you add `--allow-git=all` right after `npx`. For CI jobs, prefer the download.

`--check` exits with code 1 if a file has errors or is not normalized, so it can fail a CI job. In GitHub Actions:

```yaml
- uses: actions/setup-node@v7
  with:
    node-version: 24
- run: |
    curl -fsSLO https://hsborges.github.io/bibtex-normalizer/cli.mjs
    node cli.mjs --check refs.bib
```

The download is always the latest version. To keep the results of a CI job stable, commit `cli.mjs` to your repository instead. The command line uses the default rules, not the ones you set in the app, and reads UTF-8 files only.

## Agent skill

Coding agents, such as Claude Code and Codex, can use the command line through a [skill](https://agentskills.io) published in this repository. Install it with [skills.sh](https://skills.sh):

```bash
npx skills add hsborges/bibtex-normalizer
```

Then ask the agent to normalize a `.bib` file. It needs [Node.js](https://nodejs.org) 24 or later, and the command is included, so nothing else is downloaded.

The agent keeps a copy of the file and normalizes it with the command. Then it looks for conferences and journals written in several ways, such as `Proc. of the 32nd ICSME` and the full name, confirms their names and acronyms on the web instead of trusting its memory, and shows you the names to replace, with the pages that confirm them, before changing them. A script makes these replacements and refuses any other change. The agent is told to complete the entries, with missing fields and DOIs, only if you agree, because this sends data to [other services](#privacy). If you want, it writes all the venues as `[edition] <name> (<acronym>)`, with the edition, when it is known, as `32nd` or `XXXII`. It also asks before searching for the venues, which sends only their names and years to its search tool and the sites that it opens.

The skill runs on your machine, but the agent reads your references and may send them to the company that provides its model.

## Privacy

Files are processed in your browser, or on your machine by the command line, and are never uploaded. The [agent skill](#agent-skill) may also search the web for venue names. In the app and on the command line, the one exception is **Complete**: for each entry with missing required fields, it sends the DOI or, without one, the title and authors to up to three services, one after the other, until the entry is complete:

1. [doi.org](https://www.doi.org), only for entries with a DOI. It forwards the DOI to the agency that registered it, such as [DataCite](https://datacite.org).
2. [Crossref](https://www.crossref.org).
3. [DBLP](https://dblp.org), only for entries without a DOI. It receives only the title.
4. [OpenAlex](https://openalex.org), except for arXiv preprints.

For each entry that only lacks a DOI, it sends the title and authors to Crossref, unless you turn this off in **Settings**.

It runs only when you click it, and asks for your permission the first time. On the command line, it runs only with `--complete` or, without the search for DOIs, `--find-missing`. Without a DOI, it does not search arXiv preprints, entry types such as `@misc`, or entries without a title and at least an author or a year.

The site uses Google Analytics to record page views and actions, such as a click on Normalize, along with counts and text lengths. It never receives the content of your references.

## Development

Requires [Node.js](https://nodejs.org) 24 or later and npm.

```bash
git clone https://github.com/hsborges/bibtex-normalizer.git
cd bibtex-normalizer
npm ci
npm run dev
```

The app runs at http://localhost:3000.

## Contributing

Bug reports, ideas and pull requests are welcome. To report a problem or suggest a feature, [open an issue](https://github.com/hsborges/bibtex-normalizer/issues). For bugs, include the BibTeX entry that causes the problem.

To contribute code:

1. Fork the repository and create a branch from `master`.
2. Make your change, following the [Conventional Commits](https://www.conventionalcommits.org) format in commit messages.
3. Run the same checks as the CI:

   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

4. Open a pull request against `master`.

See [AGENTS.md](AGENTS.md) for the architecture, conventions, known pitfalls and release steps, and [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## Authors

- [Hudson Silva Borges](https://github.com/hsborges)
- [Paulo Carvalho](https://github.com/paulo-carvalho)

## Related projects

- [BibTeX Tidy](https://github.com/FlamingTempura/bibtex-tidy): another BibTeX formatter that runs in the browser, also available as a command-line tool.

## License

[MIT](LICENSE)
