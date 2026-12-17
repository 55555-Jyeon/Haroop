import type { Folder } from '../types';

export type TripStageType = 'planning' | 'ready' | 'past';

export const STAGE_LABELS: Record<TripStageType, string> = {
  planning: '계획하고 있어요',
  ready: '떠나기만 하면 돼요',
  past: '추억이에요',
};

export const allConfirmed = (folder: Folder) => {
  const days = folder.itinerary?.days ?? [];
  return days.length > 0 && days.every((d) => folder.confirmed?.includes(d.day));
};

/** 동의한 일정을 가리키는 짧은 값. 일정이 바뀌면 달라져서 동의를 다시 받는다 */
export function planSignature(folder: Folder): string {
  const text = JSON.stringify([
    folder.trip?.startDate,
    folder.trip?.endDate,
    folder.itinerary?.days.map((d) => d.placeIds),
    [...(folder.confirmed ?? [])].sort((a, b) => a - b),
    folder.tours ?? {},
  ]);
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

/** shared: 혼자면 undefined, 함께 짜는데 정보를 아직 못 받았으면 null */
export function tripStage(
  folder: Folder,
  today: string,
  shared?: { members: string[]; agreed?: Record<string, string> } | null,
): TripStageType {
  if (folder.trip && folder.trip.endDate < today) return 'past';
  if (!allConfirmed(folder) || shared === null) return 'planning';
  // 혼자면 물어볼 사람이 없다
  if (!shared || shared.members.length < 2) return 'ready';
  const signature = planSignature(folder);
  return shared.members.every((uid) => shared.agreed?.[uid] === signature) ? 'ready' : 'planning';
}
