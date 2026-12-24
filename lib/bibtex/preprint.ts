import type { BibtexEntryConfig } from '../../providers/ConfigProvider';
import type { FieldResolver } from './crossref';
import { isKeptField } from './kept-fields';
import type { EntryNode } from './parser';
import { plain } from './values';

/** Name of the archive, alone or in a longer text, or the name that DBLP gives to its journal */
const ARXIV = /\barxiv\b|^corr$/i;

/** Whether the entry is from arXiv, and not a published work that also tells its identifier there */
export function isPreprint(
  entry: EntryNode,
  resolveField: FieldResolver,
  rules?: BibtexEntryConfig
): boolean {
  const venue = ['journal', 'journaltitle', 'booktitle']
    // Normalize removes the others, which must not change the answer.
    .filter((name) => !rules?.normalize || isKeptField(rules, name))
    .map((name) => plain(resolveField(entry, name)))
    .find(Boolean);
  if (venue) return ARXIV.test(venue);
  return ['archiveprefix', 'eprinttype', 'doi'].some((name) =>
    ARXIV.test(plain(resolveField(entry, name)))
  );
}
