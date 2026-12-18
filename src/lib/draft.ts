import type { PaceType, Place, TripInfo, TripPrefs } from '../types';
import { haversineKm, type LatLng } from './geo';
import { searchPlaces } from './placeSearch';
import { mealsFor } from './meals';
import { DEFAULT_PREFS } from './prefs';
import { isMeal, MEALS, parseSlot, type MealType, type SlotType } from './slots';
import { dayHours } from './trip';

export const SPARE_COUNT = 16;
const MAX_SUGGESTIONS = 50;
/** 하루 장소 수를 다 채우는 활동 시간 */
const FULL_DAY_HOURS = 12;
/** 도착 공항에서 이보다 먼 검색 결과는 같은 이름의 다른 곳으로 본다 */
const MAX_DISTANCE_KM = 100;

export interface Suggestion {
  name: string;
  localName: string;
  /** 지점명을 뺀 상호의 한국어·현지 표기. 지점명까지로는 지도에서 못 찾을 때 쓴다 */
  brand?: string;
  brandLocal?: string;
  category: string;
  reason: string;
  slot?: SlotType;
  spare: boolean;
}

export interface DraftRequest {
  city: string;
  country: string;
  days: number;
  concept: string;
  /** 고를 곳 전체 수 = sights + meals의 합 */
  count: number;
  sights: number;
  meals: Record<MealType, number>;
  pace: PaceType;
  interests: string[];
  companion?: string;
  food?: 'hotspot' | 'easy';
  walk?: 'much' | 'little';
  /** 못 먹는 음식·알레르기 */
  avoid?: string[];
  spareCount: number;
  pinned: string[];
  excluded: string[];
}

export type DraftResultType =
  | { status: 'ok'; suggestions: Suggestion[] }
  | { status: 'not-configured' }
  | { status: 'rate-limited' }
  | { status: 'busy' }
  | { status: 'error' };

/**
 * 초안에서 새로 고를 장소 수와 끼니별 식당 수. 장소는 활동 시간에 비례해 하루 perDay곳까지,
 * 이미 담은 곳(kept)만큼은 뺀다. 상한을 넘으면 같은 비율로 줄인다.
 */
export function draftCounts(
  trip: TripInfo,
  prefs: TripPrefs = DEFAULT_PREFS,
  kept: Place[] = [],
): { count: number; sights: number; meals: Record<MealType, number> } {
  const hours = dayHours(trip);
  const perDay = (h: number) => Math.min(prefs.perDay, Math.round((prefs.perDay * h) / FULL_DAY_HOURS));
  const taken = (test: (p: Place) => boolean) => kept.filter(test).length;
  let sights = Math.max(0, hours.reduce((sum, h) => sum + perDay(h), 0) - taken((p) => !isMeal(p.slot)));
  const dayMeals = hours.flatMap((_, i) => mealsFor(trip, i, prefs));
  const need = (meal: MealType) =>
    Math.max(0, dayMeals.filter((m) => m === meal).length - taken((p) => p.slot === meal));
  const meals = { breakfast: need('breakfast'), lunch: need('lunch'), dinner: need('dinner') };

  const limit = MAX_SUGGESTIONS - SPARE_COUNT;
  const total = sights + meals.breakfast + meals.lunch + meals.dinner;
  if (total > limit) {
    for (const meal of MEALS) meals[meal] = Math.floor((meals[meal] * limit) / total);
    sights = limit - meals.breakfast - meals.lunch - meals.dinner;
  }
  if (total === 0) sights = 1;
  return { count: sights + meals.breakfast + meals.lunch + meals.dinner, sights, meals };
}

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** AI 응답 검증. 이름이 없거나 겹치는 항목은 버린다 */
export function parseSuggestions(raw: unknown): Suggestion[] {
  const places = (raw as { places?: unknown })?.places;
  if (!Array.isArray(places)) return [];
  const seen = new Set<string>();
  const list: Suggestion[] = [];
  for (const item of places.slice(0, MAX_SUGGESTIONS) as Record<string, unknown>[]) {
    const name = clean(item?.name, 60);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    list.push({
      name,
      localName: clean(item.localName, 80) || name,
      category: clean(item.category, 20) || '기타',
      reason: clean(item.reason, 80),
      ...(parseSlot(item.slot) ? { slot: parseSlot(item.slot) } : {}),
      spare: item.spare === true,
    });
  }
  return list;
}

export async function requestDraft(body: DraftRequest, signal?: AbortSignal): Promise<DraftResultType> {
  try {
    const res = await fetch('/api/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (res.status === 501) return { status: 'not-configured' };
    if (res.status === 429) return { status: 'rate-limited' };
    if (res.status === 503) return { status: 'busy' };
    if (!res.ok) return { status: 'error' };
    const suggestions = parseSuggestions(await res.json());
    return suggestions.length ? { status: 'ok', suggestions } : { status: 'error' };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { status: 'error' };
  }
}

/** 지도에서 확인하지 못해 뺀 곳 */
export interface MissedPlace {
  name: string;
  localName: string;
}

interface ResolveOptions {
  city: string;
  /** 도착 공항 위치 */
  center: LatLng;
  /** 이미 있거나 뺀 장소 id */
  skipIds?: Set<string>;
  /** 기준 위치에서 이 거리(km)까지만 같은 곳으로 본다. 투어는 도시 밖 멀리 간다 */
  maxKm?: number;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
  search?: (query: string, signal?: AbortSignal, near?: LatLng) => Promise<Place[]>;
}

/** 제안받은 이름을 지도에서 확인한다. 못 찾은 곳은 빼고 이름을 모은다 */
export async function resolveSuggestions(
  suggestions: Suggestion[],
  { city, center, skipIds, maxKm = MAX_DISTANCE_KM, signal, onProgress, search = searchPlaces }: ResolveOptions,
): Promise<{ places: Place[]; spares: Place[]; missed: MissedPlace[] }> {
  const places: Place[] = [];
  const spares: Place[] = [];
  const used = new Set(skipIds);
  const missed: MissedPlace[] = [];

  const findNear = async (query: string) => {
    try {
      return (await search(query, signal)).find((p) => haversineKm(center, p) <= maxKm);
    } catch {
      return undefined;
    }
  };

  // 상호만으로 찾을 때는 공항이 아니라 시내를 기준으로 삼는다. 처음 필요할 때 한 번 찾는다
  let downtown: LatLng | undefined;
  /** 시내 둘레에서 상호로 찾아 가장 가까운 지점 */
  const findBranch = async (brand: string) => {
    downtown ??= (await findNear(city)) ?? center;
    const from = downtown;
    try {
      const branches = await search(brand, signal, from);
      return branches.sort((a, b) => haversineKm(from, a) - haversineKm(from, b))[0];
    } catch {
      return undefined;
    }
  };

  for (const [i, s] of suggestions.entries()) {
    if (signal?.aborted) break;
    let match = await findNear(s.localName);
    if (!match && !signal?.aborted) match = await findNear(`${s.name} ${city}`);
    // 어느 지점이 잡힐지 모르므로, 상호로 찾은 곳에는 AI가 붙인 지점명을 쓰지 않는다
    let { name, localName } = s;
    if (!match && s.brandLocal && !signal?.aborted) {
      match = await findBranch(s.brandLocal);
      if (match) [name, localName] = [s.brand ?? match.name, s.brandLocal];
    }
    if (!match) missed.push({ name: s.name, localName: s.brandLocal ?? s.localName });
    else if (!used.has(match.id)) {
      used.add(match.id);
      (s.spare ? spares : places).push({
        id: match.id,
        name,
        ...(localName !== name ? { localName } : {}),
        category: s.category,
        lat: match.lat,
        lng: match.lng,
        ...(match.address ? { address: match.address } : {}),
        ...(s.reason ? { note: s.reason } : {}),
        ...(s.slot ? { slot: s.slot } : {}),
      });
    }
    onProgress?.(i + 1, suggestions.length);
  }
  return { places, spares, missed };
}
