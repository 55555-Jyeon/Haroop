import { formatClock } from './schedule';
import { SLOT_LABELS, type MealType } from './slots';

/** 비행기 출발 몇 분 전에 공항에 있어야 하는지 */
export const AIRPORT_LEAD_MIN = 120;
/** 하루에 이보다 많으면 빡빡하다고 본다 */
export const CROWDED_PLACES = 6;
/** 한 번 이동이 이 시간(분) 이상이면 길다고 본다 */
export const LONG_LEG_MIN = 60;

/** 빨강: 일정이 성립하지 않음, 노랑: 점검 조건에 걸림 */
export type DayStatusType = 'error' | 'warn';

export interface FatalFactsType {
  /** 그날 공항에 닿는 시각(분) */
  airportAt?: number;
  departure?: number;
  arrival?: number;
  tourStart?: number;
  tourEnd?: number;
}

/** 점검을 누르지 않아도 늘 알려야 하는 문제 */
export function fatalProblems({ airportAt, departure, arrival, tourStart, tourEnd }: FatalFactsType): string[] {
  const problems: string[] = [];
  const limit = departure === undefined ? undefined : departure - AIRPORT_LEAD_MIN;
  if (tourStart !== undefined && arrival !== undefined && tourStart < arrival) {
    problems.push('직접 입력한 일정이 시작할 때 아직 도착 전이에요.');
  }
  if (tourEnd !== undefined && limit !== undefined && tourEnd > limit) {
    problems.push('직접 입력한 일정이 비행기 시간(2시간 전)보다 늦게 끝나요.');
  }
  if (airportAt !== undefined && limit !== undefined && airportAt > limit) {
    problems.push('공항 도착이 비행기 시간(2시간 전)보다 늦어요.');
  }
  return problems;
}

export interface DayFactsType {
  /** 장소도 투어도 없는 날 */
  empty: boolean;
  /** 귀가(마지막 일정이 끝나는) 시각. 돌아가는 날은 없음 */
  backAt: number | undefined;
  returnBy: number;
  sights: number;
  /** 긴 이동 구간의 이름 */
  longLegs: string[];
  missingMeals: MealType[];
  droppedCount: number;
  /** 자유·투어 일정 안의 곳이 끝 시각을 넘는지 */
  overTour?: boolean;
}

/** 일정 전체 점검에서 보여 줄 확인할 점 */
export function checkDay(day: DayFactsType): string[] {
  if (day.empty) return ['비어 있는 날이에요.'];
  return [
    day.backAt !== undefined &&
      day.backAt > day.returnBy &&
      `귀가가 ${formatClock(day.backAt)}로 예상돼요. 목표는 ${formatClock(day.returnBy)}까지예요.`,
    day.sights > CROWDED_PLACES && `장소가 ${day.sights}곳이라 하루에 돌기 빡빡해요.`,
    day.longLegs.length > 0 && `이동이 1시간 넘게 걸려요: ${day.longLegs.join(', ')}`,
    day.missingMeals.length > 0 &&
      `${day.missingMeals.map((meal) => SLOT_LABELS[meal]).join('·')} 식당이 아직 정해지지 않았어요.`,
    day.overTour && '직접 입력한 일정 안의 장소가 끝 시각을 넘어요.',
    day.droppedCount > 0 && `시간이 안 맞아 뺀 곳이 ${day.droppedCount}곳 있어요.`,
  ].filter((issue): issue is string => Boolean(issue));
}
