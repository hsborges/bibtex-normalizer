---

name: normalize-bibtex
description: Normalizes BibTeX (.bib) files with fixed rules (format, order of fields, author names, unneeded fields), completes entries with missing fields and DOIs from the web, and makes the names of conferences and journals consistent. Use when the user asks to normalize, format, clean, lint, check or complete a .bib file or its references, to add missing DOIs, or to unify venue names written in several ways.
license: MIT
compatibility: Requires Node.js 24 or later. Network access is needed only to complete the entries, and a web search tool only to confirm venue names.
---

# Normalize BibTeX files

Two commands do the work, both in the folder of this file (`<skill>` below):

- `node <skill>/assets/cli.mjs` normalizes and checks files.
- `node <skill>/scripts/venues.mjs` lists and replaces the names of conferences and journals.

## Rules

- Never edit the `.bib` file yourself. Every change is made by one of these commands.
- Your only decision is which values of `booktitle` and `journal` name the same venue. Do not correct other fields, rewrite entries or change citation keys, even if they look wrong: tell the user.
- Never fill in a field from memory. Missing fields and DOIs come only from `--complete`, `--find-missing` or the user.
- Never trust your memory for the name or the acronym of a venue, even a famous one: they change over the years, and different venues share acronyms. Confirm them on the web, as step 3 says, or leave them alone.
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
- `--check` exits with code 1 when there are errors or the file is not normalized. In step 1 this is expected. It does not report missing DOIs.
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
- whether to complete the entries from the web, and say what is sent and to whom: with `--complete`, the missing required fields and DOIs or, with `--find-missing`, only the required fields. Offer `--complete` even if step 1 reported no missing field, because an entry may still lack its DOI;
- whether you may search the web for the names of the venues in step 3. Only these names and their years are sent, to your search tool and the sites that it opens;
- if you may search for the venues, whether to write all of them in the [standard format](#standard-format) or only to unify the variations. For the standard format, ask also whether to use it for journals, and whether to write the editions as `1st` or as `I`.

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

Your memory may suggest what to search, but it proves nothing. Before proposing a replacement, search the web and open a page that confirms it:

- Use the site of the venue, the page of its publisher (such as IEEE Xplore, ACM Digital Library or SpringerLink) or DBLP. Summaries and snippets of search results are not enough.
- Confirm that the current and the new value name the same venue, and that the full name and the acronym are the ones used in that year or edition. Skip this only when they differ just in upper and lower case, punctuation or "Proc. of the".
- Search only for the name of the venue, with its year or edition. Never send titles, authors, citation keys or other data of the entries.
- If you cannot search, the user did not allow it, or no page confirms the name, keep the value and tell the user.

Then choose the new values:

- Use a form that is already in the file: the most complete one, or the abbreviated one if the user asks for it. If none is suitable, propose the name exactly as in the page that you opened. Never build a name or an acronym yourself. If the user chose the standard format, it replaces this rule.
- A new `booktitle` must not start with `Proceedings of the`: the command line removes it, so step 6 would fail.
- Keep the year and the edition of each entry. For another edition of the same venue, change only the rest of the name. Never add a year that the value does not have.
- If the value has the year, as in `ICSME 2016` or `ICSME '16`, but not the edition, search for the edition of that year and use it, written as in `32nd`, or as in `XXXII` if the user chose it. Take it from a page that says it: never count it from other years. If there is none, or no page says it, use the confirmed name without the edition. In both cases, leave out the year only if the `year` field of every entry that uses the value has the same one.
- If the value has neither the year nor the edition, as in `ICSME`, do not add an edition, even if you know the year of the entry: the command refuses it.
- Leave a venue alone when it is written in only one way, even if it is abbreviated, unless the user chose the standard format.
- Do not merge venues that only look alike, such as a conference and its workshops or companion proceedings, or journals of the same series.
- When in doubt, keep the value and tell the user. A variation left in the file is better than a wrong name.

For example, with these values in the file, and after confirming the names of the 32nd and the 34th editions:

| Current value                                                                      | New value                                                                          |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)` | (keep)                                                                             |
| `Proc. of the 32nd ICSME`                                                          | `32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)` |
| `Proc. of the 34th ICSME`                                                          | `34th IEEE International Conference on Software Maintenance and Evolution (ICSME)` |
| `ICSME 2016`, if a page says that it was the 32nd edition                          | `32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)` |
| `ICSME 2016`, if no page gives its edition                                         | `IEEE International Conference on Software Maintenance and Evolution`              |
| `32nd ICSME Companion`                                                             | (keep: another publication)                                                        |

#### Standard format

Only if the user chose it, write every conference, and the journals if the user included them, as:

```text
[edition] <name> (<acronym>)
```

- The edition is optional: an ordinal, as in `32nd`, or a Roman numeral, as in `XXXII`, the same way in the whole file. Leave it out if it is unknown or if the value has no year and no edition.
- The name and the acronym are required, and both must come from a page that you opened, even for a venue written in only one way. If no page gives one of them, keep the current value and tell the user.
- Do not repeat the edition or the year in the name or in the acronym. If the `year` field of an entry that uses the value does not have its year, keep the value and tell the user.

For example, `ICSME 2016` becomes `32nd IEEE International Conference on Software Maintenance and Evolution (ICSME)`, the same with `XXXII` or, if its edition is unknown, without it.

#### Approval

Show the current and new values to the user, with the address of the page that confirms each one, and wait for approval before changing the file. If there is nothing to replace, go to step 6.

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

It replaces only these values. If one of them is not in the file, changes the numbers in a way that step 3 does not allow or would break the file, it changes nothing and says why.

### 5. Compare

```bash
diff <copy of step 2> refs.bib
```

Only the approved values of `booktitle` and `journal` may differ. If anything else does, restore the copy of step 2 and repeat step 4.

### 6. Check again

Run `--check` again, with `--keep-fields` if step 2 used it. The file must be normalized and have no problems that step 1 did not list.

Finish by telling the user what changed, which problems and variations are left, which venue names you could not confirm, and where the original copy is.
