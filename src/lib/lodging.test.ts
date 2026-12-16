import { describe, expect, it } from 'vitest';
import { withLodgingAlias } from './lodging';
import { placeLinks } from './placeLinks';
import type { Folder, Place } from '../types';

const hotel: Place = { id: 'h', name: '도미 인 프리미엄 삿포로', category: '숙소', lat: 43, lng: 141 };
const airport: Place = { id: 'a', name: '신치토세 공항', category: '공항', lat: 42, lng: 141 };
const folder = {
  id: 'f',
  name: '삿포로',
  country: '일본',
  places: [],
  lodging: hotel,
  itinerary: {
    dayCount: 1,
    createdAt: 1,
    source: 'local',
    lodging: hotel,
    days: [{ day: 1, placeIds: [], legKm: [], totalKm: 0, start: airport, end: hotel }],
  },
} as unknown as Folder;

describe('withLodgingAlias', () => {
  it('숙소와 일정 속 숙소 이름을 별칭으로 바꾸고 원래 이름을 남긴다', () => {
    const next = withLodgingAlias(folder, ' 우리 숙소 ');
    expect(next.lodging).toMatchObject({ name: '우리 숙소', officialName: '도미 인 프리미엄 삿포로' });
    expect(next.itinerary?.lodging?.name).toBe('우리 숙소');
    expect(next.itinerary?.days[0].end?.name).toBe('우리 숙소');
    expect(next.itinerary?.days[0].start).toBe(airport);
  });

  it('다시 바꿔도 원래 이름은 처음 것을 지키고, 비우면 되돌린다', () => {
    const twice = withLodgingAlias(withLodgingAlias(folder, '숙소A'), '숙소B');
    expect(twice.lodging).toMatchObject({ name: '숙소B', officialName: '도미 인 프리미엄 삿포로' });
    const back = withLodgingAlias(twice, '  ');
    expect(back.lodging).toEqual(hotel);
    expect(back.itinerary?.days[0].end).toEqual(hotel);
  });

  it('숙소가 없으면 그대로', () => {
    const none = { ...folder, lodging: null };
    expect(withLodgingAlias(none, 'x')).toBe(none);
  });

  it('검색 링크는 별칭이 아니라 원래 이름으로 찾는다', () => {
    const links = placeLinks(withLodgingAlias(folder, '우리 숙소').lodging!, '삿포로');
    expect(decodeURIComponent(links.naver)).toContain('도미+인');
    expect(decodeURIComponent(links.google)).not.toContain('우리');
  });
});
