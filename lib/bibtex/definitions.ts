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
  /** In a group, such as ['author', 'editor'], any of the fields is enough */
  requiredFields: (BibtexFieldType | BibtexFieldType[])[];
  optionalFields?: (BibtexFieldType | BibtexFieldType[])[];
  /** Fields that are not asked for, but neither reported nor removed when present */
  keptFields?: BibtexFieldType[];
};

export type BibtexFieldDefinition = {
  name: BibtexFieldType;
  description?: string;
  validator?: RegExp;
};
