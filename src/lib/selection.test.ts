import { describe, expect, it } from 'vitest';
import { removalPlan, selectItem } from './selection';

const ids = ['a', 'b', 'c', 'd'];
const pick = (selected: string[], id: string, anchor: string | null, range: boolean) =>
  selectItem(ids, selected, id, anchor, range);

describe('selectItem', () => {
  it('누르면 쌓이고, 다시 누르면 풀린다', () => {
    expect(pick([], 'b', null, false)).toEqual(['b']);
    expect(pick(['b'], 'd', 'b', false)).toEqual(['b', 'd']);
    expect(pick(['b', 'd'], 'b', 'd', false)).toEqual(['d']);
  });

  it('shift로 누르면 앞서 누른 것부터 사이를 모두 고른다(위아래 어느 쪽이든)', () => {
    expect(pick(['a'], 'c', 'a', true)).toEqual(['a', 'b', 'c']);
    expect(pick(['d'], 'b', 'd', true)).toEqual(['b', 'c', 'd']);
  });

  it('기준이 없거나 목록에서 사라졌으면 하나만 누른 것으로 본다', () => {
    expect(pick([], 'c', null, true)).toEqual(['c']);
    expect(pick([], 'c', 'z', true)).toEqual(['c']);
  });
});

describe('removalPlan', () => {
  it('나가기만, 삭제만, 섞인 경우의 문구를 만든다', () => {
    expect(removalPlan(['member'])).toMatchObject({ label: '나가기' });
    expect(removalPlan(['own', 'shared']).label).toBe('삭제');
    const mixed = removalPlan(['member', 'own', 'shared']);
    expect(mixed.label).toBe('삭제·나가기');
    expect(mixed.question).toContain('내 여행 1개 삭제');
    expect(mixed.question).toContain('1개 삭제 (함께하는 모든 사람에게서 사라져요)');
    expect(mixed.question).toContain('1개에서 나가기');
  });
});
