import { describe, expect, it } from 'vitest';
import { cleanSavedState, dropGooglePlaces, dropGooglePlacesFrom } from './googlePlaces';
import { toItineraryDay } from './itinerary';
import type { Folder, Place } from '../types';

const spot = (id: string, patch: Partial<Place> = {}): Place => ({
  id,
  name: id,
  category: '관광지',
  lat: 35.6,
  lng: 139.7,
  ...patch,
});
const google = spot('g-abc', { category: '음식점', slot: 'lunch', note: '★4.5', lat: 35.7 });
const folder: Folder = {
  id: 'f',
  name: '도쿄',
  country: '일본',
  places: [spot('a'), google, spot('b', { lat: 35.8 }), spot('gmap-1,2')],
  spares: [spot('g-spare')],
  excluded: [spot('g-out'), spot('c')],
  visits: { 'g-abc': { done: 'visited' }, a: { stay: 30 } },
  transitMinutes: { 'a>g-abc': 10, 'a>b': 20 },
  transitLines: { 'b>g-abc': { from: 'b', lines: ['1'] } },
  legModes: { 'a>g-abc': 'walking' },
  legMinutes: { 'walking:a>g-abc': 5, 'walking:a>b': 7 },
  noTransit: { 'b>g-abc': true },
  confirmed: [1, 2],
  itinerary: {
    dayCount: 2,
    days: [toItineraryDay(1, [spot('a'), google, spot('b', { lat: 35.8 })]), toItineraryDay(2, [spot('gmap-1,2')])],
    source: 'local',
    createdAt: 5,
    travel: { walking: [null, null] },
    routePaths: { walking: [null, null] },
  },
};

describe('dropGooglePlaces', () => {
  const cleaned = dropGooglePlaces(folder);

  it('g-로 시작하는 곳만 지우고, 지도 링크로 넣은 gmap-은 둔다', () => {
    expect(cleaned.places.map((p) => p.id)).toEqual(['a', 'b', 'gmap-1,2']);
    expect(cleaned.spares).toEqual([]);
    expect(cleaned.excluded?.map((p) => p.id)).toEqual(['c']);
  });

  it('일정은 남은 순서를 지키고 거리를 다시 잰 뒤, 이동 시간을 다시 받게 한다', () => {
    const { itinerary } = cleaned;
    expect(itinerary?.days[0].placeIds).toEqual(['a', 'b']);
    expect(itinerary?.days[0].legKm).toHaveLength(1);
    expect(itinerary?.days[1].placeIds).toEqual(['gmap-1,2']);
    expect(itinerary?.createdAt).toBe(6);
    expect(itinerary?.travel).toBeUndefined();
    expect(itinerary?.routePaths).toBeUndefined();
    expect(itinerary?.manual).toBeUndefined();
  });

  it('지운 곳에 딸린 기록을 함께 지우고, 바뀐 날의 확정은 푼다', () => {
    expect(cleaned.visits).toEqual({ a: { stay: 30 } });
    expect(cleaned.transitMinutes).toEqual({ 'a>b': 20 });
    expect(cleaned.transitLines).toEqual({});
    expect(cleaned.legModes).toEqual({});
    expect(cleaned.legMinutes).toEqual({ 'walking:a>b': 7 });
    expect(cleaned.noTransit).toEqual({});
    expect(cleaned.confirmed).toEqual([2]);
  });

  it('지울 것이 없으면 그대로 돌려준다', () => {
    expect(dropGooglePlaces(cleaned)).toBe(cleaned);
    const list = [cleaned];
    expect(dropGooglePlacesFrom(list)).toBe(list);
  });
});

describe('cleanSavedState', () => {
  it('저장해 둔 JSON에서 지우고, 지울 것이 없거나 읽지 못하면 null', () => {
    const saved = JSON.stringify({ state: { folders: [folder], travelMode: 'transit' }, version: 3 });
    const next = cleanSavedState(saved)!;
    expect(next).not.toContain('g-abc');
    expect(JSON.parse(next)).toMatchObject({ state: { travelMode: 'transit' }, version: 3 });
    expect(cleanSavedState(next)).toBeNull();
    expect(cleanSavedState('깨진 값')).toBeNull();
  });
});
