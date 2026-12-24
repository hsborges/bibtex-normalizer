import { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { describe, expect, test } from 'vitest';

import { DEFAULT, MINIMAL } from '../../providers/ConfigProfiles';
import * as BibtexEntries from './entries';
import { Chapter, Pages, Volume, Year } from './fields';
import lint, { countEntries } from './linter';
import normalize from './normalizer';
import { generateAST } from './parser';

/** [type, severity, highlighted text, position] of each diagnostic */
const run = (input: string, config = DEFAULT.entries) =>
  lint(generateAST(input), config).map((d) => [
    d.type,
    d.severity,
    input.slice(d.from, d.to),
    d.from,
  ]);

const MISC = 'author={a}, title={t}, year=2020, howpublished={h}';

describe('diagnostics', () => {
  test.each([
    [
      'clean article',
      `@article{k, journal={j}, pages={1--2}, volume=1, author={a}, title={t}, year=2020}`,
      [],
    ],
    ['clean misc', `@misc{k, ${MISC}}`, []],
    ['non-entry blocks', 'text\n@string{a="b"}\n@comment{c}\n@preamble{"p"}', []],
    ['NO_KEY', `@misc{, ${MISC}}`, [['NO_KEY', 'error', '', 6]]],
    ['NOT_LOWER_CASE entry', `@Misc{k, ${MISC}}`, [['NOT_LOWER_CASE', 'warning', '@Misc', 0]]],
    [
      'NOT_LOWER_CASE field',
      '@misc{k, Author={a}, title={t}, year=2020, howpublished={h}}',
      [['NOT_LOWER_CASE', 'warning', 'Author', 9]],
    ],
    [
      'DUPLICATED_KEY',
      `@misc{k, ${MISC}}\n@misc{k, ${MISC}}`,
      [['DUPLICATED_KEY', 'error', 'k', 67]],
    ],
    [
      'DUPLICATED_KEY after whitespace',
      `@misc{kk, ${MISC}}\n@misc{ kk, ${MISC}}`,
      [['DUPLICATED_KEY', 'error', 'kk', 69]],
    ],
    [
      'DUPLICATED_KEY, ignoring case',
      `@misc{Doe2020, ${MISC}}\n@misc{doe2020, ${MISC}}`,
      [['DUPLICATED_KEY', 'error', 'doe2020', 73]],
    ],
    [
      'DUPLICATED_FIELD, ignoring case',
      `@misc{k, ${MISC}, YEAR=2021}`,
      [
        ['DUPLICATED_FIELD', 'error', 'year', 32],
        ['NOT_LOWER_CASE', 'warning', 'YEAR', 61],
        ['DUPLICATED_FIELD', 'error', 'YEAR', 61],
      ],
    ],
    [
      'UNKNOWN_ENTRY, without checking required fields',
      '@online{k, title={t}}',
      [['UNKNOWN_ENTRY', 'error', '@online', 0]],
    ],
    ['UNKNOWN_FIELD', `@misc{k, ${MISC}, foo={d}}`, [['UNKNOWN_FIELD', 'error', 'foo', 61]]],
    ['NOT_REQUIRED', `@misc{k, ${MISC}, note={n}}`, [['NOT_REQUIRED', 'info', 'note', 61]]],
    [
      'VALIDATION_ERROR',
      '@misc{k, author={a}, title={t}, year={20}, howpublished={h}}',
      [['VALIDATION_ERROR', 'warning', 'year', 32]],
    ],
    [
      'MISSING_FIELD',
      '@misc{k, author={a}, year=2020, howpublished={h}}',
      [['MISSING_FIELD', 'error', '@misc', 0]],
    ],
  ])('%s', (_, input, expected) => {
    expect(run(input)).toEqual(expected);
  });

  test('messages and actions', () => {
    const [missing, unknown] = lint(
      generateAST('@misc{k, author={a}, year=2020, howpublished={h}, foo={d}}'),
      DEFAULT.entries
    );
    expect(missing.message).toBe('Entry missing required field(s) "title"');
    expect(missing.actions).toBeUndefined();
    expect(unknown.message).toBe('Unknown BibTeX field');
    expect(unknown.actions.map((a) => a.name)).toEqual(['Remove']);
  });
});

test.each(['abstract', 'isbn', 'issn', 'keywords', 'urldate'])('%s is a known field', (field) => {
  expect(run(`@misc{k, ${MISC}, ${field}={x}}`)).toEqual([['NOT_REQUIRED', 'info', field, 61]]);
});

describe('default rules', () => {
  const PAPER = 'author={a}, title={t}, booktitle={b}, year=2020, pages={1--2}';
  const BOOK = 'author={a}, title={t}, publisher={p}, year=2020';

  test.each([
    ['inproceedings', PAPER],
    ['conference', PAPER],
    ['article', 'author={a}, title={t}, journal={j}, year=2020, volume=4, articleno={23}'],
    ['inproceedings', PAPER.replace('pages={1--2}', 'articleno={23}')],
    ['conference', PAPER.replace('pages={1--2}', 'articleno={23}')],
    ['proceedings', 'title={t}, year=2020'],
    ['book', BOOK],
    ['inbook', `${BOOK}, chapter=1`],
    ['manual', 'title={t}, year=2020, author={a}'],
    ['manual', 'title={t}, year=2020, organization={o}'],
    ['misc', 'author={a}, title={t}, year=2020, howpublished={h}'],
    ['misc', 'author={a}, title={t}, year=2020, eprint={e}'],
    ['misc', 'author={a}, title={t}, year=2020, doi={d}'],
    ['misc', 'author={a}, title={t}, year=2020, url={u}'],
  ])('@%s{%s} is complete', (type, fields) => {
    expect(run(`@${type}{k, ${fields}}`)).toEqual([]);
  });

  test.each([
    ['@misc{k, author={a}, title={t}, year=2020}', '"howpublished" or "eprint" or "doi" or "url"'],
    ['@manual{k, title={t}, year=2020}', '"author" or "organization"'],
    [
      '@article{k, author={a}, title={t}, journal={j}, year=2020, volume=4}',
      '"pages" or "articleno"',
    ],
    [
      '@article{k, author={a}, title={t}, journaltitle={j}, year=2020, volume=4, pages=1}',
      '"journal"',
    ],
    ['@article{k, author={a}, title={t}, journal={j}, date={2020}, volume=4, pages=1}', '"year"'],
    [
      '@incollection{k, author={a}, title={t}, booktitle={b}, publisher={p}, year=2020, articleno=1}',
      '"pages"',
    ],
  ])('%s needs %s', (input, names) => {
    expect(lint(generateAST(input), DEFAULT.entries).map((d) => d.message)).toEqual([
      `Entry missing required field(s) ${names}`,
    ]);
  });

  test.each([
    ['article', 'number'],
    ...['inproceedings', 'conference', 'proceedings'].map((t) => [t, 'volume number series']),
    ...['book', 'inbook', 'incollection'].map((t) => [t, 'edition volume number series']),
    ['techreport', 'number'],
    ...['techreport', 'phdthesis', 'mastersthesis', 'inbook', 'incollection'].map((t) => [
      t,
      'type',
    ]),
    ...DEFAULT.entries.map(({ entry }) => [
      entry,
      'doi eprint archiveprefix primaryclass eprinttype eprintclass articleno date journaltitle',
    ]),
  ])('@%s may have %s', (type, names) => {
    const fields = names.split(' ').map((name) => `${name}={1}`);
    const types = run(`@${type}{k, ${fields}}`).map(([type]) => type);
    expect(types).not.toContain('NOT_REQUIRED');
    expect(types).not.toContain('UNKNOWN_FIELD');
  });

  test('type is still not expected in other entries', () => {
    expect(run('@article{k, type={x}}')).toContainEqual(['NOT_REQUIRED', 'info', 'type', 12]);
  });

  test('a group that is required can be turned off in the settings', () => {
    for (const { entry, requiredFields } of DEFAULT.entries) {
      const definition = Object.values(BibtexEntries).find(({ name }) => name === entry);
      for (const field of requiredFields)
        expect([...definition.requiredFields, ...definition.optionalFields]).toContainEqual(field);
    }
  });

  test('url is only expected in @misc', () => {
    expect(run('@article{k, url={u}}')).toContainEqual(['NOT_REQUIRED', 'info', 'url', 12]);
  });
});

describe('names', () => {
  const names = (field: string) =>
    run(`@book{k, title={t}, ${field}}`, MINIMAL.entries).filter(([t]) => t === 'BAD_SEPARATORS');

  test.each([
    ['author', 'author={J. Smith; K. Doe}'],
    ['editor', 'editor="Smith, J. and Doe, K., and Roe, R."'],
    ['Author', 'Author={Smith, J., Doe, K.}'],
  ])('%s is reported once in %s', (name, field) => {
    expect(names(field)).toEqual([['BAD_SEPARATORS', 'warning', name, 20]]);
  });

  test.each([
    'author={Smith, Jr., John}',
    'author={{Barnes; Noble, Inc.}}',
    'author=smith;doe',
    'author="J. Smith; " # doe',
    'author={}',
    'author',
    'publisher={A; B, C, D, E,}',
  ])('%s is not reported', (field) => {
    expect(names(field)).toEqual([]);
  });

  test('message', () => {
    expect(
      lint(generateAST(`@misc{k, ${MISC.replace('{a}', '{a; b}')}}`), DEFAULT.entries)
    ).toMatchObject([{ message: 'Names should be separated by "and"' }]);
  });
});

describe('remove action', () => {
  /** Applies the "remove" action of the field called "foo" */
  const remove = (doc: string) => {
    const { from, to, actions } = lint(generateAST(doc), DEFAULT.entries).find(
      (d) => d.type === 'UNKNOWN_FIELD' && doc.startsWith('foo', d.from)
    );
    const view = {
      state: EditorState.create({ doc }),
      update([transaction]) {
        this.state = transaction.state;
      },
    };
    actions[0].apply(view as unknown as EditorView, from, to);
    return view.state.doc.toString();
  };

  test.each([
    ['first', '@misc{k,\n  foo={1},\n  note={n}\n}\n', '@misc{k,\n  note={n}\n}\n'],
    [
      'middle',
      '@misc{k,\n  note={n},\n  foo={1},\n  year=2020\n}',
      '@misc{k,\n  note={n},\n  year=2020\n}',
    ],
    ['last', '@misc{k,\n  note={n},\n  foo={1}\n}\n', '@misc{k,\n  note={n}\n}\n'],
    ['last, trailing comma', '@misc{k,\n  note={n},\n  foo=1,\n}', '@misc{k,\n  note={n},\n}'],
    ['only', '@misc{k,\n  foo={1}\n}', '@misc{k\n}'],
    ['same line', '@misc{k, title={T}, foo={1}, note={n}}', '@misc{k, title={T}, note={n}}'],
    ['closing brace on the line', '@misc{k,\n  note={n},\n  foo={1}}', '@misc{k,\n  note={n}}'],
    ['literal before a brace', '@misc{k, note={n}, foo=1}', '@misc{k, note={n}}'],
    ['parentheses', '@misc(k, note={n}, foo={1})', '@misc(k, note={n})'],
    ['leading commas', '@misc{k\n  , foo={1}\n  , note={n}\n}', '@misc{k\n  , note={n}\n}'],
    ['multi-line', '@misc{k,\n  foo = {a,\n    b\n  },\n  note={n}\n}', '@misc{k,\n  note={n}\n}'],
    ['concatenation', '@misc{k, foo = "a, b" # c # {d, e}, note={n}}', '@misc{k, note={n}}'],
    ['nested braces', '@misc{k, foo={a {b}, c}, note={n}}', '@misc{k, note={n}}'],
    ['quote in braces', '@misc{k, foo={a " b}, note={n}}', '@misc{k, note={n}}'],
    ['brace and quote in quotes', '@misc{k, foo="a {b}, {"} c", note={n}}', '@misc{k, note={n}}'],
    ['no value', '@misc{k, foo, note={n}}', '@misc{k, note={n}}'],
    ['other entries', '@misc{k, foo={1}}\n@misc{l, note={n}}', '@misc{k}\n@misc{l, note={n}}'],
  ])('%s', (_, input, expected) => {
    expect(remove(input)).toBe(expected);
    expect(() => generateAST(expected)).not.toThrow();
  });

  test('keeps the text when the value is never closed', () => {
    const input = '@misc{k,\n  foo={{1,\n  note={n}\n}\n\n@misc{l, note={n}}';
    expect(remove(input)).toBe(input);
  });
});

describe('"a or b" required fields', () => {
  const book = (field: string) => `@book{k, ${field}title={t}, publisher={p}, year=2020}`;

  test.each(['author={x}, ', 'editor={x}, ', 'author={x}, editor={y}, '])('%s is enough', (f) => {
    expect(run(book(f), MINIMAL.entries)).toEqual([]);
  });

  test('none given is reported once', () => {
    expect(lint(generateAST(book('')), MINIMAL.entries).map((d) => d.message)).toEqual([
      'Entry missing required field(s) "author" or "editor"',
    ]);
  });
});

describe('empty values', () => {
  test.each(['year={}', 'year={  }', 'year=""', 'year'])('%s is a missing field', (year) => {
    expect(run(`@misc{k, author={a}, title={t}, ${year}, howpublished={h}}`)).toEqual([
      ['MISSING_FIELD', 'error', '@misc', 0],
    ]);
  });

  test('do not count for "a or b" fields, unless the other one is filled', () => {
    const book = (names: string) => `@book{k, ${names}, title={t}, publisher={p}, year=2020}`;
    expect(run(book('author={}, editor={}'), MINIMAL.entries)).toHaveLength(1);
    expect(run(book('author={}, editor={e}'), MINIMAL.entries)).toEqual([]);
  });
});

describe('crossref', () => {
  const PARENT = '@proceedings{Conf, title={P}, year=2020}';
  const missing = (input: string) =>
    lint(generateAST(input), MINIMAL.entries)
      .filter((d) => d.type === 'MISSING_FIELD')
      .map((d) => d.message.replace('Entry missing required field(s) ', ''));

  test.each([
    [
      'inherits year, and booktitle from title',
      `@inproceedings{k, author={a}, title={t}, crossref={conf}}\n${PARENT}`,
      [],
    ],
    [
      'still reports what neither entry has',
      `@inproceedings{k, title={t}, crossref={Conf}}\n${PARENT}`,
      ['"author"'],
    ],
    [
      'does not inherit a field that is present but empty',
      `@inproceedings{k, author={a}, title={t}, year={}, crossref={Conf}}\n${PARENT}`,
      ['"year"'],
    ],
    [
      'does not inherit empty values',
      '@inproceedings{k, author={a}, title={t}, crossref={p}}\n@misc{p, title={}, year=2020}',
      ['"booktitle"'],
    ],
    [
      'uses the first of the entries sharing the key',
      `@inproceedings{k, author={a}, title={t}, crossref={Conf}}\n${PARENT}\n@misc{Conf}`,
      [],
    ],
    [
      'falls back to title when the booktitle of the parent is empty',
      '@inproceedings{k, author={a}, title={t}, crossref={p}}\n@misc{p, title={P}, booktitle={}, year=2020}',
      [],
    ],
    [
      'an entry does not inherit from itself',
      '@inproceedings{k, author={a}, title={t}, year=2020, crossref={k}}',
      ['"booktitle"'],
    ],
    [
      'unknown parent',
      '@inproceedings{k, author={a}, title={t}, crossref={x}}',
      ['"booktitle"', '"year"'],
    ],
  ])('%s', (_, input, expected) => {
    expect(missing(input)).toEqual(expected);
  });

  test('is never reported as not required', () => {
    expect(run(`@misc{k, ${MISC}, crossref={x}}`)).toEqual([]);
  });
});

describe('validators', () => {
  test.each([
    ['year', '2020', true],
    ['year', '(about 1984)', true],
    ['year', '20', false],
    ['year', '20201', false],
    ['year', '1984a', false],
    ['year', 'many', false],
    ['month', 'jan', true],
    ['month', 'Jan', true],
    ['month', 'January', false],
    ['volume', '12', true],
    ['volume', 'abs/1706.03762', true],
    ['volume', 'cs.DL/9901001', true],
    ['volume', '12A', true],
    ['volume', 'B12', true],
    ['volume', '29-30', true],
    ['volume', 'XII', true],
    ['volume', 'many', false],
    ['volume', '1,', false],
    ['volume', '1-2-3', false],
    ['volume', '1---2', false],
    ['chapter', '3', true],
    ['chapter', '1.2', true],
    ['chapter', 'IV', true],
    ['chapter', 'A', true],
    ['chapter', 'many', false],
    ['chapter', '1,', false],
    ['chapter', '1.', false],
    ['pages', '1', true],
    ['pages', '1-2', true],
    ['pages', '1--2', true],
    ['pages', '43+', true],
    ['pages', '7,41,73-97', true],
    ['pages', '7, 41, 73 -- 97', true],
    ['pages', '23:1--23:30', true],
    ['pages', 'e1234', true],
    ['pages', 'S12--S20', true],
    ['pages', '1–2', true],
    ['pages', 'xii--xv', true],
    ['pages', '123a', true],
    ['pages', '12B--14B', true],
    ['pages', '1.1--1.10', true],
    ['pages', 'many', false],
    ['pages', '1-2-3', false],
    ['pages', '1---2', false],
    ['pages', '1,', false],
    ['pages', ',1', false],
    ['pages', '1 2', false],
  ])('%s = {%s} valid: %s', (field, value, valid) => {
    const types = run(`@misc{k, ${field}={${value}}}`).map(([type]) => type);
    expect(types.includes('VALIDATION_ERROR')).toBe(!valid);
  });

  test.each([
    ['volume=vol', true],
    ['volume=vol # {,}', true],
    ['volume=1 # {,}', false],
    ['volume=12', true],
    ['year=20', false],
    ['month={10~} # jan', true],
    ['month=jan # {~10}', true],
    ['month=jan', true],
    ['month=sept', false],
    ['month={10~} # {jan}', false],
  ])('macros are not validated, except as a month: %s valid: %s', (field, valid) => {
    const types = run(`@string{vol="12"}\n@misc{k, ${field}}`).map(([type]) => type);
    expect(types.includes('VALIDATION_ERROR')).toBe(!valid);
  });
});

test('@conference has the same rules as @inproceedings', () => {
  const messages = (type: string, config = DEFAULT.entries) =>
    lint(generateAST(`@${type}{k, title={t}, note={n}}`), config).map((d) =>
      d.message.replace(type, '')
    );
  expect(messages('conference')).toEqual(messages('inproceedings'));
  expect(messages('conference', MINIMAL.entries)).toEqual(
    messages('inproceedings', MINIMAL.entries)
  );
});

test('a known entry type without a rule in the config is not checked', () => {
  const config = DEFAULT.entries.filter((e) => e.entry !== 'conference');
  expect(run('@conference{k, title={t}, year={20}}', config)).toEqual([]);
});

test.each(['g', 'y'])('a validator with the "%s" flag gives the same result every time', (flag) => {
  const config = DEFAULT.entries.map((entry) => ({
    ...entry,
    validators: { ...entry.validators, year: new RegExp('\\d{4}', flag) },
  }));
  for (let i = 0; i < 3; i++) expect(run(`@misc{k, ${MISC}}`, config)).toEqual([]);
});

test.each([Chapter, Pages, Volume, Year])(
  'the $name validator is fast on long invalid values',
  ({ validator }) => {
    const start = performance.now();
    for (const part of [
      '1',
      'a',
      'x',
      ' ',
      '1,',
      '1 , ',
      '1-2,',
      'x-x,',
      'a1:1 - ',
      '.1',
      'a/',
      '1234 ',
    ])
      expect(validator.test(`1${part.repeat(10_000)}!a`)).toBe(false);
    expect(performance.now() - start).toBeLessThan(1000);
  }
);

test('config is needed when there is a known entry, although it is typed as optional', () => {
  expect(() => lint(generateAST('@misc{k}'))).toThrow(TypeError);
});

test('countEntries counts an entry once, wherever its problems are', () => {
  const input = `@Misc{, Author={a}, foo={b}}\n@misc{k, ${MISC}}\n@misc{k, ${MISC}}\n@foo{x, title={t}}`;
  const problems = lint(generateAST(input), DEFAULT.entries);
  expect(problems.length).toBeGreaterThan(3);
  expect(countEntries(problems)).toBe(3);
  expect(countEntries([])).toBe(0);
});

describe('arXiv preprints', () => {
  const WORK = 'author={a}, title={t}, year=2020';
  // The infos are the fields that Normalize removes.
  const problems = (input: string) => run(input).filter((d) => d[1] !== 'info');
  const normalized = (input: string) => normalize(generateAST(input), DEFAULT);

  test.each([
    `@article{k, ${WORK}, journal={arXiv preprint arXiv:1706.03762}}`,
    `@article{k, ${WORK}, journal={{CoRR}}, volume={abs/1706.03762}}`,
    `@article{k, ${WORK}, eprint={1706.03762}, archiveprefix={arXiv}}`,
    `@article{k, ${WORK}, eprint={1706.03762}, eprinttype={arxiv}}`,
    `@article{k, ${WORK}, doi={10.48550/arXiv.1706.03762}}`,
    `@article{k, ${WORK}, journal={\\textit{CoRR}}}`,
    `@article{k, ${WORK}, journaltitle={arXiv}}`,
    `@article{k, ${WORK}, booktitle={ICSE}, archiveprefix={arXiv}}`,
    `@inproceedings{k, ${WORK}, booktitle={arXiv preprint arXiv:1706.03762}}`,
    `@inproceedings{k, ${WORK}, eprint={1706.03762}, archiveprefix={arXiv}}`,
  ])('%s has a single warning', (input) => {
    expect(problems(input)).toEqual([
      ['PREPRINT', 'warning', input.slice(0, input.indexOf('{')), 0],
    ]);
    expect(problems(normalized(input)).map((d) => d[0])).toEqual(['PREPRINT']);
  });

  test('the message names the fields and recommends to look for the published version', () => {
    const input = `@article{k, ${WORK}, journal={arXiv preprint arXiv:1706.03762}}`;
    expect(lint(generateAST(input), DEFAULT.entries).map((d) => d.message)).toEqual([
      'This arXiv preprint may be missing fields ("pages" or "articleno", "volume"). Check whether the work was published and, if so, cite the published version',
    ]);
  });

  test('fields that arXiv has are still required', () => {
    expect(run('@article{k, title={t}, year=2020, journal={CoRR}}').map((d) => d[0])).toEqual([
      'MISSING_FIELD',
      'PREPRINT',
    ]);
  });

  test.each([
    `@article{k, ${WORK}, journal={Computer}, pages=1, archiveprefix={arXiv}}`,
    `@inproceedings{k, ${WORK}, booktitle={ICSE}, doi={10.48550/arXiv.1706.03762}}`,
    `@inproceedings{k, ${WORK}, booktitle={ICSE}, journal={arXiv}}`,
    `@inproceedings{k, ${WORK}, archiveprefix={arXiv}, crossref={p}}\n@proceedings{p, title={ICSE}, year=2020}`,
  ])('%s is a published work, with an error', (input) => {
    expect(problems(input).map((d) => d[0])).toEqual(['MISSING_FIELD']);
    expect(problems(normalized(input)).map((d) => d[0])).toEqual(['MISSING_FIELD']);
  });

  test('a field that does not depend on the publication keeps its group required', () => {
    const input = `@inbook{k, ${WORK}, archiveprefix={arXiv}}`;
    expect(lint(generateAST(input), DEFAULT.entries).map((d) => d.message)).toEqual([
      'Entry missing required field(s) "chapter" or "pages"',
      expect.stringContaining('("publisher")'),
    ]);
  });

  test('complete entries have no warning', () => {
    expect(run(`@misc{k, ${WORK}, eprint={1706.03762}, archiveprefix={arXiv}}`)).toEqual([]);
  });
});
