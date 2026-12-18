import { describe, expect, it } from 'vitest';
import { addUnlocated, removeUnlocated } from './unlocated';
import type { Folder } from '../types';

const folder = { id: 'f', name: '삿포로', country: '일본', places: [], itinerary: null } as Folder;

describe('위치 미확인 목록', () => {
  it('일차별로 이름을 남기고 같은 이름은 겹치지 않는다', () => {
    const one = addUnlocated(folder, 2, [{ name: '크리스마스 트리', localName: 'クリスマスツリーの木' }]);
    const two = addUnlocated(one, 2, [{ name: '크리스마스 트리' }, { name: '달튼', localName: '달튼' }]);
    expect(two.unlocated).toEqual({
      2: [{ name: '크리스마스 트리', localName: 'クリスマスツリーの木' }, { name: '달튼' }],
    });
  });

  it('다 지우면 그날 항목이 없어진다', () => {
    const one = addUnlocated(folder, 1, [{ name: '달튼' }]);
    expect(removeUnlocated(one, 1, '달튼').unlocated).toEqual({});
  });
});
