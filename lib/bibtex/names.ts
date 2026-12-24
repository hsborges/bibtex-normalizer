import { escapeRegExp } from 'lodash';

/** Same text with every braced group, braces included, replaced by "\0" characters */
function maskBraces(text: string): string {
  let depth = 0;
  return text.replace(/./gs, (char) => {
    if (char === '{') depth++;
    const masked = depth > 0 ? '\0' : char;
    if (char === '}') depth--;
    return masked;
  });
}

function splitOutsideBraces(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let start = 0;
  for (const match of maskBraces(text).matchAll(separator)) {
    parts.push(text.slice(start, match.index));
    start = match.index + match[0].length;
  }
  return [...parts, text.slice(start)];
}

/** BibTeX reads the case from the first letter, skipping groups but not accents such as {\'E} */
function startsLowercase(word: string): boolean {
  const accent = word.match(/^\{?\\([a-z]+|.)[\s{\\]*(\p{L}?)/iu);
  if (!accent) return /^\P{L}*\p{Ll}/u.test(maskBraces(word));
  // These commands are letters themselves, as in {\O ystein}; the others change the next letter.
  const isLetter = /^(aa|AA|ae|AE|oe|OE|ss|[ijlLoO])$/.test(accent[1]);
  return /^\P{L}*\p{Ll}/u.test(isLetter ? accent[1] : accent[2] || accent[1]);
}

function formatName(name: string): string {
  const parts = splitOutsideBraces(name, /,/g).map((part) => part.trim());
  if (parts.length > 1) return parts.join(', ').trim();
  if (/[ ~](jr|sr|ii|iii|iv|et al)\.?$/i.test(name)) return name;

  // "~" also separates words, except in the accent "\~".
  const words = [...maskBraces(name).matchAll(/(\\~|[^ ~])+/g)];
  const last =
    words.find(({ index, 0: { length } }) => startsLowercase(name.slice(index, index + length))) ??
    words.at(-1);
  if (!last || last === words[0]) return name;

  return `${name.slice(last.index)}, ${name.slice(0, last.index).replace(/[ ~]+$/, '')}`;
}

/** Writes each name as "von Last, First" */
export function formatNames(names: string): string {
  return splitOutsideBraces(names.replace(/\s+/g, ' ').trim(), / and /gi)
    .map((name) => formatName(name.trim()))
    .join(' and ');
}

/** Wraps the whole-word occurrences of each name in braces, unless they are already inside some */
export function protectNames(text: string, names: string[]): string {
  let result = text.replace(/\s+/g, ' ');

  // Longest first, so that "GitHub" does not break "GitHub Copilot" apart.
  for (const name of names.map((n) => n.trim()).sort((a, b) => b.length - a.length)) {
    if (!name) continue;

    // Braces do not end a word ("{Git}Hub"), nor do accents ("{\"o}"); "\" starts a command.
    const letter = String.raw`\p{L}\p{M}\p{N}_`;
    const word = new RegExp(
      String.raw`(?<![${letter}\\][{}]*)${escapeRegExp(name)}(?![{}]*[${letter}]|\{\\)`,
      'giu'
    );
    const mask = maskBraces(result);
    result = result.replace(word, (match, index) => (mask[index] === '\0' ? match : `{${name}}`));
  }

  return result;
}
