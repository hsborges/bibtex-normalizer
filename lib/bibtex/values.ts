/** Three-letter macros that every BibTeX style defines */
export const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

const MONTH_NAMES =
  'january february march april may june july august september october november december'.split(
    ' '
  );

export const DOI = /\b10\.\d{4,9}\/\S+/;

/** The DOI in an address of doi.org, where some of its characters may be encoded */
export const doiOfUrl = (url = ''): string | undefined =>
  url
    // Only braces around a single character, as in {\_}. The others end the address, as in \href.
    .replace(/\{(\\?[^{}])\}/g, '$1')
    .replace(/\\/g, '')
    .replace(/%(?:2[89f]|3[abce])/gi, decodeURIComponent)
    .match(/\bdoi\.org\/(10\.\d{4,9}\/[^\s?#{}]*[^\s?#{}.,;])/i)?.[1];

/** Text of a BibTeX value without commands, braces and accents */
export const plain = (value = '') =>
  value
    .replace(/\\[a-z]+\s*(?=\{)/gi, '')
    .replace(/\\['"`^~=.]/g, '')
    .replace(/[\\{}]/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();

// A page may have letters around it (e1234, 12B), or a section or article number (1.10, 23:1).
const PAGE = String.raw`[a-z]*\d+(?:[.:]\d+)?[a-z]?`;
const RANGE = String.raw`${PAGE}(?:\s*[-–—]+\s*${PAGE}|\+)?`;
const PAGE_LIST = new RegExp(String.raw`^${RANGE}(?:\s*,\s*${RANGE})*$`, 'i');

/** Macro of a month given by its name, abbreviation or number, or undefined when it is not one */
export function monthMacro(text: string): string | undefined {
  if (/^\d+$/.test(text)) return MONTHS[Number(text) - 1];
  const name = text.toLowerCase().replace(/\.$/, '');
  return MONTHS[
    name === 'sept' ? 8 : MONTH_NAMES.findIndex((m) => m === name || m.slice(0, 3) === name)
  ];
}

// The lookbehind keeps long runs of spaces from being searched again from each of them.
export const writeDashes = (pages: string) => pages.replace(/(?:(?<!\s)\s+)?[-–—]+\s*/g, '--');

/** Writes the ranges with "--", unless the dashes may be part of the page numbers, as in A-1 */
export const formatPages = (pages: string) => (PAGE_LIST.test(pages) ? writeDashes(pages) : pages);

/** Removes the "Proceedings of the" that starts the name of an event, which may be in braces */
export const formatBooktitle = (booktitle: string) =>
  booktitle.replace(/^(?:\{*proceedings\s+of\s+the\s+)+(?=[^\s}])/i, (prefix) =>
    prefix.replace(/[^{]/g, '')
  );

/** Removes the address or the "doi:" before a DOI */
export const formatDoi = (doi: string) =>
  doi.replace(
    new RegExp(String.raw`^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)+(?=${DOI.source})`, 'i'),
    ''
  );
