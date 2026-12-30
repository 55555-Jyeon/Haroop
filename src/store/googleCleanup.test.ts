import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShareCloudType } from '../lib/cloud';
import type { SharedDocType } from '../lib/share';
import { BACKUP_KEY, PLACES_KEY, SYNC_KEY } from '../lib/storage';
import type { Folder } from '../types';

const google = { id: 'g-1', name: '구글 식당', category: '음식점', lat: 1, lng: 2 };
const folder: Folder = { id: 's1', name: '도쿄', country: '일본', places: [google], itinerary: null };
const saved = JSON.stringify({ state: { folders: [folder], travelMode: 'transit' }, version: 3 });

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

// 모듈을 새로 불러오는 시험이라 전체 실행 때는 5초를 넘긴다
describe('예전에 저장한 Google 식당 정리', { timeout: 30_000 }, () => {
  it('앱을 열 때 브라우저 저장본과 백업 사본에서 지우고, 나중에 받아 온 여행에서도 지운다', async () => {
    vi.stubGlobal('localStorage', memory());
    vi.stubGlobal('sessionStorage', memory());
    localStorage.setItem(SYNC_KEY, '{}');
    localStorage.setItem(PLACES_KEY, saved);
    localStorage.setItem(BACKUP_KEY, saved);
    const { usePlaceStore } = await import('./usePlaceStore');

    expect(usePlaceStore.getState().folders[0].places).toEqual([]);
    expect(localStorage.getItem(PLACES_KEY)).not.toContain('g-1');
    expect(localStorage.getItem(BACKUP_KEY)).not.toContain('g-1');

    usePlaceStore.setState({ folders: [folder] });
    expect(usePlaceStore.getState().folders[0].places).toEqual([]);
  });

  it('함께 짜는 여행은 수정을 시작하면 지운 내용을 저장한다', async () => {
    vi.useFakeTimers();
    const { useShareStore } = await import('./useShareStore');
    let listener: (docs: SharedDocType[]) => void = () => {};
    const write = vi.fn(async () => {});
    const data = JSON.stringify(folder);
    const cloud = {
      watchReviews: () => () => {},
      writeReview: vi.fn(async () => {}),
      deleteReview: vi.fn(async () => {}),
      watch: (_uid: string, next: typeof listener) => {
        listener = next;
        return () => {};
      },
      acquire: vi.fn(async () => data),
      write,
      release: vi.fn(async () => {}),
      setProfile: vi.fn(async () => {}),
    } as unknown as ShareCloudType;
    useShareStore.getState().connect(cloud, { uid: 'me', email: 'me@example.com' });
    listener([{ id: 's1', data, ownerUid: 'me', members: ['me'], names: {}, lock: null }]);

    await useShareStore.getState().begin('s1');
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).toHaveBeenCalledWith('s1', expect.anything(), expect.not.stringContaining('g-1'));
    useShareStore.getState().disconnect();
  });
});
