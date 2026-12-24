/**
 * @author Hudson Silva Borges
 */

import type { Action, Diagnostic } from '@codemirror/lint';
import { capitalize, flatten } from 'lodash';

import type { BibtexEntryConfig } from '../../providers/ConfigProvider';
import type { BibtexFieldType } from './definitions';
import * as BibtexEntries from './entries';
import * as BibtexFields from './fields';
import { BlockNode, EntryNode, FieldNode, type Node, RootNode } from './parser';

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

const fieldValue = (entry: EntryNode, name: string): string | undefined =>
  entry.fields.find((f) => f.name.trim().toLowerCase() === name)?.value.toString();

const Actions = {
  TO_LOWER_CASE: {
    name: 'toLowerCase',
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
    name: 'remove',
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
  | 'VALIDATION_ERROR'
  | 'MISSING_FIELD';

type ExtendedDiagnostic = Diagnostic & { type: DiagnosticType; node?: Node };

export default function lint(node: Node, config?: BibtexEntryConfig[]): Array<ExtendedDiagnostic> {
  const keys: Set<string> = new Set();
  const diagnostic: Array<ExtendedDiagnostic> = [];

  const entriesByKey = new Map<string, EntryNode>();
  for (const child of node instanceof RootNode ? node.children : []) {
    if (!(child instanceof BlockNode && child.block instanceof EntryNode)) continue;
    const key = child.block.key?.toLowerCase();
    if (!entriesByKey.has(key)) entriesByKey.set(key, child.block);
  }

  /** Value of a field, inherited from the crossref entry when the entry does not have it */
  const resolveField = (entry: EntryNode, name: string): string | undefined => {
    const crossref = fieldValue(entry, 'crossref');
    const parent = crossref && entriesByKey.get(crossref.toLowerCase());
    if (!parent) return fieldValue(entry, name);
    return (
      fieldValue(entry, name) ??
      fieldValue(parent, name) ??
      (name === 'booktitle' ? fieldValue(parent, 'title') : undefined)
    );
  };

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
          message: `Unknown bibtex entry type "${node.command.trim()}"`,
          severity: 'error',
          type: 'UNKNOWN_ENTRY',
          node,
        });
      } else {
        if (node.command.trim() !== node.command.trim().toLowerCase()) {
          diagnostic.push({
            ...pos,
            message: 'Bibtex entries should be on lowercase letters',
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

          for (const requiredField of data?.requiredFields ?? []) {
            const rfArray = typeof requiredField === 'string' ? [requiredField] : requiredField;

            if (!rfArray.some((name) => resolveField(entry, name))) {
              diagnostic.push({
                ...pos,
                message: `Entry missing required field(s) ${rfArray
                  .map((v) => `"${v}"`)
                  .join(' or ')}`,
                severity: 'error',
                type: 'MISSING_FIELD',
                node,
              });
            }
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
      } else if (!keys.has(node.key)) {
        keys.add(node.key);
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
          message: 'Unknown bibtex field',
          severity: 'error',
          type: 'UNKNOWN_FIELD',
          node,
          actions: [Actions.REMOVE_FIELD],
        });
      } else {
        if (node.name.trim() !== normalizedFieldName) {
          diagnostic.push({
            ...pos,
            message: 'Field names should on lowercase letters',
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

        if (
          data?.normalize &&
          normalizedFieldName !== 'crossref' &&
          !flatten(data.requiredFields).includes(normalizedFieldName)
        ) {
          diagnostic.push({
            ...pos,
            message: `Field "${node.name.trim()}" is not mandatory on @${node.parent.parent.command.toLocaleLowerCase()}`,
            severity: 'info',
            actions: [Actions.REMOVE_FIELD],
            type: 'NOT_REQUIRED',
            node,
          });
        }
      }

      if (data?.validators) {
        const validator = data.validators?.[normalizedFieldName];
        const value = node.value.toString();
        // Unlike test(), search() ignores the lastIndex that "g" and "y" expressions keep between calls.
        if (value && validator && value.search(validator) === -1) {
          diagnostic.push({
            from: node.init,
            to: node.init + node.name.length,
            message: `Validation failed for '${node.name}' (validator: ${validator.toString()})`,
            severity: 'error',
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
