import type { Place, TravelLeg } from '../types';
import { legMode } from './airportLegs';
import type { TravelModeType } from './googleMaps';
import { estimateMinutes, shortWalkMinutes } from './schedule';

export interface LegTimeType {
  mode: TravelModeType;
  minutes: number;
  /** saved: 받아 왔거나 직접 넣은 대중교통 시간, route: 도로 경로, walk: 가까워 걷는 시간, estimate: 직선 거리 어림 */
  source: 'saved' | 'route' | 'walk' | 'estimate';
}

/** 두 장소 사이 이동 시간. 받아 온 값이 없어도 늘 시간을 준다 */
export function legTime(
  from: Place,
  to: Place,
  selected: TravelModeType,
  { saved, route }: { saved?: number; route?: TravelLeg } = {},
): LegTimeType {
  const mode = legMode(selected, from, to);
  if (mode === 'transit') {
    if (saved !== undefined) return { mode, minutes: saved, source: 'saved' };
    const walk = shortWalkMinutes(from, to);
    if (walk !== null) return { mode: 'walking', minutes: walk, source: 'walk' };
  } else if (route) {
    return { mode, minutes: Math.max(1, Math.round(route.durationSec / 60)), source: 'route' };
  }
  return { mode, minutes: estimateMinutes(from, to, mode), source: 'estimate' };
}
