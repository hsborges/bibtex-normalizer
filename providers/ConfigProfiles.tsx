import type { BibtexFieldType } from '../lib/bibtex/definitions';
import * as BibtexEntries from '../lib/bibtex/entries';
import * as BibtexFields from '../lib/bibtex/fields';
import type { BibtexNormalizerConfig } from './ConfigProvider';

export const MINIMAL: BibtexNormalizerConfig = {
  normalizer: {
    useBraces: true,
    clearEntries: true,
    autoFormatFields: true,
    addDoi: true,
    preserveNames: {
      enabled: true,
      names: ['YouTube', 'Facebook', 'Instagram', 'Twitter', 'GitHub'],
    },
  },
  entries: Object.values(BibtexEntries).map((entry) => ({
    entry: entry.name,
    normalize: true,
    requiredFields: entry.requiredFields,
    validators: Object.values(BibtexFields).reduce(
      (memo, field) => ({
        ...memo,
        ...(field.validator ? { [field.name]: field.validator } : {}),
      }),
      {} as Record<BibtexFieldType, RegExp>
    ),
  })),
};

export const DEFAULT: BibtexNormalizerConfig = {
  ...MINIMAL,
  entries: MINIMAL.entries.map((entry) => {
    switch (entry.entry) {
      case 'article':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat([['pages', 'articleno'], 'volume']),
        };

      case 'booklet':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat(['author', 'year']),
        };

      case 'manual':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat([['author', 'organization'], 'year']),
        };

      case 'conference':
      case 'inproceedings':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat([['pages', 'articleno']]),
        };

      case 'incollection':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat(['pages']),
        };

      case 'misc':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat([
            'year',
            'title',
            'author',
            ['howpublished', 'eprint', 'doi', 'url'],
          ]),
        };

      case 'unpublished':
        return {
          ...entry,
          requiredFields: entry.requiredFields.concat(['year']),
        };

      default:
        return entry;
    }
  }),
};
