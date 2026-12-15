import { describe, expect, it } from 'vitest';
import type { Place } from '../types';
import { buildSchedule, formatClock, parseClock, shortWalkMinutes, type ScheduleItemType } from './schedule';

const at = (id: string, extra: Partial<Place> = {}): Place => ({ id, name: id, category: '관광지', lat: 0, lng: 0, ...extra });
const item = (id: string, extra: Partial<Place> = {}, anchor = false): ScheduleItemType => ({
  kind: 'place',
  key: id,
  place: at(id, extra),
  anchor,
});
const travel = () => ({ minutes: 30, estimated: false });
const day = [item('hotel', {}, true), item('a'), item('b'), item('end', {}, true)];
const span = (times: ReturnType<typeof buildSchedule>['times'], key: string) =>
  `${formatClock(times[key].arrive)}-${formatClock(times[key].leave)}`;

describe('buildSchedule', () => {
  it('출발 시각부터 이동과 머무는 시간을 더해 간다', () => {
    const { times } = buildSchedule(day, { start: 540, travel });
    expect(span(times, 'a')).toBe('09:30-11:00');
    expect(span(times, 'b')).toBe('11:30-13:00');
    expect(formatClock(times.end.arrive)).toBe('13:30');
  });

  it('머문 시간이나 나온 시각을 넣으면 뒤가 밀린다', () => {
    const stayed = buildSchedule(day, { start: 540, travel, visits: { a: { stay: 30 } } });
    expect(span(stayed.times, 'b')).toBe('10:30-12:00');
    const left = buildSchedule(day, { start: 540, travel, visits: { a: { leave: 840 } } });
    expect(span(left.times, 'b')).toBe('14:30-16:00');
    expect(left.times.a.fixed).toBe(true);
  });

  it('안 갔다고 표시한 곳은 빼고 계산한다', () => {
    const { times } = buildSchedule(day, { start: 540, travel, visits: { a: { done: 'skipped' } } });
    expect(times.a).toBeUndefined();
    expect(span(times, 'b')).toBe('09:30-11:00');
  });

  it('식사는 이른 시각에 시작하지 않고, 빈 끼니도 시간을 차지한다', () => {
    const items: ScheduleItemType[] = [item('a'), { kind: 'gap', key: 'lunch', meal: 'lunch' }, item('d', { slot: 'dinner' })];
    const { times } = buildSchedule(items, { start: 540, travel });
    expect(span(times, 'lunch')).toBe('11:30-12:30');
    expect(span(times, 'd')).toBe('17:30-19:00');
  });

  it('시각 표시와 읽기', () => {
    expect(formatClock(1500)).toBe('다음날 01:00');
    expect(parseClock('14:30')).toBe(870);
    expect(parseClock('')).toBeUndefined();
  });
});

describe('shortWalkMinutes', () => {
  it('기준을 정하면 그 시간까지 걷는다', () => {
    expect(shortWalkMinutes(at('a'), at('b', { lat: 0.009 }), 10)).toBeNull();
    expect(shortWalkMinutes(at('a'), at('b', { lat: 0.009 }), 17)).toBe(17);
  });

  it('기본 20분까지면 걷는 시간, 아니면 null', () => {
    expect(shortWalkMinutes(at('a'), at('b', { lat: 0.009 }))).toBe(17);
    expect(shortWalkMinutes(at('a'), at('b', { lat: 0.02 }))).toBeNull();
  });
});
