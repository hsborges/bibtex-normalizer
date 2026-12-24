/**
 * @author Hudson Silva Borges
 */
import { createContext, useEffect, useState } from 'react';

import { findEntry, updateEntry } from '../lib/entry-cache';

const CONTENT_KEY = 'BN_EDITOR_CONTENT';
const FILE_NAME_KEY = 'BN_EDITOR_FILE_NAME';

const SessionContext = createContext<{
  content: string;
  updateContent?: (content: string) => void;
  /** Name of the opened file, empty when there is none */
  fileName: string;
  updateFileName?: (fileName: string) => void;
  findEntry?: typeof findEntry;
  updateEntry?: typeof updateEntry;
}>({ content: '', fileName: '' });

function read(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function save(content: string, fileName: string): void {
  try {
    // Remove first: if the new text does not fit, the old one must not come back.
    window.sessionStorage.removeItem(CONTENT_KEY);
    window.sessionStorage.removeItem(FILE_NAME_KEY);
    if (!content) return;
    window.sessionStorage.setItem(CONTENT_KEY, content);
    if (fileName) window.sessionStorage.setItem(FILE_NAME_KEY, fileName);
  } catch {
    // Storage full or blocked: the text stays in memory only.
  }
}

export const SessionProvider = ({ children }) => {
  // null until the stored text is read, which has to wait for hydration.
  const [content, setContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');

  useEffect(() => {
    setContent((current) => current ?? read(CONTENT_KEY));
    setFileName((current) => current || read(FILE_NAME_KEY));
  }, []);

  useEffect(() => {
    if (content === null) return;

    const onHide = () => save(content, fileName);

    // Both: a background tab that the browser discards never gets a pagehide.
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [content, fileName]);

  return (
    <SessionContext.Provider
      value={{
        content: content ?? '',
        updateContent: setContent,
        fileName,
        updateFileName: setFileName,
        findEntry,
        updateEntry,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
};

export default SessionContext;
