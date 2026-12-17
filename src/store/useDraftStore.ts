import { lockedIds } from '../lib/confirm';
import { create } from 'zustand';
import { airportPlace, findAirport } from '../lib/airports';
import { draftCounts, requestDraft, resolveSuggestions, SPARE_COUNT, type MissedPlace } from '../lib/draft';
import { DEFAULT_PREFS } from '../lib/prefs';
import { tripDayCount } from '../lib/trip';
import { fillMeals } from '../lib/variety';
import { usePlaceStore } from './usePlaceStore';

export interface DraftJob {
  status: 'loading' | 'done' | 'error';
  message: string;
  /** 지도에서 확인하지 못해 뺀 곳 */
  missed?: MissedPlace[];
}

interface DraftStore {
  /** 여행별 초안 만들기 상태 (저장하지 않음) */
  jobs: Record<string, DraftJob>;
  start: (folderId: string) => Promise<void>;
  /** 지금 보는 여행이 아닌 곳의 작업은 중단한다 */
  cancelExcept: (folderId: string | null) => void;
}

const ERRORS = {
  'not-configured': 'AI가 아직 연결되지 않아 초안을 만들지 못했어요. 장소를 직접 담아 주세요.',
  'rate-limited': 'AI 무료 사용량을 잠시 다 썼어요. 잠시 후 다시 시도해 주세요.',
  busy: 'AI가 지금 많이 붐벼요. 1~2분 뒤에 다시 눌러 주세요.',
  error: 'AI 응답을 받지 못했어요. 다시 시도해 주세요.',
};

const controllers = new Map<string, AbortController>();

export const useDraftStore = create<DraftStore>()((set, get) => ({
  jobs: {},

  start: async (folderId) => {
    const folder = usePlaceStore.getState().folders.find((f) => f.id === folderId);
    const trip = folder?.trip;
    const airport = trip && findAirport(trip.destinationCode);
    if (!folder || !trip || !airport || get().jobs[folderId]?.status === 'loading') return;

    const controller = new AbortController();
    const { signal } = controller;
    controllers.set(folderId, controller);
    const report = (status: DraftJob['status'], message: string, missed?: MissedPlace[]) => {
      if (signal.aborted) return;
      const job = { status, message, ...(missed?.length ? { missed } : {}) };
      set((state) => ({ jobs: { ...state.jobs, [folderId]: job } }));
    };

    report('loading', 'AI가 갈 만한 곳을 고르는 중이에요…');
    try {
      const locked = lockedIds(folder);
      const kept = folder.places.filter((p) => p.pinned !== false || locked.has(p.id));
      const excluded = folder.excluded ?? [];
      const prefs = folder.prefs ?? DEFAULT_PREFS;
      const counts = draftCounts(trip, prefs, kept);
      const result = await requestDraft(
        {
          city: airport.city,
          country: airport.country,
          days: tripDayCount(trip.startDate, trip.endDate),
          concept: folder.concept ?? '',
          ...counts,
          pace: prefs.pace,
          interests: prefs.interests,
          ...(prefs.companion ? { companion: prefs.companion } : {}),
          ...(prefs.food ? { food: prefs.food } : {}),
          ...(prefs.walk ? { walk: prefs.walk } : {}),
          ...(prefs.avoid?.length ? { avoid: prefs.avoid } : {}),
          spareCount: SPARE_COUNT,
          pinned: kept.map((p) => p.name),
          excluded: excluded.map((p) => p.name),
        },
        signal,
      );
      if (signal.aborted) return;
      if (result.status !== 'ok') return report('error', ERRORS[result.status]);

      const found = await resolveSuggestions(result.suggestions, {
        city: airport.city,
        center: airportPlace(airport),
        skipIds: new Set([...kept, ...excluded].map((p) => p.id)),
        signal,
        onProgress: (done, total) => report('loading', `지도에서 위치를 확인하는 중이에요 (${done}/${total})`),
      });
      if (signal.aborted) return;
      if (found.places.length === 0) {
        return report('error', '지도에서 확인된 곳이 없어요. 컨셉을 바꿔 다시 시도해 주세요.', found.missed);
      }

      // 지도에서 못 찾은 식당이 있으면 확인된 후보로 끼니를 채운다
      usePlaceStore.getState().applyDraft(folderId, fillMeals(found.places, found.spares, counts.meals));
      const { length } = found.missed;
      report('done', length ? `지도에서 확인되지 않은 ${length}곳은 뺐어요.` : '초안을 만들었어요.', found.missed);
    } catch {
      report('error', ERRORS.error);
    }
  },

  cancelExcept: (folderId) => {
    const stale = Object.entries(get().jobs).filter(([id, job]) => id !== folderId && job.status === 'loading');
    if (stale.length === 0) return;
    stale.forEach(([id]) => controllers.get(id)?.abort());
    set((state) => {
      const jobs = { ...state.jobs };
      stale.forEach(([id]) => delete jobs[id]);
      return { jobs };
    });
  },
}));
