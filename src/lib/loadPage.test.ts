import { describe, expect, it } from 'vitest';
import { loadPage } from './loadPage';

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
