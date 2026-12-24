import { describe, expect, test } from 'vitest';

import { formatNames, hasBadSeparators, protectNames } from './names';

describe('formatNames', () => {
  test.each([
    ['John Smith', 'Smith, John'],
    ['Smith,John', 'Smith, John'],
    ['García Márquez, Gabriel', 'García Márquez, Gabriel'],
    ['Gabriel García Márquez', 'Márquez, Gabriel García'],
    ['Maria de la Cruz', 'de la Cruz, Maria'],
    ['Charles de la Vallée Poussin', 'de la Vallée Poussin, Charles'],
    ['Smith,\n John  AND\n\tJane\n Doe', 'Smith, John and Doe, Jane'],
    ['D.~E.~Knuth', 'Knuth, D.~E.'],
    ['Sandy Anderson', 'Anderson, Sandy'],
    ['Anders And', 'And, Anders'],
  ])('%j becomes %j', (input, expected) => {
    expect(formatNames(input)).toBe(expected);
    expect(formatNames(expected)).toBe(expected);
  });

  test.each([
    String.raw`Jean {\'E}ric Tanter -> Tanter, Jean {\'E}ric`,
    String.raw`Jean \'{E}ric Tanter -> Tanter, Jean \'{E}ric`,
    String.raw`Ay{\c s}e {\"O}zg{\"u}r -> {\"O}zg{\"u}r, Ay{\c s}e`,
    String.raw`Jan {\v S}{\'\i}p Nov{\'a}k -> Nov{\'a}k, Jan {\v S}{\'\i}p`,
    String.raw`Ole {\o}st Berg -> {\o}st Berg, Ole`,
    String.raw`Ole {\O}st Berg -> Berg, Ole {\O}st`,
    String.raw`Jan {\O ystein} Berg -> Berg, Jan {\O ystein}`,
    String.raw`Jan {\AA ke} {\L}ukasz Berg -> Berg, Jan {\AA ke} {\L}ukasz`,
    String.raw`Jan {\o Ystein} Berg -> {\o Ystein} Berg, Jan`,
    String.raw`Juan Mu\~noz -> Mu\~noz, Juan`,
    'Ann {van} Dyke -> Dyke, Ann {van}',
  ])('accents: %s', (example) => {
    const [input, expected] = example.split(' -> ');
    expect(formatNames(input)).toBe(expected);
    expect(formatNames(expected)).toBe(expected);
  });

  test.each([
    '',
    'Plato',
    'others',
    'Plato and others',
    'de la Cruz',
    '{Company, Inc.}',
    '{Barnes and Noble}',
    '{Barnes and Noble} and {Company, Inc.}',
    'Smith, Jr., John',
    'John Smith Jr.',
    'Martin Luther King III',
    'John Smith et al.',
    'Smith,',
  ])('%j stays as it is', (input) => {
    expect(formatNames(input)).toBe(input);
  });
});

describe('hasBadSeparators', () => {
  test.each([
    'J. Smith; K. Doe',
    'Smith, J.; Doe, K.',
    'Smith, J. and Doe, K., and Roe, R.',
    'Smith, J. and Doe, K.,\n and Roe, R.',
    'Smith, J.,',
    'Smith, J., Doe, K.',
    '{Barnes; Noble, Inc.}; K. Doe',
    'J. Smith &amp; K. Doe; R. Roe',
  ])('%j has', (names) => {
    expect(hasBadSeparators(names)).toBe(true);
  });

  test.each([
    '',
    'Plato and others',
    'John Smith and Doe, Kate',
    'Smith, Jr., John',
    'Smith, Jr., John and Doe, Jr., Kate',
    '{Barnes; Noble, Inc.}',
    '{A, B, C, D,} and {Company, Inc.,}',
    String.raw`Tanter, {\'E}ric and Mu\~noz, Juan and {\c{S}}ahin, Ay\c{s}e`,
    'Smith &amp; Sons and Andr&eacute; Silva and Jos&#233; Reis and Lu&#xED;s Reis',
  ])('%j does not have', (names) => {
    expect(hasBadSeparators(names)).toBe(false);
  });
});

describe('protectNames', () => {
  test.each([
    ['Go', 'Algorithms in go, Django and Go-like', 'Algorithms in {Go}, Django and {Go}-like'],
    ['GitHub', '{A} GitHub {B}', '{A} {GitHub} {B}'],
    ['GitHub', 'GITHUB and  {The GitHub story}', '{GitHub} and {The GitHub story}'],
    ['GitHub', '{GitHub}', '{GitHub}'],
    ['C++', 'C++, C++11 and c++', '{C++}, C++11 and {C++}'],
    ['C|C++|C#', 'C, C# or C++', '{C}, {C#} or {C++}'],
    ['GitHub|GitHub Copilot', 'GitHub Copilot on GitHub', '{GitHub Copilot} on {GitHub}'],
    ['Go', 'Gó, éGo, {É}Go and Go{\\"o}', 'Gó, éGo, {É}Go and Go{\\"o}'],
    ['São', 'são Paulo', '{São} Paulo'],
    ['LaTeX', 'The \\LaTeX companion to latex', 'The \\LaTeX companion to {LaTeX}'],
    ['C++|Go', 'C++Go', 'C++{Go}'],
    ['$&', 'a $& b', 'a {$&} b'],
    ['| ', 'a b', 'a b'],
  ])('%s in %j', (names, title, expected) => {
    expect(protectNames(title, names.split('|'))).toBe(expected);
    expect(protectNames(expected, names.split('|'))).toBe(expected);
  });
});
