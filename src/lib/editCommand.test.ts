import { describe, expect, it, vi } from 'vitest';
import { findPlaceByName, parseEdits, runEdit, summarizeDays } from './editCommand';
import type { Folder, Place } from '../types';

const place = (id: string, name: string, extra: Partial<Place> = {}): Place => ({
  id,
  name,
  category: '관광지',
  lat: 35.68,
  lng: 139.76,
  ...extra,
});

const a = place('a', '센소지', { localName: '浅草寺' });
const b = place('b', '이치란 라멘', { slot: 'lunch' });
const folder = {
  id: 'f',
  name: '도쿄',
  country: '일본',
  places: [a, b],
  itinerary: {
    dayCount: 2,
    createdAt: 1,
    source: 'local',
    days: [
      { day: 1, placeIds: ['a'], legKm: [], totalKm: 0 },
      { day: 2, placeIds: ['b'], legKm: [], totalKm: 0 },
    ],
  },
} as unknown as Folder;

describe('parseEdits', () => {
  it('형식이 맞는 동작만 남긴다', () => {
    const edits = parseEdits({
      actions: [
        { type: 'add', name: '하라주쿠 크레페', localName: 'クレープ', category: '카페', day: 1 },
        { type: 'remove', name: '센소지' },
        { type: 'move', name: '센소지', day: 2 },
        { type: 'fly', name: 'x' },
        { type: 'add' },
        null,
      ],
    });
    expect(edits.map((e) => e.type)).toEqual(['add', 'remove', 'move']);
    expect(edits[0]).toMatchObject({ name: '하라주쿠 크레페', day: 1 });
  });

  it('actions가 없으면 빈 목록', () => {
    expect(parseEdits({})).toEqual([]);
  });
});

describe('findPlaceByName', () => {
  it('이름이나 현지 이름이 같거나 서로 포함하면 찾는다', () => {
    expect(findPlaceByName([a, b], '센소지')?.id).toBe('a');
    expect(findPlaceByName([a, b], '浅草寺')?.id).toBe('a');
    expect(findPlaceByName([a, b], '이치란')?.id).toBe('b');
    expect(findPlaceByName([a, b], '  이치란 라멘 ')?.id).toBe('b');
    expect(findPlaceByName([a, b], '도쿄타워')).toBeUndefined();
  });
});

describe('summarizeDays', () => {
  it('일차별 장소 이름을 요약한다', () => {
    expect(summarizeDays(folder)).toEqual([
      { day: 1, places: [{ name: '센소지', localName: '浅草寺' }] },
      { day: 2, places: [{ name: '이치란 라멘', slot: 'lunch' }] },
    ]);
  });
});

describe('runEdit', () => {
  const found = place('n1', '하라주쿠 크레페', { slot: undefined });
  const resolve = vi.fn(async () => ({ places: [found], spares: [], missed: [] }));

  it('추가는 지도에서 찾은 장소를 그 일차에 넣는 동작이 된다', async () => {
    const request = vi.fn(async () => ({
      status: 'ok' as const,
      edits: [{ type: 'add' as const, name: '하라주쿠 크레페', localName: 'クレープ', category: '카페', day: 1 }],
    }));
    const out = await runEdit(folder, '1일차에 하라주쿠 크레페 추가해줘', { request, resolve });
    expect(out).toMatchObject({ status: 'ok', ops: [{ kind: 'add', day: 1, place: { id: 'n1' } }] });
  });

  it('식사 시간대로 추가하면 끼니를 함께 넘긴다', async () => {
    const request = async () => ({
      status: 'ok' as const,
      edits: [{ type: 'add' as const, name: '스시', localName: '寿司', category: '음식점', day: 2, slot: 'dinner' as const }],
    });
    const sushi = async () => ({ places: [place('n2', '스시')], spares: [], missed: [] });
    const out = await runEdit(folder, '2일차 저녁은 스시', { request, resolve: sushi });
    expect(out).toMatchObject({ ops: [{ kind: 'add', day: 2, meal: 'dinner' }] });
  });

  it('이미 있는 곳을 추가하라고 하면 옮기는 동작이 된다', async () => {
    const request = async () => ({
      status: 'ok' as const,
      edits: [{ type: 'add' as const, name: '센소지', localName: '浅草寺', category: '관광지', day: 2 }],
    });
    const out = await runEdit(folder, '센소지를 2일차로', { request, resolve });
    expect(out).toMatchObject({ ops: [{ kind: 'move', placeId: 'a', day: 2 }] });
  });

  it('빼기·옮기기는 이름으로 장소를 찾고, 못 찾으면 안내만 남긴다', async () => {
    const request = async () => ({
      status: 'ok' as const,
      edits: [
        { type: 'remove' as const, name: '이치란' },
        { type: 'move' as const, name: '도쿄타워', day: 1 },
      ],
    });
    const out = await runEdit(folder, '이치란 빼고 도쿄타워는 1일차로', { request, resolve });
    expect(out).toMatchObject({ status: 'ok', ops: [{ kind: 'remove', placeId: 'b' }] });
    expect(out.status === 'ok' && out.notes.join()).toContain('도쿄타워');
  });

  it('없는 일차는 건너뛰고 안내한다', async () => {
    const request = async () => ({
      status: 'ok' as const,
      edits: [{ type: 'add' as const, name: '스시', localName: '寿司', category: '음식점', day: 5 }],
    });
    const out = await runEdit(folder, '5일차에 스시', { request, resolve });
    expect(out).toMatchObject({ status: 'ok', ops: [] });
  });

  it('지도에서 못 찾은 곳은 안내한다', async () => {
    const request = async () => ({
      status: 'ok' as const,
      edits: [{ type: 'add' as const, name: '없는곳', localName: '없는곳', category: '관광지', day: 1 }],
    });
    const none = async () => ({ places: [], spares: [], missed: [{ name: '없는곳', localName: '없는곳' }] });
    const out = await runEdit(folder, '1일차에 없는곳', { request, resolve: none });
    expect(out.status === 'ok' && out.ops).toEqual([]);
    expect(out.status === 'ok' && out.missed).toEqual([{ name: '없는곳', localName: '없는곳', day: 1 }]);
  });

  it('AI가 아무 동작도 못 뽑으면 알아듣지 못했다고 한다', async () => {
    const out = await runEdit(folder, '안녕', { request: async () => ({ status: 'ok' as const, edits: [] }), resolve });
    expect(out.status).toBe('unclear');
  });

  it('요청 실패 상태는 그대로 전달한다', async () => {
    const out = await runEdit(folder, 'x', { request: async () => ({ status: 'rate-limited' as const }), resolve });
    expect(out.status).toBe('rate-limited');
  });
});
