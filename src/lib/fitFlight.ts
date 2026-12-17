import { isMeal } from './slots';
import type { Place } from '../types';

/** 사용자가 고른 곳(직접 넣거나 옮긴 곳, 꼭 가기)은 빼지 않는다 */
const chosen = (place: Place) => place.byHand || place.pinned;
/** 먼저 뺄수록 작다: 그냥 장소 → 식당 */
const keepRank = (place: Place): number => (isMeal(place.slot) ? 1 : 0);

/**
 * 돌아가는 날의 공항 도착이 limit(분)을 넘지 않게 덜어 낸다. 빈 끼니 자리부터 빼고,
 * 그래도 늦으면 뒤쪽 장소부터 뺀다. 사용자가 고른 곳만 남았는데도 늦으면 그대로 둔다. 저장된 일정은 바꾸지 않아서 항공 시각이 바뀌면 다시 들어온다.
 * arrivalOf는 그 구성의 공항 도착 시각이고, 공항 일정이 없으면 undefined
 */
export function fitToDeparture<M>(
  route: Place[],
  meals: M[],
  arrivalOf: (route: Place[], meals: M[]) => number | undefined,
  limit: number,
): { route: Place[]; meals: M[]; dropped: Place[] } {
  const late = (r: Place[], m: M[]) => (arrivalOf(r, m) ?? -Infinity) > limit;
  if (!late(route, meals)) return { route, meals, dropped: [] };

  let kept = route;
  while (late(kept, [])) {
    const droppable = kept.filter((p) => !chosen(p));
    if (droppable.length === 0) break;
    const rank = Math.min(...droppable.map(keepRank));
    const out = droppable.filter((p) => keepRank(p) === rank).pop();
    kept = kept.filter((p) => p !== out);
  }
  const fitted: M[] = [];
  for (const meal of meals) {
    if (!late(kept, [...fitted, meal])) fitted.push(meal);
  }
  return { route: kept, meals: fitted, dropped: route.filter((p) => !kept.includes(p)) };
}
