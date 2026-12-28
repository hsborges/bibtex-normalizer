/**
 * @author Hudson Silva Borges
 */
import { createContext, useEffect, useState } from 'react';

import type { BibtexEntryType, BibtexFieldType } from '../lib/bibtex/definitions';
import * as ConfigProfiles from './ConfigProfiles';
import { loadConfig, saveConfig } from './ConfigStorage';

export type BibtexEntryConfig = {
  entry: BibtexEntryType;
  normalize: boolean;
  requiredFields: Array<BibtexFieldType | BibtexFieldType[]>;
  validators: Record<BibtexFieldType, RegExp>;
};

export type NormalizerCofig = {
  useBraces: boolean;
  clearEntries: boolean;
  autoFormatFields: boolean;
  /** Whether Complete also adds the DOI, which no entry requires */
  addDoi: boolean;
  preserveNames: {
    enabled: boolean;
    names: string[];
  };
};

export type BibtexNormalizerConfig = {
  normalizer: NormalizerCofig;
  entries: BibtexEntryConfig[];
};

const ConfigContext = createContext<{
  config?: BibtexNormalizerConfig;
  updateEntryConfig?: (data: BibtexEntryConfig) => void;
  updateNormalizerConfig?: (data: NormalizerCofig) => void;
}>({});

export const ConfigProvider = ({ children }) => {
  const [config, setConfig] = useState<BibtexNormalizerConfig>(ConfigProfiles.DEFAULT);

  // Not read during the first render, which has to match the prerendered HTML.
  useEffect(() => setConfig(loadConfig()), []);

  const updateConfig = (data: BibtexNormalizerConfig) => {
    setConfig(data);
    saveConfig(data);
  };

  const updateEntryConfig = (data: BibtexEntryConfig) =>
    updateConfig({
      ...config,
      entries: [...config.entries.filter((e) => e.entry !== data.entry), data],
    });

  const updateNormalizerConfig = (data: NormalizerCofig) =>
    updateConfig({ ...config, normalizer: data });

  return (
    <ConfigContext.Provider value={{ config, updateEntryConfig, updateNormalizerConfig }}>
      {children}
    </ConfigContext.Provider>
  );
};

export default ConfigContext;
