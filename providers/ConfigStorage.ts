/**
 * @author Hudson Silva Borges
 */
import { isBoolean, isEqual, isRegExp, isString } from 'lodash';

import { DEFAULT } from './ConfigProfiles';
import type { BibtexNormalizerConfig } from './ConfigProvider';

const STORAGE_KEY = 'BN_NORMALIZER_CONFIG_V2';

export function serializeConfig({ normalizer, entries }: BibtexNormalizerConfig): string {
  // Unchanged entries are left out, so that they keep following the defaults of future versions.
  const changedEntries = entries.filter(
    (entry) => !DEFAULT.entries.some((defaultEntry) => isEqual(defaultEntry, entry))
  );

  return JSON.stringify({ normalizer, entries: changedEntries }, (_key, value) =>
    isRegExp(value) ? { $regexp: value.source, flags: value.flags } : value
  );
}

function isValidConfig({ normalizer, entries }: BibtexNormalizerConfig): boolean {
  const { useBraces, clearEntries, autoFormatFields, addDoi, preserveNames } = normalizer;
  return (
    [useBraces, clearEntries, autoFormatFields, addDoi, preserveNames.enabled].every(isBoolean) &&
    preserveNames.names.every(isString) &&
    entries.every(
      ({ normalize, requiredFields, validators }) =>
        isBoolean(normalize) &&
        requiredFields.every((field) => [field].flat().every(isString)) &&
        Object.values(validators).every((validator) => validator === null || isRegExp(validator))
    )
  );
}

export function parseConfig(text: string | null): BibtexNormalizerConfig {
  if (!text) return DEFAULT;

  try {
    const stored: BibtexNormalizerConfig = JSON.parse(text, (_key, value) =>
      value?.$regexp ? new RegExp(value.$regexp, value.flags) : value
    );
    const config = {
      normalizer: { ...DEFAULT.normalizer, ...stored.normalizer },
      entries: DEFAULT.entries.map(
        (entry) => stored.entries.find((e) => e.entry === entry.entry) ?? entry
      ),
    };
    return isValidConfig(config) ? config : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function loadConfig(): BibtexNormalizerConfig {
  try {
    // The previous key only ever held the defaults of older versions.
    localStorage.removeItem('BN_NORMALIZER_CONFIG');
    return parseConfig(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT;
  }
}

export function saveConfig(config: BibtexNormalizerConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, serializeConfig(config));
  } catch {
    // Without storage, the settings last until the page is closed.
  }
}
