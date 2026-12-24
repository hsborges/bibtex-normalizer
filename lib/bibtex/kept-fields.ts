import { capitalize, flatten } from 'lodash';

import type { BibtexEntryConfig } from '../../providers/ConfigProvider';
import type { BibtexEntryDefinition } from './definitions';
import * as BibtexEntries from './entries';

// Without crossref, the entry would lose the fields it inherits, and without archiveprefix and
// primaryclass, or their BibLaTeX names, an eprint does not tell which archive it is from.
// The others may be the only locator, year and journal of the entry.
const KEPT_IN_ALL = [
  'crossref',
  'doi',
  'eprint',
  'archiveprefix',
  'primaryclass',
  'eprinttype',
  'eprintclass',
  'articleno',
  'date',
  'journaltitle',
];

/** Whether the field is required by the rules of its entry, or worth keeping when it is there */
export function isKeptField(rules: BibtexEntryConfig, name: string): boolean {
  const { keptFields = [] }: BibtexEntryDefinition = BibtexEntries[capitalize(rules.entry)];
  return [...KEPT_IN_ALL, ...keptFields, ...flatten(rules.requiredFields)].includes(name);
}
