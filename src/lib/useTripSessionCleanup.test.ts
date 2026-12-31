import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDraftStore } from '../store/useDraftStore';
import { useShareStore } from '../store/useShareStore';
import { useTripSessionCleanup } from './useTripSessionCleanup';

// 화면 없이 확인하려고 effect를 바로 실행하고 정리 함수를 모아 둔다
const cleanups: (() => void)[] = [];
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useEffect: (effect: () => void | (() => void)) => {
    const cleanup = effect();
    if (cleanup) cleanups.push(cleanup);
  },
}));
vi.mock('../store/useDraftStore', () => {
  const state = { cancelExcept: vi.fn() };
  return { useDraftStore: (pick: (s: typeof state) => unknown) => pick(state) };
});
vi.mock('../store/useShareStore', () => {
  const state = { releaseExcept: vi.fn(), release: vi.fn(), touch: vi.fn() };
  return { useShareStore: { getState: () => state } };
});

describe('useTripSessionCleanup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    cleanups.length = 0;
  });

  it('지금 보는 여행만 남기고 초안과 편집을 끝낸다', () => {
    vi.stubGlobal('window', new EventTarget());
    const cancelExcept = useDraftStore((s) => s.cancelExcept);

    useTripSessionCleanup('a');

    expect(cancelExcept).toHaveBeenCalledWith('a');
    expect(useShareStore.getState().releaseExcept).toHaveBeenCalledWith('a');
  });

  it('조작이 있으면 편집 시간을 늘리고, 창을 닫으면 편집권을 놓는다. 정리하면 더 듣지 않는다', () => {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    const { touch, release } = useShareStore.getState();

    useTripSessionCleanup(null);
    ['pointerdown', 'keydown', 'wheel', 'touchmove', 'pagehide'].forEach((type) => target.dispatchEvent(new Event(type)));

    expect(touch).toHaveBeenCalledTimes(4);
    expect(release).toHaveBeenCalledTimes(1);

    cleanups.forEach((cleanup) => cleanup());
    target.dispatchEvent(new Event('keydown'));
    target.dispatchEvent(new Event('pagehide'));

    expect(touch).toHaveBeenCalledTimes(4);
    expect(release).toHaveBeenCalledTimes(1);
  });
});
