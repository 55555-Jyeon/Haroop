import type { Place, TourType, TripInfo } from '../types';
import { airportPlace, findAirport } from './airports';
import type { DayPlan } from './itinerary';
import { openSlots, slotStartBy } from './slots';
import { tourEnd } from './tour';
import { allocateCapacities, dayHours, dayWindow } from './trip';

/**
 * 여행 정보로 날짜별 시작점·끝점·장소 수를 만든다.
 * 첫날은 도착 공항에서, 마지막 날은 출발 공항에서 끝나고 나머지는 숙소를 오간다.
 */
export function buildDayPlans(
  trip: TripInfo,
  placeCount: number,
  lodging?: Place,
  tours?: Record<number, TourType>,
): DayPlan[] | undefined {
  const found = findAirport(trip.destinationCode);
  // 투어가 있는 날은 투어가 끝난 뒤 남는 시간만 센다
  const hours = dayHours(trip).map((value, i, all) => {
    const tour = tours?.[i + 1];
    if (!tour) return value;
    const { start, end } = dayWindow(trip, i, all.length);
    return Math.max(0, end - Math.max(start, (tourEnd(tour) ?? Infinity) / 60));
  });
  const capacities = allocateCapacities(hours, placeCount);
  if (!found || capacities.length === 0) return undefined;
  const airport = airportPlace(found);
  return capacities.map((capacity, i) => ({
    capacity,
    slots: openSlots(trip, i, capacities.length).filter(
      (slot) => !tours?.[i + 1] || (tourEnd(tours[i + 1]) ?? Infinity) <= slotStartBy(slot),
    ),
    start: i === 0 ? airport : lodging,
    end: i === capacities.length - 1 ? airport : lodging,
  }));
}
