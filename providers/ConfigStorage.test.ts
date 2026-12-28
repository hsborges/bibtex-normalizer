import { describe, expect, it } from 'vitest';

import { DEFAULT } from './ConfigProfiles';
import type { BibtexNormalizerConfig } from './ConfigProvider';
import { parseConfig, serializeConfig } from './ConfigStorage';

const [first, ...others] = DEFAULT.entries;

describe('config storage', () => {
  it('restores changed settings, including cleared and custom validators', () => {
    const config: BibtexNormalizerConfig = {
      normalizer: { ...DEFAULT.normalizer, preserveNames: { enabled: false, names: [] } },
      entries: [
        {
          ...first,
          normalize: false,
          requiredFields: ['title', ['volume', 'number']],
          validators: { ...first.validators, year: null, title: /^a\/\p{L}$/iu },
        },
        ...others,
      ],
    };

    expect(parseConfig(serializeConfig(config))).toEqual(config);
  });

  it('uses the defaults for entries that are not stored', () => {
    const text = serializeConfig({ ...DEFAULT, entries: [{ ...first, normalize: false }] });

    expect(parseConfig(text).entries).toEqual([{ ...first, normalize: false }, ...others]);
  });

  it('uses the default of an option added after the config was stored', () => {
    const text = '{"normalizer":{"useBraces":false},"entries":[]}';

    expect(parseConfig(text).normalizer).toEqual({ ...DEFAULT.normalizer, useBraces: false });
  });

  it('does not store entries equal to the defaults', () => {
    expect(JSON.parse(serializeConfig(DEFAULT)).entries).toEqual([]);
  });

  it.each([
    null,
    '',
    '{',
    'null',
    '[]',
    '"text"',
    '{"normalizer":{},"entries":[null]}',
    '{"normalizer":{"useBraces":"yes"},"entries":[]}',
    '{"normalizer":{"preserveNames":null},"entries":[]}',
    '{"normalizer":{"preserveNames":{"enabled":true,"names":[1]}},"entries":[]}',
    '{"normalizer":{},"entries":[{"entry":"article"}]}',
    '{"normalizer":{},"entries":[{"entry":"article","normalize":true,"requiredFields":[],"validators":{"year":"x"}}]}',
    '{"normalizer":{},"entries":[{"entry":"article","normalize":true,"requiredFields":[],"validators":{"year":{"$regexp":"("}}}]}',
  ])('falls back to the defaults for %s', (text) => {
    expect(parseConfig(text)).toBe(DEFAULT);
  });
});
