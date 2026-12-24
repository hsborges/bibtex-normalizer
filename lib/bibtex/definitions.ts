/**
 * @author Hudson Silva Borges
 */
export type BibtexFieldType =
  | 'abstract'
  | 'address'
  | 'annote'
  | 'archiveprefix'
  | 'author'
  | 'booktitle'
  | 'chapter'
  | 'crossref'
  | 'doi'
  | 'edition'
  | 'editor'
  | 'eprint'
  | 'howpublished'
  | 'institution'
  | 'isbn'
  | 'issn'
  | 'journal'
  | 'key'
  | 'keywords'
  | 'month'
  | 'note'
  | 'number'
  | 'organization'
  | 'pages'
  | 'primaryclass'
  | 'publisher'
  | 'school'
  | 'series'
  | 'title'
  | 'type'
  | 'url'
  | 'urldate'
  | 'volume'
  | 'year';

export type BibtexEntryType =
  | 'article'
  | 'book'
  | 'booklet'
  | 'conference'
  | 'inbook'
  | 'incollection'
  | 'inproceedings'
  | 'manual'
  | 'mastersthesis'
  | 'misc'
  | 'phdthesis'
  | 'proceedings'
  | 'techreport'
  | 'unpublished';

export type BibtexEntryDefinition = {
  name: BibtexEntryType;
  description?: string;
  requiredFields: (BibtexFieldType | [BibtexFieldType, BibtexFieldType])[];
  optionalFields?: (BibtexFieldType | [BibtexFieldType, BibtexFieldType])[];
};

export type BibtexFieldDefinition = {
  name: BibtexFieldType;
  description?: string;
  validator?: RegExp;
};
