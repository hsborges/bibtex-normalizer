import { afterEach, describe, expect, test, vi } from 'vitest';

import { DEFAULT } from '../providers/ConfigProfiles';
import { createFieldResolver } from './bibtex/crossref';
import normalize from './bibtex/normalizer';
import { type BlockNode, type EntryNode, generateAST } from './bibtex/parser';
import {
  addFoundFields,
  completionChanges,
  fetchWorks,
  findAllFields,
  findFields,
  listEntries,
  lookupEntries,
  lookupUrls,
  searchWorks,
  sourceOf,
  type Work,
} from './web-lookup';

const parse = (input: string) => (generateAST(input).children[0] as BlockNode).block as EntryNode;

const article: Work = {
  DOI: '10.1109/MC_2018',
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

const SELECT = 'select=doi,display_name,publication_year,authorships,biblio,primary_location';

describe('lookupUrls', () => {
  test.each([
    'doi={10.1109/MC.2018.2888770}',
    'doi={https://doi.org/10.1109/MC.2018.2888770}',
    'url={https://doi.org/10.1109/MC.2018.2888770}',
  ])('uses the DOI in %s', (field) => {
    expect(lookupUrls(parse(`@misc{k, ${field}}`))).toEqual([
      'https://doi.org/10.1109%2FMC.2018.2888770',
      'https://api.crossref.org/works/10.1109%2FMC.2018.2888770',
      `https://api.openalex.org/works/doi:10.1109%2FMC.2018.2888770?${SELECT}`,
    ]);
  });

  test('stays the same after the entry is normalized', () => {
    const ast = generateAST('@article{k, title="On GitHub", author={Ana Li and Bo de Souza}}');
    const before = lookupUrls((ast.children[0] as BlockNode).block as EntryNode);
    expect(lookupUrls(parse(normalize(ast, DEFAULT)))).toEqual(before);
  });

  test('searches by title and author, without LaTeX commands', () => {
    const [crossref, dblp, openAlex, ...others] = lookupUrls(
      parse(`@article{k, title={{Git} \\& Caf{\\'e}}, author={Fran\\c{c}a, A}}`)
    ).map((url) => new URL(url));
    expect(crossref.host).toBe('api.crossref.org');
    expect(crossref.searchParams.get('query.bibliographic')).toBe('Git & Cafe Franca, A');
    expect(dblp.host).toBe('sparql.dblp.org');
    // DBLP keeps the accents, so "Cafe" would find nothing. The authors are not sent.
    expect(dblp.searchParams.get('query')).toContain('ql:contains-word "git" .');
    expect(dblp.search).not.toContain('Franca');
    expect(openAlex.host).toBe('api.openalex.org');
    expect(openAlex.searchParams.get('filter')).toBe('title.search:git cafe');
    expect(others).toEqual([]);
  });

  test.each([
    ['only has accents', "@article{k, title={{\\'E}t{\\'e}}, author={A}}"],
    ['is a report', '@techreport{k, title={T}, author={A}}'],
  ])('does not search DBLP when the entry %s', (_, input) => {
    expect(lookupUrls(parse(input)).map(sourceOf)).toEqual(['Crossref', 'OpenAlex']);
  });

  test('does not search OpenAlex for the DOI of an arXiv preprint', () => {
    expect(lookupUrls(parse('@misc{k, doi={10.48550/arXiv.1706.03762}}'))).toEqual([
      'https://doi.org/10.48550%2FarXiv.1706.03762',
      'https://api.crossref.org/works/10.48550%2FarXiv.1706.03762',
    ]);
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
    '@inproceedings{k, title={T}, author={A}, booktitle={arXiv preprint arXiv:1706.03762}}',
  ])('does not search %s', (input) => {
    expect(lookupUrls(parse(input))).toEqual([]);
  });

  test('searches a published work that is also on arXiv', () => {
    const input = '@article{k, title={T}, author={A}, journal={Computer}, archiveprefix={arXiv}}';
    expect(lookupUrls(parse(input))).toHaveLength(3);
  });
});

describe('findFields', () => {
  test('converts the matching work', () => {
    const entry = parse(`@article{k, ${TITLE}, author={Hudson Silva Borges}, year=2019}`);
    expect(findFields(entry, [{ ...article, title: ['Another work'] }, article])).toEqual({
      title: '{How Do Developers Promote Open Source Projects?}',
      author: '{Silva Borges, Hudson and Valente, Marco Tulio}',
      doi: '{10.1109/MC_2018}',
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

  test.each([
    ['470--471', '10.1000/b'],
    ['1--15', '10.1000/a'],
    ['01--15', '10.1000/a'],
    ['0470--471', '10.1000/b'],
    ['99', undefined],
  ])('tells texts published in two journals apart by the first page: %s', (pages, doi) => {
    const works = [
      { ...article, DOI: '10.1000/a', page: '293' },
      { ...article, DOI: '10.1000/b', page: '470-471' },
    ];
    const entry = parse(`@article{k, ${TITLE}, author={Silva Borges, H}, pages={${pages}}}`);
    expect(findFields(entry, works)?.doi).toBe(doi && `{${doi}}`);
  });

  test('chooses the journal of the entry among texts that are the same', () => {
    const works = [
      { ...article, DOI: '10.1000/a', 'container-title': ['Nature Reviews Urology'] },
      { ...article, DOI: '10.1000/b', 'container-title': ['Nature Reviews Clinical Oncology'] },
    ];
    const find = (fields: string) =>
      findFields(parse(`@article{k, ${TITLE}, author={Silva Borges, H}${fields}}`), works)?.doi;
    expect(find(', journal={Nat. Rev. Clin. Oncol.}')).toBe('{10.1000/b}');
    expect(find('')).toBe('{10.1000/a}');
    works[1]['container-title'] = [];
    expect(find('')).toBe('{10.1000/a}');
  });

  test('uses the year inherited from the crossref entry', () => {
    const ast = generateAST(
      `@inproceedings{k, ${TITLE}, crossref={p}}\n@proceedings{p, title={P}, year=2010}`
    );
    const entry = (ast.children[0] as BlockNode).block as EntryNode;
    const work = { ...article, type: 'proceedings-article' };
    expect(lookupUrls(entry, createFieldResolver(ast))).toHaveLength(3);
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
  const run = () => fetchWorks('https://api.crossref.org/works/x', new AbortController().signal);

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

  test('asks only doi.org for CSL JSON', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const { signal } = new AbortController();
    await fetchWorks('https://doi.org/10.1000%2Fx', signal);
    await fetchWorks('https://api.openalex.org/works/doi:10.1000%2Fx', signal);
    expect(fetch.mock.calls.map(([, { headers }]) => headers)).toEqual([
      { Accept: 'application/vnd.citationstyles.csl+json' },
      {},
    ]);
  });
});

describe('searchWorks', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  /** Searches with the answers, by host, and returns the fields and the hosts that were asked */
  async function search(
    inputs: string[],
    answers: Record<string, unknown>,
    needed: string[],
    signal = new AbortController().signal
  ) {
    vi.useFakeTimers();
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      const { host } = new URL(url);
      asked.push(host);
      const body = answers[host];
      const status = typeof body === 'number' ? body : 200;
      return new Response(JSON.stringify(body), { status });
    });

    const works = new Map<string, Work[]>();
    const items = inputs.map((input) => {
      const entry = parse(input);
      const urls = lookupUrls(entry);
      const fields = () => findAllFields(entry, urls, works);
      return { urls, fields, notFound: () => needed.filter((name) => !fields()?.[name]) };
    });
    const promise = searchWorks(items, works, signal, () => {});
    await vi.runAllTimersAsync();
    return { failed: await promise, asked, fields: items.map((item) => item.fields()) };
  }

  const DOI = '@inproceedings{k, doi={10.1007/978-3-319-24574-4_28}}';
  const DOI_ORG = 'doi.org';
  const CROSSREF = 'api.crossref.org';
  const DBLP = 'sparql.dblp.org';
  const OPENALEX = 'api.openalex.org';

  const uNet = {
    [DOI_ORG]: {
      type: 'book-chapter',
      title: 'U-Net',
      'container-title': 'Lecture Notes in Computer Science',
      page: '234-241',
      issued: { 'date-parts': [[2015]] },
    },
    [CROSSREF]: {
      message: {
        type: 'book-chapter',
        title: ['U-Net (Crossref)'],
        'container-title': ['Lecture Notes in Computer Science', 'MICCAI 2015'],
      },
    },
  };

  const neurips = {
    doi: 'https://doi.org/10.48550/arxiv.1706.03762',
    display_name: 'Attention Is All You Need',
    publication_year: 2017,
    authorships: [{ author: { display_name: 'Ashish Vaswani' } }],
    biblio: { volume: '30', issue: null, first_page: '5998', last_page: '6008' },
    primary_location: {
      doi: null,
      raw_type: 'info:eu-repo/semantics/conferenceObject',
      raw_source_name: 'Advances in Neural Information Processing Systems 30',
      source: { display_name: 'neural information processing systems', type: 'conference' },
    },
  };
  const ATTENTION = 'title={Attention is All you Need}';

  test('stops at the first source that completes the entry', async () => {
    const { asked, failed } = await search([DOI], uNet, ['title', 'year', 'pages']);
    expect(asked).toEqual([DOI_ORG]);
    expect(failed).toEqual([]);
  });

  test('takes the title of the book from Crossref, not the series from doi.org', async () => {
    const { asked, fields } = await search([DOI], uNet, ['title', 'booktitle']);
    expect(asked).toEqual([DOI_ORG, CROSSREF]);
    expect(fields).toEqual([
      {
        title: '{U-Net}',
        booktitle: '{MICCAI 2015}',
        series: '{Lecture Notes in Computer Science}',
        year: '{2015}',
        pages: '{234--241}',
      },
    ]);
  });

  test('goes on when a source fails, and tells which one did', async () => {
    const answers = { ...uNet, [DOI_ORG]: 500, [OPENALEX]: 429 };
    const { asked, failed, fields } = await search([DOI], answers, ['booktitle', 'volume']);
    expect(asked).toEqual([DOI_ORG, CROSSREF, OPENALEX]);
    expect(failed).toEqual(['doi.org', 'OpenAlex']);
    expect(fields[0].booktitle).toBe('{MICCAI 2015}');
  });

  test('gives up on a source after three failures', async () => {
    const inputs = [1, 2, 3, 4].map((n) => `@misc{k, doi={10.1000/${n}}}`);
    const answers = { [DOI_ORG]: 404, [CROSSREF]: 404, [OPENALEX]: 429 };
    const { asked } = await search(inputs, answers, ['title']);
    expect(asked.filter((host) => host === OPENALEX)).toHaveLength(3);
    expect(asked.filter((host) => host === CROSSREF)).toHaveLength(4);
  });

  test('goes on with a source that fails only now and then', async () => {
    const inputs = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `@misc{k, doi={10.1000/${n}}}`);
    vi.useFakeTimers();
    let count = 0;
    const fetch = vi.fn(async () => new Response('{}', { status: count++ % 2 ? 404 : 500 }));
    vi.stubGlobal('fetch', fetch);
    const items = inputs.map((input) => ({
      urls: lookupUrls(parse(input)).slice(0, 1),
      notFound: () => ['title'],
    }));
    const promise = searchWorks(items, new Map(), new AbortController().signal, () => {});
    await vi.runAllTimersAsync();
    expect(await promise).toEqual(['doi.org']);
    expect(fetch).toHaveBeenCalledTimes(8);
  });

  test('asks once for entries that share an address, even if it fails', async () => {
    const answers = { ...uNet, [DOI_ORG]: 500, [OPENALEX]: 404 };
    const { asked } = await search([DOI, DOI], answers, ['volume']);
    expect(asked).toEqual([DOI_ORG, CROSSREF, OPENALEX]);
  });

  test('asks nothing after it is cancelled', async () => {
    expect((await search([DOI], uNet, ['title'], AbortSignal.abort())).asked).toEqual([]);
  });

  test('tells no progress after it is cancelled', async () => {
    const controller = new AbortController();
    vi.stubGlobal('fetch', async () => {
      controller.abort();
      return new Response('', { status: 404 });
    });
    const items = [1, 2].map((n) => ({
      urls: [`https://doi.org/${n}`],
      notFound: () => ['title'],
    }));
    const onProgress = vi.fn();
    expect(await searchWorks(items, new Map(), controller.signal, onProgress)).toEqual([]);
    expect(onProgress).toHaveBeenCalledOnce();
  });

  test('reads the records of other agencies', async () => {
    const record = {
      type: 'article-journal',
      title: 'T',
      'container-title': 'J',
      author: [{ literal: 'The Team' }, { family: 'Li', given: 'Ana' }],
      issued: { 'date-parts': [[2020, 3]] },
    };
    const { fields } = await search(['@misc{k, doi={10.5281/x}}'], { [DOI_ORG]: record }, [
      'title',
    ]);
    expect(fields).toEqual([
      {
        title: '{T}',
        journal: '{J}',
        author: '{{The Team} and Li, Ana}',
        year: '{2020}',
        month: '{mar}',
      },
    ]);
  });

  test('finds by title on OpenAlex, without the authors and the year of the preprint', async () => {
    const answers = { [CROSSREF]: 404, [DBLP]: 404, [OPENALEX]: { results: [neurips] } };
    const input = `@inproceedings{k, ${ATTENTION}, author={Vaswani, Ashish and others}}`;
    const { asked, fields } = await search([input], answers, ['booktitle']);
    expect(asked).toEqual([CROSSREF, DBLP, OPENALEX]);
    expect(fields).toEqual([
      {
        title: '{Attention Is All You Need}',
        booktitle: '{Advances in Neural Information Processing Systems 30}',
        volume: '{30}',
        pages: '{5998--6008}',
      },
    ]);
  });

  test.each([
    ['title', '@inproceedings{k, title={Attention is not explanation}, year=2017}'],
    ['year', `@inproceedings{k, ${ATTENTION}, year=2023}`],
    ['author', `@inproceedings{k, ${ATTENTION}, author={Ashish Li}}`],
    ['type', `@article{k, ${ATTENTION}, year=2017}`],
  ])('rejects a work of OpenAlex with another %s', async (_field, input) => {
    const answers = { [CROSSREF]: 404, [DBLP]: 404, [OPENALEX]: { results: [neurips] } };
    const { asked, fields } = await search([input], answers, ['booktitle']);
    expect(asked).toEqual([CROSSREF, DBLP, OPENALEX]);
    expect(fields).toEqual([undefined]);
  });

  test.each([
    [
      '10.1000/JOURNAL',
      { title: '{T}', journal: '{J}', year: '{2020}', volume: '{7}', pages: '{14}' },
    ],
    ['10.1101/preprint', undefined],
  ])('takes the version of %s from OpenAlex', async (doi, expected) => {
    const work = {
      doi: 'https://doi.org/10.1000/journal',
      display_name: 'T',
      publication_year: 2020,
      biblio: { volume: '7', first_page: '14', last_page: '14' },
      primary_location: {
        doi: 'https://doi.org/10.1000/journal',
        raw_type: 'journal-article',
        source: { display_name: 'J', type: 'journal' },
      },
    };
    const answers = { [DOI_ORG]: 404, [CROSSREF]: 404, [OPENALEX]: work };
    const { fields } = await search([`@article{k, doi={${doi}}}`], answers, ['volume']);
    expect(fields).toEqual([expected]);
  });

  /** Answer of DBLP with the values, by variable of the query */
  const rows = (...values: Record<string, string>[]) => ({
    results: {
      bindings: values.map((row) =>
        Object.fromEntries(Object.entries(row).map(([name, value]) => [name, { value }]))
      ),
    },
  });
  const BIBTEX = 'http://purl.org/net/nknouf/ns/bibtex#';

  test('finds by title on DBLP, and does not ask OpenAlex', async () => {
    const record = {
      type: `${BIBTEX}Inproceedings`,
      title: 'Attention is All you Need.',
      year: '2017',
      pages: '5998-6008',
      journal: 'Conference on Neural Information Processing Systems (NeurIPS)',
      booktitle: 'Advances in Neural Information Processing Systems 30.',
      bookPublisher: 'Curran',
      author: 'Ashish Vaswani 0001',
    };
    const other = { ...record, title: 'Tensor Product Attention Is All You Need.' };
    const answers = { [CROSSREF]: 404, [DBLP]: rows(other, record) };
    const input = `@inproceedings{k, ${ATTENTION}, author={Vaswani, Ashish and others}}`;
    const { asked, fields } = await search([input], answers, ['booktitle', 'year']);
    expect(asked).toEqual([CROSSREF, DBLP]);
    expect(fields).toEqual([
      {
        title: '{Attention is All you Need}',
        booktitle: '{Advances in Neural Information Processing Systems 30}',
        year: '{2017}',
        pages: '{5998--6008}',
        publisher: '{Curran}',
      },
    ]);
  });

  test('takes the full name of the journal and the DOI from DBLP', async () => {
    const record = {
      type: `${BIBTEX}Article`,
      title: 'A Study.',
      year: '2018',
      pages: '417-',
      volume: '146',
      number: '3',
      journal: 'Journal of Systems and Software (JSS)',
      doi: 'https://doi.org/10.1016/J.JSS.2018.09.016',
    };
    const answers = { [CROSSREF]: 404, [DBLP]: rows(record) };
    const { fields } = await search(['@article{k, title={A Study}, year=2018}'], answers, [
      'volume',
    ]);
    expect(fields).toEqual([
      {
        title: '{A Study}',
        journal: '{Journal of Systems and Software}',
        year: '{2018}',
        volume: '{146}',
        number: '{3}',
        pages: '{417}',
        doi: '{10.1016/j.jss.2018.09.016}',
      },
    ]);
  });

  test('decodes the DOI in the address that DBLP gives', async () => {
    const doi = 'https://doi.org/10.1002/(SICI)1097-4571(199009)41:6%3C391::AID-ASI1%3E3.0.CO;2-9';
    const record = { type: `${BIBTEX}Article`, title: 'A Study.', year: '1990', doi };
    const answers = { [CROSSREF]: 404, [DBLP]: rows(record) };
    const { fields } = await search(['@article{k, title={A Study}, year=1990}'], answers, ['doi']);
    expect(fields[0].doi).toBe('{10.1002/(sici)1097-4571(199009)41:6<391::aid-asi1>3.0.co;2-9}');
  });

  test('leaves out the volume and pages of a copy in a repository', async () => {
    const doi = 'https://doi.org/10.1101/x';
    const source = { display_name: 'bioRxiv', type: 'repository' };
    const work = { ...neurips, doi, primary_location: { doi, source } };
    const answers = { [DOI_ORG]: 404, [CROSSREF]: 404, [OPENALEX]: work };
    const { fields } = await search(['@article{k, doi={10.1101/x}}'], answers, ['volume']);
    expect(fields).toEqual([{ title: '{Attention Is All You Need}', year: '{2017}' }]);
  });

  test.each([
    ['title', { display_name: null }],
    ['author', { authorships: [{ author: { display_name: null } }] }],
  ])('skips a work of OpenAlex without %s', async (_field, nulls) => {
    const results = [{ ...neurips, ...nulls }, neurips];
    const answers = { [CROSSREF]: 404, [DBLP]: 404, [OPENALEX]: { results } };
    const input = `@inproceedings{k, ${ATTENTION}, author={Vaswani, Ashish}, year=2017}`;
    const { failed, fields } = await search([input], answers, ['volume']);
    expect(failed).toEqual([]);
    expect(fields[0].volume).toBe('{30}');
  });

  test.each([
    [
      'numbers',
      { volume: 12, issue: 3, page: 45, 'edition-number': 2 },
      { volume: '{12}', number: '{3}', pages: '{45}', edition: '{2}' },
    ],
    ['a subtitle', { subtitle: 'A Subtitle' }, { title: '{Main: A Subtitle}' }],
    ['a list of titles', { title: ['Main'], subtitle: [] }, {}],
    [
      'dates as text',
      { issued: { 'date-parts': [['2020', '3']] } },
      { year: '{2020}', month: '{mar}' },
    ],
    [
      'names',
      {
        author: [
          { literal: null, family: 'Li', given: 'Ana', suffix: null },
          { literal: 'The Team', family: null, name: null },
          { literal: 7, family: '' },
          null,
        ],
      },
      { author: '{Li, Ana and {The Team} and {7}}' },
    ],
    ['nulls', { author: null, volume: null, page: null, institution: null, issued: null }, {}],
  ])('reads %s in a record of doi.org', async (_what, values, expected) => {
    const record = { type: 'book', title: 'Main', ...values };
    const input = '@misc{k, doi={10.5281/x}}';
    const { failed, fields } = await search([input], { [DOI_ORG]: record }, ['title']);
    expect(failed).toEqual([]);
    expect(fields).toEqual([{ title: '{Main}', ...expected }]);
  });

  test('goes on when a record cannot be read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bad = { type: 'proceedings-article', title: [5] };
    const answers = {
      [CROSSREF]: { message: { items: [bad] } },
      [DBLP]: 404,
      [OPENALEX]: { results: [neurips] },
    };
    const { fields } = await search([`@inproceedings{k, ${ATTENTION}, year=2017}`], answers, [
      'volume',
    ]);
    expect(fields[0].volume).toBe('{30}');
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('addFoundFields', () => {
  const load = (input: string, works: Map<string, Work[]>, cached?: Record<string, string>) =>
    lookupEntries(generateAST(input), DEFAULT, works, () => cached);

  /** Answers of the first sources of the only entry */
  const answer = (input: string, ...answers: Work[][]) => {
    const works = new Map<string, Work[]>();
    const [{ urls }] = load(input, works);
    answers.forEach((found, index) => {
      works.set(urls[index], found);
    });
    return works;
  };

  const ENTRY = `@article{k, ${TITLE}, author={Hudson Silva Borges and Marco Tulio Valente}}`;
  const { volume, ...withoutVolume } = article;

  test.each<[string, Work[][], number, string[]]>([
    ['complete', [[article]], 5, ['5 fields added to 1 entry']],
    ['partial', [[withoutVolume], [], []], 4, ['4 fields added to 1 entry', 'Fields not found: k']],
    ['unmatched', [[], [], []], 0, ['No fields added', 'No match: k']],
    ['unfinished', [[]], 0, ['No fields added', 'Not searched everywhere: k']],
    ['skipped', [], 0, ['No fields added', 'Not searched: k']],
  ])('tells that an entry is %s', (_, answers, added, summary) => {
    const works = answer(ENTRY, ...answers);
    expect(addFoundFields(load(ENTRY, works), works)).toEqual({ added, summary });
  });

  test('OpenAlex is not asked when only the DOI is left', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(async (_url: string) => new Response('', { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    const works = answer(ENTRY, [{ ...article, DOI: undefined }]);
    const promise = searchWorks(load(ENTRY, works), works, new AbortController().signal, () => {});
    await vi.runAllTimersAsync();
    await promise;
    vi.unstubAllGlobals();
    vi.useRealTimers();
    expect(fetch.mock.calls.map(([url]) => sourceOf(url))).toEqual(['DBLP']);
    expect(addFoundFields(load(ENTRY, works), works).summary).toContain('DOI not found: k');
  });

  describe('of entries that only lack a DOI', () => {
    const REST = 'journal={Computer}, year=2019, volume=52, pages={27--33}';
    const COMPLETE = ENTRY.replace(/}$/, `, ${REST}}`);
    const off = { ...DEFAULT, normalizer: { ...DEFAULT.normalizer, addDoi: false } };

    test.each<[string, Work[][], number, string[]]>([
      ['found', [[article]], 1, ['1 field added to 1 entry']],
      ['not found', [[]], 0, ['No fields added', 'DOI not found: k']],
      ['not searched', [], 0, ['No fields added', 'Not searched: k']],
    ])('tells that it was %s', (_, answers, added, summary) => {
      const works = answer(COMPLETE, ...answers);
      expect(addFoundFields(load(COMPLETE, works), works)).toEqual({ added, summary });
    });

    test('asks only Crossref and adds the DOI as it is', () => {
      const works = answer(COMPLETE, [article]);
      const ast = generateAST(COMPLETE);
      const entries = lookupEntries(ast, DEFAULT, works);
      expect(entries[0].urls.map((url) => new URL(url).host)).toEqual(['api.crossref.org']);
      addFoundFields(entries, works);
      expect(normalize(ast, DEFAULT)).toContain('doi          = { 10.1109/MC_2018 }');
    });

    test('does nothing when it is turned off', () => {
      const works = answer(COMPLETE, [article]);
      const ast = generateAST(COMPLETE);
      const entries = lookupEntries(ast, off, works);
      expect(entries[0].missingBefore).toBe(0);
      expect(addFoundFields(entries, works).added).toBe(0);
      expect(normalize(ast, off)).not.toContain('doi');
    });

    test('is not added with the other fields when it is turned off', () => {
      const works = answer(ENTRY, [article]);
      const ast = generateAST(ENTRY);
      expect(addFoundFields(lookupEntries(ast, off, works), works).added).toBe(4);
      expect(normalize(ast, off)).not.toContain('doi');
    });

    test.each([
      ['it is in the address', COMPLETE.replace(/}$/, ', url={https://doi.org/10.1000/x}}')],
      ['the entry cannot be searched', '@misc{k, title={T}, author={A, B}, year=2020, url={u}}'],
      [
        'it is a preprint',
        '@misc{k, title={T}, author={A, B}, year=2020, eprint={1}, archiveprefix={arXiv}}',
      ],
    ])('is not missing when %s', (_, input) => {
      expect(load(input, new Map())[0].missingBefore).toBe(0);
    });

    test('is not the one of the crossref entry', () => {
      const parent = '@proceedings{p, title={P}, year=2019, doi={10.1000/book}}';
      const child = `@inproceedings{k, ${TITLE}, author={A, B}, pages={5--9}, crossref={p}}`;
      const [entry] = load(`${child}\n${parent}`, new Map());
      expect(entry.missing()).toEqual([['doi']]);
    });
  });

  test('counts the fields from the cache, which need no search', () => {
    const works = new Map<string, Work[]>();
    const input = '@misc{k, title={X}, author={Lima, Ana}, howpublished={Y}}';
    const entries = load(input, works, { year: '{2020}' });
    expect(entries[0].missingBefore).toBe(1);
    expect(entries[0].notFound()).toEqual([]);
    expect(addFoundFields(entries, works)).toEqual({
      added: 1,
      summary: ['1 field added to 1 entry'],
    });
  });
});

describe('completionChanges', () => {
  const entry = (key: string, title: string) =>
    `@Article{${key}, title={${title}}, author={Lima, Ana}, journal={J}, year=2020, volume=1, pages={5--9}}`;
  const work = (DOI: string, title: string): Work => ({
    DOI,
    type: 'journal-article',
    title: [title],
    author: [{ family: 'Lima', given: 'Ana' }],
    published: { 'date-parts': [[2020]] },
  });
  const [A, B] = ['A Study of References', 'Another Thing Entirely'];
  // Without a space between two of the entries, and text around them.
  const text = `% my  notes\n${entry('a', A)}${entry('b', B)}\n\n  @Misc{c,title={X}} end`;
  const [first, second] = lookupEntries(generateAST(text), DEFAULT, new Map()).map(
    (e) => e.urls[0]
  );
  const works = new Map([
    [first, [work('10.1000/a', A)]],
    [second, [work('10.1000/b', B)]],
  ]);
  const apply = (input: string, changes: ReturnType<typeof completionChanges>) =>
    changes.reduceRight(
      (t, { from, to, insert }) => t.slice(0, from) + insert + t.slice(to),
      input
    );

  test('writes only the entries that were found', () => {
    const changes = completionChanges(text, DEFAULT, works);
    expect(changes.map(({ before }) => before)).toEqual([entry('a', A), entry('b', B)]);
    const output = apply(text, changes);
    expect(output).toMatch(
      /^% my {2}notes\n@article \{a,.*\}@article \{b,.*\}\n\n {2}@Misc\{c,title=\{X\}\} end$/s
    );
    expect(output).toContain('{ 10.1000/a }');
    expect(output).toContain('{ 10.1000/b }');
    expect(completionChanges(output, DEFAULT, works)).toEqual([]);
  });

  test('keeps the text with an "@" before the entry', () => {
    for (const before of ['% Contact: @alice\n', '@misc{z}@bob\n']) {
      const input = before + entry('a', A);
      const changes = completionChanges(input, DEFAULT, works);
      expect(changes).toMatchObject([{ before: entry('a', A), added: 1 }]);
      expect(apply(input, changes).startsWith(`${before}@article {a,`)).toBe(true);
    }
  });

  test('writes only the entry of the address', () => {
    const changes = completionChanges(text, DEFAULT, works, undefined, second);
    expect(changes.map(({ before }) => before)).toEqual([entry('b', B)]);
  });

  test('fails on a text that cannot be parsed', () => {
    expect(() => completionChanges('@misc{k, a={x} b={y}}', DEFAULT, works)).toThrow();
  });
});
