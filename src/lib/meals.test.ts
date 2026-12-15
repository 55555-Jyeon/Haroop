import { describe, expect, it } from 'vitest';
import type { Place, TripInfo } from '../types';
import { insertIndex, mealAnchor, mealGaps, mealsFor } from './meals';
import type { SlotType } from './slots';
import { DEFAULT_PREFS } from './prefs';
import { placeLinks } from './placeLinks';

const trip: TripInfo = { originCode: 'ICN', destinationCode: 'KIX', startDate: '2027-03-01', endDate: '2027-03-03' };
const at = (id: string, slot?: SlotType): Place => ({ id, name: id, category: '관광지', lat: 0, lng: 0, ...(slot ? { slot } : {}) });

describe('mealsFor', () => {
  it('점심·저녁은 늘 넣고 아침은 고른 경우만 넣는다', () => {
    expect(mealsFor(trip, 1, undefined)).toEqual(['lunch', 'dinner']);
    expect(mealsFor(trip, 1, { ...DEFAULT_PREFS, breakfast: true })).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(mealsFor(undefined, 0, undefined)).toEqual(['lunch', 'dinner']);
  });

  it('도착·출발 시각상 불가능한 끼니는 뺀다', () => {
    expect(mealsFor({ ...trip, arrivalTime: '15:00' }, 0, undefined)).toEqual(['dinner']);
    expect(mealsFor({ ...trip, departureTime: '18:00' }, 2, undefined)).toEqual(['lunch']);
  });
});

describe('mealAnchor', () => {
  const pos = (id: string, lat: number, lng: number, slot?: SlotType): Place => ({ ...at(id, slot), lat, lng });

  it('끼니 자리 앞뒤 장소의 한가운데를 돌려준다', () => {
    const route = [pos('a', 0, 0), pos('b', 2, 4), pos('c', 10, 10)];
    // 장소 3곳이면 점심은 b와 c 사이(c 앞)에 들어간다
    expect(mealAnchor(route, 'lunch')).toEqual({ lat: 6, lng: 7 });
  });

  it('앞이나 뒤가 없으면 시작점·끝점을, 그것도 없으면 있는 쪽 장소를 쓴다', () => {
    const route = [pos('a', 2, 2)];
    const home = pos('h', 0, 0);
    expect(mealAnchor(route, 'breakfast', home)).toEqual({ lat: 1, lng: 1 });
    expect(mealAnchor(route, 'dinner', undefined, home)).toEqual({ lat: 1, lng: 1 });
    expect(mealAnchor(route, 'dinner')).toEqual({ lat: 2, lng: 2 });
  });

  it('기준으로 삼을 곳이 하나도 없으면 null', () => {
    expect(mealAnchor([], 'lunch')).toBeNull();
  });
});

describe('mealGaps', () => {
  it('점심은 가운데, 저녁은 끝에 빈자리를 둔다', () => {
    expect(mealGaps([at('a'), at('b'), at('c')], ['lunch', 'dinner'])).toEqual([
      { meal: 'lunch', index: 2 },
      { meal: 'dinner', index: 3 },
    ]);
  });

  it('시간대를 지킨다: 점심은 오후 앞, 저녁은 야경 앞', () => {
    expect(mealGaps([at('a', 'afternoon'), at('n', 'night')], ['breakfast', 'lunch', 'dinner'])).toEqual([
      { meal: 'breakfast', index: 0 },
      { meal: 'lunch', index: 0 },
      { meal: 'dinner', index: 1 },
    ]);
  });

  it('식당이 있는 끼니는 빈자리가 아니다', () => {
    expect(mealGaps([at('l', 'lunch')], ['lunch'])).toEqual([]);
  });
});

describe('insertIndex', () => {
  it('새 장소는 마지막 저녁 식당 앞에 넣는다', () => {
    expect(insertIndex([at('a'), at('d', 'dinner')], undefined)).toBe(1);
    expect(insertIndex([at('a')], undefined)).toBe(1);
  });
});

describe('placeLinks', () => {
  it('이름과 도시로 검색 주소를 만들고 구글은 현지어 이름을 쓴다', () => {
    const links = placeLinks({ ...at('x'), name: '센소지', localName: '浅草寺' }, '도쿄');
    expect(new URL(links.naver).searchParams.get('query')).toBe('센소지 도쿄');
    expect(new URL(links.google).searchParams.get('query')).toBe('浅草寺 도쿄');
  });
});

describe('날짜별 아침', () => {
  it('그날 설정이 취향보다 앞선다', () => {
    const early = { ...DEFAULT_PREFS, breakfast: true };
    expect(mealsFor(trip, 1, early, false)).toEqual(['lunch', 'dinner']);
    expect(mealsFor(trip, 1, DEFAULT_PREFS, true)).toEqual(['breakfast', 'lunch', 'dinner']);
  });
});
