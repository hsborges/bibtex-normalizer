import { describe, expect, test } from 'vitest';

import { BibTeXSyntaxError, type BlockNode, type EntryNode, generateAST } from './parser';

const blocks = (input: string) =>
  generateAST(input).children.filter((c): c is BlockNode => c.type === 'block');

const entry = (input: string) => blocks(input)[0].block as EntryNode;

const concat = (value: string) =>
  entry(`@misc{k, a = ${value}}`).fields[0].value.concat.map((c) => [c.type, c.value]);

describe('values', () => {
  test.each([
    ['braced', '{x {Y} z}', [['braced', 'x {Y} z']]],
    ['quoted', '"x y"', [['quoted', 'x y']]],
    ['quoted with a braced quote', '"x {"} y"', [['quoted', 'x {"} y']]],
    ['literal', '12', [['literal', '12']]],
    ['empty', '{}', [['braced', '']]],
    [
      'concatenated',
      'jan # "y"#{z}',
      [
        ['literal', 'jan'],
        ['quoted', 'y'],
        ['braced', 'z'],
      ],
    ],
  ])('%s', (_, value, expected) => {
    expect(concat(value)).toEqual(expected);
  });

  test('ConcatNode.toString joins the parts and trims the ends', () => {
    expect(entry('@misc{k, a = { x } # "y "}').fields[0].value.toString()).toBe('x y');
  });
});

describe('blocks', () => {
  test.each([
    ['string', '@string{a = "x"}'],
    ['comment', '@comment{a {b}\nc}'],
    ['preamble', '@preamble{"p"}'],
    ['string', '@string(a = "x")'],
  ])('@%s keeps its raw text: %j', (type, input) => {
    expect(blocks(input)[0].block).toMatchObject({ type, raw: input });
  });

  test.each([
    '@string{x = "a :) b"}',
    '@string{x = "a :( b"}',
    '@comment{1) a {b)} (}',
    '@string(x = {a :) b})',
    '@preamble("a (b) c")',
    '@string(x = "a :) b")',
    '@string(x = "a :( b")',
    '@preamble("{"} :)" # {"})',
    '@comment(5" wide)',
    '@comment(a } b)',
  ])('%s ends at its own delimiter', (input) => {
    const [first, second] = blocks(`${input}\n@misc{k}`);
    expect(first.block).toMatchObject({ raw: input });
    expect(second.block).toMatchObject({ key: 'k' });
  });

  test('raw text gets a lower-cased command while the block keeps the original case', () => {
    const [block] = blocks('@String {a = "x"}');
    expect(block.command).toBe('String');
    expect(block.block).toMatchObject({ raw: '@string{a = "x"}' });
  });

  test('multiple entries and the surrounding text', () => {
    const { children } = generateAST('pre\n@misc{a}\n\n@book(b)\npost me@b.c');
    expect(
      children.map((c) =>
        c.type === 'text' ? c.text : [c.init, c.command, (c.block as EntryNode).key]
      )
    ).toEqual(['pre\n', [4, 'misc', 'a'], '\n\n', [14, 'book', 'b'], '\npost me@b.c']);
  });

  test.each(['@(#) x', '@foo=1', 'plain text'])('%j is only text', (input) => {
    expect(generateAST(input).children).toMatchObject([{ type: 'text', text: input }]);
  });

  test('empty input has no children', () => {
    expect(generateAST('').children).toEqual([]);
  });
});

describe('entries', () => {
  test('positions of blocks, entries and fields', () => {
    const input = 'x\n@article{key,\n  author = {a}, year=2020,\n}';
    const [block] = blocks(input);
    const node = block.block as EntryNode;
    expect([block.init, node.init, node.key]).toEqual([2, input.indexOf('key'), 'key']);
    expect(node.fields.map((f) => [f.name, f.init])).toEqual([
      ['author', input.indexOf('author')],
      ['year', input.indexOf('year')],
    ]);
  });

  test.each(['@misc{note = {a}}', '@misc{\n  note={a}}', '@misc {\r\n\tnote\n = {a}}'])(
    'missing key: the first field starts at its name in %j',
    (input) => {
      const node = entry(input);
      expect(node.key).toBeUndefined();
      expect(node.fields).toMatchObject([{ name: 'note', init: input.indexOf('note') }]);
    }
  );

  test('whitespace inside a key is dropped', () => {
    expect(entry('@misc{ a b }')).toMatchObject({ key: 'ab', init: 7 });
  });

  test.each([
    ['@article{10.1002/(SICI)1097-0258, title={T}}', '10.1002/(SICI)1097-0258'],
    ['@misc{a[1]b, title={T}}', 'a[1]b'],
    ['@misc{a#b, title={T}}', 'a#b'],
    ['@misc{\n  (a)\n, title={T}}', '(a)'],
    ['@misc(a[1]#b, title={T})', 'a[1]#b'],
    ['@misc{a(b)@c, title={T}}', 'a(b)@c'],
  ])('parentheses, brackets and "#" are part of the key in %j', (input, key) => {
    const [first, second] = blocks(`${input}\n@misc{j}`);
    expect(first.block).toMatchObject({ key, fields: [{ name: 'title' }] });
    expect(second.block).toMatchObject({ key: 'j' });
  });

  test.each(['@misc{a(b)}', '@misc{a(b)\n}'])(
    'a key with parentheses ends at "}" in %j',
    (input) => {
      expect(generateAST(input).children).toHaveLength(1);
      expect(entry(input).key).toBe('a(b)');
    }
  );

  test('a field without value is kept with an empty concat', () => {
    const [field] = entry('@misc{k, a}').fields;
    expect([field.name, field.value.concat]).toEqual(['a', []]);
  });

  test('unterminated input is accepted', () => {
    expect(entry('@misc{k, a = {x').fields[0].value.toString()).toBe('x');
  });

  test('")" ends a trailing literal and the entry', () => {
    const { children } = generateAST('@misc(k, year = 2020)\n@misc{j, title={T}}');
    expect(children.map((c) => c.type)).toEqual(['block', 'text', 'block']);
    expect(entry('@misc(k, year = 2020)').fields[0].value.toString()).toBe('2020');
  });
});

describe('BibTeXSyntaxError', () => {
  test.each([
    ['@misc{={x}}', 'entry', '=', 1, 7],
    ['@misc{{', 'entry', '{', 1, 7],
    ['@misc{k note={x}}', 'entry', '=', 1, 13],
    ['@misc{\n k\n note = {x}}', 'entry', '=', 3, 7],
    ['@misc{a{b, c={x}}', 'entry', '{', 1, 8],
    ['@misc(a(b), c={x})', 'entry', '(', 1, 8],
    ['@misc{a(b) c={x}}', 'entry', '=', 1, 13],
    ['@misc{a[1]={x}}', 'entry', '=', 1, 11],
    ['@misc{k (x), a={x}}', 'entry', '(', 1, 9],
    ['@misc{k\n@misc(j, a={x})', 'entry', '(', 2, 6],
    ['@misc{k@misc(j, a={x})', 'entry', '(', 1, 13],
    ['@misc{k)@misc(j, a={x})', 'entry', '(', 1, 14],
    ['@misc{k, a[=1}', 'field', '[', 1, 11],
    ['@misc{k, a=}', 'concat', '}', 1, 12],
    ['@misc{k, a={x} y}', 'concat', 'y', 1, 16],
    ['@misc{k,\n a="x}"}', 'quoted', '}', 2, 6],
    ['@misc{k,\n\n[', 'field', '[', 3, 1],
  ])('%j', (input, type, char, line, column) => {
    let error: BibTeXSyntaxError;
    try {
      generateAST(input);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(BibTeXSyntaxError);
    expect(error).toMatchObject({ name: 'Syntax Error', char, line, column, node: { type } });
  });

  test('message shows the surrounding input', () => {
    expect(() => generateAST('@misc{k, a=}')).toThrow(
      'Line 1:12: Syntax Error in concat\n@misc{k, a=>>}<<'
    );
  });
});
