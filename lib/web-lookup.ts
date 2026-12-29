/**
 * @author Hudson Silva Borges
 */
import { compact, maxBy } from 'lodash';

import type { BibtexEntryConfig, BibtexNormalizerConfig } from '../providers/ConfigProvider';
import { createFieldResolver, type FieldResolver, fieldValue } from './bibtex/crossref';
import type { BibtexEntryType, BibtexFieldType } from './bibtex/definitions';
import { formatNames } from './bibtex/names';
import normalize from './bibtex/normalizer';
import { BlockNode, EntryNode, generateAST, type RootNode } from './bibtex/parser';
import { isPreprint } from './bibtex/preprint';
import { DOI, doiOfUrl, MONTHS, plain, writeDashes } from './bibtex/values';
import { missingFields, restoreFields, similarity } from './entry-cache';

const DOI_ORG = 'https://doi.org';
const CROSSREF = 'https://api.crossref.org/works';
const DBLP = 'https://sparql.dblp.org/sparql';
const OPENALEX = 'https://api.openalex.org/works';

type Person = { given?: string; family?: string; suffix?: string; name?: string };
type PartialDate = { 'date-parts'?: number[][] };

/** The part of a Crossref record that is used here. The other sources are converted to it. */
export type Work = {
  DOI?: string;
  type?: string;
  title?: string[];
  subtitle?: string[];
  author?: Person[];
  editor?: Person[];
  'container-title'?: string[];
  volume?: string;
  issue?: string;
  page?: string;
  'article-number'?: string;
  'edition-number'?: string;
  publisher?: string;
  'publisher-location'?: string;
  institution?: { name?: string }[];
  published?: PartialDate;
  'published-print'?: PartialDate;
  /** What OpenAlex and DBLP tell that is good enough to compare, but not to write in the entry */
  match?: { doi?: string; year?: number; firstAuthor?: string };
};

type CslPerson = Partial<Record<keyof Person | 'literal', unknown>>;

/** A record of doi.org, in CSL JSON. Each agency fills it in its own way. */
type CslRecord = Record<string, unknown> & {
  author?: CslPerson[];
  editor?: CslPerson[];
  institution?: { name?: unknown }[];
  published?: PartialDate;
  'published-print'?: PartialDate;
  issued?: PartialDate;
};

type OpenAlexWork = {
  doi?: unknown;
  display_name?: unknown;
  publication_year?: number;
  authorships?: { author?: { display_name?: unknown } }[];
  biblio?: Partial<Record<'volume' | 'issue' | 'first_page' | 'last_page', unknown>>;
  primary_location?: {
    doi?: unknown;
    raw_type?: unknown;
    raw_source_name?: unknown;
    source?: { display_name?: unknown; type?: string };
  };
};

type DblpRow = Partial<Record<string, { value: string }>>;

const PARTS = ['proceedings-article', 'book-chapter'];
const BOOKS = ['book', 'monograph', 'edited-book', 'reference-book'];

/** Crossref types that a title may match. The other entry types are only looked up by DOI. */
const WORK_TYPES: Partial<Record<BibtexEntryType, string[]>> = {
  article: ['journal-article'],
  book: BOOKS,
  conference: PARTS,
  inbook: PARTS,
  incollection: PARTS,
  inproceedings: PARTS,
  mastersthesis: ['dissertation'],
  phdthesis: ['dissertation'],
  proceedings: ['proceedings'],
  techreport: ['report'],
};

/** Crossref type of each type of DBLP, which has no reports */
const DBLP_TYPES: Record<string, string> = {
  Article: 'journal-article',
  Book: 'book',
  Incollection: 'book-chapter',
  Inproceedings: 'proceedings-article',
  Mastersthesis: 'dissertation',
  Phdthesis: 'dissertation',
  Proceedings: 'proceedings',
};

/** Searched when missing, but not required: many works do not have one */
const DOI_FIELD = ['doi'];

/** Text of a Crossref value, which may have HTML in it */
const withoutHtml = (text = '') =>
  text
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

function doiOf(entry: EntryNode): string | undefined {
  const doi = fieldValue(entry, 'doi');
  return doi ? doi.replace(/[\\{}]/g, '').match(DOI)?.[0] : doiOfUrl(fieldValue(entry, 'url'));
}

/**
 * Query for the works with all the words in the title. The shortest titles come first, as the ones
 * with other words are longer. Informal works are preprints, which are not the published version.
 */
const dblpQuery = (words: string[]) => `PREFIX dblp: <https://dblp.org/rdf/schema#>
PREFIX ql: <http://qlever.cs.uni-freiburg.de/builtin-functions/>
SELECT * WHERE {
  { SELECT DISTINCT ?work ?title ?type WHERE {
    ?text ql:contains-entity ?title ; ql:contains-word "${words.join(' ')}" .
    ?work dblp:title ?title ; dblp:bibtexType ?type .
    MINUS { ?work a dblp:Informal }
  } ORDER BY STRLEN(?title) LIMIT 20 }
  OPTIONAL { ?work dblp:yearOfPublication ?year }
  OPTIONAL { ?work dblp:pagination ?pages }
  OPTIONAL { ?work dblp:publishedInJournalVolume ?volume }
  OPTIONAL { ?work dblp:publishedInJournalVolumeIssue ?number }
  OPTIONAL { ?work dblp:publishedBy ?publisher }
  OPTIONAL { ?work dblp:thesisAcceptedBySchool ?school }
  OPTIONAL { ?work dblp:doi ?doi }
  OPTIONAL { ?work dblp:publishedInStream/dblp:primaryStreamTitle ?journal }
  OPTIONAL { ?work dblp:publishedAsPartOf ?book . ?book dblp:title ?booktitle
    OPTIONAL { ?book dblp:publishedBy ?bookPublisher } }
  OPTIONAL { ?work dblp:hasSignature ?signature .
    ?signature dblp:signatureOrdinal 1 ; dblp:signatureDblpName ?author }
}`;

/** Words of a BibTeX title that DBLP writes in the same way, without accents, commands and math */
const plainWordsOf = (title: string) =>
  wordsOf(
    title
      .replace(/\\([&%$#_])/g, '$1')
      .split(/\s+/)
      .filter((word) => /^[ -~]+$/.test(word) && !/[\\$^_]/.test(word))
      .join(' ')
  );

/** Addresses that search the entry, in order, or none when it has too little to go by */
export function lookupUrls(
  entry: EntryNode,
  resolveField: FieldResolver = fieldValue,
  rules?: BibtexEntryConfig
): string[] {
  const select = 'select=doi,display_name,publication_year,authorships,biblio,primary_location';
  const doi = doiOf(entry);
  if (doi) {
    const id = encodeURIComponent(doi);
    const urls = [`${DOI_ORG}/${id}`, `${CROSSREF}/${id}`];
    // OpenAlex merges preprints from arXiv with the later version, with another volume and pages.
    return /^10\.48550\//.test(doi) ? urls : [...urls, `${OPENALEX}/doi:${id}?${select}`];
  }

  const title = plain(fieldValue(entry, 'title'));
  // Formatted, so that normalizing the entry does not change the address.
  const author = plain(formatNames(fieldValue(entry, 'author') ?? ''));
  // A title alone is not enough to tell works apart.
  if (!title || !(author || resolveField(entry, 'year'))) return [];
  const types = WORK_TYPES[entry.parent.command.trim().toLowerCase()];
  if (!types) return [];
  // Crossref has no preprints from arXiv, only the later version, and OpenAlex merges both.
  if (isPreprint(entry, resolveField, rules)) return [];

  const query = `${title} ${author.slice(0, 100)}`.trim();
  const words = plainWordsOf(fieldValue(entry, 'title'));
  const isInDblp = words.length > 0 && Object.values(DBLP_TYPES).some((t) => types.includes(t));
  // Only words, as punctuation is part of the syntax of the filter.
  const filter = `title.search:${wordsOf(title).join(' ')}`;
  return [
    `${CROSSREF}?${new URLSearchParams({ 'query.bibliographic': query, rows: '5' })}`,
    ...(isInDblp ? [`${DBLP}?${new URLSearchParams({ query: dblpQuery(words) })}`] : []),
    `${OPENALEX}?${new URLSearchParams({ filter, 'per-page': '5' })}&${select}`,
  ];
}

/** Name of the source that an address belongs to */
export function sourceOf(url: string) {
  if (url.startsWith(DOI_ORG)) return 'doi.org';
  if (url.startsWith(CROSSREF)) return 'Crossref';
  return url.startsWith(DBLP) ? 'DBLP' : 'OpenAlex';
}

/** Text of a value, or of the first one in a list, that may also be a number or null */
function textOf(value: unknown): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'number' ? `${first}` : (typeof first === 'string' && first) || undefined;
}

/** List of a text, as in the records of Crossref */
const listOf = (value: unknown) => [textOf(value)].filter((text) => text !== undefined);

function fromCsl(record: CslRecord): Work {
  const toPeople = (people: CslPerson[]) =>
    people?.map((person) => ({
      family: textOf(person?.family),
      given: textOf(person?.given),
      suffix: textOf(person?.suffix),
      name: textOf(person?.literal) ?? textOf(person?.name),
    }));
  const isArticle = ['journal-article', 'article-journal'].includes(textOf(record.type));
  return {
    type: isArticle ? 'journal-article' : textOf(record.type),
    title: listOf(record.title),
    subtitle: listOf(record.subtitle),
    author: toPeople(record.author),
    editor: toPeople(record.editor),
    // For parts of books, the only container may be the series or the book.
    'container-title': isArticle ? listOf(record['container-title']) : [],
    volume: textOf(record.volume),
    issue: textOf(record.issue),
    page: textOf(record.page),
    'article-number': textOf(record['article-number']),
    'edition-number': textOf(record['edition-number']),
    publisher: textOf(record.publisher),
    'publisher-location': textOf(record['publisher-location']),
    institution: [{ name: textOf(record.institution?.[0]?.name) }],
    published: record['published-print'] ?? record.published ?? record.issued,
  };
}

function fromOpenAlex(record: OpenAlexWork): Work {
  const { primary_location: location } = record;
  const source = location?.source;
  const rawType = textOf(location?.raw_type);
  // The copy in a repository may come with the volume and pages of another version.
  const biblio = source?.type === 'repository' ? undefined : record.biblio;
  const type = Object.values(WORK_TYPES).flat().includes(rawType)
    ? rawType
    : { journal: 'journal-article', conference: 'proceedings-article' }[source?.type];
  // The name of a conference is not the title of its proceedings, which only the raw name may have.
  const container =
    type === 'journal-article'
      ? source?.type === 'journal' && source.display_name
      : source?.type === 'conference' && location.raw_source_name;
  const [first, last] = [textOf(biblio?.first_page), textOf(biblio?.last_page)];
  const [doi, mainDoi] = [textOf(record.doi), textOf(location?.doi)];
  const year = record.publication_year ?? undefined;
  return {
    type,
    title: listOf(record.display_name),
    'container-title': listOf(container),
    volume: textOf(biblio?.volume),
    issue: textOf(biblio?.issue),
    // Article numbers come as a range of one page.
    page: first && last && (first !== last || first === '1') ? `${first}-${last}` : first,
    // With another DOI, versions were merged and the year may be the one of the preprint.
    published: year && doi === mainDoi ? { 'date-parts': [[year]] } : undefined,
    match: {
      doi: mainDoi?.replace('https://doi.org/', '').toLowerCase(),
      year,
      firstAuthor: textOf(record.authorships?.[0]?.author?.display_name),
    },
  };
}

function fromDblp(row: DblpRow): Work {
  const value = (name: string) => row[name]?.value;
  // Titles end with a period.
  const titleOf = (name: string) => value(name)?.replace(/\.$/, '');
  const type = DBLP_TYPES[value('type')?.split('#')[1]];
  const year = Number(value('year')) || undefined;
  return {
    // In upper case there.
    DOI: value('doi')?.match(DOI)?.[0].toLowerCase(),
    type,
    title: listOf(titleOf('title')),
    'container-title': listOf(
      type === 'journal-article'
        ? // The acronym comes after the name, as in "Journal of Systems and Software (JSS)".
          value('journal')?.replace(/\s+\([^\s()]*[A-Z]{2}[^\s()]*\)$/, '')
        : titleOf('booktitle')
    ),
    volume: value('volume'),
    issue: value('number'),
    // Without the last page, it comes as "417-".
    page: value('pages')?.replace(/-$/, ''),
    publisher: value('publisher') ?? value('bookPublisher'),
    institution: [{ name: value('school') }],
    published: year && { 'date-parts': [[year]] },
    match: { year, firstAuthor: value('author') },
  };
}

export async function fetchWorks(url: string, signal: AbortSignal): Promise<Work[]> {
  const source = sourceOf(url);
  const response = await fetch(url, {
    headers: source === 'doi.org' ? { Accept: 'application/vnd.citationstyles.csl+json' } : {},
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  });
  // A malformed DOI, or one that the source does not have.
  if (response.status === 400 || response.status === 404) return [];
  if (!response.ok) throw new Error(`${source} answered ${response.status}`);
  const body = await response.json();
  if (source === 'doi.org') return [fromCsl(body)];
  if (source === 'DBLP') return body.results.bindings.map(fromDblp);
  if (source === 'OpenAlex') return (body.results ?? [body]).map(fromOpenAlex);
  return body.message.items ?? [body.message];
}

const yearOf = (work: Work) =>
  (work['published-print'] ?? work.published)?.['date-parts']?.[0]?.[0];

/** The subtitle comes apart, but some titles already have it */
function fullTitle({ title: [title] = [], subtitle: [subtitle] = [] }: Work): string | undefined {
  return title && subtitle && !title.includes(subtitle) ? `${title}: ${subtitle}` : title;
}

const wordsOf = (text: string): string[] =>
  plain(text)
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

function isSameWork(entry: EntryNode, work: Work, resolveField: FieldResolver): boolean {
  if (!WORK_TYPES[entry.parent.command.trim().toLowerCase()]?.includes(work.type)) return false;

  const title = plain(fieldValue(entry, 'title'));
  const titles = [work.title?.[0], fullTitle(work)];
  if (!titles.some((other) => similarity(title, plain(withoutHtml(other))) > 0.9)) return false;

  // A text may come out in two journals, with a DOI in each. Page 1 is no clue, as many start there.
  const [page, otherPage] = [fieldValue(entry, 'pages'), work.page].map((pages) =>
    Number(pages?.match(/\d+/)?.[0])
  );
  if (page > 1 && otherPage > 1 && page !== otherPage) return false;

  // The online and the print versions may be a year apart.
  const year = Number(resolveField(entry, 'year'));
  if (year && !(Math.abs(year - (work.match?.year ?? yearOf(work))) <= 1)) return false;

  // By word, as "Silva Borges" may be written as "Borges, Hudson Silva", and "Li" is not "Williams".
  const authors = wordsOf(fieldValue(entry, 'author'));
  if (authors.length && work.match) {
    // The name is not split, so look for the family name of the entry in it.
    const family = wordsOf(formatNames(fieldValue(entry, 'author')).split(/,| and /)[0]);
    const name = wordsOf(work.match.firstAuthor);
    return family.length > 0 && family.every((word) => name.includes(word));
  }
  const first = wordsOf(withoutHtml(work.author?.[0]?.family ?? work.author?.[0]?.name));
  return !authors.length || (first.length > 0 && first.every((word) => authors.includes(word)));
}

const toLatex = (text: string) =>
  withoutHtml(text)
    .replace(/[\\{}]/g, '')
    .replace(/[&%$#_]/g, '\\$&')
    .replace(/\s+/g, ' ')
    .trim();

const formatPeople = (people: Person[] = []) =>
  people
    .map(
      ({ family, given, suffix, name }) =>
        family && given
          ? [family, suffix, given].filter(Boolean).map(toLatex).join(', ')
          : `{${toLatex(family ?? name ?? '')}}` // Braces keep a single name in one piece.
    )
    .filter((person) => person !== '{}')
    .join(' and ');

function toFields(work: Work): Partial<Record<BibtexFieldType, string>> {
  const containers = work['container-title'] ?? [];
  const isArticle = work.type === 'journal-article';
  const isPart = PARTS.includes(work.type);
  const month = (work['published-print'] ?? work.published)?.['date-parts']?.[0]?.[1];
  // Articles that are not in an issue yet come as "1-1".
  const pages = (work.page === '1-1' ? undefined : work.page) ?? work['article-number'];

  const values: Partial<Record<BibtexFieldType, string | undefined>> = {
    title: fullTitle(work),
    journal: isArticle ? containers[0] : undefined,
    booktitle: isPart ? containers.at(-1) : undefined,
    // The series comes before the title of the book.
    series: isArticle || (isPart && containers.length < 2) ? undefined : containers[0],
    year: yearOf(work)?.toString(),
    month: MONTHS[month - 1],
    volume: work.volume,
    number: work.issue,
    pages: pages && writeDashes(pages),
    edition: work['edition-number'],
    publisher: work.publisher,
    address: work['publisher-location'],
    school: work.institution?.[0]?.name,
    institution: work.institution?.[0]?.name,
  };

  return Object.fromEntries(
    [
      ...Object.entries(values).map(([name, value]) => [name, toLatex(value ?? '')]),
      ['author', formatPeople(work.author)],
      ['editor', formatPeople(work.editor)],
      // As it is, since escaping would change it.
      ['doi', work.DOI],
    ]
      .filter(([, value]) => value)
      .map(([name, value]) => [name, `{${value}}`])
  );
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** Line with the first keys and the number of the others, or undefined without any */
export function listEntries(label: string, entries: EntryNode[]): string | undefined {
  if (!entries.length) return undefined;
  const keys = entries.slice(0, 3).map(({ key }) => key || '(no key)');
  const others = entries.length - keys.length;
  return `${label}: ${keys.join(', ')}${others ? ` and ${others} more` : ''}`;
}

/** BibTeX source of the fields of the work that is the entry, by field name, if it is there */
export function findFields(
  entry: EntryNode,
  works: Work[],
  resolveField: FieldResolver = fieldValue
): Record<string, string> | undefined {
  const doi = doiOf(entry)?.toLowerCase();
  const venue = resolveField(entry, 'journal') || resolveField(entry, 'booktitle');
  const matches = works.filter((candidate) =>
    doi
      ? // OpenAlex finds a preprint by its DOI, but answers with the version published later.
        !candidate.match || candidate.match.doi === doi
      : isSameWork(entry, candidate, resolveField)
  );
  // The same text in two journals passes all the checks. The first one wins a tie.
  const work = venue
    ? maxBy(matches, (candidate) =>
        similarity(plain(venue), plain(withoutHtml(candidate['container-title']?.at(-1))))
      )
    : matches[0];
  return work && toFields(work);
}

/** Fields in the answers so far, where the first sources win, or undefined if none has the entry */
export function findAllFields(
  entry: EntryNode,
  urls: string[],
  works: Map<string, Work[]>,
  resolveField?: FieldResolver
): Record<string, string> | undefined {
  const found = urls.flatMap((url) => {
    try {
      return findFields(entry, works.get(url) ?? [], resolveField) ?? [];
    } catch (error) {
      // One bad record must not lose the fields of the others.
      console.error(error);
      return [];
    }
  });
  return found.length ? Object.assign({}, ...found.reverse()) : undefined;
}

/** OpenAlex has a daily quota, and its DOIs are not used, as it merges versions */
const isWorthAsking = (url: string, missing: unknown[]) =>
  sourceOf(url) !== 'OpenAlex' || missing.some((names) => names !== DOI_FIELD);

/**
 * Searches each item, one address at a time, until no field is missing. Adds the answers to the
 * works and returns the names of the sources that failed.
 */
export async function searchWorks<T extends { urls: string[]; notFound: () => unknown[] }>(
  items: T[],
  works: Map<string, Work[]>,
  signal: AbortSignal,
  onProgress: (item: T, index: number) => void
): Promise<string[]> {
  const tried = new Set<string>();
  /** Failures in a row of each source that has failed */
  const failures = new Map<string, number>();
  // Refusals may be brief, but do not insist on a source that is down or has a quota.
  const isDown = (source: string) => failures.get(source) >= 3;

  for (const [index, item] of items.entries()) {
    for (const url of item.urls) {
      if (signal.aborted) return [];
      const missing = item.notFound();
      if (!missing.length) break;
      if (!isWorthAsking(url, missing)) continue;
      const source = sourceOf(url);
      if (works.has(url) || tried.has(url) || isDown(source)) continue;
      onProgress(item, index);
      // Crossref, where doi.org also leads, allows one search per second, one request at a time.
      if (tried.size) await new Promise((resolve) => setTimeout(resolve, 1000));
      if (signal.aborted) return [];
      tried.add(url);
      try {
        works.set(url, await fetchWorks(url, signal));
        if (failures.has(source)) failures.set(source, 0);
      } catch {
        if (signal.aborted) return [];
        failures.set(source, (failures.get(source) ?? 0) + 1);
      }
    }
  }
  return [...failures.keys()];
}

/** Entries that the config normalizes, with what is needed to search for their missing fields */
export function lookupEntries(
  ast: RootNode,
  { entries, normalizer: { addDoi } }: BibtexNormalizerConfig,
  works: Map<string, Work[]>,
  findCached: (entry: EntryNode) => Record<string, string> | undefined = () => undefined
) {
  const resolveField = createFieldResolver(ast);
  return ast.children.flatMap((child) => {
    const entry = child instanceof BlockNode && child.block;
    if (!(entry instanceof EntryNode)) return [];
    const rules = entries.find((e) => e.entry === entry.parent.command.trim().toLowerCase());
    if (!rules?.normalize) return [];
    const { requiredFields } = rules;
    const missingRequired = () => missingFields(entry, requiredFields, resolveField);
    const requiredBefore = missingRequired().length;
    const cached = findCached(entry);
    if (cached) restoreFields(entry, requiredFields, cached, resolveField);
    const allUrls = lookupUrls(entry, resolveField, rules);
    // Not inherited, as the one of the crossref entry is of the whole book.
    const lacksDoi = () =>
      addDoi && allUrls.length > 0 && !fieldValue(entry, 'doi') && !doiOf(entry);
    const missing = () => [...missingRequired(), ...(lacksDoi() ? [DOI_FIELD] : [])];
    // Without a DOI, the first is Crossref, which registers most of them. Many works have none, so
    // the others are not asked only for it.
    const urls = missingRequired().length ? allUrls : allUrls.slice(0, 1);
    const find = () => findAllFields(entry, urls, works, resolveField);
    return {
      entry,
      urls,
      missing,
      find,
      /** Missing fields that no answer has so far */
      notFound: () => {
        const fields = find() ?? {};
        return missing().filter((names) => !names.some((name) => fields[name]));
      },
      /** Number of fields missing in the text, where the ones from the cache are not yet */
      missingBefore: requiredBefore + (lacksDoi() ? 1 : 0),
      restore: (fields: Record<string, string>) => {
        restoreFields(entry, requiredFields, fields, resolveField);
        if (lacksDoi()) restoreFields(entry, ['doi'], fields, fieldValue);
      },
    };
  });
}

export const addedText = (fields: number, entries: number) =>
  fields
    ? `${plural(fields, 'field')} added to ${plural(entries, 'entry', 'entries')}`
    : 'No fields added';

/** Adds the fields in the answers to the entries, and tells how many and what is still missing */
export function addFoundFields(
  entries: ReturnType<typeof lookupEntries>,
  works: Map<string, Work[]>
): { added: number; summary: string[] } {
  let added = 0;
  let changed = 0;
  const skipped: EntryNode[] = [];
  const unmatched: EntryNode[] = [];
  const partial: EntryNode[] = [];
  const unfinished: EntryNode[] = [];
  const withoutDoi: EntryNode[] = [];
  for (const { entry, urls, missing, missingBefore, find, restore } of entries) {
    if (missing().length) {
      const fields = find();
      const answers = urls.filter((url) => works.has(url)).length;
      if (fields) restore(fields);
      const left = missing();
      if (!answers) skipped.push(entry);
      else if (left.length) {
        if (urls.some((url) => !works.has(url) && isWorthAsking(url, left))) unfinished.push(entry);
        else if (left.every((names) => names === DOI_FIELD)) withoutDoi.push(entry);
        else (fields ? partial : unmatched).push(entry);
      }
    }
    const count = missingBefore - missing().length;
    added += count;
    if (count) changed++;
  }

  return {
    added,
    summary: compact([
      addedText(added, changed),
      listEntries('Fields not found', partial),
      listEntries('No match', unmatched),
      listEntries('DOI not found', withoutDoi),
      listEntries('Not searched everywhere', unfinished),
      listEntries('Not searched', skipped),
    ]),
  };
}

/** The added is the number of fields */
export type TextChange = {
  from: number;
  to: number;
  before: string;
  insert: string;
  added: number;
};

/**
 * Changes that write in the text the fields in the answers, in all its entries or only in the ones
 * searched at the address. The entries without new fields stay as they are.
 */
export function completionChanges(
  text: string,
  config: BibtexNormalizerConfig,
  works: Map<string, Work[]>,
  findCached?: Parameters<typeof lookupEntries>[3],
  address?: string
): TextChange[] {
  const entries = lookupEntries(generateAST(text), config, works, findCached).filter(
    ({ urls }) => !address || urls[0] === address
  );
  addFoundFields(entries, works);
  return entries
    .filter(({ missing, missingBefore }) => missing().length < missingBefore)
    .map(({ entry: { parent }, missing, missingBefore }) => {
      const { init: from, end: to = text.length } = parent;
      return {
        from,
        to,
        before: text.slice(from, to),
        insert: normalize(parent, config),
        added: missingBefore - missing().length,
      };
    });
}
