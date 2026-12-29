import { mealIndex } from './meals';
import { mapSearchUrl } from './placeLinks';
import { SLOT_LABELS, type MealType } from './slots';
import type { Place } from '../types';

/** 끼니 자리 바로 앞 장소. 앞이 없으면 뒤 장소 */
export function nearestBeforeMeal(route: Place[], meal: MealType): Place | undefined {
  const index = mealIndex(route, meal);
  return route[index - 1] ?? route[index];
}

/**
 * 근처 식당을 구글 지도에서 찾는 주소. Google Places 정보는 다른 지도와 함께 보여 줄 수 없어
 * 목록을 가져오지 않고 구글 지도로 보낸다. 기준 장소가 없으면 내 주변에서 찾는다
 */
export function restaurantSearchUrl(near: Place | undefined, city: string, meal: MealType): string {
  const what = `${SLOT_LABELS[meal]} 식당`;
  if (!near) return mapSearchUrl(`내 주변 ${what}`, '');
  const name = near.localName ?? near.officialName ?? near.name;
  const spot = city && !name.includes(city) ? `${name} ${city}` : name;
  return mapSearchUrl(`${spot} 근처 ${what}`, '');
}
