import { describe, expect, it } from 'vitest';
import { parseRestaurants, sortRestaurants, toRestaurantPlace } from './restaurantApi';

const item = { id: 'abc', name: '이치란', category: '라멘집', lat: 35.6, lng: 139.7, address: '도쿄', rating: 4.5, reviews: 1234, distanceM: 320 };

describe('parseRestaurants', () => {
  it('형식이 맞는 항목만 남긴다', () => {
    expect(parseRestaurants({ restaurants: [item, { id: 1 }, null] })).toEqual([item]);
    expect(parseRestaurants({})).toEqual([]);
  });
});

describe('sortRestaurants', () => {
  const r = (id: string, rating: number, reviews: number, distanceM: number) => ({ ...item, id, rating, reviews, distanceM });
  const list = [r('far-top', 4.8, 3000, 1400), r('near-good', 4.5, 1500, 200), r('mid', 4.6, 2000, 700)];
  const ids = (mode: Parameters<typeof sortRestaurants>[1]) => sortRestaurants(list, mode).map((x) => x.id);

  it('가까운 순은 거리만 본다', () => {
    expect(ids('near')).toEqual(['near-good', 'mid', 'far-top']);
  });

  it('평점순은 별점과 리뷰 수를 함께 본 점수를 따른다', () => {
    expect(ids('rating')).toEqual(['far-top', 'mid', 'near-good']);
  });

  it('추천순은 점수에서 거리만큼 덜어 내 가까우면서 평점 좋은 곳을 위로 올린다', () => {
    expect(ids('balanced')).toEqual(['near-good', 'mid', 'far-top']);
  });

  it('원래 목록을 바꾸지 않는다', () => {
    const copy = [...list];
    sortRestaurants(list, 'near');
    expect(list).toEqual(copy);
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
