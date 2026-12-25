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
