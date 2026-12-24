/**
 * @author Hudson Silva Borges
 */
import { type FieldResolver, fieldValue } from './bibtex/crossref';
import type { BibtexEntryType, BibtexFieldType } from './bibtex/definitions';
import { formatNames } from './bibtex/names';
import type { EntryNode } from './bibtex/parser';
import { similarity } from './entry-cache';

const API = 'https://api.crossref.org/works';

type Person = { given?: string; family?: string; suffix?: string; name?: string };
type PartialDate = { 'date-parts'?: number[][] };

/** The part of a Crossref record that is used here */
export type Work = {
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
};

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

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

/** Text of a Crossref value, which may have HTML in it */
const withoutHtml = (text = '') =>
  text
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

/** Text of a BibTeX value without commands, braces and accents */
const plain = (value = '') =>
  value
    .replace(/\\[a-z]+\s*(?=\{)/gi, '')
    .replace(/\\['"`^~=.]/g, '')
    .replace(/[\\{}]/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();

function doiOf(entry: EntryNode): string | undefined {
  const url = fieldValue(entry, 'url');
  const source = fieldValue(entry, 'doi') || (/\bdoi\.org\//i.test(url) ? url : '');
  return source.replace(/[\\{}]/g, '').match(/\b10\.\d{4,9}\/\S+/)?.[0];
}

/** Address that searches the entry on Crossref, or undefined when it has too little to go by */
export function lookupUrl(
  entry: EntryNode,
  resolveField: FieldResolver = fieldValue
): string | undefined {
  const doi = doiOf(entry);
  if (doi) return `${API}/${encodeURIComponent(doi)}`;

  const [title, ...archive] = [
    'title',
    'journal',
    'journaltitle',
    'archiveprefix',
    'eprinttype',
  ].map((name) => plain(fieldValue(entry, name)));
  // Formatted, so that normalizing the entry does not change the address.
  const author = plain(formatNames(fieldValue(entry, 'author') ?? ''));
  // A title alone is not enough to tell works apart.
  if (!title || !(author || resolveField(entry, 'year'))) return undefined;
  if (!WORK_TYPES[entry.parent.command.trim().toLowerCase()]) return undefined;
  // Crossref has no preprints from arXiv, only the later version, with another volume and pages.
  if (archive.some((name) => /\barxiv\b|^corr$/i.test(name))) return undefined;

  const query = `${title} ${author.slice(0, 100)}`.trim();
  return `${API}?${new URLSearchParams({ 'query.bibliographic': query, rows: '5' })}`;
}

export async function fetchWorks(url: string, signal: AbortSignal): Promise<Work[]> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
  });
  // A malformed DOI, or one from another agency, such as DataCite.
  if (response.status === 400 || response.status === 404) return [];
  if (!response.ok) throw new Error(`Crossref answered ${response.status}`);
  const { message } = await response.json();
  return message.items ?? [message];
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

  // The online and the print versions may be a year apart.
  const year = Number(resolveField(entry, 'year'));
  if (year && !(Math.abs(year - yearOf(work)) <= 1)) return false;

  // By word, as "Silva Borges" may be written as "Borges, Hudson Silva", and "Li" is not "Williams".
  const authors = wordsOf(fieldValue(entry, 'author'));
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
    pages: pages?.replace(/\s*[-–]+\s*/g, '--'),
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
    ]
      .filter(([, value]) => value)
      .map(([name, value]) => [name, `{${value}}`])
  );
}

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
  const work = doiOf(entry)
    ? works[0]
    : works.find((candidate) => isSameWork(entry, candidate, resolveField));
  return work && toFields(work);
}
