import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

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
  vi.unstubAllGlobals();
  rmSync(dir, { recursive: true });
});

test('prints the normalized text and leaves the file alone', async () => {
  writeFileSync(file, MESSY);
  expect(await main([file])).toBe(0);
  expect(stdout).toBe(CLEAN);
  expect(readFileSync(file, 'utf8')).toBe(MESSY);
});

test('prints several files without joining their lines', async () => {
  const noted = join(dir, 'noted.bib');
  writeFileSync(noted, `${MESSY}% note\n`);
  writeFileSync(file, MESSY);
  expect(await main([noted, file, file])).toBe(0);
  expect(stdout).toBe(`${CLEAN}% note\n${CLEAN}\n${CLEAN}`);
});

test('--check reads every file', async () => {
  const clean = join(dir, 'clean.bib');
  writeFileSync(file, MESSY);
  writeFileSync(clean, CLEAN);
  expect(await main(['--check', clean])).toBe(0);
  expect(stderr).toBe('');
  expect(await main(['--check', file, clean])).toBe(1);
});

test('unnecessary fields are reported and removed, unless --keep-fields is given', async () => {
  const noted = CLEAN.replace('2020\n', '2020,\n  note         = { x }\n');
  writeFileSync(file, noted);

  expect(await main(['--check', '--keep-fields', file])).toBe(0);
  expect(await main(['--write', '--keep-fields', file])).toBe(0);
  expect(stderr).toBe('');
  expect(readFileSync(file, 'utf8')).toBe(noted);

  expect(await main(['--check', file])).toBe(1);
  expect(stderr).toBe(
    `${file}:6:3: info: Field "note" is not mandatory on @misc\n` +
      `${file}: error: not normalized, run with --write\n`
  );
  expect(await main(['--write', file])).toBe(0);
  expect(readFileSync(file, 'utf8')).toBe(CLEAN);
});

test('--check --keep-fields does not suggest a command that removes fields', async () => {
  writeFileSync(file, MESSY);
  expect(await main(['--check', '--keep-fields', file])).toBe(1);
  expect(stderr).toContain('run with --write --keep-fields\n');
});

test('--check does not fail on a warning that normalizing leaves', async () => {
  writeFileSync(file, '@Misc');
  expect(await main(['--check', file])).toBe(0);
  expect(stderr).toContain('warning: ');
});

test('--help prints the usage', async () => {
  expect(await main(['--help'])).toBe(0);
  expect(stdout).toContain('Usage:');
});

test('--check fails until --write normalizes the file', async () => {
  writeFileSync(file, MESSY);
  expect(await main(['--check', file])).toBe(1);
  expect(stderr).toBe(
    `${file}:1:1: warning: BibTeX entries should be in lowercase letters\n` +
      `${file}: error: not normalized, run with --write\n`
  );
  expect(readFileSync(file, 'utf8')).toBe(MESSY);

  expect(await main(['--write', file])).toBe(0);
  expect(readFileSync(file, 'utf8')).toBe(CLEAN);
  expect(await main(['--check', file])).toBe(0);
  expect(stdout).toBe('');
});

test('--check fails on errors that normalizing does not fix', async () => {
  writeFileSync(file, CLEAN.replace('year         = 2020', 'foo          = { x }'));
  expect(await main(['--check', '--keep-fields', file])).toBe(1);
  expect(stderr).toBe(
    `${file}:1:1: error: Entry missing required field(s) "year"\n` +
      `${file}:5:3: error: Unknown BibTeX field\n`
  );
});

test('--check accepts a byte order mark and Windows line breaks', async () => {
  writeFileSync(file, `\uFEFF${CLEAN.replaceAll('\n', '\r\n')}`);
  expect(await main(['--check', file])).toBe(0);
});

test('a file that cannot be handled is kept, and the others are still written', async () => {
  const latin1 = join(dir, 'latin1.bib');
  const broken = join(dir, 'broken.bib');
  const encoded = Buffer.from(MESSY.replace('Ana', 'José'), 'latin1');
  writeFileSync(latin1, encoded);
  writeFileSync(broken, '@misc{k, a={x} b={y}}');
  writeFileSync(file, MESSY);

  expect(await main(['--write', latin1, broken, join(dir, 'none.bib'), file])).toBe(1);
  expect(stderr).toContain(`${latin1}: error: `);
  expect(stderr).toContain(`${broken}:1:16: error: syntax error, missing comma before "b"\n`);
  expect(stderr).toContain('ENOENT');
  expect(readFileSync(latin1)).toEqual(encoded);
  expect(readFileSync(broken, 'utf8')).toBe('@misc{k, a={x} b={y}}');
  expect(readFileSync(file, 'utf8')).toBe(CLEAN);
});

test.each([
  [[]],
  [['--check', '--write', 'refs.bib']],
  [['--check', '--find-missing', 'refs.bib']],
  [['--check', '--complete', 'refs.bib']],
  [['--unknown', 'refs.bib']],
])('wrong usage %j fails', async (args) => {
  expect(await main(args)).toBe(1);
  expect(stderr).toContain('Usage:');
});

describe('--complete and --find-missing', () => {
  const INCOMPLETE = '@misc{k, title={X}, author={Lima, Ana}, howpublished={Y}, doi={10.1000/1}}\n';
  const record = { type: 'dataset', title: 'X', issued: { 'date-parts': [[2020]] } };

  test('nothing is sent without it', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    writeFileSync(file, INCOMPLETE);
    expect(await main([file])).toBe(0);
    expect(await main(['--check', file])).toBe(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('adds the fields, asks once for all files and keeps stdout clean', async () => {
    const other = join(dir, 'other.bib');
    const fetch = vi.fn(async () => {
      // An edit made during the search is not lost.
      writeFileSync(file, INCOMPLETE.replace('{Y}', '{Edited}'));
      return new Response(JSON.stringify(record));
    });
    vi.stubGlobal('fetch', fetch);
    writeFileSync(file, INCOMPLETE);
    writeFileSync(other, INCOMPLETE);

    expect(await main(['--write', '--find-missing', file, other])).toBe(0);
    expect(fetch).toHaveBeenCalledOnce();
    expect(readFileSync(file, 'utf8')).toMatch(/\{ Edited \},[\s\S]*year += 2020/);
    expect(readFileSync(other, 'utf8')).toMatch(/\{ Y \},[\s\S]*year += 2020/);
    expect(stdout).toBe('');
    expect(stderr).toBe(
      'Searching 1 of 2: k\n' +
        `${file}: 1 field added to 1 entry\n${other}: 1 field added to 1 entry\n`
    );
  });

  test.each([
    ['--complete', 1],
    ['--find-missing', 0],
  ])('%s searches %i entries that only lack a DOI', async (option, count) => {
    const work = {
      DOI: '10.1000/a_b',
      type: 'journal-article',
      title: ['A Study of References'],
      author: [{ family: 'Lima', given: 'Ana' }],
      published: { 'date-parts': [[2020]] },
    };
    const fetch = vi.fn(async () => new Response(JSON.stringify({ message: { items: [work] } })));
    vi.stubGlobal('fetch', fetch);
    const entry =
      '@article{k, title={A Study of References}, author={Lima, Ana}, journal={J}, year=2020, volume=1, pages={5--9}}';
    writeFileSync(file, entry);
    expect(await main([option, file])).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(count);
    expect(stdout.includes('doi          = { 10.1000/a_b }')).toBe(count > 0);
  });

  test('the progress counts only the entries that can be searched', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(record)));
    writeFileSync(file, `@misc{none, title={Z}}\n${INCOMPLETE}`);
    expect(await main(['--find-missing', file])).toBe(0);
    expect(stderr).toBe(
      `Searching 1 of 1: k\n${file}: 1 field added to 1 entry\n${file}: Not searched: none\n`
    );
  });

  test('still normalizes when no source answers', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    writeFileSync(file, INCOMPLETE);
    const promise = main(['--find-missing', file, join(dir, 'none.bib')]);
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    expect(await promise).toBe(1); // Because of the file that does not exist.
    expect(stdout).toContain('@misc {k,');
    expect(stderr).toContain('No answer from doi.org, Crossref, OpenAlex\n');
    expect(stderr).toContain(`${file}: No fields added\n${file}: Not searched: k\n`);
    expect(stderr).toContain('ENOENT');
  });
});
