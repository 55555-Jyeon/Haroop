import { describe, expect, it } from 'vitest';
import { parseRestaurants, toRestaurantPlace } from './restaurantApi';

const item = { id: 'abc', name: '이치란', category: '라멘집', lat: 35.6, lng: 139.7, address: '도쿄', rating: 4.5, reviews: 1234, distanceM: 320 };

describe('parseRestaurants', () => {
  it('형식이 맞는 항목만 남긴다', () => {
    expect(parseRestaurants({ restaurants: [item, { id: 1 }, null] })).toEqual([item]);
    expect(parseRestaurants({})).toEqual([]);
  });
});

describe('toRestaurantPlace', () => {
  it('끼니 시간대와 별점·거리 메모가 붙은 장소로 바꾼다', () => {
    const place = toRestaurantPlace(item, 'lunch');
    expect(place).toMatchObject({ id: 'g-abc', name: '이치란', slot: 'lunch', lat: 35.6, lng: 139.7 });
    expect(place.note).toBe('★4.5 · 리뷰 1,234개 · 320m');
  });

  it('1km 넘으면 km로 적는다', () => {
    expect(toRestaurantPlace({ ...item, distanceM: 1250 }, 'dinner').note).toContain('1.3km');
  });
});
