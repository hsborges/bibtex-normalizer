/**
 * @author Hudson Silva Borges
 */
import { flatten } from 'lodash';

import type { BibtexNormalizerConfig } from '../../providers/ConfigProvider';
import type { BibtexEntryType, BibtexFieldType } from './definitions';
import * as BibtexEntries from './entries';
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
  function valueFormater(value: string, type: 'literal' | 'braced' | 'quoted'): string {
    if (type === 'braced') return `{ ${value} }`;
    if (type === 'quoted') return `"${value}"`;
    return value;
  }

  if (node instanceof RootNode) return node.children.map((c) => normalize(c, config)).join('\n');
  else if (node instanceof TextNode) return node.text.trim();
  else if (node instanceof BlockNode) {
    return `@${node.command.toLowerCase()} {${normalize(node.block, config)}}`;
  } else if (
    node instanceof CommentNode ||
    node instanceof PreambleNode ||
    node instanceof StringNode
  ) {
    const [, row] = node.raw.trim().match(/^@\w+[{"](.*)[}"]$/i);
    return ` ${row.trim()} `;
  } else if (node instanceof EntryNode) {
    return `${node.key},\n  ${node.fields
      .sort((a, b) => fieldSorter(node.parent.command as BibtexEntryType, a.name, b.name))
      .filter((field) => {
        if (!config?.normalizer.clearEntries) return true;
        const entryConfig = config?.entries.find(
          (ce) => ce.entry === field.parent.parent.command.trim().toLowerCase()
        );

        return flatten(entryConfig?.requiredFields || []).includes(
          field.name.trim().toLowerCase() as BibtexFieldType
        );
      })
      .map(
        (field) =>
          `${padEndBibtexField(field.name.toLowerCase())} = ${normalize(field.value, config)}`
      )
      .join(',\n  ')}\n`;
  } else if (node instanceof ConcatNode) {
    if (node.concat.length > 1) {
      // Padding or trimming the parts would change the spaces of the resulting value.
      return node.concat
        .map(({ type, value }) => {
          if (type === 'literal') return value;
          return type === 'braced' || config?.normalizer.useBraces ? `{${value}}` : `"${value}"`;
        })
        .join(' # ');
    }

    return node.concat
      .map((cv) => {
        let fieldValue = cv.value.trim();

        const type =
          ['month', 'year', 'volume', 'number'].includes(node.parent.name.trim().toLowerCase()) &&
          fieldValue !== ''
            ? 'literal'
            : config?.normalizer.useBraces
              ? 'braced'
              : cv.type;

        if (
          node.parent.name.trim().toLowerCase() === 'title' &&
          config?.normalizer.preserveNames.enabled
        ) {
          config.normalizer.preserveNames.names.forEach((name) => {
            if (new RegExp(`{.*${name}.*?}`, 'gi').test(fieldValue)) return;

            fieldValue = ` ${fieldValue} `
              .replaceAll(new RegExp(`${name}`, 'gi'), `{${name}}`)
              .replaceAll(/\s+/g, ' ')
              .trim();
          });
        }

        if (
          node.parent.name.trim().toLowerCase() === 'author' &&
          config?.normalizer.autoFormatFields
        ) {
          fieldValue = fieldValue
            .split(/\sand\s/i)
            .map((author) =>
              author
                .replace(/(.*),(.*)/, '$2 $1')
                .replaceAll(/\s+/g, ' ')
                .trim()
            )
            .join(' and ');
        }

        return valueFormater(fieldValue, type);
      })
      .join('');
  }

  throw new Error(`Unknown Bibtex AST Node (${node.type})`);
}
