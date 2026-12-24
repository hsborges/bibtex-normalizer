/**
 * @author Hudson Silva Borges
 */

import type { Action, Diagnostic } from '@codemirror/lint';
import { capitalize } from 'lodash';

import type { BibtexEntryConfig } from '../../providers/ConfigProvider';
import { createFieldResolver, type FieldResolver } from './crossref';
import type { BibtexFieldType } from './definitions';
import * as BibtexEntries from './entries';
import * as BibtexFields from './fields';
import { isKeptField } from './kept-fields';
import { hasBadSeparators } from './names';
import { BlockNode, EntryNode, FieldNode, type Node, RootNode } from './parser';
import { ARXIV } from './values';

/** Range of the field at `from` and the comma before it, or null when its value is never closed */
function fieldRange(text: string, from: number): { from: number; to: number } | null {
  let depth = 0;
  let quoted = false;
  let end = from;

  for (; end < text.length; end++) {
    const char = text[end];
    if (depth === 0 && !quoted && /[,})]/.test(char)) break;
    if (char === '{') depth++;
    else if (char === '}') depth--;
    else if (char === '"' && depth === 0) quoted = !quoted;
  }

  if (depth > 0 || quoted) return null;

  const before = text.slice(0, from).trimEnd();
  return {
    from: before.endsWith(',') ? before.slice(0, -1).trimEnd().length : before.length,
    to: from + text.slice(from, end).trimEnd().length,
  };
}

const Actions = {
  TO_LOWER_CASE: {
    name: 'Make lowercase',
    apply(view, from, to) {
      view.update([
        view.state.update({
          changes: {
            from,
            to,
            insert: view.state.doc.toJSON().join('\n').substring(from, to).toLocaleLowerCase(),
          },
        }),
      ]);
    },
  } as Action,
  REMOVE_FIELD: {
    name: 'Remove',
    apply(view, from) {
      const changes = fieldRange(view.state.doc.toString(), from);
      if (changes) view.update([view.state.update({ changes })]);
    },
  } as Action,
};

type DiagnosticType =
  | 'NO_KEY'
  | 'NOT_LOWER_CASE'
  | 'DUPLICATED_KEY'
  | 'DUPLICATED_FIELD'
  | 'UNKNOWN_ENTRY'
  | 'UNKNOWN_FIELD'
  | 'NOT_REQUIRED'
  | 'BAD_SEPARATORS'
  | 'VALIDATION_ERROR'
  | 'MISSING_FIELD'
  | 'PREPRINT';

type ExtendedDiagnostic = Diagnostic & { type: DiagnosticType; node?: Node };

/** Fields that a preprint only has after it is published */
const PUBLICATION_FIELDS = [
  'journal',
  'booktitle',
  'volume',
  'number',
  'pages',
  'articleno',
  'publisher',
];

/** Whether the entry is from arXiv, and not a published work that also tells its identifier there */
function isPreprint(entry: EntryNode, resolveField: FieldResolver): boolean {
  const textOf = (name: string) => resolveField(entry, name)?.replace(/[{}]/g, '').trim();
  const venue = textOf('journal') || textOf('journaltitle') || textOf('booktitle');
  const sources = venue ? [venue] : ['archiveprefix', 'eprinttype', 'doi'].map(textOf);
  return sources.some((source) => ARXIV.test(source ?? ''));
}

/** Number of entries that the problems are in, as one entry may have several */
export const countEntries = (problems: ExtendedDiagnostic[]) =>
  new Set(
    problems.map(({ node }) => {
      const entry = node instanceof FieldNode ? node.parent : node;
      return entry instanceof EntryNode ? entry.parent : entry;
    })
  ).size;

export default function lint(node: Node, config?: BibtexEntryConfig[]): Array<ExtendedDiagnostic> {
  const keys: Set<string> = new Set();
  const diagnostic: Array<ExtendedDiagnostic> = [];

  const resolveField = createFieldResolver(node);

  (function validate(node: Node): void {
    const additionalEntries = ['string', 'comment', 'preamble'];
    if (node instanceof RootNode) node.children.forEach(validate);
    else if (node instanceof BlockNode) {
      const pos = { from: node.init, to: node.init + node.command.trim().length + 1 };

      if (
        ![...additionalEntries, ...Object.values(BibtexEntries).map((be) => be.name)].includes(
          node.command.trim().toLowerCase()
        )
      ) {
        diagnostic.push({
          ...pos,
          message: `Unknown BibTeX entry type "${node.command.trim()}"`,
          severity: 'error',
          type: 'UNKNOWN_ENTRY',
          node,
        });
      } else {
        if (node.command.trim() !== node.command.trim().toLowerCase()) {
          diagnostic.push({
            ...pos,
            message: 'BibTeX entries should be in lowercase letters',
            severity: 'warning',
            actions: [Actions.TO_LOWER_CASE],
            type: 'NOT_LOWER_CASE',
            node,
          });
        }

        if (node.block instanceof EntryNode) {
          const entry = node.block;
          const data: BibtexEntryConfig | undefined = config.find(
            (ec) => ec.entry === node.command.trim().toLowerCase()
          );

          const preprint = isPreprint(entry, resolveField);
          const unpublished: string[] = [];

          for (const requiredField of data?.requiredFields ?? []) {
            const rfArray = typeof requiredField === 'string' ? [requiredField] : requiredField;

            if (!rfArray.some((name) => resolveField(entry, name))) {
              const names = rfArray.map((v) => `"${v}"`).join(' or ');
              if (preprint && rfArray.every((name) => PUBLICATION_FIELDS.includes(name))) {
                unpublished.push(names);
                continue;
              }
              diagnostic.push({
                ...pos,
                message: `Entry missing required field(s) ${names}`,
                severity: 'error',
                type: 'MISSING_FIELD',
                node,
              });
            }
          }

          if (unpublished.length) {
            diagnostic.push({
              ...pos,
              message: `This arXiv preprint may be missing fields (${unpublished.join(', ')}). Check whether the work was published and, if so, cite the published version`,
              severity: 'warning',
              type: 'PREPRINT',
              node,
            });
          }
        }
      }

      validate(node.block);
    } else if (node instanceof EntryNode) {
      if ((node.key || '').trim() === '') {
        diagnostic.push({
          from: node.init,
          to: node.init,
          message: 'No key provided to the entry',
          severity: 'error',
          type: 'NO_KEY',
          node,
        });
      } else if (!keys.has(node.key.toLowerCase())) {
        keys.add(node.key.toLowerCase());
      } else {
        diagnostic.push({
          from: node.init,
          to: node.init + node.key.length,
          message: 'Duplicated entry key',
          severity: 'error',
          type: 'DUPLICATED_KEY',
          node,
        });
      }

      node.fields.forEach(validate);
    } else if (node instanceof FieldNode) {
      const data: BibtexEntryConfig | undefined = config.find(
        (ec) => ec.entry === node.parent.parent.command.trim().toLowerCase()
      );

      const normalizedFieldName = node.name.trim().toLowerCase() as BibtexFieldType;
      const pos = { from: node.init, to: node.init + normalizedFieldName.length };

      if (!BibtexFields?.[capitalize(normalizedFieldName)]) {
        diagnostic.push({
          ...pos,
          message: 'Unknown BibTeX field',
          severity: 'error',
          type: 'UNKNOWN_FIELD',
          node,
          actions: [Actions.REMOVE_FIELD],
        });
      } else {
        if (node.name.trim() !== normalizedFieldName) {
          diagnostic.push({
            ...pos,
            message: 'Field names should be in lowercase letters',
            severity: 'warning',
            actions: [Actions.TO_LOWER_CASE],
            type: 'NOT_LOWER_CASE',
            node,
          });
        }

        if (
          node.parent.fields
            .map((pf) => pf.name.trim().toLowerCase())
            .filter((name) => normalizedFieldName === name).length > 1
        ) {
          diagnostic.push({
            ...pos,
            message: 'Duplicated field on the entry',
            severity: 'error',
            actions: [Actions.REMOVE_FIELD],
            type: 'DUPLICATED_FIELD',
            node,
          });
        }

        if (data?.normalize && !isKeptField(data, normalizedFieldName)) {
          diagnostic.push({
            ...pos,
            message: `Field "${node.name.trim()}" is not mandatory on @${node.parent.parent.command.toLocaleLowerCase()}`,
            severity: 'info',
            actions: [Actions.REMOVE_FIELD],
            type: 'NOT_REQUIRED',
            node,
          });
        }

        const [value, ...others] = node.value.concat;
        if (
          ['author', 'editor'].includes(normalizedFieldName) &&
          value &&
          value.type !== 'literal' &&
          !others.length &&
          hasBadSeparators(value.value)
        ) {
          diagnostic.push({
            ...pos,
            message: 'Names should be separated by "and"',
            severity: 'warning',
            type: 'BAD_SEPARATORS',
            node,
          });
        }
      }

      if (data?.validators) {
        const validator = data.validators?.[normalizedFieldName];
        const value = node.value.toString();
        const { concat } = node.value;
        // The text of a macro is unknown, but a month alone should be one of the standard macros.
        const hasMacro =
          concat.some((part) => part.type === 'literal' && !/^\d/.test(part.value)) &&
          !(normalizedFieldName === 'month' && concat.length === 1);
        // Unlike test(), search() ignores the lastIndex that "g" and "y" expressions keep between calls.
        if (value && validator && !hasMacro && value.search(validator) === -1) {
          diagnostic.push({
            from: node.init,
            to: node.init + node.name.length,
            message: `Validation failed for '${node.name}' (validator: ${validator.toString()})`,
            severity: 'warning',
            type: 'VALIDATION_ERROR',
            node,
          });
        }
      }

      node.value.concat.forEach(validate);
    }
  })(node);

  return diagnostic;
}
