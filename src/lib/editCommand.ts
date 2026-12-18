import { findAirport } from './airports';
import { resolveSuggestions, type MissedPlace, type Suggestion } from './draft';
import { centroidOf, type LatLng } from './geo';
import { isMeal, parseSlot, type MealType, type SlotType } from './slots';
import type { Folder, Place } from '../types';

/** AI가 문장에서 뽑아 낸 일정 수정 동작 */
export interface EditAction {
  type: 'add' | 'remove' | 'move';
  name: string;
  localName?: string;
  brand?: string;
  brandLocal?: string;
  category?: string;
  /** 넣거나 옮길 일차 */
  day?: number;
  slot?: SlotType;
  reason?: string;
}

/** 화면이 그대로 실행하는 일정 수정 동작 */
export type EditOpType =
  | { kind: 'add'; place: Place; day: number; meal?: MealType }
  | { kind: 'remove'; placeId: string }
  | { kind: 'move'; placeId: string; day: number };

export type EditRequestResultType =
  | { status: 'ok'; edits: EditAction[] }
  | { status: 'not-configured' }
  | { status: 'rate-limited' }
  | { status: 'busy' }
  | { status: 'error' };

export type EditOutcomeType =
  | { status: 'ok'; ops: EditOpType[]; notes: string[]; missed: (MissedPlace & { day: number })[] }
  | { status: 'unclear' }
  | Exclude<EditRequestResultType, { status: 'ok' }>;

export interface DaySummaryType {
  day: number;
  places: { name: string; localName?: string; slot?: SlotType }[];
}

const MAX_ACTIONS = 8;
const TYPES = ['add', 'remove', 'move'] as const;
const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** AI 응답 검증. 이름이 없거나 알 수 없는 동작은 버린다 */
export function parseEdits(raw: unknown): EditAction[] {
  const actions = (raw as { actions?: unknown })?.actions;
  if (!Array.isArray(actions)) return [];
  const edits: EditAction[] = [];
  for (const item of actions.slice(0, MAX_ACTIONS) as Record<string, unknown>[]) {
    const type = TYPES.find((t) => t === item?.type);
    const name = clean(item?.name, 60);
    if (!type || !name) continue;
    const day = Number(item.day);
    const slot = parseSlot(item.slot);
    edits.push({
      type,
      name,
      ...(clean(item.localName, 80) && { localName: clean(item.localName, 80) }),
      ...(clean(item.brand, 40) && { brand: clean(item.brand, 40) }),
      ...(clean(item.brandLocal, 40) && { brandLocal: clean(item.brandLocal, 40) }),
      ...(clean(item.category, 20) && { category: clean(item.category, 20) }),
      ...(Number.isInteger(day) && day > 0 && { day }),
      ...(slot && { slot }),
      ...(clean(item.reason, 80) && { reason: clean(item.reason, 80) }),
    });
  }
  return edits;
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, '');

/** 이름·현지 이름이 같은 장소를 우선, 없으면 서로 포함하는 장소 */
export function findPlaceByName(places: Place[], query: string): Place | undefined {
  const q = normalize(query);
  if (!q) return undefined;
  const names = (p: Place) => [p.name, p.localName].filter((n): n is string => Boolean(n)).map(normalize);
  return (
    places.find((p) => names(p).includes(q)) ??
    places.find((p) => names(p).some((n) => n.includes(q) || q.includes(n)))
  );
}

/** AI에게 보여 줄 지금 일정: 일차별 장소 이름 */
export function summarizeDays(folder: Folder): DaySummaryType[] {
  const byId = new Map(folder.places.map((p) => [p.id, p]));
  return (folder.itinerary?.days ?? []).map((d) => ({
    day: d.day,
    places: d.placeIds
      .map((id) => byId.get(id))
      .filter((p): p is Place => Boolean(p))
      .map((p) => ({ name: p.name, ...(p.localName && { localName: p.localName }), ...(p.slot && { slot: p.slot }) })),
  }));
}

export async function requestEdit(
  body: { city: string; country: string; instruction: string; days: DaySummaryType[] },
  signal?: AbortSignal,
): Promise<EditRequestResultType> {
  try {
    const res = await fetch('/api/edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (res.status === 501) return { status: 'not-configured' };
    if (res.status === 429) return { status: 'rate-limited' };
    if (res.status === 503) return { status: 'busy' };
    if (!res.ok) return { status: 'error' };
    return { status: 'ok', edits: parseEdits(await res.json()) };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { status: 'error' };
  }
}

interface RunDeps {
  signal?: AbortSignal;
  request?: typeof requestEdit;
  resolve?: typeof resolveSuggestions;
}

/** 문장 하나를 AI로 해석해 일정에 적용할 동작 목록으로 바꾼다. 적용은 호출하는 쪽이 한다 */
export async function runEdit(
  folder: Folder,
  instruction: string,
  { signal, request = requestEdit, resolve = resolveSuggestions }: RunDeps = {},
): Promise<EditOutcomeType> {
  const airport = folder.trip && findAirport(folder.trip.destinationCode);
  const city = airport?.city ?? folder.country ?? '';
  const result = await request(
    { city, country: airport?.country ?? folder.country ?? '', instruction, days: summarizeDays(folder) },
    signal,
  );
  if (result.status !== 'ok') return result;
  if (result.edits.length === 0) return { status: 'unclear' };

  const dayCount = folder.itinerary?.dayCount ?? (folder.trip ? 0 : 1);
  const ops: EditOpType[] = [];
  const notes: string[] = [];
  const toAdd: EditAction[] = [];

  for (const edit of result.edits) {
    const label = edit.name;
    const existing = findPlaceByName(folder.places, edit.name);
    if (edit.type !== 'remove' && (!edit.day || edit.day > dayCount)) {
      notes.push(`${label}: 넣을 일차(${edit.day ?? '미정'})가 여행 일정에 없어요.`);
    } else if (edit.type === 'remove') {
      if (existing) ops.push({ kind: 'remove', placeId: existing.id });
      else notes.push(`${label}: 일정에서 찾지 못했어요.`);
    } else if (existing) {
      // 이미 있는 곳을 넣으라고 하면 그 일차로 옮긴다
      ops.push({ kind: 'move', placeId: existing.id, day: edit.day! });
    } else if (edit.type === 'move') {
      notes.push(`${label}: 일정에서 찾지 못했어요.`);
    } else {
      toAdd.push(edit);
    }
  }

  const missed: (MissedPlace & { day: number })[] = [];
  if (toAdd.length > 0) {
    const center: LatLng | undefined = airport ?? (folder.places.length ? centroidOf(folder.places) : undefined);
    if (!center) {
      notes.push('지도에서 찾을 기준 위치가 없어 장소를 추가하지 못했어요.');
    } else {
      // 지도에 등록된 이름이 AI가 준 이름과 다를 수 있어, 어느 동작의 결과인지 알 수 있게 하나씩 찾는다
      for (const e of toAdd) {
        const suggestion: Suggestion = {
          name: e.name,
          localName: e.localName ?? e.name,
          ...(e.brand && { brand: e.brand }),
          ...(e.brandLocal && { brandLocal: e.brandLocal }),
          category: e.category ?? '기타',
          reason: e.reason ?? '',
          ...(e.slot && { slot: e.slot }),
          spare: false,
        };
        const found = await resolve([suggestion], { city, center, signal });
        for (const place of found.places) {
          ops.push({ kind: 'add', place, day: e.day!, ...(isMeal(e.slot) && { meal: e.slot }) });
        }
        missed.push(...found.missed.map((m) => ({ ...m, day: e.day! })));
      }
    }
  }
  return { status: 'ok', ops, notes, missed };
}
