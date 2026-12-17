import type { Folder } from '../types';

const idsOf = (folder: Folder, day: number) => folder.itinerary?.days.find((d) => d.day === day)?.placeIds.join();

/** 확정한 날의 장소가 바뀌면 그날의 확정을 푼다 */
export function keepConfirmed(before: Folder, after: Folder): Folder {
  if (!after.confirmed?.length) return after;
  const confirmed = after.confirmed.filter((day) => {
    const ids = idsOf(after, day);
    // 일정이 아직 없던 여행의 날은 빈 날이었다
    return ids !== undefined && ids === (idsOf(before, day) ?? '');
  });
  return confirmed.length === after.confirmed.length ? after : { ...after, confirmed };
}

/** 숙소에 target 시각에 닿으려면 마지막 장소에서 나와야 하는 시각(분) */
export const leaveForArrival = (last: { arrive: number; leave: number }, arrival: number, target: number) =>
  Math.max(last.arrive, last.leave + target - arrival);

/** 확정한 날에 있는 곳. 초안을 다시 만들어도 남긴다 */
export const lockedIds = (folder: Folder) =>
  new Set(
    folder.itinerary?.days.filter((d) => folder.confirmed?.includes(d.day)).flatMap((d) => d.placeIds) ?? [],
  );
