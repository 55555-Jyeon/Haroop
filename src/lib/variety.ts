import type { Place } from '../types';
import { isMeal, type MealType } from './slots';

/** 하루에 여러 곳 있어도 자연스러운 분류는 나누지 않는다 */
const BROAD_CATEGORIES = ['관광지', '기타', '음식점'];

/** 하루에 하나만 추천하는 종류(공원, 박물관, 카페 등)인지 */
export const isOnePerDay = (place: Pick<Place, 'slot'> & { category?: string }) =>
  !isMeal(place.slot) && Boolean(place.category) && !BROAD_CATEGORIES.includes(place.category!);

/** AI가 고른 곳이 같은 종류로 일수를 넘으면 뒤의 것은 후보로 돌린다. taken은 이미 담은 곳 */
export function capByCategory(places: Place[], days: number, taken: Place[] = []): { kept: Place[]; extra: Place[] } {
  const count = new Map<string, number>();
  for (const p of taken.filter(isOnePerDay)) count.set(p.category, (count.get(p.category) ?? 0) + 1);
  const kept: Place[] = [];
  const extra: Place[] = [];
  for (const place of places) {
    const used = count.get(place.category) ?? 0;
    if (isOnePerDay(place) && used >= days) extra.push(place);
    else {
      kept.push(place);
      count.set(place.category, used + 1);
    }
  }
  return { kept, extra };
}

/** 식당이 모자란 끼니는 확인된 후보에서 채운다 */
export function fillMeals(
  places: Place[],
  spares: Place[],
  need: Record<MealType, number>,
): { places: Place[]; spares: Place[] } {
  const added: Place[] = [];
  for (const meal of Object.keys(need) as MealType[]) {
    const have = places.filter((p) => p.slot === meal).length;
    added.push(...spares.filter((p) => p.slot === meal).slice(0, Math.max(0, need[meal] - have)));
  }
  return { places: [...places, ...added], spares: spares.filter((p) => !added.includes(p)) };
}

/** 이 장소 대신(또는 더해서) 갈 만한 후보: 식당은 같은 끼니, 나머지는 같은 분류 */
export function alternativesFor(spares: Place[] | undefined, place: Place): Place[] {
  return (spares ?? []).filter((spare) =>
    isMeal(place.slot) ? spare.slot === place.slot : !isMeal(spare.slot) && spare.category === place.category,
  );
}
