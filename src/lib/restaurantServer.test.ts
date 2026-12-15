// api/ 안의 파일은 모두 서버 함수가 되므로 테스트는 여기에 둔다
import { describe, expect, it } from 'vitest';
import { pickRestaurants } from '../../api/restaurants';

const at = { lat: 35.68, lng: 139.76 };
const raw = (id: string, rating: number, count: number, lat = 35.681, lng = 139.761) => ({
  id,
  displayName: { text: `식당 ${id}` },
  location: { latitude: lat, longitude: lng },
  rating,
  userRatingCount: count,
  formattedAddress: '도쿄',
  primaryTypeDisplayName: { text: '라멘집' },
});

describe('pickRestaurants', () => {
  it('별점이 낮거나 리뷰가 적은 곳은 뺀다', () => {
    const picked = pickRestaurants({ places: [raw('a', 3.6, 500), raw('b', 4.8, 3), raw('c', 4.4, 300)] }, at);
    expect(picked.map((p) => p.id)).toEqual(['c']);
  });

  it('별점과 리뷰 수를 함께 보고 순서를 정한다', () => {
    const picked = pickRestaurants({ places: [raw('few', 4.9, 40), raw('many', 4.6, 2000), raw('mid', 4.5, 300)] }, at);
    expect(picked.map((p) => p.id)).toEqual(['many', 'mid']);
  });

  it('현재 위치에서의 거리(m)를 붙인다', () => {
    const [first] = pickRestaurants({ places: [raw('a', 4.5, 300)] }, at);
    expect(first.distanceM).toBeGreaterThan(100);
    expect(first.distanceM).toBeLessThan(200);
  });

  it('못 먹는 음식에 해당하는 종류의 식당은 뺀다', () => {
    const sushi = { ...raw('s', 4.8, 900), types: ['sushi_restaurant', 'restaurant'] };
    const ramen = { ...raw('r', 4.7, 900), types: ['ramen_restaurant', 'restaurant'] };
    const places = [sushi, ramen, raw('c', 4.4, 300)];
    expect(pickRestaurants({ places }, at, ['생선']).map((p) => p.id)).toEqual(['r', 'c']);
    expect(pickRestaurants({ places }, at, ['생선', '밀(글루텐)']).map((p) => p.id)).toEqual(['c']);
    // 종류로 거를 수 없는 항목은 그대로 둔다
    expect(pickRestaurants({ places }, at, ['땅콩']).map((p) => p.id)).toEqual(['s', 'r', 'c']);
  });

  it('형식이 틀린 항목은 건너뛰고, 최대 20곳만 돌려 준다', () => {
    const many = Array.from({ length: 25 }, (_, i) => raw(`r${i}`, 4.5, 200 + i));
    expect(pickRestaurants({ places: [{ id: 'x' }, null, ...many] }, at)).toHaveLength(20);
    expect(pickRestaurants({}, at)).toEqual([]);
  });
});
