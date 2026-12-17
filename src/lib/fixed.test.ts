import { describe, expect, it } from 'vitest';
import { keepFixed } from './fixed';
import type { Folder, Itinerary, Place } from '../types';

const place = (id: string, fixedDay?: boolean): Place => ({ id, name: id, category: '명소', lat: 0, lng: 0, fixedDay });
const plan = (...days: string[][]): Itinerary => ({
  dayCount: days.length,
  source: 'local',
  createdAt: 1,
  days: days.map((placeIds, i) => ({ day: i + 1, placeIds, legKm: [], totalKm: 0 })),
});
const folder = (places: Place[], itinerary: Itinerary, confirmed?: number[]): Folder => ({
  id: 't',
  name: 't',
  country: '일본',
  places,
  itinerary,
  confirmed,
});
const idsOf = (itinerary: Itinerary) => itinerary.days.map((d) => d.placeIds);

describe('keepFixed', () => {
  it('고정한 곳은 원래 날의 원래 자리에 남는다', () => {
    const before = folder([place('a'), place('b', true), place('c')], plan(['a', 'b'], ['c']));
    expect(idsOf(keepFixed(before, plan(['c'], ['b', 'a'])))).toEqual([['c', 'b'], ['a']]);
  });

  it('확정한 날은 그대로 두고, 그 날에 새로 배정된 곳은 다른 날로 보낸다', () => {
    const before = folder([place('a'), place('b'), place('c')], plan(['a'], ['b', 'c'], []), [1]);
    expect(idsOf(keepFixed(before, plan(['b', 'c'], ['a'], [])))).toEqual([['a'], ['b'], ['c']]);
  });

  it('고정한 것이 없으면 새 일정 그대로다', () => {
    const next = plan(['b'], ['a']);
    expect(keepFixed(folder([place('a'), place('b')], plan(['a'], ['b'])), next)).toBe(next);
  });
});
