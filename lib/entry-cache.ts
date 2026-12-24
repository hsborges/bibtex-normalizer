/**
 * @author Hudson Silva Borges
 */
import { castArray, filter, isPlainObject, isString } from 'lodash';

import type { BibtexEntryConfig } from '../providers/ConfigProvider';
import type { FieldResolver } from './bibtex/crossref';
import { type BlockNode, type EntryNode, type FieldNode, generateAST } from './bibtex/parser';
import { compareTwoStrings } from './similarity';

/** BibTeX source of each non-empty field value, by lower-cased field name. */
type CachedEntry = Record<string, string>;

const nameOf = (field: FieldNode) => field.name.trim().toLowerCase();

const isEmpty = (field: FieldNode) => field.value.toString() === '';

// Not normalize(): its output depends on the field and may not parse back.
const sourceOf = (field: FieldNode) =>
  field.value.concat
    .map((part) => {
      if (part.type === 'literal') return part.value;
      // The depth is above zero when the input ends before the value does.
      const value = part.value + '}'.repeat(part.depth);
      return part.type === 'braced' ? `{${value}}` : `"${value}"`;
    })
    .join(' # ');

const toCachedEntry = (entry: EntryNode): CachedEntry =>
  Object.fromEntries(entry.fields.filter((f) => !isEmpty(f)).map((f) => [nameOf(f), sourceOf(f)]));

export function similarity(a: string, b: string): number {
  const simplify = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  return compareTwoStrings(simplify(a), simplify(b));
}

/** Entries may share a key: compare titles or, if one has none, the fields that both have. */
function isSameEntry(a: CachedEntry, b: CachedEntry): boolean {
  if (a.title && b.title) return similarity(a.title, b.title) > 0.9;
  const shared = Object.keys(a).filter((name) => b[name]);
  return shared.length > 0 && shared.every((name) => similarity(a[name], b[name]) > 0.5);
}

// The prefix keeps citation keys from colliding with other storage keys.
const storageKey = (entry: EntryNode) => `BN_ENTRY:${entry.key}`;

function readEntries(entry: EntryNode): CachedEntry[] {
  try {
    return filter(
      JSON.parse(window.sessionStorage.getItem(storageKey(entry))),
      (cached) => isPlainObject(cached) && Object.values(cached).every(isString)
    );
  } catch {
    return [];
  }
}

export function findEntry(entry: EntryNode): CachedEntry | undefined {
  if (!entry.key) return undefined;
  return readEntries(entry).find((cached) => isSameEntry(cached, toCachedEntry(entry)));
}

export function updateEntry(entry: EntryNode): void {
  if (!entry.key) return;

  const data = toCachedEntry(entry);
  const entries = readEntries(entry);
  const same = entries.find((cached) => isSameEntry(cached, data));

  if (same) Object.assign(same, data);
  else entries.push(data);

  try {
    window.sessionStorage.setItem(storageKey(entry), JSON.stringify(entries));
  } catch {
    // Storage full or blocked: the cache is only a convenience.
  }
}

/** Required fields that the entry neither has nor inherits, each with its alternatives. */
export function missingFields(
  entry: EntryNode,
  requiredFields: BibtexEntryConfig['requiredFields'],
  resolveField: FieldResolver
): string[][] {
  return requiredFields
    .map((names) => castArray<string>(names))
    .filter((names) => !names.some((name) => resolveField(entry, name)));
}

/** Adds the missing required fields that are known in the cache, one of each alternative. */
export function restoreFields(
  entry: EntryNode,
  requiredFields: BibtexEntryConfig['requiredFields'],
  cached: CachedEntry,
  resolveField: FieldResolver
): void {
  const missing = missingFields(entry, requiredFields, resolveField);

  for (const name of missing.flatMap((names) => names.find((name) => cached[name]) ?? [])) {
    let field: FieldNode;
    try {
      const [block] = generateAST(`@misc{key, ${name} = ${cached[name]}}`).children as BlockNode[];
      [field] = (block.block as EntryNode).fields;
    } catch {
      continue; // Corrupt cache.
    }
    field.parent = entry;
    entry.fields = [...entry.fields.filter((f) => nameOf(f) !== name), field];
  }
}
