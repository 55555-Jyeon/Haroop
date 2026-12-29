import { describe, expect, it } from 'vitest';
import { nearestBeforeMeal, restaurantSearchUrl } from './restaurantSearch';
import type { Place } from '../types';

const at = (name: string, extra: Partial<Place> = {}): Place => ({ id: name, name, category: '관광지', lat: 0, lng: 0, ...extra });
const queryOf = (url: string) => new URL(url).searchParams.get('query');

describe('restaurantSearchUrl', () => {
  it('고른 장소 근처의 끼니 식당을 구글 지도 검색으로 연다', () => {
    const url = restaurantSearchUrl(at('도톤보리'), '오사카', 'lunch');
    expect(url.startsWith('https://www.google.com/maps/search/?api=1&')).toBe(true);
    expect(queryOf(url)).toBe('도톤보리 오사카 근처 점심 식당');
  });

  it('현지어 이름이 있으면 그 이름으로, 도시가 이미 들어 있으면 한 번만 적는다', () => {
    expect(queryOf(restaurantSearchUrl(at('오사카성', { localName: '大阪城' }), '오사카', 'dinner'))).toBe('大阪城 오사카 근처 저녁 식당');
    expect(queryOf(restaurantSearchUrl(at('오사카성'), '오사카', 'breakfast'))).toBe('오사카성 근처 아침 식당');
  });

  it('기준 장소가 없으면 내 주변에서 찾는다', () => {
    expect(queryOf(restaurantSearchUrl(undefined, '오사카', 'lunch'))).toBe('내 주변 점심 식당');
  });
});

describe('nearestBeforeMeal', () => {
  const route = [at('a'), at('b'), at('c')];

  it('끼니 자리 바로 앞 장소를 고른다', () => {
    // 장소 3곳이면 점심은 c 앞
    expect(nearestBeforeMeal(route, 'lunch')?.name).toBe('b');
  });

  it('앞 장소가 없으면 뒤 장소, 장소가 없으면 없음', () => {
    expect(nearestBeforeMeal(route, 'breakfast')?.name).toBe('a');
    expect(nearestBeforeMeal([], 'lunch')).toBeUndefined();
  });
});
