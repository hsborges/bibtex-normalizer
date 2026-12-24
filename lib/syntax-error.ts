/**
 * @author Hudson Silva Borges
 */
import type { Diagnostic } from '@codemirror/lint';

import type { BibTeXSyntaxError } from './bibtex/parser';

export const syntaxErrorTitle = ({ line, column }: BibTeXSyntaxError) =>
  `Syntax error at line ${line}, column ${column}`;

export function syntaxErrorDiagnostic(error: BibTeXSyntaxError, docLength: number): Diagnostic {
  const found = error.char ? `"${error.char}"` : 'end of the text';
  return {
    from: Math.min(error.pos, docLength),
    to: Math.min(error.pos + 1, docLength),
    severity: 'error',
    message: `${syntaxErrorTitle(error)}: unexpected ${found}`,
  };
}
