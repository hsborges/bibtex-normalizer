/**
 * @author Hudson Silva Borges
 */
import { createContext, useState } from 'react';

import { findEntry, updateEntry } from '../lib/entry-cache';

const SessionContext = createContext<{
  content: string;
  updateContent?: (content: string) => void;
  findEntry?: typeof findEntry;
  updateEntry?: typeof updateEntry;
}>({ content: '' });

export const SessionProvider = ({ children }) => {
  const [content, setContent] = useState('');

  return (
    <SessionContext.Provider value={{ content, updateContent: setContent, findEntry, updateEntry }}>
      {children}
    </SessionContext.Provider>
  );
};

export default SessionContext;
