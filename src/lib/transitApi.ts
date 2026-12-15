import type { LatLng } from './geo';

export type TransitResultType =
  | { status: 'ok'; minutes: number; lines: string[] }
  | { status: 'no-route' }
  | { status: 'rate-limited' }
  | { status: 'error' };

const DAY_MS = 24 * 60 * 60 * 1000;
const LOCAL_HOUR = 10;

/**
 * 조회에 쓸 출발 시각. 먼 날짜는 시간표가 없을 수 있어,
 * 그날과 같은 요일의 가까운 날짜(내일 이후)에서 현지 10시를 UTC로 준다. 시차는 경도로 어림한다.
 */
export function sampleDeparture(startDate: string | undefined, day: number, lng: number, now = new Date()): string {
  const tomorrow = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + DAY_MS;
  let date = tomorrow;
  if (startDate) {
    const weekday = new Date(Date.parse(`${startDate}T00:00:00Z`) + (day - 1) * DAY_MS).getUTCDay();
    date += ((weekday - new Date(tomorrow).getUTCDay() + 7) % 7) * DAY_MS;
  }
  return new Date(date + (LOCAL_HOUR - Math.round(lng / 15)) * 60 * 60 * 1000).toISOString();
}

export async function requestTransit(
  from: LatLng,
  to: LatLng,
  time: string,
  signal?: AbortSignal,
): Promise<TransitResultType> {
  try {
    const res = await fetch('/api/transit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: [from.lat, from.lng], to: [to.lat, to.lng], time }),
      signal,
    });
    if (res.status === 404) return { status: 'no-route' };
    if (res.status === 429) return { status: 'rate-limited' };
    if (!res.ok) return { status: 'error' };
    const { minutes, lines } = (await res.json()) as { minutes?: unknown; lines?: unknown };
    return typeof minutes === 'number' && minutes > 0 && Array.isArray(lines)
      ? { status: 'ok', minutes, lines: lines.filter((l): l is string => typeof l === 'string') }
      : { status: 'error' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    return { status: 'error' };
  }
}

const RETRY_MS = 3000;
/** 이만큼 잇달아 실패하면 서비스가 막힌 것으로 본다 */
const MAX_FAILURES = 2;

/**
 * 구간을 하나씩 묻는다. 실패하면 한 번 다시 묻고, 그래도 안 되면 다음 구간으로 넘어간다.
 * 요청이 몰렸거나 잇달아 실패하면 멈춘다. 못 받은 구간 수와, 멈췄는지를 돌려준다.
 */
export async function fetchEachLeg<T>(
  legs: T[],
  ask: (leg: T) => Promise<TransitResultType>,
  onAnswer: (leg: T, result: Extract<TransitResultType, { status: 'ok' | 'no-route' }>) => void,
  pause: () => Promise<void> = () => new Promise((resolve) => setTimeout(resolve, RETRY_MS)),
): Promise<{ failed: number; stopped: boolean }> {
  let failed = 0;
  let streak = 0;
  for (const [i, leg] of legs.entries()) {
    let result = await ask(leg);
    if (result.status === 'error' || result.status === 'rate-limited') {
      await pause();
      result = await ask(leg);
    }
    if (result.status === 'ok' || result.status === 'no-route') {
      streak = 0;
      onAnswer(leg, result);
      continue;
    }
    failed += 1;
    streak += 1;
    if (result.status === 'rate-limited' || streak >= MAX_FAILURES) {
      return { failed: failed + legs.length - i - 1, stopped: true };
    }
  }
  return { failed, stopped: false };
}
