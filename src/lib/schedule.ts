import type { Place, VisitType } from '../types';
import type { TravelModeType } from './googleMaps';
import { haversineKm } from './geo';
import { isMeal, type MealType } from './slots';

/** 시각은 모두 그날 0시부터의 분. 24시간을 넘으면 다음 날이다 */

const STAY_BY_MEAL: Record<MealType, number> = { breakfast: 45, lunch: 60, dinner: 90 };
const STAY_BY_CATEGORY: Record<string, number> = { 카페: 60, 공원: 60 };
const DEFAULT_STAY = 90;
/** 식사는 이 시각 전에 시작하지 않는다 */
const MEAL_FROM: Partial<Record<MealType, number>> = { lunch: 11 * 60 + 30, dinner: 17 * 60 + 30 };

/** 이동 시간을 모를 때 직선 거리로 어림하는 속도(km/h)와 기본으로 더하는 분 */
const ESTIMATE: Record<TravelModeType, { kmh: number; extra: number }> = {
  walking: { kmh: 3.5, extra: 0 },
  transit: { kmh: 18, extra: 10 },
  driving: { kmh: 22, extra: 5 },
};

const LONG_KM = 15;

export const defaultStay = (place: Place) =>
  isMeal(place.slot) ? STAY_BY_MEAL[place.slot] : (STAY_BY_CATEGORY[place.category] ?? DEFAULT_STAY);

export const estimateMinutes = (from: Place, to: Place, mode: TravelModeType) => {
  const { kmh, extra } = ESTIMATE[mode];
  const km = haversineKm(from, to);
  // 차·대중교통의 먼 구간(공항 등)은 고속도로·급행을 타서 더 빠르다
  const speed = mode !== 'walking' && km > LONG_KM ? kmh * 2 : kmh;
  return Math.max(1, Math.round((km / speed) * 60 + extra));
};

/** 대중교통이 없을 때 걸어간다고 보는 상한(분) */
export const WALK_LIMIT_MIN = 20;

/** 걸어서 상한 안에 닿으면 그 시간(분), 아니면 null */
export function shortWalkMinutes(from: Place, to: Place): number | null {
  const minutes = estimateMinutes(from, to, 'walking');
  return minutes < WALK_LIMIT_MIN ? minutes : null;
}

/** 하루의 순서. 장소 또는 아직 식당이 없는 끼니 */
export type ScheduleItemType =
  | { kind: 'place'; key: string; place: Place; anchor: boolean }
  | { kind: 'gap'; key: string; meal: MealType };

export interface TimedType {
  arrive: number;
  leave: number;
  /** 사용자가 넣은 값으로 정해진 시간인지 */
  fixed: boolean;
}

interface ScheduleOptions {
  start: number;
  /** 사용자가 넣은 머문 시간·나온 시각 */
  visits?: Record<string, VisitType>;
  /** 두 장소 사이 이동 분. estimated면 어림값 */
  travel: (from: Place, to: Place) => { minutes: number; estimated: boolean; unknown?: boolean };
}

export interface ScheduleResultType {
  /** key별 도착·출발. 안 갔다고 표시한 곳은 없다 */
  times: Record<string, TimedType>;
  /** 이동 시간 중 어림값이 하나라도 있으면 */
  estimated: boolean;
  /** 가는 방법을 모르는 구간이 있어 그 뒤 시각이 불확실하면 */
  unknown: boolean;
}

/** 앞에서부터 차례로 도착·출발 시각을 계산한다. 앞이 바뀌면 뒤가 모두 따라 밀린다 */
export function buildSchedule(items: ScheduleItemType[], { start, visits, travel }: ScheduleOptions): ScheduleResultType {
  const times: Record<string, TimedType> = {};
  let clock = start;
  let from: Place | null = null;
  let estimated = false;
  let unknown = false;

  items.forEach((item, i) => {
    if (item.kind === 'gap') {
      const arrive = Math.max(clock, MEAL_FROM[item.meal] ?? 0);
      clock = arrive + STAY_BY_MEAL[item.meal];
      times[item.key] = { arrive, leave: clock, fixed: false };
      return;
    }
    const { place, anchor, key } = item;
    const visit = anchor ? undefined : visits?.[place.id];
    if (visit?.done === 'skipped') return;

    if (from) {
      const leg = travel(from, place);
      estimated ||= leg.estimated;
      unknown ||= Boolean(leg.unknown);
      clock += leg.minutes;
    }
    from = place;

    if (anchor) {
      // 숙소·공항: 하루의 처음이면 출발 시각, 끝이면 도착 시각
      times[key] = { arrive: clock, leave: clock, fixed: i === 0 };
      return;
    }
    const meal = isMeal(place.slot) ? MEAL_FROM[place.slot] : undefined;
    const arrive = Math.max(clock, meal ?? 0);
    const leave =
      visit?.leave !== undefined ? Math.max(visit.leave, arrive) : arrive + (visit?.stay ?? defaultStay(place));
    times[key] = { arrive, leave, fixed: visit?.leave !== undefined || visit?.stay !== undefined };
    clock = leave;
  });

  return { times, estimated, unknown };
}

export function formatClock(minutes: number): string {
  const inDay = ((minutes % 1440) + 1440) % 1440;
  const text = `${String(Math.floor(inDay / 60)).padStart(2, '0')}:${String(inDay % 60).padStart(2, '0')}`;
  return minutes >= 1440 ? `다음날 ${text}` : text;
}

/** "14:30" → 870 */
export function parseClock(text: string): number | undefined {
  const match = text.match(/^(\d{2}):(\d{2})$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}
