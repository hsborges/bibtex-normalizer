import { afterEach, describe, expect, test, vi } from 'vitest';

import { DEFAULT } from '../providers/ConfigProfiles';
import { createFieldResolver } from './bibtex/crossref';
import normalize from './bibtex/normalizer';
import { type BlockNode, type EntryNode, generateAST } from './bibtex/parser';
import { fetchWorks, findFields, listEntries, lookupUrl, type Work } from './web-lookup';

const parse = (input: string) => (generateAST(input).children[0] as BlockNode).block as EntryNode;

const article: Work = {
  type: 'journal-article',
  title: ['How Do Developers Promote Open Source Projects?'],
  author: [
    { given: 'Hudson', family: 'Silva Borges' },
    { given: 'Marco Tulio', family: 'Valente' },
  ],
  'container-title': ['Computer'],
  volume: '52',
  issue: '8',
  page: '27-33',
  published: { 'date-parts': [[2019, 8]] },
};

const TITLE = 'title={How do developers promote {Open Source} projects?}';

describe('lookupUrl', () => {
  test.each([
    'doi={10.1109/MC.2018.2888770}',
    'doi={https://doi.org/10.1109/MC.2018.2888770}',
    'url={https://doi.org/10.1109/MC.2018.2888770}',
  ])('uses the DOI in %s', (field) => {
    expect(lookupUrl(parse(`@misc{k, ${field}}`))).toBe(
      'https://api.crossref.org/works/10.1109%2FMC.2018.2888770'
    );
  });

  test('stays the same after the entry is normalized', () => {
    const ast = generateAST('@article{k, title="On GitHub", author={Ana Li and Bo de Souza}}');
    const before = lookupUrl((ast.children[0] as BlockNode).block as EntryNode);
    expect(lookupUrl(parse(normalize(ast, DEFAULT)))).toBe(before);
  });

  test('searches by title and author, without LaTeX commands', () => {
    const url = new URL(
      lookupUrl(parse(`@article{k, title={{Git} \\& Caf{\\'e}}, author={Fran\\c{c}a, A}}`))
    );
    expect(url.searchParams.get('query.bibliographic')).toBe('Git & Cafe Franca, A');
  });

  test.each([
    '@article{k, title={T}}',
    '@article{k, author={A}, year=2019}',
    '@misc{k, title={T}, author={A}}',
    '@article{k, title={T}, author={A}, journal={arXiv preprint arXiv:1706.03762}}',
    '@article{k, title={T}, author={A}, journal={CoRR}}',
    '@article{k, title={T}, author={A}, journaltitle={CoRR}}',
    '@article{k, title={T}, author={A}, journaltitle={arXiv preprint arXiv:1706.03762}}',
    '@article{k, title={T}, author={A}, eprint={1706.03762}, archivePrefix={arXiv}}',
    '@article{k, title={T}, author={A}, eprint={1706.03762}, eprinttype={arXiv}}',
  ])('does not search %s', (input) => {
    expect(lookupUrl(parse(input))).toBeUndefined();
  });
});

describe('findFields', () => {
  test('converts the matching work', () => {
    const entry = parse(`@article{k, ${TITLE}, author={Hudson Silva Borges}, year=2019}`);
    expect(findFields(entry, [{ ...article, title: ['Another work'] }, article])).toEqual({
      title: '{How Do Developers Promote Open Source Projects?}',
      author: '{Silva Borges, Hudson and Valente, Marco Tulio}',
      journal: '{Computer}',
      year: '{2019}',
      month: '{aug}',
      volume: '{52}',
      number: '{8}',
      pages: '{27--33}',
    });
  });

  test.each([
    ['title', `@article{k, title={How do developers test projects?}, year=2019}`],
    ['year', `@article{k, ${TITLE}, year=2015}`],
    ['author', `@article{k, ${TITLE}, author={Ana Li}}`],
    ['type', `@inproceedings{k, ${TITLE}, year=2019}`],
  ])('rejects a work with another %s', (_field, input) => {
    expect(findFields(parse(input), [article])).toBeUndefined();
  });

  test('compares the first author by word', () => {
    const find = (author: string, family: string) =>
      findFields(parse(`@article{k, ${TITLE}, author={${author}}}`), [
        { ...article, author: [{ given: 'X', family }] },
      ]);
    expect(find('Williams, John', 'Li')).toBeUndefined();
    expect(find('Borges, Hudson Silva', 'Silva Borges')).toBeDefined();
    expect(find("Garc{\\'i}a, Ana", 'García')).toBeDefined();
  });

  test.each([
    ['Computers \\& Security', 'Computers &amp; Security'],
    ['Effect of CO$_2$ on Plants', 'Effect of CO<sub>2</sub> on Plants'],
    ['DNA Sequencing', '<scp>DNA</scp> Sequencing'],
  ])('matches the title %s with %s', (title, other) => {
    const entry = parse(`@article{k, title={${title}}, year=2019}`);
    expect(findFields(entry, [{ ...article, title: [other] }])).toBeDefined();
  });

  test('uses the year inherited from the crossref entry', () => {
    const ast = generateAST(
      `@inproceedings{k, ${TITLE}, crossref={p}}\n@proceedings{p, title={P}, year=2010}`
    );
    const entry = (ast.children[0] as BlockNode).block as EntryNode;
    const work = { ...article, type: 'proceedings-article' };
    expect(lookupUrl(entry, createFieldResolver(ast))).toBeDefined();
    expect(findFields(entry, [work], createFieldResolver(ast))).toBeUndefined();
  });

  test.each([
    [['A tale'], ['biases'], '{A tale: biases}'],
    [['A tale: biases'], ['biases'], '{A tale: biases}'],
    [['A tale'], [], '{A tale}'],
  ])('joins the title %s and the subtitle %s', (title, subtitle, expected) => {
    const entry = parse('@article{k, doi={10.1000/x}}');
    expect(findFields(entry, [{ title, subtitle }]).title).toBe(expected);
  });

  test('tells the series and the book apart', () => {
    const work = { type: 'book-chapter', 'container-title': ['LNCS', 'MICCAI 2015'] };
    expect(findFields(parse('@inproceedings{k, doi={10.1007/x}}'), [work])).toEqual({
      series: '{LNCS}',
      booktitle: '{MICCAI 2015}',
    });
  });

  test('writes values that are safe in BibTeX', () => {
    const work = {
      type: 'journal-article',
      title: ['A <i>50%</i> {faster}\n C#'],
      author: [{ name: 'Research and Development' }, { given: 'Ana', family: 'Li', suffix: 'Jr.' }],
      'container-title': ['Computers &amp; Security'],
      page: '1-1',
    };
    expect(findFields(parse('@article{k, doi={10.1000/x}}'), [work])).toEqual({
      title: '{A 50\\% faster C\\#}',
      author: '{{Research and Development} and Li, Jr., Ana}',
      journal: '{Computers \\& Security}',
    });
  });
});

test('listEntries names the first entries and counts the others', () => {
  const entries = ['a', 'b', '', 'd', 'e'].map((key) => parse(`@misc{${key}, title={T}}`));
  expect(listEntries('No match', [])).toBeUndefined();
  expect(listEntries('No match', entries.slice(0, 2))).toBe('No match: a, b');
  expect(listEntries('No match', entries)).toBe('No match: a, b, (no key) and 2 more');
});

describe('fetchWorks', () => {
  afterEach(() => vi.unstubAllGlobals());

  const answer = (status: number, body?: unknown) =>
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }));
  const run = () => fetchWorks('https://example.com', new AbortController().signal);

  test('reads one work or a list', async () => {
    answer(200, { message: article });
    expect(await run()).toEqual([article]);
    answer(200, { message: { items: [article] } });
    expect(await run()).toEqual([article]);
  });

  test('an unknown DOI has no works, but a refusal is an error', async () => {
    answer(404);
    expect(await run()).toEqual([]);
    answer(429);
    await expect(run()).rejects.toThrow('429');
  });
});
