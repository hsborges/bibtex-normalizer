/**
 * @author Hudson Silva Borges
 */
import { createContext, useEffect, useState } from 'react';

import { findEntry, updateEntry } from '../lib/entry-cache';

const CONTENT_KEY = 'BN_EDITOR_CONTENT';

const SessionContext = createContext<{
  content: string;
  updateContent?: (content: string) => void;
  findEntry?: typeof findEntry;
  updateEntry?: typeof updateEntry;
}>({ content: '' });

function readContent(): string {
  try {
    return window.sessionStorage.getItem(CONTENT_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveContent(content: string): void {
  try {
    // Remove first: if the new text does not fit, the old one must not come back.
    window.sessionStorage.removeItem(CONTENT_KEY);
    if (content) window.sessionStorage.setItem(CONTENT_KEY, content);
  } catch {
    // Storage full or blocked: the text stays in memory only.
  }
}

export const SessionProvider = ({ children }) => {
  // null until the stored text is read, which has to wait for hydration.
  const [content, setContent] = useState<string | null>(null);

  useEffect(() => setContent((current) => current ?? readContent()), []);

  useEffect(() => {
    if (content === null) return;

    const save = () => saveContent(content);

    // Both: a background tab that the browser discards never gets a pagehide.
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', save);
    };
  }, [content]);

  return (
    <SessionContext.Provider
      value={{ content: content ?? '', updateContent: setContent, findEntry, updateEntry }}
    >
      {children}
    </SessionContext.Provider>
  );
};

export default SessionContext;
