import { defaultHighlightStyle, getIndentation } from '@codemirror/language';
import { classHighlighter, highlightTree } from '@lezer/highlight';
import { EditorState } from '@uiw/react-codemirror';
import { describe, expect, it } from 'vitest';

import { bibtexLanguage } from './language';

function highlight(text: string, highlighter = classHighlighter as typeof defaultHighlightStyle) {
  const tokens: Record<string, string> = {};
  highlightTree(bibtexLanguage.parser.parse(text), highlighter, (from, to, classes) => {
    tokens[text.slice(from, to)] = classes;
  });
  return tokens;
}

describe('bibtexLanguage', () => {
  it.each([
    ['in braces', '@article{key, title = {T}, month = jan}'],
    ['in parentheses', '@article(key, title = {T}, month = jan)'],
    ['with the key on the next line', '@article{\n  key,\n  title = {T},\n  month = jan\n}'],
    ['after a text', 'Some text\n@article{key, title = {T}, month = jan}'],
    ['after a comment', '@Comment{jabref-meta: x;}\n@article{key, title = {T}, month = jan}'],
  ])('highlights an entry %s', (_, text) => {
    expect(highlight(text)).toMatchObject({
      '@article': 'tok-variableName2',
      key: 'tok-labelName',
      title: 'tok-keyword',
      T: 'tok-string',
      jan: 'tok-variableName',
    });
  });

  it('gives a color of the default theme to types, keys, fields and values', () => {
    const colored = highlight('@article{key, title = {T}, year = 2020}', defaultHighlightStyle);
    expect(Object.keys(colored).sort()).toEqual([
      '2020',
      '@article',
      'key',
      'title',
      'year',
      '{T}',
    ]);
  });

  it('keeps the indentation of the line on Enter', () => {
    const doc = '@article{key,\n  title = {T},\n}';
    const state = EditorState.create({ doc, extensions: [bibtexLanguage] });
    // Null tells CodeMirror to copy the indentation of the line.
    expect(getIndentation(state, doc.indexOf(',\n}') + 1)).toBeNull();
  });
});
