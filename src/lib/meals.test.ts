import { describe, expect, it } from 'vitest';
import type { Place, TripInfo } from '../types';
import { insertIndex, mealGaps, mealsFor } from './meals';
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
