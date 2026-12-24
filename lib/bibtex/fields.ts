/**
 * @author Hudson Silva Borges
 */
import type { BibtexFieldDefinition } from './definitions';

export const Abstract: BibtexFieldDefinition = {
  name: 'abstract',
  description: 'The abstract of the work.',
};

export const Address: BibtexFieldDefinition = {
  name: 'address',
  description:
    'Usually the address of the publisher or other type of institution. For major publishing houses, van Leunen recommends omitting the information entirely. For small publishers, on the other hand, you can help the reader by giving the complete address.',
};

export const Annote: BibtexFieldDefinition = {
  name: 'annote',
  description:
    'An annotation. It is not used by the standard bibliography styles, but may be used by others that produce an annotated bibliography.',
};

export const Archiveprefix: BibtexFieldDefinition = {
  name: 'archiveprefix',
  description: 'The archive that holds the eprint, such as arXiv.',
};

export const Articleno: BibtexFieldDefinition = {
  name: 'articleno',
  description: 'The article number, which some publishers, such as ACM, use instead of pages.',
};

export const Author: BibtexFieldDefinition = {
  name: 'author',
  description: 'The name(s) of the author(s), in BibTeX name format.',
};

export const Booktitle: BibtexFieldDefinition = {
  name: 'booktitle',
  description:
    'Title of a book, part of which is being cited. See the LATEX book for how to type titles. For book entries, use the title field instead.',
};

export const Chapter: BibtexFieldDefinition = {
  name: 'chapter',
  description: 'A chapter (or section or whatever) number.',
  validator: /^(\d+|[a-z]|[ivxlcdm]+)(\.\d+)*$/i,
};

export const Crossref: BibtexFieldDefinition = {
  name: 'crossref',
  description: 'The database key of the entry being cross referenced.',
};

// biome-ignore lint/suspicious/noShadowRestrictedNames: fields are looked up by export name
export const Date: BibtexFieldDefinition = {
  name: 'date',
  description:
    'The publication date in BibLaTeX, such as 2020-05-01. The standard styles need the year field.',
};

export const Doi: BibtexFieldDefinition = {
  name: 'doi',
  description: 'The Digital Object Identifier of the work.',
};

export const Edition: BibtexFieldDefinition = {
  name: 'edition',
  description:
    "The edition of a book--for example, ``Second''. This should be an ordinal, and should have the first letter capitalized, as shown here; the standard styles convert to lower case when necessary.",
};

export const Editor: BibtexFieldDefinition = {
  name: 'editor',
  description:
    'Name(s) of editor(s), typed as indicated in the LATEX book. If there is also an author field, then the editor field gives the editor of the book or collection in which the reference appears.',
};

export const Eprint: BibtexFieldDefinition = {
  name: 'eprint',
  description: 'The identifier of the work in an electronic archive, such as 1706.03762.',
};

export const Eprintclass: BibtexFieldDefinition = {
  name: 'eprintclass',
  description: 'The same as primaryclass, in BibLaTeX.',
};

export const Eprinttype: BibtexFieldDefinition = {
  name: 'eprinttype',
  description: 'The same as archiveprefix, in BibLaTeX.',
};

export const Howpublished: BibtexFieldDefinition = {
  name: 'howpublished',
  description: 'How something strange has been published. The first word should be capitalized.',
};

export const Institution: BibtexFieldDefinition = {
  name: 'institution',
  description: 'The sponsoring institution of a technical report.',
};

export const Isbn: BibtexFieldDefinition = {
  name: 'isbn',
  description: 'The International Standard Book Number.',
};

export const Issn: BibtexFieldDefinition = {
  name: 'issn',
  description: 'The International Standard Serial Number of a journal or series.',
};

export const Journal: BibtexFieldDefinition = {
  name: 'journal',
  description: 'A journal name. Abbreviations are provided for many journals; see the Local Guide.',
};

export const Journaltitle: BibtexFieldDefinition = {
  name: 'journaltitle',
  description: 'The journal name in BibLaTeX. The standard styles need the journal field.',
};

export const Key: BibtexFieldDefinition = {
  name: 'key',
  description:
    "Used for alphabetizing, cross referencing, and creating a label when the ``author'' information (described in Section 4) is missing. This field should not be confused with the key that appears in the cite command and at the beginning of the database entry.",
};

export const Keywords: BibtexFieldDefinition = {
  name: 'keywords',
  description: 'Keywords that describe the work.',
};

export const Month: BibtexFieldDefinition = {
  name: 'month',
  description:
    'The month in which the work was published or, for an unpublished work, in which it was written. You should use the standard three-letter abbreviation, as described in Appendix B.1.3 of the LATEX book.',
  validator: /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$/i,
};

export const Note: BibtexFieldDefinition = {
  name: 'note',
  description:
    'Any additional information that can help the reader. The first word should be capitalized.',
};

// biome-ignore lint/suspicious/noShadowRestrictedNames: fields are looked up by export name
export const Number: BibtexFieldDefinition = {
  name: 'number',
  description:
    'The number of a journal, magazine, technical report, or of a work in a series. An issue of a journal or magazine is usually identified by its volume and number; the organization that issues a technical report usually gives it a number; and sometimes books are given numbers in a named series.',
};

export const Organization: BibtexFieldDefinition = {
  name: 'organization',
  description: 'The organization that sponsors a conference or that publishes a manual.',
};

export const Pages: BibtexFieldDefinition = {
  name: 'pages',
  description:
    "One or more page numbers or range of numbers, such as 42-111 or 7,41,73-97 or 43+ (the `+' in this last example indicates pages following that don't form a simple range). To make it easier to maintain Scribe-compatible databases, the standard styles convert a single dash (as in 7-33) to the double dash used in TEX to denote number ranges (as in 7-33).",
  // Comma-separated pages or ranges; a page may be a roman numeral, have letters around it (e1234, 12B),
  // or follow the number of an article or chapter (23:1, 1.10).
  validator:
    /^(([a-z]*\d+[a-z]?([.:]\d+)?|[ivxlcdm]+)(\s*(--?|–)\s*([a-z]*\d+[a-z]?([.:]\d+)?|[ivxlcdm]+)|\+)?(\s*,\s*(?!$)|$))+$/i,
};

export const Primaryclass: BibtexFieldDefinition = {
  name: 'primaryclass',
  description: 'The subject class of the eprint in its archive, such as cs.SE.',
};

export const Publisher: BibtexFieldDefinition = {
  name: 'publisher',
  description: "The publisher's name.",
};

export const School: BibtexFieldDefinition = {
  name: 'school',
  description: 'The name of the school where a thesis was written.',
};

export const Series: BibtexFieldDefinition = {
  name: 'series',
  description:
    'The name of a series or set of books. When citing an entire book, the the title field gives its title and an optional series field gives the name of a series or multi-volume set in which the book is published.',
};

export const Title: BibtexFieldDefinition = {
  name: 'title',
  description: "The work's title, typed as explained in the LATEX book.",
};

export const Type: BibtexFieldDefinition = {
  name: 'type',
  description: "The type of a technical report--for example, ``Research Note''.",
};

export const Url: BibtexFieldDefinition = {
  name: 'url',
  description: 'The web address of the work.',
};

export const Urldate: BibtexFieldDefinition = {
  name: 'urldate',
  description: 'The date on which the web address was last visited.',
};

export const Volume: BibtexFieldDefinition = {
  name: 'volume',
  description: 'The volume of a journal or multivolume book.',
  // A number (12, 12A, B12, XII), a range of them, or an arXiv identifier as in DBLP (abs/1706.03762).
  validator:
    /^(([a-z]*\d+[a-z]?|[ivxlcdm]+)(\s*(--?|–)\s*([a-z]*\d+[a-z]?|[ivxlcdm]+))?|([a-z.-]+\/)+\d+(\.\d+)?)$/i,
};

export const Year: BibtexFieldDefinition = {
  name: 'year',
  description:
    "The year of publication or, for an unpublished work, the year it was written. Generally it should consist of four numerals, such as 1984, although the standard styles can handle any year whose last four nonpunctuation characters are numerals, such as `(about 1984)'.",
  validator: /(^|\D)\d{4}\W*$/,
};
