import type { Place, TripPrefs, TripInfo } from '../types';
import { isMeal, MEALS, openSlots, slotRank, type MealType } from './slots';

/** 그날 일정에 자리를 둘 끼니. 점심·저녁은 늘, 아침은 고른 경우만. 도착·출발 시각상 불가능하면 뺀다 */
export function mealsFor(
  trip: TripInfo | undefined,
  dayIndex: number,
  prefs: TripPrefs | undefined,
  /** 그날만 바꾼 아침 여부 */
  breakfast = prefs?.breakfast,
): MealType[] {
  const open = trip && openSlots(trip, dayIndex);
  return MEALS.filter((meal) => (meal !== 'breakfast' || breakfast) && (!open || open.includes(meal)));
}

/** 그날 순서에서 끼니를 끼울 자리(그 자리 앞) */
export function mealIndex(route: Pick<Place, 'slot'>[], meal: MealType): number {
  if (meal === 'breakfast') return 0;
  const later = route.findIndex((p) => p.slot && slotRank(p.slot) > slotRank(meal));
  const end = later < 0 ? route.length : later;
  if (meal === 'dinner') return end;
  // 점심은 시간대 정보가 없으면 하루의 가운데
  const afterEarlier = route.reduce((at, p, i) => (p.slot && slotRank(p.slot) < slotRank(meal) ? i + 1 : at), 0);
  return Math.min(end, Math.max(afterEarlier, Math.ceil(route.filter((p) => !isMeal(p.slot)).length / 2)));
}

/** 새 곳을 그날에 넣을 자리. 그냥 장소는 저녁 식당 앞에 둔다 */
export function insertIndex(route: Place[], meal: MealType | undefined): number {
  if (meal) return mealIndex(route, meal);
  const dinner = route.findIndex((p) => p.slot === 'dinner');
  return dinner >= 0 && dinner === route.length - 1 ? dinner : route.length;
}

/** 아직 식당이 없는 끼니와 그 자리 */
export function mealGaps(route: Place[], meals: MealType[]): { meal: MealType; index: number }[] {
  return meals
    .filter((meal) => !route.some((p) => p.slot === meal))
    .map((meal) => ({ meal, index: mealIndex(route, meal) }));
}
