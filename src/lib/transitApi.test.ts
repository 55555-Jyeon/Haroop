import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchEachLeg, requestTransit, sampleDeparture, type TransitResultType } from './transitApi';

describe('sampleDeparture', () => {
  const now = new Date('2026-12-10T00:00:00Z'); // 목요일

  it('여행 날짜와 같은 요일의 내일 이후 가장 가까운 날, 현지 10시를 UTC로 준다', () => {
    // 2027-03-06(토) 1일차 → 2026-12-12(토), 도쿄 10시 = 01:00Z
    expect(sampleDeparture('2027-03-06', 1, 139.7, now)).toBe('2026-12-12T01:00:00.000Z');
  });

  it('일차를 더한 날짜의 요일을 쓴다', () => {
    expect(sampleDeparture('2027-03-06', 3, 139.7, now)).toBe('2026-12-14T01:00:00.000Z');
  });

  it('같은 요일이 오늘이면 다음 주로 넘긴다', () => {
    expect(sampleDeparture('2026-12-17', 1, 0, now)).toBe('2026-12-17T10:00:00.000Z');
  });

  it('여행 날짜가 없으면 내일을 쓴다', () => {
    expect(sampleDeparture(undefined, 1, 139.7, now)).toBe('2026-12-11T01:00:00.000Z');
  });
});

describe('requestTransit', () => {
  const from = { lat: 35.55, lng: 139.78 };
  const to = { lat: 35.71, lng: 139.8 };
  const respond = (status: number, body: unknown = {}) =>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

  afterEach(() => vi.unstubAllGlobals());

  it('시간과 노선을 돌려준다', async () => {
    respond(200, { minutes: 26, lines: ['H 東京メトロ'] });
    expect(await requestTransit(from, to, 't')).toEqual({ status: 'ok', minutes: 26, lines: ['H 東京メトロ'] });
  });

  it.each([
    [404, 'no-route'],
    [429, 'rate-limited'],
    [502, 'error'],
  ])('%i 응답은 %s', async (code, status) => {
    respond(code);
    expect(await requestTransit(from, to, 't')).toEqual({ status });
  });

  it('형식이 틀린 응답은 error', async () => {
    respond(200, { minutes: 'x' });
    expect(await requestTransit(from, to, 't')).toEqual({ status: 'error' });
  });
});

describe('fetchEachLeg', () => {
  const ok: TransitResultType = { status: 'ok', minutes: 10, lines: [] };
  const error: TransitResultType = { status: 'error' };
  const noPause = () => Promise.resolve();

  /** 구간마다 차례로 돌려줄 답을 정하고, 답을 받은 구간을 모은다 */
  async function run(answers: Record<string, TransitResultType[]>) {
    const asked: string[] = [];
    const answered: string[] = [];
    const result = await fetchEachLeg(
      Object.keys(answers),
      async (leg) => {
        asked.push(leg);
        return answers[leg].shift()!;
      },
      (leg) => answered.push(leg),
      noPause,
    );
    return { asked, answered, ...result };
  }

  it('한 번 실패하면 다시 물어본다', async () => {
    expect(await run({ a: [error, ok] })).toEqual({ asked: ['a', 'a'], answered: ['a'], failed: 0, stopped: false });
  });

  it('한 구간이 계속 실패해도 다음 구간은 받는다', async () => {
    expect(await run({ a: [error, error], b: [ok] })).toEqual({ asked: ['a', 'a', 'b'], answered: ['b'], failed: 1, stopped: false });
  });

  it('경로가 없다는 답도 답이다', async () => {
    expect(await run({ a: [{ status: 'no-route' }] })).toEqual({ asked: ['a'], answered: ['a'], failed: 0, stopped: false });
  });

  it('두 구간이 잇달아 실패하면 멈춘다', async () => {
    const result = await run({ a: [error, error], b: [error, error], c: [ok] });
    expect(result).toEqual({ asked: ['a', 'a', 'b', 'b'], answered: [], failed: 3, stopped: true });
  });

  it('요청이 몰렸다는 답이 다시 오면 바로 멈춘다', async () => {
    const limited: TransitResultType = { status: 'rate-limited' };
    const result = await run({ a: [limited, limited], b: [ok] });
    expect(result).toEqual({ asked: ['a', 'a'], answered: [], failed: 2, stopped: true });
  });
});
