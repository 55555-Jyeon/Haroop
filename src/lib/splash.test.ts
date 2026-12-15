import { afterEach, describe, expect, it, vi } from 'vitest';
import { markSplashSeen, shouldShowSplash } from './splash';

/** 탭 저장소와 '움직임 줄이기' 설정을 흉내 낸다 */
function stubBrowser({ reduced = false } = {}) {
  const items = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
}

afterEach(() => vi.unstubAllGlobals());

describe('splash', () => {
  it('처음 들어오면 보여 주고, 본 뒤에는 다시 보여 주지 않는다', () => {
    stubBrowser();
    expect(shouldShowSplash()).toBe(true);
    markSplashSeen();
    expect(shouldShowSplash()).toBe(false);
  });

  it('움직임 줄이기를 켠 기기에서는 건너뛴다', () => {
    stubBrowser({ reduced: true });
    expect(shouldShowSplash()).toBe(false);
  });

  it('저장소를 못 쓰면 매번 뜨지 않도록 건너뛴다', () => {
    stubBrowser();
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(shouldShowSplash()).toBe(false);
    expect(() => markSplashSeen()).not.toThrow();
  });
});
