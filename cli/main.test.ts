import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { main } from './main';

const MESSY = '@Misc{k, title={GitHub}, author={Ana Lima},\n year={2020}, howpublished={Zenodo}}\n';
const CLEAN = `@misc {k,
  author       = { Lima, Ana },
  title        = { {GitHub} },
  howpublished = { Zenodo },
  year         = 2020
}
`;

let dir: string;
let file: string;
let stdout: string;
let stderr: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'bn-cli-'));
  file = join(dir, 'refs.bib');
  stdout = '';
  stderr = '';
  vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    stdout += text;
    return true;
  });
  vi.spyOn(console, 'error').mockImplementation((text) => {
    stderr += `${text}\n`;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true });
});

test('prints the normalized text and leaves the file alone', () => {
  writeFileSync(file, MESSY);
  expect(main([file])).toBe(0);
  expect(stdout).toBe(CLEAN);
  expect(readFileSync(file, 'utf8')).toBe(MESSY);
});

test('prints several files without joining their lines', () => {
  const noted = join(dir, 'noted.bib');
  writeFileSync(noted, `${MESSY}% note\n`);
  writeFileSync(file, MESSY);
  expect(main([noted, file, file])).toBe(0);
  expect(stdout).toBe(`${CLEAN}% note\n${CLEAN}\n${CLEAN}`);
});

test('--check reads every file', () => {
  const clean = join(dir, 'clean.bib');
  writeFileSync(file, MESSY);
  writeFileSync(clean, CLEAN);
  expect(main(['--check', clean])).toBe(0);
  expect(stderr).toBe('');
  expect(main(['--check', file, clean])).toBe(1);
});

test('unnecessary fields are reported and removed, unless --keep-fields is given', () => {
  const noted = CLEAN.replace('2020\n', '2020,\n  note         = { x }\n');
  writeFileSync(file, noted);

  expect(main(['--check', '--keep-fields', file])).toBe(0);
  expect(main(['--write', '--keep-fields', file])).toBe(0);
  expect(stderr).toBe('');
  expect(readFileSync(file, 'utf8')).toBe(noted);

  expect(main(['--check', file])).toBe(1);
  expect(stderr).toBe(
    `${file}:6:3: info: Field "note" is not mandatory on @misc\n` +
      `${file}: error: not normalized, run with --write\n`
  );
  expect(main(['--write', file])).toBe(0);
  expect(readFileSync(file, 'utf8')).toBe(CLEAN);
});

test('--check --keep-fields does not suggest a command that removes fields', () => {
  writeFileSync(file, MESSY);
  expect(main(['--check', '--keep-fields', file])).toBe(1);
  expect(stderr).toContain('run with --write --keep-fields\n');
});

test('--check does not fail on a warning that normalizing leaves', () => {
  writeFileSync(file, '@Misc');
  expect(main(['--check', file])).toBe(0);
  expect(stderr).toContain('warning: ');
});

test('--help prints the usage', () => {
  expect(main(['--help'])).toBe(0);
  expect(stdout).toContain('Usage:');
});

test('--check fails until --write normalizes the file', () => {
  writeFileSync(file, MESSY);
  expect(main(['--check', file])).toBe(1);
  expect(stderr).toBe(
    `${file}:1:1: warning: BibTeX entries should be in lowercase letters\n` +
      `${file}: error: not normalized, run with --write\n`
  );
  expect(readFileSync(file, 'utf8')).toBe(MESSY);

  expect(main(['--write', file])).toBe(0);
  expect(readFileSync(file, 'utf8')).toBe(CLEAN);
  expect(main(['--check', file])).toBe(0);
  expect(stdout).toBe('');
});

test('--check fails on errors that normalizing does not fix', () => {
  writeFileSync(file, CLEAN.replace('year         = 2020', 'foo          = { x }'));
  expect(main(['--check', '--keep-fields', file])).toBe(1);
  expect(stderr).toBe(
    `${file}:1:1: error: Entry missing required field(s) "year"\n` +
      `${file}:5:3: error: Unknown BibTeX field\n`
  );
});

test('--check accepts a byte order mark and Windows line breaks', () => {
  writeFileSync(file, `\uFEFF${CLEAN.replaceAll('\n', '\r\n')}`);
  expect(main(['--check', file])).toBe(0);
});

test('a file that cannot be handled is kept, and the others are still written', () => {
  const latin1 = join(dir, 'latin1.bib');
  const broken = join(dir, 'broken.bib');
  const encoded = Buffer.from(MESSY.replace('Ana', 'José'), 'latin1');
  writeFileSync(latin1, encoded);
  writeFileSync(broken, '@misc{k, a={x} b={y}}');
  writeFileSync(file, MESSY);

  expect(main(['--write', latin1, broken, join(dir, 'none.bib'), file])).toBe(1);
  expect(stderr).toContain(`${latin1}: error: `);
  expect(stderr).toContain(`${broken}:1:16: error: syntax error, missing comma before "b"\n`);
  expect(stderr).toContain('ENOENT');
  expect(readFileSync(latin1)).toEqual(encoded);
  expect(readFileSync(broken, 'utf8')).toBe('@misc{k, a={x} b={y}}');
  expect(readFileSync(file, 'utf8')).toBe(CLEAN);
});

test.each([[[]], [['--check', '--write', 'refs.bib']], [['--unknown', 'refs.bib']]])(
  'wrong usage %j fails',
  (args) => {
    expect(main(args)).toBe(1);
    expect(stderr).toContain('Usage:');
  }
);
