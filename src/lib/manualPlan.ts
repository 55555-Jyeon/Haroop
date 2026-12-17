import type { Folder, Itinerary, ItineraryDay, Place, TripInfo } from '../types';
import { buildDayPlans } from './dayPlans';
import { centroidOf, haversineKm } from './geo';
import { dayEnds, toItineraryDay } from './itinerary';
import { insertIndex } from './meals';
import { isMeal, type MealType } from './slots';
import { tripDayCount } from './trip';

/** 그날의 장소를 주어진 순서 그대로 두고 시작점·끝점과 거리를 다시 계산한다 */
export function buildDays(folder: Folder, old: Itinerary, routes: Place[][]): ItineraryDay[] {
  const lodging = folder.lodging ?? undefined;
  const plans = folder.trip && buildDayPlans(folder.trip, folder.places.length, lodging, folder.tours);
  return old.days.map((day, i) => {
    const ends = plans?.[i] ? { start: plans[i].start, end: plans[i].end } : dayEnds(undefined, lodging);
    const route = routes[i];
    return {
      ...toItineraryDay(day.day, route, ends),
      ...(folder.trip && route.length && ends.start ? { start: ends.start } : {}),
      ...(folder.trip && route.length && ends.end ? { end: ends.end } : {}),
      ...(day.theme ? { theme: day.theme } : {}),
      ...(day.tips ? { tips: day.tips } : {}),
    };
  });
}

/** 직접 정리한 일정. 순서가 바뀌었으니 받아 둔 이동 시간은 버리고 다시 받는다 */
function toManual(folder: Folder, old: Itinerary, routes: Place[][], now: number): Itinerary {
  const lodging = folder.lodging ?? undefined;
  const { travel: _travel, routePaths: _paths, lodging: _lodging, ...rest } = old;
  return {
    ...rest,
    days: buildDays(folder, old, routes),
    manual: true,
    createdAt: Math.max(now, old.createdAt + 1),
    ...(lodging ? { lodging } : {}),
  };
}

const routesOf = (itinerary: Itinerary, places: Place[]): Place[][] => {
  const byId = new Map(places.map((p) => [p.id, p]));
  return itinerary.days.map((day) => day.placeIds.flatMap((id) => byId.get(id) ?? []));
};

/** 장소를 toDay의 toIndex 자리로 옮긴다. 바뀌는 게 없으면 folder를 그대로 돌려준다 */
export function movePlace(folder: Folder, placeId: string, toDay: number, toIndex: number, now = Date.now()): Folder {
  const { itinerary } = folder;
  if (!itinerary) return folder;
  const routes = routesOf(itinerary, folder.places);
  const from = routes.findIndex((route) => route.some((p) => p.id === placeId));
  const to = itinerary.days.findIndex((day) => day.day === toDay);
  if (from < 0 || to < 0) return folder;

  const fromIndex = routes[from].findIndex((p) => p.id === placeId);
  const [place] = routes[from].splice(fromIndex, 1);
  const index = Math.max(0, Math.min(toIndex, routes[to].length));
  if (from === to && index === fromIndex) return folder;
  routes[to].splice(index, 0, place);
  // 다른 날로 옮긴 곳은 사용자가 고른 곳이다
  const moved = ({ inTour: _inTour, ...p }: Place): Place => ({ ...p, byHand: true });
  const next =
    from === to ? folder : { ...folder, places: folder.places.map((p) => (p.id === placeId ? moved(p) : p)) };
  return { ...next, itinerary: toManual(next, itinerary, routes, now) };
}

/**
 * 직접 정리한 일정을 지금 장소에 맞춘다. 순서는 두고, 없어진 곳은 지우고,
 * 새 장소는 가장 가까운 날의 끝에 붙인다.
 */
export function keepOrder(folder: Folder, now = Date.now()): Itinerary | null {
  const { itinerary, places } = folder;
  if (!itinerary || places.length === 0) return null;
  const routes = routesOf(itinerary, places);
  const placed = new Set(routes.flat().map((p) => p.id));

  for (const place of places.filter((p) => !placed.has(p.id))) {
    const meal = isMeal(place.slot) ? place.slot : undefined;
    // 식당은 그 끼니가 빈 날부터 찾는다
    const open = meal && routes.some((route) => !route.some((p) => p.slot === meal));
    const distances = routes.map((route) => {
      if (open && route.some((p) => p.slot === meal)) return Infinity;
      return route.length ? haversineKm(place, centroidOf(route)) : Number.MAX_VALUE;
    });
    const nearest = distances.indexOf(Math.min(...distances));
    routes[nearest].splice(insertIndex(routes[nearest], meal), 0, place);
  }
  return toManual(folder, itinerary, routes, now);
}

/** 아직 아무것도 없는 일정. createdAt 0은 저장된 적이 없다는 뜻 */
export function blankItinerary(trip: TripInfo): Itinerary {
  const dayCount = tripDayCount(trip.startDate, trip.endDate);
  return {
    dayCount,
    days: Array.from({ length: dayCount }, (_, i) => toItineraryDay(i + 1, [])),
    source: 'local',
    createdAt: 0,
    manual: true,
  };
}

/** 그날에 장소를 넣는다. 다른 날에 있던 곳이면 옮긴다. meal이 있으면 그 끼니의 식당, afterId가 있으면 그 뒤 */
export function addToDay(
  folder: Folder,
  place: Place,
  day: number,
  meal?: MealType,
  now = Date.now(),
  afterId?: string,
  inTour?: boolean,
): Folder {
  const itinerary = folder.itinerary ?? (folder.trip && blankItinerary(folder.trip));
  const to = itinerary?.days.findIndex((d) => d.day === day) ?? -1;
  if (!itinerary || to < 0 || folder.lodging?.id === place.id) return folder;

  const { slot, inTour: _inTour, ...rest } = folder.places.find((p) => p.id === place.id) ?? place;
  // 장소로 넣으면 식사 표시만 떼고, 다른 시간대는 남긴다
  const nextSlot = meal ?? (isMeal(slot) ? undefined : slot);
  const added: Place = { ...rest, byHand: true, ...(nextSlot ? { slot: nextSlot } : {}), ...(inTour ? { inTour } : {}) };
  const places = folder.places.some((p) => p.id === added.id)
    ? folder.places.map((p) => (p.id === added.id ? added : p))
    : [...folder.places, added];

  const routes = routesOf(itinerary, places).map((route) => route.filter((p) => p.id !== added.id));
  const after = routes[to].findIndex((p) => p.id === afterId);
  // 일정 안에 넣는 곳은 먼저 넣은 곳 바로 뒤에 놓는다
  const fallback = inTour ? routes[to].filter((p) => p.inTour).length : insertIndex(routes[to], meal);
  routes[to].splice(after < 0 ? fallback : after + 1, 0, added);
  const next = {
    ...folder,
    places,
    ...(folder.spares ? { spares: folder.spares.filter((p) => p.id !== added.id) } : {}),
    ...(folder.excluded ? { excluded: folder.excluded.filter((p) => p.id !== added.id) } : {}),
  };
  return { ...next, itinerary: toManual(next, itinerary, routes, now) };
}

/** 그날의 한 곳을 후보로 바꾼다. 빠진 곳은 '뺀 곳'이 아니라 후보로 남겨 다시 고를 수 있게 한다 */
export function swapInDay(folder: Folder, oldId: string, place: Place, day: number, now = Date.now()): Folder {
  const old = folder.places.find((p) => p.id === oldId);
  if (!old || oldId === place.id) return folder;
  const meal = isMeal(old.slot) ? old.slot : undefined;
  const added = addToDay(folder, place, day, meal, now, oldId, old.inTour);
  if (added === folder) return folder;
  const places = added.places.filter((p) => p.id !== oldId);
  const { pinned: _pinned, ...spare } = old;
  const next = { ...added, places, spares: [...(added.spares ?? []), spare] };
  return { ...next, itinerary: toManual(next, added.itinerary!, routesOf(added.itinerary!, places), now) };
}
