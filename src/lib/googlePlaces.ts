import type { Folder, ItineraryDay, Place } from '../types';
import { keepConfirmed } from './confirm';
import { buildDays } from './manualPlan';

/**
 * 예전 식당 추천(Google Places)으로 넣은 곳. Google 약관상 이름·좌표·평점을 보관할 수 없어 지운다.
 * 지도 링크로 직접 넣은 곳은 'gmap-'으로 시작해 해당하지 않는다.
 */
const isGoogle = (id: string) => id.startsWith('g-');

const holdsGoogle = (folder: Folder) =>
  [folder.places, folder.spares, folder.excluded].some((list) => list?.some((p) => isGoogle(p.id)));

/** 장소 id가 든 키(`a>b`, `walking:a>b`)의 항목을 뺀다 */
function without<T>(record: Record<string, T> | undefined, ids: string[]): Record<string, T> | undefined {
  if (!record) return record;
  const gone = (key: string) => ids.some((id) => key.replace(/^(walking|driving|transit):/, '').split('>').includes(id));
  return Object.fromEntries(Object.entries(record).filter(([key]) => !gone(key)));
}

/** 지운 식당의 끼니는 '식당 미정'이 된다. 남은 곳의 순서는 그대로 둔다. 지울 것이 없으면 folder 그대로 */
export function dropGooglePlaces(folder: Folder): Folder {
  if (!holdsGoogle(folder)) return folder;
  const keep = (list: Place[]) => list.filter((p) => !isGoogle(p.id));
  const ids = [...folder.places, ...(folder.spares ?? []), ...(folder.excluded ?? [])]
    .map((p) => p.id)
    .filter(isGoogle);
  const next: Folder = {
    ...folder,
    places: keep(folder.places),
    ...(folder.spares && { spares: keep(folder.spares) }),
    ...(folder.excluded && { excluded: keep(folder.excluded) }),
    ...(folder.visits && { visits: without(folder.visits, ids) }),
    ...(folder.transitMinutes && { transitMinutes: without(folder.transitMinutes, ids) }),
    ...(folder.transitLines && { transitLines: without(folder.transitLines, ids) }),
    ...(folder.legModes && { legModes: without(folder.legModes, ids) }),
    ...(folder.legMinutes && { legMinutes: without(folder.legMinutes, ids) }),
    ...(folder.noTransit && { noTransit: without(folder.noTransit, ids) }),
  };

  const { itinerary } = folder;
  if (!itinerary?.days.some((day: ItineraryDay) => day.placeIds.some(isGoogle))) return next;
  const byId = new Map(next.places.map((p) => [p.id, p]));
  const routes = itinerary.days.map((day) => day.placeIds.flatMap((id) => byId.get(id) ?? []));
  const { travel: _travel, routePaths: _paths, ...rest } = itinerary;
  return keepConfirmed(folder, {
    ...next,
    // 시각을 1만 올려 여러 기기에서 정리해도 같은 결과가 되고, 이동 시간은 다시 받는다
    itinerary: { ...rest, days: buildDays(next, itinerary, routes), createdAt: itinerary.createdAt + 1 },
  });
}

export function dropGooglePlacesFrom(folders: Folder[]): Folder[] {
  const next = folders.map(dropGooglePlaces);
  return next.every((folder, i) => folder === folders[i]) ? folders : next;
}

/** 여행 JSON에 지울 곳이 남아 있는지 */
export function hasGooglePlaces(json: string): boolean {
  try {
    return holdsGoogle(JSON.parse(json) as Folder);
  } catch {
    return false;
  }
}

/** 브라우저 저장 형태({ state: { folders } })에서 지운 JSON. 바꿀 것이 없거나 읽지 못하면 null */
export function cleanSavedState(json: string): string | null {
  try {
    const saved = JSON.parse(json) as { state: { folders: Folder[] } };
    const folders = dropGooglePlacesFrom(saved.state.folders);
    return folders === saved.state.folders ? null : JSON.stringify({ ...saved, state: { ...saved.state, folders } });
  } catch {
    return null;
  }
}
