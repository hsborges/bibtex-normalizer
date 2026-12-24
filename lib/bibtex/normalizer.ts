/**
 * @author Hudson Silva Borges
 */
import { flatten } from 'lodash';

import type { BibtexNormalizerConfig } from '../../providers/ConfigProvider';
import type { BibtexEntryType, BibtexFieldType } from './definitions';
import * as BibtexEntries from './entries';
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

        // Without crossref, the entry would lose the fields it inherits.
        return ['crossref', ...flatten(entryConfig.requiredFields)].includes(
          field.name.trim().toLowerCase()
        );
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

    if (
      (['month', 'year', 'volume', 'number'].includes(fieldName) && /^\d+$/.test(fieldValue)) ||
      (fieldName === 'month' &&
        /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)$/i.test(fieldValue))
    ) {
      return fieldValue;
    }

    if (part.type === 'literal') {
      // Macro names cannot start with a digit, so 12 and 1--10 are values, not @string references.
      const isMacro = !/^\d[^{"#]*$/.test(fieldValue);
      return isMacro || !config?.normalizer.useBraces ? fieldValue : `{ ${fieldValue} }`;
    }

    if (fieldName === 'title' && config?.normalizer.preserveNames.enabled) {
      fieldValue = protectNames(fieldValue, config.normalizer.preserveNames.names);
    }

    if (fieldName === 'author' && config?.normalizer.autoFormatFields) {
      fieldValue = formatNames(fieldValue);
    }

    return part.type === 'braced' || config?.normalizer.useBraces
      ? `{ ${fieldValue} }`
      : `"${fieldValue}"`;
  }

  throw new Error(`Unknown Bibtex AST Node (${node.type})`);
}
