import { indentNodeProp, LRLanguage } from '@codemirror/language';
import { styleTags, tags } from '@lezer/highlight';
import { parser } from '@lezer-grammars/bibtex';

/** BibTeX for CodeMirror: only the colors, the problems come from the linter */
export const bibtexLanguage = LRLanguage.define({
  name: 'bibtex',
  parser: parser.configure({
    props: [
      // The default theme has no color for the original tag of the field names.
      styleTags({ EntryType: tags.special(tags.variableName), FieldName: tags.keyword }),
      // Without a rule, Enter would go to the first column instead of keeping the indentation.
      indentNodeProp.add({ Document: () => null }),
    ],
  }),
});
