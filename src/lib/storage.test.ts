import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKUP_KEY, PLACES_KEY, placeStorage, SYNC_KEY } from './storage';

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

beforeEach(() => {
  vi.stubGlobal('localStorage', memory());
  vi.stubGlobal('sessionStorage', memory());
});
afterEach(() => vi.unstubAllGlobals());

describe('placeStorage', () => {
  it('로그인하지 않으면 탭에만 둔다', () => {
    placeStorage.setItem(PLACES_KEY, 'trip');
    expect(sessionStorage.getItem(PLACES_KEY)).toBe('trip');
    expect(localStorage.getItem(PLACES_KEY)).toBeNull();
  });

  it('로그인한 상태면 브라우저에 저장한다', () => {
    localStorage.setItem(SYNC_KEY, '{}');
    placeStorage.setItem(PLACES_KEY, 'trip');
    expect(localStorage.getItem(PLACES_KEY)).toBe('trip');
    expect(placeStorage.getItem(PLACES_KEY)).toBe('trip');
  });

  it('예전에 저장한 게스트 여행은 탭으로 가져오고 사본을 남긴다', () => {
    localStorage.setItem(PLACES_KEY, 'old');
    expect(placeStorage.getItem(PLACES_KEY)).toBe('old');
    expect(localStorage.getItem(PLACES_KEY)).toBeNull();
    expect(localStorage.getItem(BACKUP_KEY)).toBe('old');
  });
});
