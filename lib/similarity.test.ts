import { expect, test } from 'vitest';

import { compareTwoStrings } from './similarity';

test.each([
  ['identical', 'night', 'night', 1],
  ['both empty', '', '', 1],
  ['empty and non-empty', '', 'night', 0],
  ['same single character', 'a', 'a', 1],
  ['single character and longer', 'a', 'ab', 0],
  ['whitespace-only differences', 'deep  learning\n', 'deeplearn ing', 1],
  ['one shared bigram', 'night', 'nacht', 0.25],
  ['nothing shared', 'abc', 'xyz', 0],
  ['case-sensitive', 'AB', 'ab', 0],
  ['repeated bigrams count once per occurrence', 'aaaa', 'aa', 0.5],
  [
    'realistic titles',
    'Why modern open source projects fail',
    'Why we fail: modern open source projects',
    56 / 63,
  ],
])('%s', (_, first, second, expected) => {
  expect(compareTwoStrings(first, second)).toBeCloseTo(expected, 10);
  expect(compareTwoStrings(second, first)).toBeCloseTo(expected, 10);
});
