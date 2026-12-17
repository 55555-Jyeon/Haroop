import type { DayStatusType } from './dayCheck';
import { dayEnds } from './itinerary';
import type { DayRoutePathType, Itinerary, Place } from '../types';

/** 문제 없는 일정의 색. 날짜는 색이 아니라 마커의 '일차-순서'로 구분한다 */
export const PLAN_COLOR = 'var(--primary)';
/** 일정이 없을 때 장소 표시 색 */
export const UNASSIGNED_COLOR = 'var(--text-muted)';
/** 숙소 표시 색 (src/styles/_tokens.scss $lodging과 맞춤) */
export const LODGING_COLOR = 'var(--lodging)';

const STATUS_COLORS: Record<DayStatusType, string> = { error: 'var(--danger)', warn: 'var(--caution)' };

/** 문제가 있는 날만 색이 달라진다 */
export const statusColor = (status?: DayStatusType) => (status ? STATUS_COLORS[status] : PLAN_COLOR);

export type MapMarkerKindType = 'place' | 'lodging' | 'airport';
/** 공항 표시 색 */
export const AIRPORT_COLOR = 'var(--airport)';

export interface MapMarker {
  id: string;
  kind: MapMarkerKindType;
  name: string;
  category: string;
  lat: number;
  lng: number;
  color: string;
  /** 일정이 있으면 일자, 없거나 숙소면 null */
  day: number | null;
  /** 그날 방문 순서(1부터). 일정이 없거나 숙소면 null */
  order: number | null;
  /** 공항 마커만: 그 공항을 오가는 날 */
  airportDays?: number[];
}

export interface MapLine {
  day: number;
  color: string;
  points: [number, number][];
  /** true면 도로를 따라가는 경로, false면 방문 순서대로 이은 직선 */
  followsRoad: boolean;
}

export interface MapLayers {
  markers: MapMarker[];
  lines: MapLine[];
}

/**
 * 지도에 그릴 마커와 선을 만든다.
 * - 일정이 있으면 일자별 색·방문 순서와 선을, 없으면 저장된 장소만 회색 마커로. 일정에서 빠진 장소는 회색으로 남긴다.
 * - routePaths(일자 순서)에 그날 도로 경로가 있으면 직선 대신 그 경로를 쓴다.
 * - 숙소가 있으면 숙소 마커를 맨 앞에 넣고, 숙소 왕복 일정의 직선은 숙소에서 시작해 숙소에서 끝난다.
 */
export function buildMapLayers(
  places: Place[],
  itinerary: Itinerary | null,
  routePaths?: DayRoutePathType[],
  lodging?: Place | null,
  statuses: Partial<Record<number, DayStatusType>> = {},
): MapLayers {
  const toMarker = (place: Place, day: number | null, order: number | null): MapMarker => ({
    id: place.id,
    kind: 'place',
    name: place.name,
    category: place.category,
    lat: place.lat,
    lng: place.lng,
    color: day === null ? UNASSIGNED_COLOR : statusColor(statuses[day]),
    day,
    order,
  });

  const markers: MapMarker[] = lodging
    ? [{ ...toMarker(lodging, null, null), kind: 'lodging', category: '숙소', color: LODGING_COLOR }]
    : [];

  if (!itinerary) {
    return { markers: [...markers, ...places.map((p) => toMarker(p, null, null))], lines: [] };
  }

  const byId = new Map(places.map((p) => [p.id, p]));
  const assigned = new Set<string>();
  const lines: MapLine[] = [];
  const airports = new Map<string, { place: Place; days: number[] }>();

  itinerary.days.forEach((day, dayIndex) => {
    const route = day.placeIds.map((id) => byId.get(id)).filter((p): p is Place => Boolean(p));
    route.forEach((place, i) => {
      assigned.add(place.id);
      markers.push(toMarker(place, day.day, i + 1));
    });

    const { start, end } = dayEnds(day, itinerary.lodging);
    const stops = route.length > 0 ? [start, ...route, end].filter((p): p is Place => Boolean(p)) : route;
    stops
      .filter((p) => p.category === '공항')
      .forEach((p) => airports.set(p.id, { place: p, days: [...(airports.get(p.id)?.days ?? []), day.day] }));
    if (stops.length < 2) return;

    const roadPath = routePaths?.[dayIndex];
    lines.push({
      day: day.day,
      color: statusColor(statuses[day.day]),
      points: roadPath ?? stops.map((p) => [p.lat, p.lng]),
      followsRoad: Boolean(roadPath),
    });
  });

  airports.forEach(({ place, days }) =>
    markers.push({ ...toMarker(place, null, null), kind: 'airport', color: AIRPORT_COLOR, airportDays: days }),
  );
  places.filter((p) => !assigned.has(p.id)).forEach((p) => markers.push(toMarker(p, null, null)));
  return { markers, lines };
}

/** 고른 날의 동선만 남긴다(숙소는 늘 보인다). null이면 전체 */
export function onlyDay(layers: MapLayers, day: number | null): MapLayers {
  if (day === null) return layers;
  return {
    markers: layers.markers.filter(
      (m) => m.kind === 'lodging' || (m.kind === 'airport' ? m.airportDays?.includes(day) : m.day === day),
    ),
    lines: layers.lines.filter((line) => line.day === day),
  };
}
