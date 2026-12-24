import { describe, expect, test } from 'vitest';

import { BibTeXSyntaxError, generateAST } from './bibtex/parser';
import { syntaxErrorDiagnostic, syntaxErrorMessage } from './syntax-error';

const syntaxError = (input: string): BibTeXSyntaxError => {
  try {
    generateAST(input);
  } catch (error) {
    return error;
  }
};

test.each([
  ['@misc{k\n a={x}}', 'missing comma after the key'],
  ['@misc{k, a={x} b={y}}', 'missing comma before "b"'],
  ['@misc{k, a="x"\n b={y}}', 'missing comma before "b"'],
  ['@misc{k, a=2020 b={y}}', 'missing comma before "b"'],
  ['@misc{k, a=,}', 'missing value before ","'],
  ['@misc{k, a={x} # }', 'missing value before "}"'],
  ['@misc{k, a {x}}', 'missing "=" before "{"'],
  ['@misc{k, a={x}\n@misc{j}', 'missing "}" before "@"'],
  ['@misc{k, a={x},\n@misc{j}', 'missing "}" before "@misc"'],
  ['@misc{k, a={x},\n% note\n@misc{j}', 'missing "}" before "@misc"'],
  ['@misc(k, a={x}\n@misc(j)', 'missing ")" before "@"'],
  ['@misc(k, a={x},\n@misc(j)', 'missing ")" before "@misc"'],
  ['@misc{k, a={x}\n über={y}}', 'missing comma before "ü"'],
  ['@misc{k, @a[1]={x}}', 'unexpected "["'],
  ['@misc{={x}}', 'unexpected "="'],
  ['@misc{k, {x}}', 'unexpected "{"'],
  ['@misc{k, a=={x}}', 'unexpected "="'],
  ['@misc{k, a={x} {y}}', 'unexpected "{"'],
  ['@misc{k, a="x}"}', 'unexpected "}"'],
])('the cause of the error in %j is %s', (input, cause) => {
  expect(
    syntaxErrorMessage(syntaxError(input)).replace(/^Syntax error at line \d+, column \d+: /, '')
  ).toBe(cause);
});

describe('syntaxErrorDiagnostic', () => {
  test('marks the unexpected character, even when it is the last one', () => {
    const input = '@misc{k, a=}';
    expect(syntaxErrorDiagnostic(syntaxError(input), input.length)).toEqual({
      from: 11,
      to: 12,
      severity: 'error',
      message: 'Syntax error at line 1, column 12: missing value before "}"',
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
