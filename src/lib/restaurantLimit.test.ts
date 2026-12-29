// 호출 제한. 상태가 함수 인스턴스에 남으므로 테스트마다 모듈을 새로 불러온다
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const fetchMock = vi.fn();
let handler: typeof import('../../api/restaurants').default;

async function call(ip: string, body: unknown = { lat: 35.68, lng: 139.76 }) {
  let status = 0;
  const res = {
    status(code: number) {
      status = code;
      return this;
    },
    json: (value: unknown) => value,
  };
  await handler({ method: 'POST', headers: { 'x-forwarded-for': ip }, body }, res);
  return status;
}

const callMany = async (ip: string, count: number) => {
  const statuses: number[] = [];
  for (let i = 0; i < count; i += 1) statuses.push(await call(ip));
  return statuses;
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.stubEnv('GOOGLE_PLACES_API_KEY', 'test-key');
  fetchMock.mockReset().mockImplementation(async () => new Response('{"places":[]}'));
  vi.stubGlobal('fetch', fetchMock);
  handler = (await import('../../api/restaurants')).default;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('식당 추천 호출 제한', () => {
  it('한 IP는 1분에 10번까지만 부르고, 막힌 요청은 구글에 보내지 않는다', async () => {
    expect(await callMany('1.1.1.1', 10)).toEqual(Array(10).fill(200));
    expect(await call('1.1.1.1')).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(await call('2.2.2.2')).toBe(200);
  });

  it('1분이 지나면 다시 부를 수 있다', async () => {
    await callMany('1.1.1.1', 10);
    vi.advanceTimersByTime(MINUTE);
    expect(await call('1.1.1.1')).toBe(200);
  });

  it('한 IP는 하루에 50번까지만 부른다', async () => {
    for (let i = 0; i < 5; i += 1) {
      await callMany('1.1.1.1', 10);
      vi.advanceTimersByTime(MINUTE);
    }
    expect(await call('1.1.1.1')).toBe(429);
    vi.advanceTimersByTime(DAY);
    expect(await call('1.1.1.1')).toBe(200);
  });

  it('IP를 바꿔 가며 불러도 전체는 하루 300번을 넘지 않는다', async () => {
    for (let i = 0; i < 30; i += 1) await callMany(`10.0.0.${i}`, 10);
    expect(await call('9.9.9.9')).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(300);
  });

  it('좌표가 틀린 요청은 횟수에 넣지 않는다', async () => {
    for (let i = 0; i < 20; i += 1) expect(await call('1.1.1.1', {})).toBe(400);
    expect(await call('1.1.1.1')).toBe(200);
  });
});
