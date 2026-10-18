import { describe, expect, it } from 'vitest';
import { filterClips } from '../../src/domain/clips';
import type { ClipItem } from '../../shared/contract';
const item = (id: string, patch: Partial<ClipItem> = {}): ClipItem => ({ id, type: 'text', title: id, text: '', tags: [], archived: false, createdAt: 1, updatedAt: 1, source: '测试', ...patch });
describe('content filtering', () => {
  it('searches title, body and tags while archive tags use AND; recent retains archived history', () => {
    const clips = [item('a', { archived: true, tags: ['工作', '设计'], text: 'HELLO' }), item('b', { archived: true, tags: ['工作'] }), item('c', { title: 'hello' })];
    expect(filterClips(clips, 'archive', '', ['工作', '设计']).map(i => i.id)).toEqual(['a']);
    expect(filterClips(clips, 'recent', 'hello', ['不存在']).map(i => i.id)).toEqual(['a', 'c']);
    expect(filterClips(clips, 'recent', '设计', []).map(i => i.id)).toEqual(['a']);
  });
});
