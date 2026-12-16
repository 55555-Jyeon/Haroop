import type { Folder, Place } from '../types';

/**
 * 숙소에 별칭을 붙인다. 화면은 name을 보여 주므로 별칭을 name에 두고 원래 이름은 officialName에 남긴다.
 * 일정 안에 복사돼 있는 숙소도 같이 바꾼다. 별칭을 비우거나 원래 이름과 같게 하면 되돌린다
 */
export function withLodgingAlias(folder: Folder, alias: string): Folder {
  const { lodging, itinerary } = folder;
  if (!lodging) return folder;
  const { officialName, ...rest } = lodging;
  const original = officialName ?? lodging.name;
  const name = alias.trim();
  const renamed: Place = name && name !== original ? { ...rest, name, officialName: original } : { ...rest, name: original };
  const swap = (p: Place | undefined) => (p?.id === lodging.id ? renamed : p);

  return {
    ...folder,
    lodging: renamed,
    ...(itinerary && {
      itinerary: {
        ...itinerary,
        ...(itinerary.lodging && { lodging: swap(itinerary.lodging) }),
        days: itinerary.days.map((d) => ({
          ...d,
          ...(d.start && { start: swap(d.start) }),
          ...(d.end && { end: swap(d.end) }),
        })),
      },
    }),
  };
}
