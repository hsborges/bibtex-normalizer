/**
 * @author Hudson Silva Borges
 */
import type { Diagnostic } from '@codemirror/lint';

import type { BibTeXSyntaxError } from './bibtex/parser';

export const syntaxErrorTitle = ({ line, column }: BibTeXSyntaxError) =>
  `Syntax error at line ${line}, column ${column}`;

function syntaxErrorCause({ node, char }: BibTeXSyntaxError): string {
  if (!char) return 'unexpected end of the text';

  if (node.type === 'entry' && node.key && char === '=') return 'missing comma after the key';

  if (node.type === 'field') {
    // After a trailing comma, the next entry is read as a field name.
    if (node.name.startsWith('@')) return `missing "}" before "${node.name.trim()}"`;
    if (node.name && char === '{') return 'missing "=" before "{"';
  }

  if (node.type === 'concat') {
    if (node.canConsumeValue && /[,#})]/.test(char)) return `missing value before "${char}"`;
    if (!node.canConsumeValue && char === '@') return 'missing "}" before "@"';
    if (!node.canConsumeValue && /\w/.test(char)) return `missing comma before "${char}"`;
  }

  return `unexpected "${char}"`;
}

export const syntaxErrorMessage = (error: BibTeXSyntaxError) =>
  `${syntaxErrorTitle(error)}: ${syntaxErrorCause(error)}`;

export function syntaxErrorDiagnostic(error: BibTeXSyntaxError, docLength: number): Diagnostic {
  return {
    from: Math.min(error.pos, docLength),
    to: Math.min(error.pos + 1, docLength),
    severity: 'error',
    message: syntaxErrorMessage(error),
  };
}
