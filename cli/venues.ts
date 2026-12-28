import { readFileSync, writeFileSync } from 'node:fs';

import { generateAST, type RootNode } from '../lib/bibtex/parser';

const USAGE = `Usage: venues.mjs list <file.bib>
       venues.mjs apply <file.bib> <renames.json>

  list   Print each value of booktitle and journal, with the citation keys that use it, as JSON
  apply  Replace the values given as {"current value": "new value"}, and nothing else. The current
         values must be written as in the list, and the new ones must keep their numbers, such as
         the year and the edition. If any of them is refused, the file is not changed
`;

// Fatal, or saving a file in another encoding would destroy its accented letters.
const read = (file: string) =>
  new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(file));

/** The delimited values of booktitle and journal. Concatenations, @string names and empty values are left out. */
const venues = (ast: RootNode) =>
  ast.children.flatMap((child) => {
    if (child.type !== 'block' || child.block?.type !== 'entry') return [];
    const { key, fields } = child.block;
    return fields.flatMap(({ name, value: { concat } }) => {
      const [part] = concat;
      if (!/^(booktitle|journal)$/i.test(name.trim())) return [];
      if (concat.length !== 1 || part.type === 'literal' || !part.value.trim()) return [];
      return [{ key, part }];
    });
  });

const content = (ast: RootNode) =>
  JSON.stringify(ast, (name, value) =>
    ['parent', 'init', 'end'].includes(name) ? undefined : value
  );

/** The different numbers of a value: a form may repeat the year, as in "2020 IEEE S&P (SP 2020)" */
const numbers = (value: string) => [...new Set(value.match(/\d+/g))].sort().join();

export function listVenues(text: string): Record<string, string[]> {
  const keys = new Map<string, string[]>();
  for (const { key, part } of venues(generateAST(text))) {
    const value = part.value.trim();
    keys.set(value, [...(keys.get(value) ?? []), key ?? '(no key)']);
  }
  return Object.fromEntries(keys);
}

export function renameVenues(text: string, renames: Record<string, string>): string {
  if (!renames || typeof renames !== 'object' || Array.isArray(renames))
    throw new Error('The renames must be an object of current and new values');

  const pending = new Map(Object.entries(renames));
  for (const [from, to] of pending) {
    if (typeof to !== 'string' || !to || to !== to.trim())
      throw new Error(`The new value of "${from}" must be a text without spaces around it`);
    if (numbers(from) !== numbers(to))
      throw new Error(`"${to}" does not have the same numbers as "${from}"`);
  }

  const ast = generateAST(text);
  const found = new Set<string>();
  let result = '';
  let end = 0;
  for (const { part } of venues(ast)) {
    const from = part.value.trim();
    const to = pending.get(from);
    if (to === undefined) continue;
    found.add(from);
    const start = part.init + 1 + part.value.indexOf(from);
    result += text.slice(end, start) + to;
    end = start + from.length;
    part.value = part.value.replace(from, () => to);
  }
  result += text.slice(end);

  for (const from of pending.keys())
    if (!found.has(from)) throw new Error(`No booktitle or journal is "${from}"`);

  // A new value with loose braces or quotes would change the rest of the file.
  let same = false;
  try {
    same = content(generateAST(result)) === content(ast);
  } catch {}
  if (!same) throw new Error('A new value has braces or quotes that do not match');
  return result;
}

/** Runs the command and returns its exit code */
export function main([command, file, renames, ...rest]: string[]): number {
  try {
    if (command === 'list' && file && !renames) {
      process.stdout.write(`${JSON.stringify(listVenues(read(file)), null, 2)}\n`);
    } else if (command === 'apply' && renames && !rest.length) {
      writeFileSync(file, renameVenues(read(file), JSON.parse(read(renames))));
    } else {
      console.error(USAGE);
      return 1;
    }
    return 0;
  } catch (error) {
    console.error(`error: ${error.message}`);
    return 1;
  }
}
