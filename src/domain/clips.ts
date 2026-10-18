import type { ClipItem } from '../../shared/contract';
export type WorkspaceMode = 'recent' | 'archive' | 'settings';
export function filterClips(items: ClipItem[], mode: WorkspaceMode, query: string, tags: string[]): ClipItem[] {
  const needle = query.trim().toLocaleLowerCase();
  return items.filter(item =>
    (mode !== 'archive' || (item.archived && tags.every(tag => item.tags.includes(tag)))) &&
    (!needle || [item.title, item.text, ...item.tags].join(' ').toLocaleLowerCase().includes(needle)),
  );
}
