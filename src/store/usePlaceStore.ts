import { keepConfirmed, lockedIds } from '../lib/confirm';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { TravelModeType } from '../lib/googleMaps';
import { addToDay, blankItinerary, movePlace, swapInDay } from '../lib/manualPlan';
import { capByCategory } from '../lib/variety';
import type { MealType } from '../lib/slots';
import { planItinerary, reroute } from '../lib/reroute';
import { BACKUP_KEY, PLACES_KEY, placeStorage } from '../lib/storage';
import { cleanSavedState, dropGooglePlacesFrom } from '../lib/googlePlaces';
import { addUnlocated, removeUnlocated } from '../lib/unlocated';
import { tripDayCount } from '../lib/trip';
import { withLodgingAlias } from '../lib/lodging';
import { isSamePlace } from '../lib/samePlace';
import type { DayRoutePathType, DayTravelType, Folder, Itinerary, Place, RoutedModeType, TourType, TripInfo, TripPrefs, VisitType, UnlocatedType, ReviewType } from '../types';

export type { Folder, Place } from '../types';

interface PlaceStore {
  folders: Folder[];
  /** 함께 짜는 여행. 계정에서 받아 오므로 브라우저에 저장하지 않는다 */
  sharedIds: string[];
  /** 지금은 볼 수만 있는 여행. 수정 동작을 무시한다 */
  readOnlyIds: string[];
  createTrip: (name: string, country: string, trip: TripInfo, concept?: string, prefs?: TripPrefs) => string;
  setPrefs: (folderId: string, prefs: TripPrefs) => void;
  /** 방문 기록을 고친다. undefined를 주면 그 값을 지운다 */
  setVisit: (folderId: string, placeId: string, patch: VisitType) => void;
  setDayBreakfast: (folderId: string, day: number, breakfast: boolean) => void;
  /** 하루 시작 시각. null이면 기본값으로 */
  setDayStart: (folderId: string, day: number, minutes: number | null) => void;
  /** 일정의 day일에 장소를 넣는다. meal이 있으면 그 끼니의 식당 */
  addPlaceToDay: (
    folderId: string,
    place: Place,
    day: number,
    meal?: MealType,
    afterId?: string,
    inTour?: boolean,
  ) => void;
  /** 일정의 한 곳을 다른 후보로 바꾼다 */
  swapPlace: (folderId: string, oldId: string, place: Place, day: number) => void;
  /** 여행 구간·날짜·항공편 저장. 구간·날짜가 바뀌면 일정을 지우고, 항공 시각이 바뀌면 다시 계산 */
  setTrip: (id: string, trip: TripInfo, labels?: { name?: string; country?: string }) => void;
  renameFolder: (id: string, name: string, country: string) => void;
  removeFolder: (id: string) => void;
  addPlaceToFolder: (folderId: string, place: Place) => void;
  removePlaceFromFolder: (folderId: string, placeId: string) => void;
  /** 지금 날에 고정하거나 푼다 */
  toggleFixedDay: (folderId: string, placeId: string) => void;
  /** 혼자 간 여행의 평가. null이면 지운다 */
  setReview: (folderId: string, review: ReviewType | null) => void;
  /** [꼭 가기] 켜고 끄기 */
  togglePinned: (folderId: string, placeId: string) => void;
  /** 뺀 곳을 꼭 가는 곳으로 되살린다 */
  restorePlace: (folderId: string, placeId: string) => void;
  /** 예비 후보 하나를 일정에 넣는다. 같은 분류를 우선한다 */
  fillFromSpare: (folderId: string, category: string) => void;
  /** AI 초안 반영. 꼭 가는 곳은 두고 나머지를 바꾼 뒤 일정을 짠다 */
  applyDraft: (folderId: string, draft: { places: Place[]; spares: Place[] }) => void;
  setConcept: (folderId: string, concept: string) => void;
  /** 일정에서 장소를 toDay의 toIndex 자리로 옮긴다 */
  movePlaceInPlan: (folderId: string, placeId: string, toDay: number, toIndex: number) => void;
  /** 구간의 대중교통 시간 저장. null이면 지운다. 노선은 자동으로 불러온 때만 넘긴다 */
  setTransitMinutes: (
    folderId: string,
    key: string,
    minutes: number | null,
    route?: { from: string; lines: string[] },
  ) => void;
  /** 구간의 이동 수단을 따로 정한다. null이면 여행 기본값을 따른다 */
  setLegMode: (folderId: string, key: string, mode: TravelModeType | null) => void;
  /** 대중교통이 없다고 확인한 구간을 기억한다 */
  setNoTransit: (folderId: string, key: string) => void;
  setWalkLimit: (folderId: string, minutes: number) => void;
  /** 직접 넣은 도보·차량 시간 저장. null이면 지운다 */
  setLegMinutes: (folderId: string, key: string, minutes: number | null) => void;
  /** 방금 뺀 곳 (빈자리 채우기 안내용, 저장하지 않음) */
  lastRemoved: { folderId: string; category: string } | null;
  /** 숙소 지정·해제. 저장된 장소 중 같은 곳이면 장소 목록에서 뺀다 */
  setLodging: (folderId: string, lodging: Place | null) => void;
  /** 숙소 별칭. 빈 문자열이면 원래 이름으로 */
  setLodgingAlias: (folderId: string, alias: string) => void;
  /** 그날의 일일 투어. null이면 뺀다 */
  setTour: (folderId: string, day: number, tour: TourType | null) => void;
  /** 위치를 확인하지 못한 곳을 그날에 이름으로 남긴다 */
  addUnlocated: (folderId: string, day: number, items: UnlocatedType[]) => void;
  removeUnlocated: (folderId: string, day: number, name: string) => void;
  /** 확정한 일차를 통째로 바꾼다 */
  setConfirmed: (folderId: string, days: number[]) => void;
  setItinerary: (folderId: string, itinerary: Itinerary | null) => void;
  /** 받아 온 이동 시간·도로 경로를 저장. 그 사이 일정이 바뀌었으면(createdAt 불일치) 버린다 */
  setTravelTimes: (
    folderId: string,
    createdAt: number,
    mode: RoutedModeType,
    days: DayTravelType[],
    paths: DayRoutePathType[],
  ) => void;
  /** 일정 화면과 지도가 함께 쓰는 이동 수단 */
  travelMode: TravelModeType;
  setTravelMode: (mode: TravelModeType) => void;
}

/** 바뀌면 일정을 지우는 값과 다시 계산하는 값 (편명은 메모용이라 제외) */
const RESET_KEYS = ['originCode', 'destinationCode', 'startDate', 'endDate'] as const;
const REROUTE_KEYS = ['arrivalTime', 'departureTime'] as const;

const differs = (keys: readonly (keyof TripInfo)[], before: TripInfo | undefined, after: TripInfo) =>
  keys.some((key) => (before?.[key] ?? '') !== (after[key] ?? ''));

function applyTrip(folder: Folder, trip: TripInfo): Folder {
  const next = { ...folder, trip };
  // 도착지가 바뀌면 이전 도시의 후보·뺀 곳은 버린다
  if (folder.trip && folder.trip.destinationCode !== trip.destinationCode) {
    next.spares = [];
    next.excluded = [];
  }
  if (differs(RESET_KEYS, folder.trip, trip)) return { ...next, itinerary: null };
  return differs(REROUTE_KEYS, folder.trip, trip) ? reroute(next) : next;
}

const without = (places: Place[] | undefined, id: string) => (places ?? []).filter((p) => p.id !== id);

let idSeq = 0;
const createId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(idSeq++).toString(36)}`;

const updateFolder = (folders: Folder[], id: string, update: (folder: Folder) => Folder) =>
  folders.map((folder) => (folder.id === id ? update(folder) : folder));

/** 볼 수만 있는 여행은 그대로 둔다. 받아 온 이동 시간 저장(setTravelTimes)은 수정이 아니라 쓰지 않는다 */
const editFolder = (
  state: { folders: Folder[]; readOnlyIds: string[] },
  id: string,
  update: (folder: Folder) => Folder,
) =>
  state.readOnlyIds.includes(id)
    ? state.folders
    : updateFolder(state.folders, id, (folder) => keepConfirmed(folder, update(folder)));

/** 버전 1은 공항 구간도 도보로 받았다. 그런 일정의 도보 시간·경로를 지워 다시 받게 한다 */
export function dropAirportWalking(folders: Folder[]): Folder[] {
  return folders.map((folder) => {
    const { itinerary } = folder;
    const hasAirport = itinerary?.days.some((d) => d.start?.category === '공항' || d.end?.category === '공항');
    if (!itinerary || !hasAirport) return folder;
    const { walking: _time, ...travel } = itinerary.travel ?? {};
    const { walking: _path, ...routePaths } = itinerary.routePaths ?? {};
    return { ...folder, itinerary: { ...itinerary, travel, routePaths } };
  });
}

/** 이 여행을 지금 고칠 수 있는지 */
export const usePlaceStore = create<PlaceStore>()(
  persist(
    (set) => ({
      folders: [],
      sharedIds: [],
      readOnlyIds: [],

      createTrip: (name, country, trip, concept, prefs) => {
        const id = createId('folder');
        const folder: Folder = { id, name, country, trip, places: [], itinerary: null, ...(prefs ? { prefs } : {}) };
        set((state) => ({ folders: [...state.folders, concept ? { ...folder, concept } : folder] }));
        return id;
      },

      setTrip: (id, trip, labels) =>
        set((state) => ({
          folders: editFolder(state, id, (folder) => applyTrip({ ...folder, ...labels }, trip)),
        })),

      renameFolder: (id, name, country) =>
        set((state) => ({
          folders: editFolder(state, id, (folder) => ({ ...folder, name, country })),
        })),

      removeFolder: (id) =>
        set((state) =>
          state.readOnlyIds.includes(id) ? {} : { folders: state.folders.filter((folder) => folder.id !== id) },
        ),

      addPlaceToFolder: (folderId, place) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) =>
            folder.places.some((saved) => saved.id === place.id) || folder.lodging?.id === place.id
              ? folder
              : reroute({
                  ...folder,
                  places: [...folder.places, { ...place, byHand: true }],
                  ...(folder.spares ? { spares: without(folder.spares, place.id) } : {}),
                  ...(folder.excluded ? { excluded: without(folder.excluded, place.id) } : {}),
                }),
          ),
        })),

      removePlaceFromFolder: (folderId, placeId) =>
        set((state) => {
          const removed = state.folders.find((f) => f.id === folderId)?.places.find((p) => p.id === placeId);
          if (!removed) return {};
          const { pinned: _pinned, ...place } = removed;
          return {
            lastRemoved: { folderId, category: removed.category },
            folders: editFolder(state, folderId, (folder) =>
              reroute({
                ...folder,
                places: without(folder.places, placeId),
                excluded: [...without(folder.excluded, placeId), place],
              }),
            ),
          };
        }),

      togglePinned: (folderId, placeId) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({
            ...folder,
            places: folder.places.map((p) => {
              if (p.id !== placeId) return p;
              // 꼭 가기를 끄면 날짜 고정도 푼다
              const { fixedDay, ...rest } = p;
              const pinned = p.pinned === false;
              return { ...rest, pinned, ...(pinned && fixedDay ? { fixedDay } : {}) };
            }),
          })),
        })),

      restorePlace: (folderId, placeId) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const place = folder.excluded?.find((p) => p.id === placeId);
            if (!place) return folder;
            return reroute({
              ...folder,
              places: [...folder.places, { ...place, pinned: true }],
              excluded: without(folder.excluded, placeId),
            });
          }),
        })),

      fillFromSpare: (folderId, category) =>
        set((state) => ({
          lastRemoved: null,
          folders: editFolder(state, folderId, (folder) => {
            const spare = folder.spares?.find((p) => p.category === category) ?? folder.spares?.[0];
            if (!spare) return folder;
            return reroute({
              ...folder,
              places: [...folder.places, { ...spare, pinned: false }],
              spares: without(folder.spares, spare.id),
            });
          }),
        })),

      applyDraft: (folderId, draft) =>
        set((state) => ({
          lastRemoved: null,
          folders: editFolder(state, folderId, (folder) => {
            const locked = lockedIds(folder);
            const kept = folder.places.filter((p) => p.pinned !== false || locked.has(p.id));
            // 이미 담았거나 뺀 곳, 숙소, 추천 안에서 겹치는 곳은 건너뛴다
            const taken = [...kept, ...(folder.excluded ?? []), ...(folder.lodging ? [folder.lodging] : [])];
            const takeNew = (candidates: Place[]) =>
              candidates.filter((p) => {
                if (taken.some((other) => isSamePlace(other, p))) return false;
                taken.push(p);
                return true;
              });
            const days = folder.trip ? tripDayCount(folder.trip.startDate, folder.trip.endDate) : 1;
            // 같은 종류(공원 등)가 몰리면 넘치는 것은 후보로 돌린다
            const fresh = capByCategory(takeNew(draft.places), days, kept);
            const added = fresh.kept.map((p) => ({ ...p, pinned: false }));
            const next = {
              ...folder,
              places: [...kept, ...added],
              spares: [...fresh.extra, ...takeNew(draft.spares)],
            };
            if (next.itinerary?.manual) return reroute(next);
            return { ...next, itinerary: planItinerary(next, days) };
          }),
        })),

      movePlaceInPlan: (folderId, placeId, toDay, toIndex) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => movePlace(folder, placeId, toDay, toIndex)),
        })),

      addPlaceToDay: (folderId, place, day, meal, afterId, inTour) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) =>
            addToDay(folder, place, day, meal, Date.now(), afterId, inTour),
          ),
        })),

      swapPlace: (folderId, oldId, place, day) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => swapInDay(folder, oldId, place, day)),
        })),

      setPrefs: (folderId, prefs) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({ ...folder, prefs })),
        })),

      setVisit: (folderId, placeId, patch) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const next = Object.fromEntries(
              Object.entries({ ...folder.visits?.[placeId], ...patch }).filter(([, v]) => v !== undefined),
            );
            const { [placeId]: _old, ...others } = folder.visits ?? {};
            return { ...folder, visits: Object.keys(next).length ? { ...others, [placeId]: next } : others };
          }),
        })),

      setDayBreakfast: (folderId, day, breakfast) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({
            ...folder,
            dayBreakfast: { ...folder.dayBreakfast, [day]: breakfast },
          })),
        })),

      setDayStart: (folderId, day, minutes) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const { [day]: _old, ...others } = folder.dayStarts ?? {};
            return { ...folder, dayStarts: minutes === null ? others : { ...others, [day]: minutes } };
          }),
        })),

      setConcept: (folderId, concept) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({ ...folder, concept })),
        })),

      setTransitMinutes: (folderId, key, minutes, route) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const { [key]: _old, ...rest } = folder.transitMinutes ?? {};
            const { [key]: _oldRoute, ...lines } = folder.transitLines ?? {};
            const { [key]: _none, ...noTransit } = folder.noTransit ?? {};
            return {
              ...folder,
              ...(minutes !== null && folder.noTransit ? { noTransit } : {}),
              transitMinutes: minutes === null ? rest : { ...rest, [key]: minutes },
              transitLines: minutes !== null && route ? { ...lines, [key]: route } : lines,
            };
          }),
        })),

      setLegMode: (folderId, key, mode) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const { [key]: _old, ...rest } = folder.legModes ?? {};
            return { ...folder, legModes: mode === null ? rest : { ...rest, [key]: mode } };
          }),
        })),

      setNoTransit: (folderId, key) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({
            ...folder,
            noTransit: { ...folder.noTransit, [key]: true },
          })),
        })),

      setWalkLimit: (folderId, walkLimit) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({ ...folder, walkLimit })),
        })),

      setLegMinutes: (folderId, key, minutes) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const { [key]: _old, ...rest } = folder.legMinutes ?? {};
            return { ...folder, legMinutes: minutes === null ? rest : { ...rest, [key]: minutes } };
          }),
        })),

      lastRemoved: null,

      toggleFixedDay: (folderId, placeId) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({
            ...folder,
            places: folder.places.map((p) => {
              if (p.id !== placeId) return p;
              const { fixedDay, ...rest } = p;
              return fixedDay ? rest : { ...rest, fixedDay: true, pinned: true };
            }),
          })),
        })),

      setReview: (folderId, review) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const { review: _old, ...rest } = folder;
            return review ? { ...rest, review } : rest;
          }),
        })),

      setConfirmed: (folderId, confirmed) =>
        set((state) => ({ folders: editFolder(state, folderId, (folder) => ({
          ...folder,
          // 장소가 없는 여행은 빈 일정을 함께 저장해야 확정이 남는다
          itinerary: folder.itinerary ?? (folder.trip ? blankItinerary(folder.trip) : null),
          confirmed,
        })) })),

      addUnlocated: (folderId, day, items) =>
        set((state) => ({ folders: editFolder(state, folderId, (folder) => addUnlocated(folder, day, items)) })),

      removeUnlocated: (folderId, day, name) =>
        set((state) => ({ folders: editFolder(state, folderId, (folder) => removeUnlocated(folder, day, name)) })),

      setTour: (folderId, day, tour) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => {
            const { [day]: _old, ...rest } = folder.tours ?? {};
            const next = { ...folder, tours: tour ? { ...rest, [day]: tour } : rest };
            // 장소가 없으면 다시 계산할 것이 없고, 계산하면 빈 일정까지 사라진다
            return next.places.length ? reroute(next) : next;
          }),
        })),

      setLodgingAlias: (folderId, alias) =>
        set((state) => ({ folders: editFolder(state, folderId, (folder) => withLodgingAlias(folder, alias)) })),

      setLodging: (folderId, lodging) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) =>
            reroute({
              ...folder,
              lodging,
              places: lodging ? without(folder.places, lodging.id) : folder.places,
              ...(lodging && folder.spares ? { spares: without(folder.spares, lodging.id) } : {}),
            }),
          ),
        })),

      setItinerary: (folderId, itinerary) =>
        set((state) => ({
          folders: editFolder(state, folderId, (folder) => ({ ...folder, itinerary })),
        })),

      setTravelTimes: (folderId, createdAt, mode, days, paths) =>
        set((state) => ({
          folders: updateFolder(state.folders, folderId, (folder) =>
            folder.itinerary?.createdAt === createdAt
              ? {
                  ...folder,
                  itinerary: {
                    ...folder.itinerary,
                    travel: { ...folder.itinerary.travel, [mode]: days },
                    routePaths: { ...folder.itinerary.routePaths, [mode]: paths },
                  },
                }
              : folder,
          ),
        })),

      travelMode: 'transit',
      setTravelMode: (travelMode) => set({ travelMode }),
    }),
    {
      name: PLACES_KEY,
      // 저장소가 없는 환경(테스트 등)에서는 여기서 오류를 내 저장을 건너뛴다
      storage: createJSONStorage(() => (localStorage && sessionStorage ? placeStorage : localStorage)),
      version: 3,
      migrate: (persisted, version) => {
        const state = persisted as PlaceStore;
        return {
          ...state,
          folders: version < 2 ? dropAirportWalking(state.folders ?? []) : (state.folders ?? []),
          // 버전 3부터 기본이 대중교통이다. 그전의 도보는 기본값으로 저장된 것이라 함께 바꾼다
          travelMode: (state.travelMode === 'driving' ? 'driving' : 'transit') as TravelModeType,
        };
      },
      partialize: (state) => ({
        folders: state.folders.filter((f) => !state.sharedIds.includes(f.id)),
        travelMode: state.travelMode,
      }),
    },
  ),
);

/** 브라우저·계정·공유 여행 어디서 들어오든 예전 Google 식당 정보를 지운다 */
function purgeGooglePlaces({ folders }: { folders: Folder[] }) {
  const next = dropGooglePlacesFrom(folders);
  if (next !== folders) usePlaceStore.setState({ folders: next });
}
usePlaceStore.subscribe(purgeGooglePlaces);
purgeGooglePlaces(usePlaceStore.getState());

/** 게스트 여행을 옮길 때 남긴 사본에도 남기지 않는다 */
function purgeBackup() {
  try {
    const next = cleanSavedState(localStorage.getItem(BACKUP_KEY) ?? '');
    if (next !== null) localStorage.setItem(BACKUP_KEY, next);
  } catch {
    // 저장소를 쓸 수 없는 환경
  }
}
purgeBackup();

/** 이 여행을 지금 고칠 수 있는지 */
export const useCanEdit = (folderId: string) => usePlaceStore((s) => !s.readOnlyIds.includes(folderId));
