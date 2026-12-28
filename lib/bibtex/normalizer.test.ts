import { describe, expect, test } from 'vitest';

import { DEFAULT, MINIMAL } from '../../providers/ConfigProfiles';
import type { BibtexNormalizerConfig } from '../../providers/ConfigProvider';
import normalize from './normalizer';
import { generateAST } from './parser';

// Without the cleanup, so that the tests can use any field.
const run = (input: string, options: Partial<BibtexNormalizerConfig['normalizer']> = {}) =>
  normalize(generateAST(input), {
    ...DEFAULT,
    normalizer: { ...DEFAULT.normalizer, clearEntries: false, ...options },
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
  author       = { Smith, John and Doe, Jane },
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
  test('article with every field', () => {
    expect(run(ARTICLE)).toBe(NORMALIZED_ARTICLE);
  });

  test('the DEFAULT config removes unnecessary fields', () => {
    const input = ARTICLE.replace('Title', 'abstract={a}, keywords={k}, file={f}, Title');
    expect(normalize(generateAST(input), DEFAULT)).toBe(
      NORMALIZED_ARTICLE.replace('  month        = jan,\n', '')
    );
  });

  test('without config only layout, order, case and literal fields change', () => {
    expect(normalize(generateAST('@Misc{k, Year="2020", TITLE="a  b", author={X, Y}}'))).toBe(
      '@misc {k,\n  author       = { X, Y },\n  title        = "a  b",\n  year         = 2020\n}'
    );
  });

  test('text is followed by a line break and blocks by a blank line', () => {
    const output =
      'hi\n@string { a = "x" }\n\n@preamble { "p" }\n\n@comment { c }\n\n@misc {k,\n  \n}';
    expect(run(' hi \n@String{a = "x"}@preamble{"p"}\n@comment{ c }@misc{k}')).toBe(output);
    expect(run(output)).toBe(output);
  });

  test('text that starts with "@" is separated like a block', () => {
    const output = '@misc {k,\n  \n}\n\n@foo=1';
    expect(run('@misc{k}@foo=1')).toBe(output);
    expect(run(output)).toBe(output);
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
    ['useBraces off, value without delimiters', 'pages=1-10', { useBraces: false }, '{ 1--10 }'],
    ['useBraces off, quote in a value', 'note=5"', { useBraces: false }, '{ 5" }'],
    ['useBraces off, not a macro name', "note=o'neil", { useBraces: false }, "{ o'neil }"],
    ['useBraces off, quoted pages', 'pages="1-10"', { useBraces: false }, '"1--10"'],
    [
      'autoFormatFields on',
      'author={B, A and C  D}',
      { autoFormatFields: true },
      '{ B, A and D, C }',
    ],
    ['autoFormatFields off', 'author={B, A}', { autoFormatFields: false }, '{ B, A }'],
    ['autoFormatFields on, editor', 'editor={A B and C D}', {}, '{ B, A and D, C }'],
    ['autoFormatFields off, editor', 'editor={A B}', { autoFormatFields: false }, '{ A B }'],
    [
      'autoFormatFields off, booktitle',
      'booktitle={Proceedings of the X}',
      { autoFormatFields: false },
      '{ Proceedings of the X }',
    ],
    ['autoFormatFields off, pages', 'pages={1-2}', { autoFormatFields: false }, '{ 1--2 }'],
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

  test('clearEntries keeps only the required fields and the useful ones', () => {
    const input = '@inproceedings{k, note={n}, number=1, doi={d}, url={u}, title={t}}';
    expect(run(input, { clearEntries: true })).toBe(
      '@inproceedings {k,\n  title        = { t },\n  number       = 1,\n  doi          = { d }\n}'
    );
    expect(run(input, { clearEntries: false })).toContain('  note         = { n },\n');
  });

  test('clearEntries keeps every field of an "a or b" group', () => {
    const output =
      '@misc {k,\n  howpublished = { h },\n  eprint       = { e },\n  doi          = { d },\n  url          = { u }\n}';
    const input = '@misc{k, url={u}, doi={d}, eprint={e}, howpublished={h}}';
    expect(run(input, { clearEntries: true })).toBe(output);
    expect(run(output, { clearEntries: true })).toBe(output);
    expect(run('@manual{k, organization={o}}', { clearEntries: true })).toContain('organization');
  });

  test.each([
    ['url={https://doi.org/10.1000/xyz}', '10.1000/xyz'],
    ['url={http://dx.doi.org/10.1000/a\\_b?ref=c}, doi={}', '10.1000/a_b'],
    [
      'url={\\url{https://doi.org/10.1016/S0140-6736%2820%2930183-5}}',
      '10.1016/S0140-6736(20)30183-5',
    ],
    ['url={\\href{https://doi.org/10.1000/xyz}{DOI}}', '10.1000/xyz'],
    ['url={https://doi.org/10.1000/a{\\_}b}', '10.1000/a_b'],
    ['url={https://doi.org/10.1000/xyz}, doi={10.1000/abc}', '10.1000/abc'],
  ])('clearEntries keeps the DOI of %s', (fields, doi) => {
    const output = `@article {k,\n  title        = { t },\n  doi          = { ${doi} }\n}`;
    expect(run(`@article{k, ${fields}, title={t}}`, { clearEntries: true })).toBe(output);
    expect(run(output, { clearEntries: true })).toBe(output);
  });

  test('the DOI of the address does not replace one after an empty doi', () => {
    const input = '@article{k, doi={}, doi={10.1000/abc}, url={https://doi.org/10.1000/xyz}}';
    const output = run(input, { clearEntries: true });
    expect(output).toContain('{ 10.1000/abc }');
    expect(output).not.toContain('xyz');
  });

  test('the DOI of the address goes to its place among the fields', () => {
    const input = '@misc{k, crossref={c}, url={https://doi.org/10.1000/xyz}}';
    const config = {
      ...MINIMAL,
      normalizer: { ...MINIMAL.normalizer, clearEntries: true },
    };
    const output = normalize(generateAST(input), config);
    expect(output).toBe('@misc {k,\n  doi          = { 10.1000/xyz },\n  crossref     = { c }\n}');
    expect(normalize(generateAST(output), config)).toBe(output);
  });

  test('the DOI stays in an address that is not removed', () => {
    const output = '@misc {k,\n  url          = { https://doi.org/10.1000/xyz }\n}';
    expect(run(output, { clearEntries: true })).toBe(output);
    expect(run(output.replace('misc', 'article'))).toBe(output.replace('misc', 'article'));
  });

  test('clearEntries keeps crossref', () => {
    expect(run('@misc{k, crossref={c}, note={n}}', { clearEntries: true })).toBe(
      '@misc {k,\n  crossref     = { c }\n}'
    );
  });

  test('clearEntries keeps the archive of an eprint', () => {
    const input = '@article{k, eprint={1706.03762}, archivePrefix={arXiv}, primaryClass={cs.CL}}';
    expect(run(input, { clearEntries: true })).toBe(
      '@article {k,\n  eprint       = { 1706.03762 },\n  archiveprefix = { arXiv },\n  primaryclass = { cs.CL }\n}'
    );
  });

  test.each([
    [
      '@techreport{r, author={Doe, Jane}, title={T}, institution={IETF}, year=2020, type={RFC}, number=12}',
      '@techreport {r,\n  author       = { Doe, Jane },\n  title        = { T },\n  institution  = { IETF },\n  year         = 2020,\n  type         = { RFC },\n  number       = 12\n}',
    ],
    [
      '@article{acm, title={T}, year=2020, articleno={23}, numpages={15}, volume=4}',
      '@article {acm,\n  title        = { T },\n  year         = 2020,\n  volume       = 4,\n  articleno    = { 23 }\n}',
    ],
    [
      '@article{dblp, journal={CoRR}, eprinttype={arXiv}, eprint={1706.03762}, eprintclass={cs.CL}, timestamp={t}}',
      '@article {dblp,\n  journal      = { CoRR },\n  eprinttype   = { arXiv },\n  eprint       = { 1706.03762 },\n  eprintclass  = { cs.CL }\n}',
    ],
    [
      '@article{biblatex, title={T}, journaltitle={Nature}, date={2020-05-01}, volume=1, file={f}}',
      '@article {biblatex,\n  title        = { T },\n  volume       = 1,\n  journaltitle = { Nature },\n  date         = { 2020-05-01 }\n}',
    ],
  ])('clearEntries keeps what identifies the work in %s', (input, output) => {
    expect(run(input, { clearEntries: true })).toBe(output);
    expect(run(output, { clearEntries: true })).toBe(output);
  });

  test.each(['book', 'proceedings'])('clearEntries keeps the booktitle of a @%s', (type) => {
    expect(run(`@${type}{k, booktitle={b}, note={n}}`, { clearEntries: true })).toBe(
      `@${type} {k,\n  booktitle    = { b }\n}`
    );
  });

  test('clearEntries keeps every field of an unknown entry', () => {
    expect(run('@online{k, title={t}}', { clearEntries: true })).toBe(
      '@online {k,\n  title        = { t }\n}'
    );
  });

  test('clearEntries keeps every field of an entry with normalize off', () => {
    const output = normalize(generateAST('@misc{k, note={n}}'), {
      normalizer: { ...DEFAULT.normalizer, clearEntries: true },
      entries: DEFAULT.entries.map((e) => ({ ...e, normalize: e.entry !== 'misc' })),
    });
    expect(output).toBe('@misc {k,\n  note         = { n }\n}');
  });
});

test.each(['year', 'volume', 'number'])('%s loses the delimiters of a number', (name) => {
  expect(value(`${name}={ 1 }`)).toBe('1');
  expect(value(`${name}="1"`, { useBraces: false })).toBe('1');
  expect(value(`${name}={}`)).toBe('{  }');
  expect(value(`${name}={1 a}`)).toBe('{ 1 a }');
  expect(value(`${name}="1-2"`, { useBraces: false })).toBe('"1-2"');
});

test.each([
  ['month={Jan}', 'jan'],
  ['month={January}', 'jan'],
  ['month="Sept."', 'sep'],
  ['month={may}', 'may'],
  ['month=DEC', 'dec'],
  ['month=1', 'jan'],
  ['month=0001', 'jan'],
  ['month={ 09 }', 'sep'],
  ['month={12}', 'dec'],
  ['month={13}', '13'],
  ['month={}', '{  }'],
  ['month={Janeiro}', '{ Janeiro }'],
  ['month={1 May}', '{ 1 May }'],
  ['month={Jan/Feb}', '{ Jan/Feb }'],
  ['month=foo', 'foo'],
  ['month=sept', 'sept'],
  ['month=January', 'January'],
  ['pages={1-10}', '{ 1--10 }'],
  ['pages={1 – 10}', '{ 1--10 }'],
  ['pages={1—10}', '{ 1--10 }'],
  ['pages={1--10}', '{ 1--10 }'],
  ['pages={7, 41+, 73 - 97}', '{ 7, 41+, 73--97 }'],
  ['pages={e12-e15}', '{ e12--e15 }'],
  ['pages={12B–14B}', '{ 12B--14B }'],
  ['pages={23:1–23:25}', '{ 23:1--23:25 }'],
  ['pages={A-1}', '{ A-1 }'],
  ['pages={1-2-3}', '{ 1-2-3 }'],
  ['pages={1-10 and A-1}', '{ 1-10 and A-1 }'],
  ['pages=first', 'first'],
  ['note={1-10}', '{ 1-10 }'],
  ['doi={https://doi.org/10.1000/xyz}', '{ 10.1000/xyz }'],
  ['doi={http://dx.doi.org/10.1000/xyz}', '{ 10.1000/xyz }'],
  ['doi={DOI: 10.1000/xyz}', '{ 10.1000/xyz }'],
  ['doi={doi:https://doi.org/10.1000/xyz}', '{ 10.1000/xyz }'],
  ['doi={10.1000/doi:10.1000/xyz}', '{ 10.1000/doi:10.1000/xyz }'],
  ['doi={https://doi.org/abc}', '{ https://doi.org/abc }'],
  ['doi={https://example.org/10.1000/xyz}', '{ https://example.org/10.1000/xyz }'],
  ['url={https://doi.org/10.1000/xyz}', '{ https://doi.org/10.1000/xyz }'],
  ['booktitle={Proceedings of the 40th ICSE}', '{ 40th ICSE }'],
  ['booktitle={proceedings  of\nthe {ACM} Symposium}', '{ {ACM} Symposium }'],
  ['booktitle={{Proceedings of the 40th ICSE}}', '{ {40th ICSE} }'],
  ['booktitle={Proceedings of the Proceedings of the X}', '{ X }'],
  ['booktitle={Proceedings of the {Proceedings of the X}}', '{ {X} }'],
  ['booktitle={Proceedings of the}', '{ Proceedings of the }'],
  ['booktitle={Companion Proceedings of the X}', '{ Companion Proceedings of the X }'],
  ['title={Proceedings of the X}', '{ Proceedings of the X }'],
  ['journal={Proceedings of the IEEE}', '{ Proceedings of the IEEE }'],
  ['year={in press}', '{ in press }'],
  ['year={jan}', '{ jan }'],
  ['volume={abs/1706.03762}', '{ abs/1706.03762 }'],
  ['number=3-4', '{ 3-4 }'],
])('%s becomes %s', (field, expected) => {
  expect(value(field)).toBe(expected);
  expect(value(`${field.split('=')[0]}=${expected}`)).toBe(expected);
});

test('a missing key is left empty', () => {
  const output = run('@article{note={n}}');
  expect(output).toBe('@article {,\n  note         = { n }\n}');
  expect(run(output)).toBe(output);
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

test.each([
  ['@article{10.1002/(SICI)1097-0258, title={T}}', '10.1002/(SICI)1097-0258'],
  ['@misc{a[1]b, title={T}}', 'a[1]b'],
  ['@misc(a#b, title={T})', 'a#b'],
])('the key of %j is unchanged and parses back', (input, key) => {
  const once = run(input);
  expect(once).toContain(`{${key},\n`);
  expect(run(once)).toBe(once);
});

describe('concatenation', () => {
  test.each([
    ['parts are joined without padding', 'note="a" # { b}', {}, '{a} # { b}'],
    ['quotes are kept with useBraces off', 'note="a "#{b}', { useBraces: false }, '"a " # {b}'],
    ['pages are not formatted', 'pages="1-" # last', {}, '{1-} # last'],
    ['DOIs are not formatted', 'doi="doi:10.1000/" # x', {}, '{doi:10.1000/} # x'],
    ['literals stay bare', 'month="1~" # jan # 2', {}, '{1~} # jan # 2'],
    ['names are not formatted', 'author="B, A and " # knuth', {}, '{B, A and } # knuth'],
    ['titles are not formatted', 'title="on github  " # x', {}, '{on github  } # x'],
  ])('%s', (_, field, options, expected) => {
    expect(value(field, options)).toBe(expected);
    expect(value(`note=${expected}`, options)).toBe(expected);
  });
});

test.each([
  ['multi-line string', '@STRING{\n a =\n  "x"\n}', '@string { a =\n  "x" }'],
  ['multi-line comment', '@comment{a\n  b}', '@comment { a\n  b }'],
  ['multi-line preamble', '@preamble{"a"\n # "b"}', '@preamble { "a"\n # "b" }'],
  ['empty comment', '@comment{}', '@comment {  }'],
  ['parenthesised string', '@string(a = "x")', '@string ( a = "x" )'],
  ['parenthesised comment with a brace', '@comment(a } b)', '@comment ( a } b )'],
  ['unterminated comment', '@comment{a {b', '@comment { a {b} }'],
  ['unterminated parenthesised string', '@string(a = {x', '@string ( a = {x} )'],
  ['unterminated quotes', '@string(a = "x :) {y', '@string ( a = "x :) {y}" )'],
  ['command without body', 'hi @Misc ', 'hi\n@Misc'],
])('%s', (_, input, expected) => {
  expect(run(input)).toBe(expected);
  expect(run(expected)).toBe(expected);
});

test.each([
  ['field without value', '@misc{k, note}', '{  }'],
  ['unterminated field', '@misc{k, note\n', '{  }'],
  ['unterminated value', '@misc{k, note={a {b', '{ a {b} }'],
  ['unterminated concatenation', '@misc{k, note="a" # "b {c', '{a} # {b {c}}'],
])('%s is completed', (_, input, expected) => {
  const output = `@misc {k,\n  note         = ${expected}\n}`;
  expect(run(input)).toBe(output);
  expect(run(output)).toBe(output);
});

test('a long run of spaces in the pages does not take long', () => {
  const pages = `1${' '.repeat(100_000)}, 2`;
  const start = performance.now();
  expect(value(`pages={${pages}}`)).toBe(`{ ${pages} }`);
  expect(performance.now() - start).toBeLessThan(1000);
});

test('a number used as title is protected on the first run', () => {
  const options = { preserveNames: { enabled: true, names: ['1984'] } };
  expect(value('title = 1984', options)).toBe('{ {1984} }');
  expect(value('title = { {1984} }', options)).toBe('{ {1984} }');
});
