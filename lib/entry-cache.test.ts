import { beforeEach, describe, expect, test, vi } from 'vitest';

import { type BlockNode, type EntryNode, generateAST } from './bibtex/parser';
import { findEntry, restoreFields, updateEntry } from './entry-cache';

const parse = (input: string) => (generateAST(input).children[0] as BlockNode).block as EntryNode;

const values = (entry: EntryNode) =>
  entry.fields.map((f) => [f.name, ...f.value.concat.map((c) => [c.type, c.value])]);

let storage: Map<string, string>;

beforeEach(() => {
  storage = new Map();
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
});

describe('restoreFields', () => {
  test.each([
    ['{Ana {García} and Bo Li}', [['braced', 'Ana {García} and Bo Li']]],
    ['"a {"} b"', [['quoted', 'a {"} b']]],
    ['2020', [['literal', '2020']]],
    ['{to appear}', [['braced', 'to appear']]],
    ['acm', [['literal', 'acm']]],
    [
      '"1~" # jan # {x}',
      [
        ['quoted', '1~'],
        ['literal', 'jan'],
        ['braced', 'x'],
      ],
    ],
  ])('restores %s as it was written', (source, expected) => {
    updateEntry(parse(`@misc{k, title={T}, year=${source}}`));
    const entry = parse('@misc{k, title={T}}');
    restoreFields(entry, ['year'], findEntry(entry));

    expect(values(entry)[1]).toEqual(['year', ...expected]);
    expect(entry.fields[1].parent).toBe(entry);
    expect(entry.fields[1].value.parent).toBe(entry.fields[1]);
  });

  test('replaces an empty field', () => {
    const entry = parse('@misc{k, Title={ }, year=1}');
    restoreFields(entry, ['title'], { title: '{T}' });
    expect(values(entry)).toEqual([
      ['year', ['literal', '1']],
      ['title', ['braced', 'T']],
    ]);
  });

  test('leaves filled, optional and unknown fields alone', () => {
    const entry = parse('@misc{k, editor={E}, note={}}');
    const before = values(entry);
    restoreFields(entry, [['author', 'editor'], 'year'], { author: '{A}', note: '{N}' });
    expect(values(entry)).toEqual(before);
  });
});

describe('cache', () => {
  const cachedFor = (input: string) => findEntry(parse(input));

  test('an empty value does not replace a cached one', () => {
    updateEntry(parse('@misc{k, title={T}, year=1}'));
    updateEntry(parse('@misc{k, title={T}, year={}}'));
    expect(cachedFor('@misc{k, title={T}}')).toEqual({ title: '{T}', year: '1' });
  });

  test('entries sharing a key are told apart by title', () => {
    updateEntry(parse('@misc{k, title={First paper}, year=1}'));
    updateEntry(parse('@misc{k, title={Another work}, year=2}'));
    expect(cachedFor('@misc{k, title="First {Paper}"}')?.year).toBe('1');
    expect(cachedFor('@misc{k, title={Another work}}')?.year).toBe('2');
    expect(cachedFor('@misc{k, title={论文}}')).toBeUndefined();
  });

  test('an entry without title matches unless a field contradicts the cache', () => {
    updateEntry(parse('@misc{k, title={T}, author={Borges, Hudson}, year=2019}'));
    expect(cachedFor('@misc{k, title={}, author={Hudson Borges}}')?.title).toBe('{T}');
    expect(cachedFor('@misc{k, author={Ana Li}, year=2019}')).toBeUndefined();
  });

  test('entries without key are ignored', () => {
    updateEntry(parse('@misc{title={T}}'));
    expect(storage.size).toBe(0);
    expect(cachedFor('@misc{title={T}}')).toBeUndefined();
  });

  test.each(['{oops', 'null', '5', '[null]'])('unreadable cached value %s is ignored', (value) => {
    storage.set('BN_ENTRY:k', value);
    expect(cachedFor('@misc{k, title={T}}')).toBeUndefined();
    updateEntry(parse('@misc{k, title={T}}'));
    expect(storage.get('BN_ENTRY:k')).toBe('[{"title":"{T}"}]');
  });

  test('blocked or full storage does not throw', () => {
    const fail = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    vi.stubGlobal('window', { sessionStorage: { getItem: fail, setItem: fail } });
    expect(() => updateEntry(parse('@misc{k, title={T}}'))).not.toThrow();
    expect(cachedFor('@misc{k, title={T}}')).toBeUndefined();
  });
});
