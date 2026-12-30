import { describe, expect, it, vi } from 'vitest';
import { loadPage, preloadable } from './loadPage';

const Page = () => null;
const Failed = () => null;

describe('loadPage', () => {
  it('내려받은 화면을 그대로 돌려준다', async () => {
    const loaded = await loadPage(() => Promise.resolve(Page), Failed);

    expect(loaded.default).toBe(Page);
  });

  it('내려받지 못하면 안내 화면을 대신 돌려준다', async () => {
    const loaded = await loadPage(() => Promise.reject(new Error('Failed to fetch')), Failed);

    expect(loaded.default).toBe(Failed);
  });
});

describe('preloadable', () => {
  it('미리 받아 두면 기다리지 않고 꺼낼 수 있다', async () => {
    const source = preloadable(() => Promise.resolve(Page), Failed);
    expect(source.ready()).toBeUndefined();

    await source.load();

    expect(source.ready()).toBe(Page);
  });

  it('여러 번 불러도 한 번만 받는다', async () => {
    const load = vi.fn(() => Promise.resolve(Page));
    const source = preloadable(load, Failed);

    await Promise.all([source.load(), source.load()]);

    expect(load).toHaveBeenCalledTimes(1);
  });
});
