/**
 * @author Hudson Silva Borges
 */
import { castArray } from 'lodash';

import type { BibtexEntryConfig } from '../providers/ConfigProvider';
import { type BlockNode, type EntryNode, type FieldNode, generateAST } from './bibtex/parser';
import { compareTwoStrings } from './similarity';

/** BibTeX source of each non-empty field value, by lower-cased field name. */
type CachedEntry = Record<string, string>;

const nameOf = (field: FieldNode) => field.name.trim().toLowerCase();

const isEmpty = (field: FieldNode) => field.value.toString() === '';

// Not normalize(): its output depends on the field and may not parse back.
const sourceOf = (field: FieldNode) =>
  field.value.concat
    .map(({ type, value }) =>
      type === 'braced' ? `{${value}}` : type === 'quoted' ? `"${value}"` : value
    )
    .join(' # ');

const toCachedEntry = (entry: EntryNode): CachedEntry =>
  Object.fromEntries(entry.fields.filter((f) => !isEmpty(f)).map((f) => [nameOf(f), sourceOf(f)]));

function similarity(a: string, b: string): number {
  const simplify = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  return compareTwoStrings(simplify(a), simplify(b));
}

/** Entries may share a key: compare titles or, if one has none, look for contradicting fields. */
function isSameEntry(a: CachedEntry, b: CachedEntry): boolean {
  if (a.title && b.title) return similarity(a.title, b.title) > 0.9;
  return Object.keys(a).every((name) => !b[name] || similarity(a[name], b[name]) > 0.5);
}

function readEntries(key: string): CachedEntry[] {
  return JSON.parse(window.sessionStorage.getItem(key)) ?? [];
}

export function findEntry(entry: EntryNode): CachedEntry | undefined {
  if (!entry.key) return undefined;
  return readEntries(entry.key).find((cached) => isSameEntry(cached, toCachedEntry(entry)));
}

export function updateEntry(entry: EntryNode): void {
  if (!entry.key) return;

  const data = toCachedEntry(entry);
  const entries = readEntries(entry.key);
  const same = entries.find((cached) => isSameEntry(cached, data));

  if (same) Object.assign(same, data);
  else entries.push(data);

  window.sessionStorage.setItem(entry.key, JSON.stringify(entries));
}

/** Adds the required fields that are missing or empty in the entry and known in the cache. */
export function restoreFields(
  entry: EntryNode,
  requiredFields: BibtexEntryConfig['requiredFields'],
  cached: CachedEntry
): void {
  const filled = entry.fields.filter((f) => !isEmpty(f)).map(nameOf);
  const missing = requiredFields
    .map((names) => castArray<string>(names))
    .filter((names) => !names.some((name) => filled.includes(name)))
    .flat();

  for (const name of missing.filter((name) => cached[name])) {
    const [block] = generateAST(`@misc{key, ${name} = ${cached[name]}}`).children as BlockNode[];
    const [field] = (block.block as EntryNode).fields;
    field.parent = entry;
    entry.fields = [...entry.fields.filter((f) => nameOf(f) !== name), field];
  }
}
