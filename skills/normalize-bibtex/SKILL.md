---

name: normalize-bibtex
description: Normalizes BibTeX (.bib) files with fixed rules (format, order of fields, author names, unneeded fields), finds missing fields and makes the names of conferences and journals consistent. Use when the user asks to normalize, format, clean, lint, check or complete a .bib file or its references, or to unify venue names written in several ways.
license: MIT
compatibility: Requires Node.js 24 or later. Network access is needed only to search for missing fields.
---

# Normalize BibTeX files

Two commands do the work, both in the folder of this file (`<skill>` below):

- `node <skill>/assets/cli.mjs` normalizes and checks files.
- `node <skill>/scripts/venues.mjs` lists and replaces the names of conferences and journals.

## Rules

- Never edit the `.bib` file yourself. Every change is made by one of these commands.
- Your only decision is which values of `booktitle` and `journal` name the same venue. Do not correct other fields, rewrite entries or change citation keys, even if they look wrong: tell the user.
- Never fill in a field or complete a name from memory. Missing fields come only from `--complete`, `--find-missing` or the user.
- If a command fails, show its message to the user. Do not work around it.

## Command line

| Command                    | What it does                                                      |
| -------------------------- | ----------------------------------------------------------------- |
| `cli.mjs refs.bib`         | Prints the normalized text and leaves the file alone              |
| `cli.mjs --check refs.bib` | Lists the problems and changes nothing                            |
| `cli.mjs --write refs.bib` | Saves the normalized text in the file. **This cannot be undone**  |
| `--keep-fields`            | With any of them, does not remove or report the fields not needed |
| `--complete`               | Searches the web for missing required fields and DOIs             |
| `--find-missing`           | The same, but only for the required fields                        |

- `--write` **removes the fields that are not required**, such as `abstract`, `note`, `month` and `url`, and the ones it does not know, such as `biburl`, unless `--keep-fields` is given. A DOI that is only in the `url` is moved to `doi`.
- `--check` exits with code 1 when there are errors or the file is not normalized. In step 1 this is expected.
- `--complete` and `--find-missing` send the DOI or, without one, the title and authors of the incomplete entries to doi.org (which forwards the DOI to the agency that registered it), Crossref, DBLP (only the title, and only without a DOI) and OpenAlex. `--complete` also sends the title and authors of the entries that only lack a DOI to Crossref, so it may take many minutes. Use them only after the user agrees to this, and never with `--check`.

## Steps

Follow them for one file at a time.

### 1. Copy and check

Copy the file to `refs.original.bib`, next to it. If this name is taken, choose another one instead of overwriting it. Then run:

```bash
node <skill>/assets/cli.mjs --check refs.bib
```

If it reports a syntax error, stop and show it to the user.

### 2. Normalize

Before changing the file, tell the user that `--write` cannot be undone, where the copy is, and which fields will be removed (the `info` lines and the `Unknown BibTeX field` errors of step 1, which give the line of each field). Unless the user has already decided, ask:

- if there are fields to remove, whether to keep them, with `--keep-fields`;
- whether to search the web for missing required fields and DOIs, with `--complete`, or only for the required fields, if any is missing, with `--find-missing`, and say what it sends and to whom.

Then run, with the options that the user chose:

```bash
node <skill>/assets/cli.mjs --write refs.bib
```

Copy the result to a temporary folder, for step 5. If `--complete` or `--find-missing` was used, ask the user to check the values that it added.

### 3. Find variations of venue names

```bash
node <skill>/scripts/venues.mjs list refs.bib
```

It prints each value with the citation keys that use it. Values made with `@string` or `#` are not listed: leave them alone.

Look for values that name the same venue and differ in abbreviations, acronyms, "Proc. of the", upper and lower case, publisher names such as IEEE and ACM, or the position of the year or edition.

- Use a form that is already in the file: the most complete one, or the abbreviated one if the user asks for it. If none is suitable, ask the user.
- A new `booktitle` must not start with `Proceedings of the`: the command line removes it, so step 6 would fail.
- Keep the year and the edition of each entry. For another edition of the same venue, change only the rest of the name. Never add or work out a year or an edition that the value does not have.
- Leave a venue alone when it is written in only one way, even if it is abbreviated.
- Do not merge venues that only look alike, such as a conference and its workshops or companion proceedings, or journals of the same series.
- When in doubt, keep the value and tell the user. A variation left in the file is better than a wrong name.

For example, with these values in the file:

| Current value                                                                      | New value                                                                          |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)` | (keep)                                                                             |
| `Proc. of the 32nd ICSME`                                                          | `32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)` |
| `Proc. of the 34th ICSME`                                                          | `34th IEEE International Conference on Software Maintenance and Evolution (ICSME)` |
| `ICSME 2016`                                                                       | (keep and tell the user: its edition is not in the file)                           |
| `32nd ICSME Companion`                                                             | (keep: another publication)                                                        |

Show the current and new values to the user, and wait for approval before changing the file. If there are no variations, go to step 6.

### 4. Replace them

Write the approved pairs to a JSON file in a temporary folder, with the current values exactly as printed in step 3, escapes included:

```json
{
  "Proc. of the 32nd ICSME": "32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)"
}
```

```bash
node <skill>/scripts/venues.mjs apply refs.bib renames.json
```

It replaces only these values. If one of them is not in the file, has different numbers or would break the file, it changes nothing and says why.

### 5. Compare

```bash
diff <copy of step 2> refs.bib
```

Only the approved values of `booktitle` and `journal` may differ. If anything else does, restore the copy of step 2 and repeat step 4.

### 6. Check again

Run `--check` again, with `--keep-fields` if step 2 used it. The file must be normalized and have no problems that step 1 did not list.

Finish by telling the user what changed, which problems and variations are left, and where the original copy is.
