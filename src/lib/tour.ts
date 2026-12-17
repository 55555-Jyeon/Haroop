import { slotStartBy, type MealType } from './slots';
import { parseClock } from './schedule';
import type { Place, TourType } from '../types';

/** 시간대를 모르는 장소는 이 시각 전에 시작할 수 있어야 넣는다 */
const ANY_START_BY = 17 * 60;

/** 투어 입력에 문제가 있으면 안내 문구, 없으면 null */
export function tourProblem({ name, start, end }: TourType): string | null {
  if (!name.trim()) return '일정 이름을 넣어 주세요.';
  if (!start && !end) return null;
  const [from, to] = [parseClock(start), parseClock(end)];
  if (from === undefined || to === undefined) return '시작과 끝 시각을 모두 넣거나 모두 비워 주세요.';
  return to > from ? null : '끝 시각은 시작 시각보다 뒤여야 해요.';
}

/** 투어 차량으로 다니는 구간인지. 안에 넣은 곳을 오가면 차량이다 */
export const isCarLeg = (tour: TourType | undefined, from: Place, to: Place) =>
  Boolean(tour && tour.kind !== 'free' && (from.inTour || to.inTour));

/** 직접 입력한 일정이 끝나는 시각(분). 시각을 비운 하루 전체 일정이면 없다 */
export const tourEnd = (tour: TourType) => parseClock(tour.end);

/**
 * 투어가 있는 날에 남길 곳과 끼니. 투어가 끝난 뒤에 갈 수 있는 것만 남기고,
 * 사용자가 고른 곳(직접 넣거나 옮긴 곳, 꼭 가기)은 그대로 둔다
 */
export function afterTour(route: Place[], meals: MealType[], tour: TourType) {
  // 하루 전체 일정이면 남는 시간이 없다
  const end = tourEnd(tour) ?? Infinity;
  const fits = (p: Place) => p.byHand || p.pinned || end <= (p.slot ? slotStartBy(p.slot) : ANY_START_BY);
  // 일정 안에 넣은 곳이 먼저, 나머지는 그 뒤
  const inside = route.filter((p) => p.inTour);
  const taken = (meal: MealType) => tour.meals.includes(meal) || inside.some((p) => p.slot === meal);
  return {
    route: [...inside, ...route.filter((p) => !p.inTour && fits(p))],
    meals: meals.filter((meal) => !taken(meal) && end <= slotStartBy(meal)),
    dropped: route.filter((p) => !p.inTour && !fits(p)),
  };
}
