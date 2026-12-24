import { BlockNode, EntryNode, type Node, RootNode } from './parser';

export type FieldResolver = (entry: EntryNode, name: string) => string | undefined;

export const fieldValue = (entry: EntryNode, name: string): string | undefined =>
  entry.fields.find((f) => f.name.trim().toLowerCase() === name)?.value.toString();

/** Finds field values, inherited from the crossref entry when the entry does not have the field */
export function createFieldResolver(root: Node): FieldResolver {
  const entriesByKey = new Map<string, EntryNode>();
  for (const child of root instanceof RootNode ? root.children : []) {
    if (!(child instanceof BlockNode && child.block instanceof EntryNode)) continue;
    const key = child.block.key?.toLowerCase();
    if (!entriesByKey.has(key)) entriesByKey.set(key, child.block);
  }

  return (entry, name) => {
    const crossref = fieldValue(entry, 'crossref');
    const parent = crossref && entriesByKey.get(crossref.toLowerCase());
    if (!parent || parent === entry) return fieldValue(entry, name);
    return (
      fieldValue(entry, name) ??
      (fieldValue(parent, name) || (name === 'booktitle' ? fieldValue(parent, 'title') : undefined))
    );
  };
}
