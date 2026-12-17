import type { Folder } from '../types';

/** 여행 id → 저장 형태(JSON) */
export type SnapshotType = Record<string, string>;

/** 계정에 저장하는 형태. 이동 시간·도로 경로는 다시 받을 수 있고 크기가 커서 뺀다 */
export function serialize(folder: Folder): string {
  if (!folder.itinerary) return JSON.stringify(folder);
  const { travel: _travel, routePaths: _paths, ...itinerary } = folder.itinerary;
  return JSON.stringify({ ...folder, itinerary });
}

function parse(json: string): Folder | null {
  try {
    return JSON.parse(json) as Folder;
  } catch {
    return null;
  }
}

export interface Reconciled {
  folders: Folder[];
  /** 계정과 브라우저가 같다고 확인한 값. 다음 비교의 기준 */
  base: SnapshotType;
  writes: SnapshotType;
  deletes: string[];
}

/** 서로 맞물려 있어 따로 섞으면 어긋나는 값. 한 덩어리로 고른다 */
const PLAN_KEYS = ['places', 'itinerary', 'lodging', 'spares', 'excluded'];

type RecordType = Record<string, unknown>;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** 항목마다, 브라우저에서 바꾼 것만 남기고 나머지는 계정의 값을 따른다 */
function mergeKeys(mine: RecordType, theirs: RecordType, before: RecordType, groups: string[][] = []): RecordType {
  const merged: RecordType = { ...mine };
  const keys = new Set([...Object.keys(mine), ...Object.keys(theirs)]);
  for (const key of keys) {
    const group = groups.find((g) => g.includes(key)) ?? [key];
    if (group.every((k) => same(mine[k], before[k]))) merged[key] = theirs[key];
  }
  return merged;
}

/** 양쪽이 다 바뀐 여행을 합친다. 비교할 기준이 없으면 브라우저 쪽 */
function mergeFolder(local: Folder, theirs: string | undefined, base: string | undefined): Folder {
  const remote = theirs === undefined ? null : parse(theirs);
  const before = base === undefined ? null : parse(base);
  if (!remote || !before) return local;
  const merged = mergeKeys({ ...local }, { ...remote }, { ...before }, [PLAN_KEYS]) as unknown as Folder;
  // 여행 구간·날짜·항공편은 칸마다 따로 합친다. 한 기기의 저장이 다른 기기에서 채운 시각을 지우지 않게
  if (local.trip && remote.trip && before.trip) {
    merged.trip = mergeKeys({ ...local.trip }, { ...remote.trip }, { ...before.trip }) as unknown as Folder['trip'];
  }
  return merged;
}

/**
 * 브라우저(local), 계정(remote), 마지막으로 같았던 값(base)을 비교해 합친다.
 * 한쪽만 바뀌었으면 그쪽을 따르고, 둘 다 바뀌었으면 항목별로 합친다(같은 항목은 브라우저 쪽).
 */
export function reconcile(local: Folder[], remote: SnapshotType, base: SnapshotType): Reconciled {
  const result: Reconciled = { folders: [], base: {}, writes: {}, deletes: [] };
  const localIds = new Set(local.map((f) => f.id));

  const takeRemote = (id: string) => {
    const folder = parse(remote[id]);
    if (!folder) return;
    result.folders.push(folder);
    result.base[id] = remote[id];
  };

  for (const folder of local) {
    const { id } = folder;
    const mine = serialize(folder);
    const theirs = remote[id];
    if (theirs === mine) {
      result.folders.push(folder);
      result.base[id] = mine;
    } else if (theirs !== undefined && mine === base[id]) {
      takeRemote(id);
    } else if (theirs === undefined && mine === base[id]) {
      continue; // 다른 기기에서 지웠다
    } else {
      // 계정에 저장하지 않는 이동 시간·경로는 빼고 비교한다
      const merged = mergeFolder(parse(mine) ?? folder, theirs, base[id]);
      result.folders.push(merged);
      result.writes[id] = serialize(merged);
      if (theirs !== undefined) result.base[id] = theirs;
    }
  }

  for (const id of Object.keys(remote)) {
    if (localIds.has(id)) continue;
    if (remote[id] === base[id]) {
      result.deletes.push(id);
      result.base[id] = remote[id];
    } else takeRemote(id);
  }

  return result;
}
