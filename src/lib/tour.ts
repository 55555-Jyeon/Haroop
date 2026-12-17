import { slotStartBy, type MealType } from './slots';
import { parseClock } from './schedule';
import type { Place, TourType } from '../types';

/** 시간대를 모르는 장소는 이 시각 전에 시작할 수 있어야 넣는다 */
const ANY_START_BY = 17 * 60;

/** 투어 입력에 문제가 있으면 안내 문구, 없으면 null */
export function tourProblem({ name, start, end }: TourType): string | null {
  if (!name.trim()) return '투어 이름을 넣어 주세요.';
  const [from, to] = [parseClock(start), parseClock(end)];
  if (from === undefined || to === undefined) return '만나는 시각과 끝나는 시각을 넣어 주세요.';
  return to > from ? null : '끝나는 시각은 만나는 시각보다 뒤여야 해요.';
}

/** 투어가 끝나는 시각(분) */
export const tourEnd = (tour: TourType) => parseClock(tour.end) ?? 0;

/**
 * 투어가 있는 날에 남길 곳과 끼니. 투어가 끝난 뒤에 갈 수 있는 것만 남기고,
 * 사용자가 고른 곳(직접 넣거나 옮긴 곳, 꼭 가기)은 그대로 둔다
 */
export function afterTour(route: Place[], meals: MealType[], tour: TourType) {
  const end = tourEnd(tour);
  const fits = (p: Place) => p.byHand || p.pinned || end <= (p.slot ? slotStartBy(p.slot) : ANY_START_BY);
  return {
    route: route.filter(fits),
    meals: meals.filter((meal) => !tour.meals.includes(meal) && end <= slotStartBy(meal)),
    dropped: route.filter((p) => !fits(p)),
  };
}
