import { describe, expect, it } from 'vitest';
import { planSignature, tripStage } from './stage';
import type { Folder } from '../types';

const folder = (confirmed: number[], end = '2026-12-21'): Folder => ({
  id: 't',
  name: 't',
  country: '일본',
  places: [],
  confirmed,
  trip: { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-12-20', endDate: end },
  itinerary: {
    dayCount: 2,
    source: 'local',
    createdAt: 1,
    days: [1, 2].map((day) => ({ day, placeIds: [`p${day}`], legKm: [], totalKm: 0 })),
  },
});
const today = '2026-12-10';

describe('tripStage', () => {
  it('돌아오는 날이 지났으면 추억이다', () => {
    expect(tripStage(folder([], '2026-12-01'), today)).toBe('past');
  });

  it('모든 날을 확정해야 떠날 준비가 된다', () => {
    expect(tripStage(folder([1]), today)).toBe('planning');
    expect(tripStage(folder([2, 1]), today)).toBe('ready');
    expect(tripStage({ ...folder([]), itinerary: null }, today)).toBe('planning');
  });

  it('함께 짜는 여행은 지금 일정에 전원이 동의해야 한다', () => {
    const trip = folder([1, 2]);
    const sig = planSignature(trip);
    const members = ['a', 'b'];
    expect(tripStage(trip, today, { members, agreed: { a: sig } })).toBe('planning');
    expect(tripStage(trip, today, { members, agreed: { a: sig, b: sig } })).toBe('ready');
    expect(tripStage(trip, today, { members, agreed: { a: sig, b: 'old' } })).toBe('planning');
    expect(tripStage(trip, today, null)).toBe('planning');
  });

  it('공유했어도 참여한 사람이 나뿐이면 확정만으로 된다', () => {
    expect(tripStage(folder([1, 2]), today, { members: ['a'] })).toBe('ready');
  });

  it('일정이 바뀌면 서명이 달라지고 확정 순서는 상관없다', () => {
    expect(planSignature(folder([2, 1]))).toBe(planSignature(folder([1, 2])));
    expect(planSignature(folder([1]))).not.toBe(planSignature(folder([1, 2])));
  });
});
