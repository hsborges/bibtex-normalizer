import { describe, expect, test } from 'vitest';

import { DEFAULT } from '../../providers/ConfigProfiles';
import type { BibtexNormalizerConfig } from '../../providers/ConfigProvider';
import normalize from './normalizer';
import { generateAST } from './parser';

const run = (input: string, options: Partial<BibtexNormalizerConfig['normalizer']> = {}) =>
  normalize(generateAST(input), {
    ...DEFAULT,
    normalizer: { ...DEFAULT.normalizer, ...options },
  });

/** Normalized value of a single field */
const value = (field: string, options?: Partial<BibtexNormalizerConfig['normalizer']>) =>
  run(`@misc{k, ${field}}`, options).match(/ = (.*)\n}$/s)[1];

const ARTICLE = `@Article{Smith2020,
  Title = "Mining github   repositories",
  doi = {10.1/x},
  year = {2020},
  author = "Smith, John and Jane  Doe",
  pages = {1--10},
  journal = {J. Softw.},
  month = "jan",
  number = {3},
  volume = 12
}`;

const NORMALIZED_ARTICLE = `@article {Smith2020,
  author       = { John Smith and Jane Doe },
  title        = { Mining {GitHub} repositories },
  journal      = { J. Softw. },
  year         = 2020,
  volume       = 12,
  number       = 3,
  pages        = { 1--10 },
  month        = jan,
  doi          = { 10.1/x }
}`;

describe('full output', () => {
  test('article with the DEFAULT config', () => {
    expect(run(ARTICLE)).toBe(NORMALIZED_ARTICLE);
  });

  test('without config only layout, order, case and literal fields change', () => {
    expect(normalize(generateAST('@Misc{k, Year="2020", TITLE="a  b", author={X, Y}}'))).toBe(
      '@misc {k,\n  author       = { X, Y },\n  title        = "a  b",\n  year         = 2020\n}'
    );
  });

  test('other blocks and text are joined by line breaks', () => {
    expect(run(' hi \n@String{a = "x"}@preamble{"p"}@comment{ c }@misc{k}')).toBe(
      'hi\n@string { a = "x" }\n@preamble { "p" }\n@comment { c }\n@misc {k,\n  \n}'
    );
  });

  test('empty input', () => {
    expect(run('')).toBe('');
  });
});

describe('options', () => {
  test.each([
    ['useBraces on', 'note="n"', { useBraces: true }, '{ n }'],
    ['useBraces off, quoted', 'note="n"', { useBraces: false }, '"n"'],
    ['useBraces off, braced', 'note={n}', { useBraces: false }, '{ n }'],
    ['useBraces off, literal', 'note=n', { useBraces: false }, 'n'],
    ['useBraces on, macro', 'journal=acm', { useBraces: true }, 'acm'],
    ['useBraces on, macro in author', 'author=doe', { useBraces: true }, 'doe'],
    ['useBraces on, macro in title', 'title=github', { useBraces: true }, 'github'],
    ['useBraces on, number', 'note=12', { useBraces: true }, '{ 12 }'],
    ['useBraces on, value without delimiters', 'pages=1--10', { useBraces: true }, '{ 1--10 }'],
    ['useBraces off, number', 'note=12', { useBraces: false }, '12'],
    [
      'autoFormatFields on',
      'author={B, A and C  D}',
      { autoFormatFields: true },
      '{ A B and C D }',
    ],
    ['autoFormatFields off', 'author={B, A}', { autoFormatFields: false }, '{ B, A }'],
    ['preserveNames on', 'title={On GITHUB}', {}, '{ On {GitHub} }'],
    ['preserveNames on, already braced', 'title={On {GitHub}}', {}, '{ On {GitHub} }'],
    ['preserveNames on, other field', 'note={On GITHUB}', {}, '{ On GITHUB }'],
    [
      'preserveNames off',
      'title={On GITHUB}',
      { preserveNames: { enabled: false, names: ['GitHub'] } },
      '{ On GITHUB }',
    ],
  ])('%s', (_, field, options, expected) => {
    expect(value(field, options)).toBe(expected);
  });

  test('clearEntries keeps only the required fields, "a or b" ones included', () => {
    const input = '@inproceedings{k, note={n}, number=1, doi={d}, title={t}}';
    expect(run(input, { clearEntries: true })).toBe(
      '@inproceedings {k,\n  title        = { t },\n  number       = 1\n}'
    );
    expect(run(input, { clearEntries: false })).toContain('  note         = { n },\n');
  });

  test('clearEntries drops every field of an unknown entry', () => {
    // Bug: data loss, e.g. for biblatex types such as @online.
    expect(run('@online{k, title={t}}', { clearEntries: true })).toBe('@online {k,\n  \n}');
  });
});

test.each(['month', 'year', 'volume', 'number'])('%s loses the delimiters of a number', (name) => {
  expect(value(`${name}={ 1 }`)).toBe('1');
  expect(value(`${name}="1"`, { useBraces: false })).toBe('1');
  expect(value(`${name}={}`)).toBe('{  }');
  expect(value(`${name}={1 a}`)).toBe('{ 1 a }');
  expect(value(`${name}="1-2"`, { useBraces: false })).toBe('"1-2"');
});

test.each([
  ['month={Jan}', 'Jan'],
  ['month={January}', '{ January }'],
  ['month=foo', 'foo'],
  ['year={in press}', '{ in press }'],
  ['year={jan}', '{ jan }'],
  ['volume={abs/1706.03762}', '{ abs/1706.03762 }'],
  ['number=3-4', '{ 3-4 }'],
])('%s becomes %s', (field, expected) => {
  expect(value(field)).toBe(expected);
});

test('unknown entries keep the field order', () => {
  expect(run('@online{k, year=2020, author={a}}')).toBe(
    '@online {k,\n  year         = 2020,\n  author       = { a }\n}'
  );
});

test.each([ARTICLE, 'hi\n\n@string{a = "x"}\n@misc{k, month={}, note=n}', '@online{k, b={1}}'])(
  'is idempotent (%#)',
  (input) => {
    const once = run(input);
    expect(run(once)).toBe(once);
  }
);

describe('concatenation', () => {
  test.each([
    ['parts are joined without padding', 'note="a" # { b}', {}, '{a} # { b}'],
    ['quotes are kept with useBraces off', 'note="a "#{b}', { useBraces: false }, '"a " # {b}'],
    ['literals stay bare', 'month="1~" # jan # 2', {}, '{1~} # jan # 2'],
    ['names are not formatted', 'author="B, A and " # knuth', {}, '{B, A and } # knuth'],
    ['titles are not formatted', 'title="on github  " # x', {}, '{on github  } # x'],
  ])('%s', (_, field, options, expected) => {
    expect(value(field, options)).toBe(expected);
    expect(value(`note=${expected}`, options)).toBe(expected);
  });
});

describe('current behaviour that looks wrong', () => {
  test.each([
    // Bug: a "Last, Jr., First" name changes again on the second run.
    ['name with suffix', 'author={Smith, Jr., John}', '{ John Smith, Jr. }'],
    // Bug: splits inside a braced name, leaving unbalanced braces.
    ['braced author with comma', 'author={{Company, Inc.}}', '{ Inc.} {Company }'],
    // Bug: "." does not match line breaks, so last and first name are not swapped.
    ['author split over lines', 'author={Smith,\n John}', '{ Smith John }'],
    // Bug: any braces around the name count as if they protected it.
    ['name between braced words', 'title={{A} GitHub {B}}', '{ {A} GitHub {B} }'],
  ])('%s', (_, field, expected) => {
    expect(value(field)).toBe(expected);
  });

  test('missing key is printed as "undefined"', () => {
    expect(run('@misc{note={n}}')).toBe('@misc {undefined,\n  note         = { n }\n}');
  });

  test.each([
    ['multi-line comment', '@comment{a\nb}', TypeError],
    ['parenthesised string', '@string(a = "x")', TypeError],
    ['command without body', '@misc', TypeError],
  ])('%s throws', (_, input, error) => {
    expect(() => run(input)).toThrow(error);
  });

  test('preserved names are used as unescaped regular expressions', () => {
    expect(() => value('title={x}', { preserveNames: { enabled: true, names: ['C++'] } })).toThrow(
      SyntaxError
    );
  });
});
