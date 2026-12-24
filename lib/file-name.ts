/** Name for the download, taken from the opened file if there is one */
export const downloadName = (fileName: string) =>
  fileName
    ? `${fileName.replace(/(-normalized)?(\.\w+)?$/i, '')}-normalized.bib`
    : 'references.bib';
