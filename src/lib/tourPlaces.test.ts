import { describe, expect, it } from 'vitest';
import { addToDay, blankItinerary, movePlace } from './manualPlan';
import { buildSchedule } from './schedule';
import { afterTour, isCarLeg } from './tour';
import type { Folder, Place, TourType } from '../types';

const tour: TourType = { name: '투어', start: '08:00', end: '18:00', meals: [] };
const place = (id: string, extra: Partial<Place> = {}): Place => ({ id, name: id, category: '명소', lat: 0, lng: 0, ...extra });
const trip = { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-12-19', endDate: '2026-12-20' };
const folder: Folder = { id: 't', name: 't', country: '일본', places: [], itinerary: blankItinerary(trip), trip };

describe('투어 안의 장소', () => {
  it('넣은 순서대로, 다른 장소보다 앞에 놓인다', () => {
    let next = addToDay(folder, place('free'), 1);
    next = addToDay(next, place('a'), 1, undefined, 2, undefined, true);
    next = addToDay(next, place('b'), 1, undefined, 3, undefined, true);
    expect(next.itinerary!.days[0].placeIds).toEqual(['a', 'b', 'free']);
  });

  it('다른 날로 옮기면 투어에서 빠진다', () => {
    const next = movePlace(addToDay(folder, place('a'), 1, undefined, 2, undefined, true), 'a', 2, 0);
    expect(next.places[0].inTour).toBeUndefined();
  });

  it('투어 시간과 상관없이 남고 맨 앞에 온다', () => {
    const result = afterTour([place('n', { slot: 'night' }), place('a', { inTour: true })], [], tour);
    expect(result.route.map((p) => p.id)).toEqual(['a', 'n']);
  });

  it('투어는 차량으로, 자유 일정은 평소 수단으로 간다', () => {
    const inside = place('a', { inTour: true });
    expect(isCarLeg(tour, place('n'), inside)).toBe(true);
    // 투어에서 돌아오는 구간도 차량이다
    expect(isCarLeg(tour, inside, place('n'))).toBe(true);
    expect(isCarLeg({ ...tour, kind: 'free' }, inside, inside)).toBe(false);
    expect(isCarLeg(tour, place('n'), place('m'))).toBe(false);
    expect(isCarLeg(undefined, inside, inside)).toBe(false);
  });

  it('투어 뒤의 일정은 투어가 끝난 뒤에 시작한다', () => {
    const items = [
      { kind: 'place' as const, key: 'a', place: place('a'), anchor: false },
      { kind: 'place' as const, key: 'n', place: place('n'), anchor: false, from: 18 * 60 },
    ];
    const { times } = buildSchedule(items, { start: 8 * 60, travel: () => ({ minutes: 10, estimated: false }) });
    expect(times.a.arrive).toBe(8 * 60);
    expect(times.n.arrive).toBe(18 * 60);
  });
});
