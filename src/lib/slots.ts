import type { TripInfo } from '../types';
import { centroidOf, haversineKm, type LatLng } from './geo';
import { dayWindow, tripDayCount } from './trip';
import { isOnePerDay } from './variety';

/** 하루 중 어울리는 시간대. 순서대로 앞선다 */
export const SLOTS = ['breakfast', 'morning', 'lunch', 'afternoon', 'dinner', 'night'] as const;
export type SlotType = (typeof SLOTS)[number];

export const SLOT_LABELS: Record<SlotType, string> = {
  breakfast: '아침',
  morning: '오전',
  lunch: '점심',
  afternoon: '오후',
  dinner: '저녁',
  night: '야경·밤',
};

export const parseSlot = (value: unknown): SlotType | undefined => SLOTS.find((slot) => slot === value);

export const slotRank = (slot: SlotType) => SLOTS.indexOf(slot);

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type MealType = (typeof MEALS)[number];

export const isMeal = (slot: SlotType | undefined): slot is MealType => MEALS.some((meal) => meal === slot);

/** 그 시간대를 넣으려면 활동 시간이 이 시각 전에 시작하고 이 시각 뒤에 끝나야 한다 */
const SLOT_HOURS: Record<SlotType, { startBy: number; endFrom: number }> = {
  breakfast: { startBy: 9.5, endFrom: 10 },
  morning: { startBy: 10, endFrom: 10 },
  lunch: { startBy: 13, endFrom: 12.5 },
  afternoon: { startBy: 17, endFrom: 14 },
  dinner: { startBy: 19, endFrom: 19 },
  night: { startBy: 21, endFrom: 21 },
};

/** 그 시간대를 넣으려면 늦어도 시작해야 하는 시각(분) */
export const slotStartBy = (slot: SlotType) => SLOT_HOURS[slot].startBy * 60;

/** 그날 도착·출발 시각으로 넣을 수 있는 시간대 */
export function openSlots(trip: TripInfo, day: number, count = tripDayCount(trip.startDate, trip.endDate)): SlotType[] {
  const { start, end } = dayWindow(trip, day, count);
  return SLOTS.filter((slot) => start <= SLOT_HOURS[slot].startBy && end >= SLOT_HOURS[slot].endFrom);
}

/** 날마다 하나씩만 두는 시간대 */
const ONE_PER_DAY: SlotType[] = ['breakfast', 'lunch', 'dinner', 'night'];
/** 되돌려 줄 곳에 시간대가 있으면 없는 곳보다 뒤로 미룬다 */
const SLOTTED_SWAP_PENALTY_KM = 5;

/**
 * 점심·저녁·야경이 한 날에 몰리거나 그 시간대가 없는 날에 있으면, 다른 날의 장소와 맞바꾼다.
 * 날짜별 장소 수는 그대로이고, 동선이 가장 덜 늘어나는 짝을 고른다.
 */
export function balanceSlots<T extends LatLng & { slot?: SlotType }>(
  groups: T[][],
  open: (SlotType[] | undefined)[],
): T[][] {
  const days = groups.map((g) => [...g]);
  const limit = (day: number, slot: SlotType) => (!open[day] || open[day]!.includes(slot) ? 1 : 0);
  const count = (day: number, slot: SlotType) => days[day].filter((p) => p.slot === slot).length;

  for (const slot of ONE_PER_DAY) {
    days.forEach((_, source) => {
      while (count(source, slot) > limit(source, slot)) {
        let best: { target: number; out: number; back: number; delta: number } | undefined;
        const home = centroidOf(days[source]);
        days.forEach((group, target) => {
          if (target === source || count(target, slot) >= limit(target, slot)) return;
          const away = centroidOf(group);
          group.forEach((q, back) => {
            if (q.slot === slot) return;
            if (q.slot && (count(source, q.slot) > 0 || limit(source, q.slot) === 0)) return;
            days[source].forEach((p, out) => {
              if (p.slot !== slot) return;
              const delta =
                haversineKm(p, away) +
                haversineKm(q, home) -
                haversineKm(p, home) -
                haversineKm(q, away) +
                (q.slot ? SLOTTED_SWAP_PENALTY_KM : 0);
              if (!best || delta < best.delta) best = { target, out, back, delta };
            });
          });
        });
        if (!best) break;
        const { target, out, back } = best;
        [days[source][out], days[target][back]] = [days[target][back], days[source][out]];
      }
    });
  }
  return days;
}

/**
 * 하루에 하나만 둘 종류(공원 등)가 한 날에 겹치면, 그 종류가 없는 날의 장소와 맞바꾼다.
 * 식사와 날짜별 장소 수는 그대로이고, 동선이 가장 덜 늘어나는 짝을 고른다.
 */
export function balanceCategories<T extends LatLng & { slot?: SlotType; category?: string }>(groups: T[][]): T[][] {
  const days = groups.map((g) => [...g]);
  const count = (day: number, category: string) => days[day].filter((p) => isOnePerDay(p) && p.category === category).length;

  days.forEach((_, source) => {
    for (let out = 0; out < days[source].length; out++) {
      const p = days[source][out];
      if (!isOnePerDay(p) || count(source, p.category!) < 2) continue;
      let best: { target: number; back: number; delta: number } | undefined;
      const home = centroidOf(days[source]);
      days.forEach((group, target) => {
        if (target === source || count(target, p.category!) > 0) return;
        const away = centroidOf(group);
        group.forEach((q, back) => {
          // 식사와 야경 시간대는 이미 날마다 나눠 둔 것이라 건드리지 않는다
          if (isMeal(q.slot) || (q.slot === 'night') !== (p.slot === 'night')) return;
          if (isOnePerDay(q) && count(source, q.category!) > 0) return;
          const delta = haversineKm(p, away) + haversineKm(q, home) - haversineKm(p, home) - haversineKm(q, away);
          if (!best || delta < best.delta) best = { target, back, delta };
        });
      });
      if (!best) continue;
      [days[source][out], days[best.target][best.back]] = [days[best.target][best.back], p];
    }
  });
  return days;
}
