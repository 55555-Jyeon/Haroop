import type { Folder, UnlocatedType } from '../types';

/** 그날의 위치 미확인 목록에 더한다. 같은 이름은 한 번만 */
export function addUnlocated(folder: Folder, day: number, items: UnlocatedType[]): Folder {
  const list = [...(folder.unlocated?.[day] ?? [])];
  for (const { name, localName } of items) {
    if (!list.some((u) => u.name === name)) list.push({ name, ...(localName && localName !== name && { localName }) });
  }
  return { ...folder, unlocated: { ...folder.unlocated, [day]: list } };
}

export function removeUnlocated(folder: Folder, day: number, name: string): Folder {
  const list = (folder.unlocated?.[day] ?? []).filter((u) => u.name !== name);
  const { [day]: _old, ...rest } = folder.unlocated ?? {};
  return { ...folder, unlocated: list.length ? { ...rest, [day]: list } : rest };
}
