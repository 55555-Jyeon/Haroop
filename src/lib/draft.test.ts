import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFS } from './prefs';
import { draftCounts, parseSuggestions, requestDraft, resolveSuggestions, type Suggestion } from './draft';
import type { Place, TripInfo } from '../types';

const trip: TripInfo = {
  originCode: 'ICN',
  destinationCode: 'HND',
  startDate: '2027-03-14',
  endDate: '2027-03-16',
};

const suggestion = (name: string, over: Partial<Suggestion> = {}): Suggestion => ({
  name,
  localName: `${name}-local`,
  category: '관광지',
  reason: '이유',
  spare: false,
  ...over,
});

const found = (id: string, lat = 35.68, lng = 139.76): Place => ({ id, name: id, category: '기타', lat, lng });
const center = { lat: 35.55, lng: 139.78 };

describe('draftCounts', () => {
  const noMeals = { breakfast: 0, lunch: 0, dinner: 0 };

  it('장소는 하루 perDay곳, 식당은 끼니마다 따로 센다', () => {
    expect(draftCounts(trip)).toEqual({ count: 15, sights: 9, meals: { breakfast: 0, lunch: 3, dinner: 3 } });
    expect(draftCounts(trip, { ...DEFAULT_PREFS, perDay: 2, breakfast: true })).toEqual({
      count: 15,
      sights: 6,
      meals: { breakfast: 3, lunch: 3, dinner: 3 },
    });
  });

  it('도착·출발 시각을 반영하고 이미 담은 곳은 뺀다', () => {
    const short = draftCounts({ ...trip, arrivalTime: '13:30', departureTime: '18:00' });
    expect(short).toEqual({ count: 11, sights: 7, meals: { breakfast: 0, lunch: 2, dinner: 2 } });
    const kept = [
      { id: 'a', name: 'a', category: '관광지', lat: 0, lng: 0 },
      { id: 'b', name: 'b', category: '음식점', lat: 0, lng: 0, slot: 'lunch' as const },
    ];
    expect(draftCounts(trip, DEFAULT_PREFS, kept).meals.lunch).toBe(2);
    expect(draftCounts(trip, DEFAULT_PREFS, kept).sights).toBe(8);
  });

  it('최소 1곳, 상한은 34곳', () => {
    expect(draftCounts({ ...trip, endDate: trip.startDate, arrivalTime: '23:00' })).toEqual({
      count: 1,
      sights: 1,
      meals: noMeals,
    });
    expect(draftCounts({ ...trip, endDate: '2027-03-27' }).count).toBe(34);
  });
});

describe('parseSuggestions', () => {
  it('이름 없는 항목과 중복을 버리고 긴 값은 자른다', () => {
    const list = parseSuggestions({
      places: [
        { name: ' 센소지 ', localName: '浅草寺', category: '종교시설', reason: 'a'.repeat(200), spare: true, slot: 'morning' },
        { name: '센소지' },
        { name: '' },
        null,
        { name: '긴자' },
      ],
    });
    expect(list.map((s) => s.name)).toEqual(['센소지', '긴자']);
    expect(list[0]).toMatchObject({ localName: '浅草寺', spare: true, slot: 'morning' });
    expect(list[1].slot).toBeUndefined();
    expect(list[0].reason).toHaveLength(80);
    expect(list[1]).toMatchObject({ localName: '긴자', category: '기타', spare: false });
  });

  it('형식이 틀리면 빈 목록', () => {
    expect(parseSuggestions(null)).toEqual([]);
    expect(parseSuggestions({ places: 'x' })).toEqual([]);
  });
});

describe('resolveSuggestions', () => {
  it('현지어 이름으로 찾고, 없으면 한글 이름+도시로 찾아 일정용·예비로 나눈다', async () => {
    const search = vi.fn(async (query: string) => {
      if (query === '센소지-local') return [found('a')];
      if (query === '긴자 도쿄') return [found('b')];
      return [];
    });
    const progress: number[] = [];
    const result = await resolveSuggestions([suggestion('센소지'), suggestion('긴자', { spare: true })], {
      city: '도쿄',
      center,
      search,
      onProgress: (done) => progress.push(done),
    });

    expect(result.places).toEqual([
      { id: 'a', name: '센소지', localName: '센소지-local', category: '관광지', lat: 35.68, lng: 139.76, note: '이유' },
    ]);
    expect(result.spares.map((p) => p.id)).toEqual(['b']);
    expect(result.missed).toEqual([]);
    expect(progress).toEqual([1, 2]);
  });

  it('100km 밖·검색 실패·뺀 곳·같은 곳은 버린다', async () => {
    const search = vi.fn(async (query: string) => {
      if (query.startsWith('먼곳')) return [found('far', 34.7, 135.5)];
      if (query.startsWith('오류')) throw new Error('429');
      if (query.startsWith('뺀곳')) return [found('x')];
      return [found('same')];
    });
    const result = await resolveSuggestions(
      ['먼곳', '오류', '뺀곳', '하나', '둘'].map((n) => suggestion(n)),
      { city: '도쿄', center, search, skipIds: new Set(['x']) },
    );
    expect(result.places.map((p) => p.id)).toEqual(['same']);
    expect(result.missed).toHaveLength(2);
  });

  it('중단되면 더 찾지 않는다', async () => {
    const controller = new AbortController();
    const search = vi.fn(async () => {
      controller.abort();
      return [found('a')];
    });
    await resolveSuggestions([suggestion('하나'), suggestion('둘')], {
      city: '도쿄',
      center,
      search,
      signal: controller.signal,
    });
    expect(search).toHaveBeenCalledTimes(1);
  });
});

describe('requestDraft', () => {
  afterEach(() => vi.unstubAllGlobals());
  const body = { city: '도쿄', country: '일본', days: 3, concept: '먹방', count: 12, spareCount: 6, pinned: [], excluded: [], sights: 1, meals: { breakfast: 0, lunch: 0, dinner: 0 }, pace: 'normal' as const, interests: [] };
  const stub = (response: Response) => vi.stubGlobal('fetch', vi.fn(async () => response));

  it('상태 코드를 구분한다', async () => {
    stub(new Response('', { status: 501 }));
    expect(await requestDraft(body)).toEqual({ status: 'not-configured' });
    stub(new Response('', { status: 429 }));
    expect(await requestDraft(body)).toEqual({ status: 'rate-limited' });
    stub(new Response('', { status: 500 }));
    expect(await requestDraft(body)).toEqual({ status: 'error' });
    stub(Response.json({ places: [{ name: '긴자' }] }));
    expect(await requestDraft(body)).toMatchObject({ status: 'ok', suggestions: [{ name: '긴자' }] });
    stub(Response.json({ places: [] }));
    expect(await requestDraft(body)).toEqual({ status: 'error' });
  });
});

describe('resolveSuggestions의 상호 검색', () => {
  const center = { lat: 42.7752, lng: 141.6923 };
  const at = (id: string, name: string, lat: number, lng: number) => ({ id, name, category: '쇼핑', lat, lng });
  const montbell = {
    name: '몽벨 삿포로 팩토리점',
    localName: 'mont-bell Sapporo Factory',
    brand: '몽벨',
    brandLocal: 'モンベル',
    category: '쇼핑',
    reason: '',
    spare: false,
  };

  it('지점명까지로 못 찾으면 시내에서 가장 가까운 지점을 상호로 넣는다', async () => {
    const search = async (query: string) => {
      if (query === '삿포로') return [at('city', '삿포로', 43.06, 141.35)];
      if (query === 'モンベル') return [at('far', 'モンベル', 42.98, 141.56), at('near', 'モンベル', 43.065, 141.36)];
      return [];
    };
    const { places, missed } = await resolveSuggestions([montbell], { city: '삿포로', center, search });
    expect(places).toMatchObject([{ id: 'near', name: '몽벨', localName: 'モンベル' }]);
    expect(missed).toEqual([]);
  });

  it('상호로도 없으면 상호를 검색어로 남긴다', async () => {
    const { missed } = await resolveSuggestions([montbell], { city: '삿포로', center, search: async () => [] });
    expect(missed).toEqual([{ name: '몽벨 삿포로 팩토리점', localName: 'モンベル' }]);
  });
});
