import { describe, expect, it } from 'vitest';
import type { Place } from '../types';
import { buildItinerary } from './itinerary';
import { swapInDay } from './manualPlan';
import { alternativesFor, capByCategory, fillMeals } from './variety';

const at = (id: string, category: string, lat = 43, extra: Partial<Place> = {}): Place => ({
  id,
  name: id,
  category,
  lat,
  lng: 141,
  ...extra,
});

describe('capByCategory', () => {
  it('같은 종류는 일수까지만 두고, 관광지는 그대로 둔다', () => {
    const places = [at('p1', '공원'), at('p2', '공원'), at('p3', '공원'), at('s1', '관광지'), at('s2', '관광지')];
    const { kept, extra } = capByCategory(places, 1);
    expect(kept.map((p) => p.id)).toEqual(['p1', 's1', 's2']);
    expect(extra.map((p) => p.id)).toEqual(['p2', 'p3']);
  });
});

describe('fillMeals', () => {
  it('모자란 끼니를 후보에서 채운다', () => {
    const spares = [at('l', '음식점', 43, { slot: 'lunch' }), at('x', '공원')];
    const result = fillMeals([], spares, { breakfast: 0, lunch: 1, dinner: 1 });
    expect(result.places.map((p) => p.id)).toEqual(['l']);
    expect(result.spares.map((p) => p.id)).toEqual(['x']);
  });
});

describe('alternativesFor', () => {
  it('식당은 같은 끼니, 나머지는 같은 분류를 준다', () => {
    const spares = [at('p2', '공원'), at('c', '카페'), at('l2', '음식점', 43, { slot: 'lunch' })];
    expect(alternativesFor(spares, at('p1', '공원')).map((p) => p.id)).toEqual(['p2']);
    expect(alternativesFor(spares, at('l', '카페', 43, { slot: 'lunch' })).map((p) => p.id)).toEqual(['l2']);
  });
});

describe('일정의 같은 종류 나누기', () => {
  it('가까운 공원끼리 몰리지 않고 날마다 하나씩 들어간다', () => {
    const places = [at('p1', '공원', 43), at('p2', '공원', 43.001), at('s1', '관광지', 43.2), at('s2', '관광지', 43.201)];
    const parks = buildItinerary(places, 2).map((d) => d.placeIds.filter((id) => id.startsWith('p')).length);
    expect(parks).toEqual([1, 1]);
  });
});

describe('swapInDay', () => {
  it('그 자리를 후보로 바꾸고, 뺀 곳은 후보로 남긴다', () => {
    const folder = {
      id: 'f',
      name: '삿포로',
      country: '일본',
      places: [at('a', '관광지'), at('p1', '공원'), at('b', '관광지')],
      spares: [at('p2', '공원')],
      itinerary: {
        dayCount: 1,
        source: 'local' as const,
        createdAt: 1,
        days: [{ day: 1, placeIds: ['a', 'p1', 'b'], legKm: [0, 0], totalKm: 0 }],
      },
    };
    const next = swapInDay(folder, 'p1', folder.spares[0], 1);
    expect(next.itinerary!.days[0].placeIds).toEqual(['a', 'p2', 'b']);
    expect(next.places.map((p) => p.id)).toEqual(['a', 'b', 'p2']);
    expect(next.spares!.map((p) => p.id)).toEqual(['p1']);
  });
});
