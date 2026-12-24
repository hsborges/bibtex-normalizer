import { describe, expect, test } from 'vitest';

import { BibTeXSyntaxError, generateAST } from './bibtex/parser';
import { syntaxErrorDiagnostic } from './syntax-error';

const syntaxError = (input: string): BibTeXSyntaxError => {
  try {
    generateAST(input);
  } catch (error) {
    return error;
  }
};

describe('syntaxErrorDiagnostic', () => {
  test('marks the unexpected character, even when it is the last one', () => {
    const input = '@misc{k, a=}';
    expect(syntaxErrorDiagnostic(syntaxError(input), input.length)).toEqual({
      from: 11,
      to: 12,
      severity: 'error',
      message: 'Syntax error at line 1, column 12: unexpected "}"',
    });
  });

  test('stays inside the document when the text ends too early', () => {
    const input = '@misc{k';
    const error = new BibTeXSyntaxError(input, generateAST(input), input.length, 1, 8);
    expect(syntaxErrorDiagnostic(error, input.length)).toMatchObject({
      from: 7,
      to: 7,
      message: 'Syntax error at line 1, column 8: unexpected end of the text',
    });
  });
});
