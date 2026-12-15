import type { Place, TravelLeg } from '../types';
import { isAirport, legMode } from './airportLegs';
import type { TravelModeType } from './googleMaps';
import { estimateMinutes, shortWalkMinutes } from './schedule';

export interface LegTimeType {
  mode: TravelModeType;
  minutes: number;
  /** saved: 받아 온 대중교통 시간이나 직접 넣은 시간, route: 도로 경로, walk: 가까워 걷는 시간, estimate: 직선 거리 어림 */
  source: 'saved' | 'route' | 'walk' | 'estimate';
}

/** 두 장소 사이 이동 시간. 받아 온 값이 없어도 늘 시간을 준다 */
export function legTime(
  from: Place,
  to: Place,
  selected: TravelModeType,
  { saved, route, limit }: { saved?: number; route?: TravelLeg; limit?: number } = {},
): LegTimeType {
  const mode = legMode(selected, from, to);
  if (saved !== undefined) return { mode, minutes: saved, source: 'saved' };
  if (mode === 'transit') {
    const walk = shortWalkMinutes(from, to, limit);
    if (walk !== null) return { mode: 'walking', minutes: walk, source: 'walk' };
  } else if (route) {
    return { mode, minutes: Math.max(1, Math.round(route.durationSec / 60)), source: 'route' };
  }
  return { mode, minutes: estimateMinutes(from, to, mode), source: 'estimate' };
}

/**
 * 그 구간에 쓸 이동 수단. 대중교통을 골랐는데 없는 구간은 가까우면 걷고, 멀면 택시(차량)를 권한다.
 * walkRoute(도로를 따라 걷는 시간)가 있으면 직선 거리 어림 대신 그 값으로 판단한다.
 */
export function plannedMode(
  from: Place,
  to: Place,
  selected: TravelModeType,
  { noTransit, walkRoute, limit }: { noTransit?: boolean; walkRoute?: TravelLeg; limit: number },
): TravelModeType {
  if (selected !== 'transit' || !noTransit) return legMode(selected, from, to);
  if (isAirport(from) || isAirport(to)) return 'driving';
  const walk = walkRoute ? Math.round(walkRoute.durationSec / 60) : estimateMinutes(from, to, 'walking');
  return walk <= limit ? 'walking' : 'driving';
}
