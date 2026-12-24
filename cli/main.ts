import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import lint from '../lib/bibtex/linter';
import normalize from '../lib/bibtex/normalizer';
import { BibTeXSyntaxError, generateAST } from '../lib/bibtex/parser';
import { syntaxErrorCause } from '../lib/syntax-error';
import { DEFAULT } from '../providers/ConfigProfiles';
import type { BibtexNormalizerConfig } from '../providers/ConfigProvider';

const USAGE = `Usage: bibtex-normalizer [--check | --write] [--keep-fields] <file.bib>...

Prints the normalized files, using the default rules of the app. Fields that are not needed, such as
abstract, note and month, are removed.

  --check        List the problems instead, and fail if there are errors or a file is not normalized
  --write        Save the normalized text in the files instead of printing it
  --keep-fields  Do not remove any field
  --help         Show this message
`;

function parse(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      check: { type: 'boolean' },
      write: { type: 'boolean' },
      'keep-fields': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) return { ...values, files: [] };
  if (values.check && values.write) throw new Error('Use either --check or --write');
  if (!positionals.length) throw new Error('No file given');
  return { ...values, files: positionals };
}

/** Lists the problems of the file and tells whether it has no errors and is normalized */
function check(
  file: string,
  text: string,
  normalized: string,
  { normalizer: { clearEntries }, entries }: BibtexNormalizerConfig
): boolean {
  // The infos are the fields to remove, which explain why a file is not normalized.
  const problems = lint(generateAST(text), entries).filter(
    (p) => clearEntries || p.severity !== 'info'
  );
  for (const { from, severity, message } of problems) {
    const before = text.slice(0, from).split('\n');
    console.error(`${file}:${before.length}:${before.at(-1).length + 1}: ${severity}: ${message}`);
  }
  if (text !== normalized)
    console.error(
      `${file}: error: not normalized, run with --write${clearEntries ? '' : ' --keep-fields'}`
    );
  return text === normalized && !problems.some((p) => p.severity === 'error');
}

/** Runs the command and returns its exit code */
export function main(args: string[]): number {
  let options: ReturnType<typeof parse>;
  try {
    options = parse(args);
  } catch (error) {
    console.error(`${error.message}\n\n${USAGE}`);
    return 1;
  }

  if (options.help) process.stdout.write(USAGE);

  const config: BibtexNormalizerConfig = {
    ...DEFAULT,
    normalizer: { ...DEFAULT.normalizer, clearEntries: !options['keep-fields'] },
  };

  let exitCode = 0;
  const printed: string[] = [];
  for (const file of options.files) {
    try {
      // Fatal, or saving a file in another encoding would destroy its accented letters.
      const text = new TextDecoder('utf-8', { fatal: true })
        .decode(readFileSync(file))
        .replace(/\r\n?/g, '\n');
      const normalized = normalize(generateAST(text), config);

      if (options.check) {
        if (!check(file, text, normalized, config)) exitCode = 1;
      } else if (!options.write) printed.push(normalized);
      else if (text !== normalized) writeFileSync(file, normalized);
    } catch (error) {
      exitCode = 1;
      if (error instanceof BibTeXSyntaxError)
        console.error(
          `${file}:${error.line}:${error.column}: error: syntax error, ${syntaxErrorCause(error)}`
        );
      else console.error(`${file}: error: ${error.message}`);
    }
  }
  // A normalized text may end without a line break, which would join it to the next one.
  process.stdout.write(printed.join('\n'));
  return exitCode;
}
