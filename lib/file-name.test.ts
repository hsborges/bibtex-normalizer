import { expect, test } from 'vitest';

import { downloadName } from './file-name';

test.each([
  ['', 'references.bib'],
  ['refs.bib', 'refs-normalized.bib'],
  ['my.refs v2.BIB', 'my.refs v2-normalized.bib'],
  ['refs.txt', 'refs-normalized.bib'],
  ['refs', 'refs-normalized.bib'],
  ['refs-normalized.bib', 'refs-normalized.bib'],
])('%j is downloaded as %j', (fileName, expected) => {
  expect(downloadName(fileName)).toBe(expected);
});
