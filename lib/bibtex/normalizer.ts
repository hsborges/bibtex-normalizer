/**
 * @author Hudson Silva Borges
 */
import { flatten } from 'lodash';

import type { BibtexNormalizerConfig } from '../../providers/ConfigProvider';
import type { BibtexEntryType, BibtexFieldType } from './definitions';
import * as BibtexEntries from './entries';
import { isKeptField } from './kept-fields';
import { formatNames, protectNames } from './names';
import {
  BlockNode,
  CommentNode,
  ConcatNode,
  EntryNode,
  type Node,
  PreambleNode,
  RootNode,
  StringNode,
  TextNode,
} from './parser';
import { formatBooktitle, formatDoi, formatPages, monthMacro } from './values';

function padEndBibtexField(field: string): string {
  return field.padEnd(12, ' ');
}

function fieldSorter(entry: string, a: string, b: string): number {
  const entryObject = Object.values(BibtexEntries).find(
    (e) => e.name === entry.trim().toLowerCase()
  );

  if (!entryObject) return 0;

  const allFields = flatten([...entryObject.requiredFields, ...entryObject.optionalFields]);

  const [ai, bi] = [
    allFields.indexOf(a.trim().toLowerCase() as BibtexFieldType),
    allFields.indexOf(b.trim().toLowerCase() as BibtexFieldType),
  ];

  return (ai >= 0 ? ai : Number.MAX_VALUE) - (bi >= 0 ? bi : Number.MAX_VALUE);
}

export default function normalize(node: Node, config?: BibtexNormalizerConfig): string {
  if (node instanceof RootNode) {
    return node.children
      .map((child, i, { [i - 1]: previous }) => {
        const text = normalize(child, config);
        // Always a blank line, or a second run would add it: the line break is parsed as a text.
        return previous instanceof BlockNode && text.startsWith('@') ? `\n${text}` : text;
      })
      .join('\n');
  } else if (node instanceof TextNode) return node.text.trim();
  else if (node instanceof BlockNode) {
    // Only at the end of the input, where any "@" may turn out to be plain text.
    if (!node.block) return `@${node.command.trim()}`;

    const block = normalize(node.block, config);
    return `@${node.command.toLowerCase()} ${node.block instanceof EntryNode ? `{${block}}` : block}`;
  } else if (
    node instanceof CommentNode ||
    node instanceof PreambleNode ||
    node instanceof StringNode
  ) {
    // The counters are above zero when the input ends before the block does.
    const raw =
      node.raw + '}'.repeat(node.braces) + (node.quoted ? '"' : '') + ')'.repeat(node.parens);
    const start = node.type.length + 1;
    return `${raw[start]} ${raw.slice(start + 1, -1).trim()} ${raw.at(-1)}`;
  } else if (node instanceof EntryNode) {
    return `${node.key ?? ''},\n  ${node.fields
      .sort((a, b) => fieldSorter(node.parent.command as BibtexEntryType, a.name, b.name))
      .filter((field) => {
        if (!config?.normalizer.clearEntries) return true;
        const entryConfig = config.entries.find(
          (ce) => ce.entry === field.parent.parent.command.trim().toLowerCase()
        );
        if (!entryConfig?.normalize) return true;

        return isKeptField(entryConfig, field.name.trim().toLowerCase());
      })
      .map(
        (field) =>
          `${padEndBibtexField(field.name.trim().toLowerCase())} = ${normalize(field.value, config)}`
      )
      .join(',\n  ')}\n`;
  } else if (node instanceof ConcatNode) {
    // The depth is above zero when the input ends before the value does.
    const parts = node.concat.map((part) =>
      part.type === 'literal' ? part : { ...part, value: part.value + '}'.repeat(part.depth) }
    );

    if (parts.length > 1) {
      // Padding or trimming the parts would change the spaces of the resulting value.
      return parts
        .map(({ type, value }) => {
          if (type === 'literal') return value;
          return type === 'braced' || config?.normalizer.useBraces ? `{${value}}` : `"${value}"`;
        })
        .join(' # ');
    }

    const [part] = parts;
    if (!part) return '{  }';

    const fieldName = node.parent.name.trim().toLowerCase();
    let fieldValue = part.value.trim();

    // Longer names without delimiters, such as sept, may be defined by @string, even in another file.
    if (fieldName === 'month' && (part.type !== 'literal' || /^(\d+|.{3})$/.test(fieldValue))) {
      const month = monthMacro(fieldValue);
      if (month) return month;
    }

    if (['month', 'year', 'volume', 'number'].includes(fieldName) && /^\d+$/.test(fieldValue)) {
      return fieldValue;
    }

    if (part.type === 'literal') {
      // BibTeX reads only numbers and macro names, which cannot start with a digit.
      const isMacro = /^(?!\d)[^"%'(=]+$/.test(fieldValue);
      const isNumber = /^\d+$/.test(fieldValue);
      // Delimiters would not be balanced around an open brace.
      if (isMacro || fieldValue.includes('{') || (isNumber && !config?.normalizer.useBraces))
        return fieldValue;
    }

    if (fieldName === 'title' && config?.normalizer.preserveNames.enabled) {
      fieldValue = protectNames(fieldValue, config.normalizer.preserveNames.names);
    }

    if (['author', 'editor'].includes(fieldName) && config?.normalizer.autoFormatFields) {
      fieldValue = formatNames(fieldValue);
    }

    if (fieldName === 'booktitle' && config?.normalizer.autoFormatFields) {
      fieldValue = formatBooktitle(fieldValue);
    }

    if (fieldName === 'pages') fieldValue = formatPages(fieldValue);
    if (fieldName === 'doi') fieldValue = formatDoi(fieldValue);

    return part.type !== 'quoted' || config?.normalizer.useBraces
      ? `{ ${fieldValue} }`
      : `"${fieldValue}"`;
  }

  throw new Error(`Unknown Bibtex AST Node (${node.type})`);
}
