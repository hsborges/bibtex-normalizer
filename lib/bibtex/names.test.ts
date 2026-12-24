import { describe, expect, test } from 'vitest';

import { formatNames } from './names';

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
