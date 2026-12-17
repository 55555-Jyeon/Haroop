import { buildDays } from './manualPlan';
import type { Folder, Itinerary } from '../types';

/**
 * 새로 짠 일정에 확정한 날과 고정한 곳을 되돌려 놓는다.
 * folder는 다시 짜기 전 상태(고정·확정이 있는 일정)다
 */
export function keepFixed(folder: Folder, next: Itinerary): Itinerary {
  const prev = folder.itinerary;
  if (!prev) return next;
  const byId = new Map(folder.places.map((p) => [p.id, p]));
  const confirmed = new Set(folder.confirmed ?? []);
  const oldIds = new Map(prev.days.map((d) => [d.day, d.placeIds.filter((id) => byId.has(id))]));
  const heldOf = (day: number) => {
    const ids = oldIds.get(day) ?? [];
    return confirmed.has(day) ? ids : ids.filter((id) => byId.get(id)!.fixedDay);
  };
  const held = new Set(next.days.flatMap((d) => heldOf(d.day)));
  if (!held.size && !next.days.some((d) => confirmed.has(d.day))) return next;

  const displaced: string[] = [];
  const routes = next.days.map((d) => {
    const free = d.placeIds.filter((id) => !held.has(id));
    if (confirmed.has(d.day)) {
      displaced.push(...free);
      return heldOf(d.day);
    }
    heldOf(d.day).forEach((id) => free.splice(Math.min(oldIds.get(d.day)!.indexOf(id), free.length), 0, id));
    return free;
  });
  // 확정한 날에 배정된 곳은 가장 한가한 날로 옮긴다
  const open = next.days.map((d, i) => (confirmed.has(d.day) ? -1 : i)).filter((i) => i >= 0);
  displaced.forEach((id) => {
    const target = open.reduce((best, i) => (routes[i].length < routes[best].length ? i : best), open[0]);
    if (target !== undefined) routes[target].push(id);
  });

  const places = routes.map((ids) => ids.flatMap((id) => byId.get(id) ?? []));
  return { ...next, days: buildDays(folder, next, places) };
}
