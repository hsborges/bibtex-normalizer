import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';

import { listVenues, main, renameVenues } from './venues';

const SHORT = 'Proc. of the 32nd ICSME';
const LONG = '32nd International Conference on Software Maintenance and Evolution (ICSME)';
const TEXT = `% ${SHORT}
@string {tse = "${SHORT}"}

@inproceedings {a,
  title        = { ${SHORT} },
  booktitle    = { ${SHORT} }
}

@inproceedings {b,
  booktitle    = { ${LONG} }
}

@article {c,
  journal      = "${SHORT}"
}

@article {d,
  journal      = tse
}

@article {e,
  journal      = { ${SHORT} } # tse
}

@article {f,
  journal      = {  }
}
`;

test('lists the values with the entries that use them', () => {
  expect(listVenues(TEXT)).toEqual({ [SHORT]: ['a', 'c'], [LONG]: ['b'] });
});

test('replaces only the values of booktitle and journal', () => {
  expect(renameVenues(TEXT, { [SHORT]: LONG })).toBe(
    TEXT.replace(`booktitle    = { ${SHORT} }`, `booktitle    = { ${LONG} }`).replace(
      `journal      = "${SHORT}"`,
      `journal      = "${LONG}"`
    )
  );
});

test('swaps values and keeps characters that are special in a replacement', () => {
  const text = '@article{a, journal={A $& B}}\n@article{b, journal={C}}';
  expect(renameVenues(text, { 'A $& B': 'C', C: 'A $& B' })).toBe(
    '@article{a, journal={C}}\n@article{b, journal={A $& B}}'
  );
});

test('accepts a form that does not repeat the year', () => {
  expect(
    renameVenues('@article{a, journal={2020 X (X 2020)}}', { '2020 X (X 2020)': '2020 X' })
  ).toBe('@article{a, journal={2020 X}}');
});

const NAME = 'International Conference on Software Maintenance and Evolution';

test.each([
  ['the edition in place of the year', '2016', `32nd ${NAME}`],
  ['the edition and the year', '2015', `32nd ${NAME} (ICSME 2016)`],
  ['the name without the edition', '2016', NAME],
  ['a Roman edition in place of the year', '2016', `XXXII ${NAME} (ICSME)`],
  ['the edition without the year', '2016', `32nd ${NAME} (ICSME)`, '32nd ICSME 2016'],
  ['a Roman edition as an ordinal', '2016', `39th ${NAME} (ICSME)`, 'Proc. of the XXXIX ICSME'],
  ['an ordinal edition as a Roman one', '2016', `I ${NAME} (ICSME)`, '1st ICSME'],
  ['an acronym that looks like a large Roman number', '2016', 'ACM Multimedia', 'MM'],
  ['a two-digit year', '2016', `32nd ${NAME} (ICSME)`, "ICSME '16"],
  ['a two-digit year at the end of the acronym', '2025', '34th X (X)', '34th X (X 25)'],
  ['words with accents', '2020', '10th Simpósio de Lógica e Vídeo', 'Simpósio de Lógica 2020'],
  ['letters in braces', '2020', 'Machine Learning', 'Machine {L}earning'],
  ['an apostrophe after a Roman letter', '2020', "Revue de L'Informatique", 'Revue Info'],
  ['a Roman acronym', '2020', '31st Intelligent Vehicles Symposium (IV)', 'IV 2020'],
  ['a Roman letter in a term', '2020', '5th Workshop on I/O (WIO)', 'Workshop on I/O 2020'],
])('accepts %s', (_, year, to, from = 'ICSME 2016') => {
  const text = `@inproceedings{a, booktitle={${from}}, year=${year}}`;
  expect(renameVenues(text, { [from]: to })).toBe(text.replace(from, to));
});

test.each([
  ['a year that the entry does not have', 'ICSME 2016', '', `32nd ${NAME}`],
  ['a year different from the one of the entry', 'ICSME 2016', ', year={2015}', NAME],
  ['another year', 'ICSME 2016', ', year={2016}', `${NAME} 2017`],
  ['a number that is not an edition', 'ICSME 2016', ', year={2016}', `${NAME} 32`],
  ['another Roman edition', 'XXXII ICSME', ', year={2016}', `XXXIII ${NAME}`],
  ['a Roman edition, left out', 'XXXII ICSME', ', year={2016}', NAME],
  ['an edition equal to a wrong year field', '32nd ICSME', ', year={32}', NAME],
  ['a two-digit year of another entry', "ICSME '16", ', year={2015}', NAME],
  [
    'a year for a value that only has the edition',
    '32nd ICSME',
    ', year={2016}',
    '32nd ICSME 2016',
  ],
  ['an edition for a name with accents', 'SBV 2020', ', year={2020}', 'Simpósio de Vídeo 7'],
  ['a two-digit acronym year of another entry', '34th X (X 25)', ', year={2024}', '34th X (X)'],
  ['an edition equal to the two-digit year', '25 ICSME', ', year={2025}', NAME],
  ['two editions', 'ICSME 2016', ', year={2016}', `32nd ${NAME}, 33rd`],
  ['an edition for a value without a year', 'ICSME', ', year={2016}', `32nd ${NAME}`],
])('refuses to lose or make up %s', (_, from, year, to) => {
  const text = `@inproceedings{a, booktitle={${from}}${year}}`;
  expect(() => renameVenues(text, { [from]: to })).toThrow('same numbers');
});

test('refuses to lose the year of any of the entries that share the value', () => {
  const text = '@misc{a, booktitle={X 2016}, year={2016}}\n@misc{b, booktitle={X 2016}}';
  expect(() => renameVenues(text, { 'X 2016': 'X' })).toThrow('same numbers');
});

test.each([
  ['a value that is not in the file', { 'ICSME 32': 'ICSME 32nd' }, 'No booktitle or journal'],
  ['another edition', { [SHORT]: LONG.replace('32', '33') }, 'same numbers'],
  ['a missing edition', { [SHORT]: 'ICSME' }, 'same numbers'],
  ['an open brace', { [SHORT]: `{${LONG}` }, 'do not match'],
  ['another field', { [SHORT]: `${LONG}}, note = {x` }, 'do not match'],
  ['a loose quote', { [SHORT]: `${LONG} "x"` }, 'do not match'],
  ['to fill in an empty field', { '': 'ICSME' }, 'No booktitle or journal'],
  ['an empty value', { ICSME: '' }, 'must be a text'],
  ['a value that is not a text', { ICSME: 1 as unknown as string }, 'must be a text'],
  ['a list', [] as unknown as Record<string, string>, 'must be an object'],
])('refuses %s', (_, renames, message) => {
  expect(() => renameVenues(TEXT, renames)).toThrow(message);
});

test('saves the file only when every value is accepted', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const dir = mkdtempSync(join(tmpdir(), 'bn-venues-'));
  try {
    const [file, renames] = [join(dir, 'refs.bib'), join(dir, 'renames.json')];
    writeFileSync(file, TEXT);

    writeFileSync(renames, JSON.stringify({ [SHORT]: LONG, missing: 'x' }));
    expect(main(['apply', file, renames])).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe(TEXT);

    writeFileSync(renames, JSON.stringify({ [SHORT]: LONG }));
    expect(main(['apply', file, renames])).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(renameVenues(TEXT, { [SHORT]: LONG }));

    expect(main(['apply', file])).toBe(1);
  } finally {
    rmSync(dir, { recursive: true });
    error.mockRestore();
  }
});
