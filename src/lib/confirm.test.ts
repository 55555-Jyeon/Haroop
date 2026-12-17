import { describe, expect, it } from 'vitest';
import { keepConfirmed, leaveForArrival } from './confirm';
import type { Folder } from '../types';

const folder = (day1: string[], confirmed?: number[]): Folder => ({
  id: 't',
  name: 't',
  country: '일본',
  places: [],
  confirmed,
  itinerary: {
    dayCount: 2,
    source: 'local',
    createdAt: 1,
    days: [
      { day: 1, placeIds: day1, legKm: [], totalKm: 0 },
      { day: 2, placeIds: ['z'], legKm: [], totalKm: 0 },
    ],
  },
});

describe('keepConfirmed', () => {
  it('장소가 바뀐 날만 확정이 풀린다', () => {
    const next = keepConfirmed(folder(['a'], [1, 2]), folder(['a', 'b'], [1, 2]));
    expect(next.confirmed).toEqual([2]);
  });

  it('바뀐 것이 없으면 그대로다', () => {
    const after = folder(['a'], [1]);
    expect(keepConfirmed(folder(['a']), after)).toBe(after);
  });

  it('장소가 없어 일정이 없던 여행도 빈 날을 확정할 수 있다', () => {
    const empty = { ...folder([]), itinerary: null };
    expect(keepConfirmed(empty, folder([], [1])).confirmed).toEqual([1]);
  });

  it('일정이 지워지면 모두 풀린다', () => {
    expect(keepConfirmed(folder(['a'], [1]), { ...folder(['a'], [1]), itinerary: null }).confirmed).toEqual([]);
  });
});

describe('leaveForArrival', () => {
  it('도착을 바꾼 만큼 마지막 장소에서 나오는 시각을 옮긴다', () => {
    const last = { arrive: 19 * 60, leave: 20 * 60 };
    expect(leaveForArrival(last, 20 * 60 + 30, 22 * 60)).toBe(21 * 60 + 30);
    // 그 장소에 닿기 전으로는 당길 수 없다
    expect(leaveForArrival(last, 20 * 60 + 30, 18 * 60)).toBe(19 * 60);
  });
});
