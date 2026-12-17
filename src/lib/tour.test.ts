import { describe, expect, it } from 'vitest';
import { buildDayPlans } from './dayPlans';
import { afterTour, tourProblem } from './tour';
import type { Place, TourType } from '../types';

const tour: TourType = { name: '비에이 투어', start: '08:00', end: '18:00', meals: ['lunch'] };
const place = (id: string, extra: Partial<Place> = {}): Place => ({ id, name: id, category: '명소', lat: 0, lng: 0, ...extra });
const ids = (places: Place[]) => places.map((p) => p.id);

describe('afterTour', () => {
  it('투어가 끝난 뒤에 갈 수 있는 곳과 끼니만 남긴다', () => {
    const route = [place('am', { slot: 'morning' }), place('any'), place('din', { slot: 'dinner' }), place('night', { slot: 'night' })];
    const result = afterTour(route, ['breakfast', 'lunch', 'dinner'], tour);
    expect(ids(result.route)).toEqual(['din', 'night']);
    expect(ids(result.dropped)).toEqual(['am', 'any']);
    expect(result.meals).toEqual(['dinner']);
  });

  it('투어에 포함된 끼니는 뺀다', () => {
    expect(afterTour([], ['dinner'], { ...tour, meals: ['dinner'] }).meals).toEqual([]);
  });

  it('직접 고른 곳과 꼭 가기는 남긴다', () => {
    const route = [place('mine', { byHand: true }), place('pin', { pinned: true, slot: 'morning' })];
    expect(ids(afterTour(route, [], tour).route)).toEqual(['mine', 'pin']);
  });
});

describe('시각 없는 일정', () => {
  const whole: TourType = { ...tour, start: '', end: '', meals: [] };

  it('하루 전체를 비우고 직접 고른 곳만 남긴다', () => {
    const route = [place('night', { slot: 'night' }), place('mine', { byHand: true })];
    const result = afterTour(route, ['breakfast', 'lunch', 'dinner'], whole);
    expect(ids(result.route)).toEqual(['mine']);
    expect(result.meals).toEqual([]);
  });

  it('장소를 나눌 때 그날은 비운다', () => {
    const trip = { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-12-19', endDate: '2026-12-21' };
    const plans = buildDayPlans(trip, 8, undefined, { 2: whole })!;
    expect(plans[1].capacity).toBe(0);
    expect(plans[1].slots).toEqual([]);
  });
});

describe('tourProblem', () => {
  it('이름이 있어야 하고, 시각은 비우거나 둘 다 순서대로 넣는다', () => {
    expect(tourProblem(tour)).toBeNull();
    expect(tourProblem({ ...tour, name: ' ' })).not.toBeNull();
    expect(tourProblem({ ...tour, end: '' })).not.toBeNull();
    // 둘 다 비우면 하루 전체다
    expect(tourProblem({ ...tour, start: '', end: '' })).toBeNull();
    expect(tourProblem({ ...tour, end: '07:00' })).not.toBeNull();
  });
});

describe('buildDayPlans와 투어', () => {
  it('투어가 있는 날은 남는 시간만큼만 장소를 나눈다', () => {
    const trip = { originCode: 'ICN', destinationCode: 'CTS', startDate: '2026-12-19', endDate: '2026-12-21' };
    const plans = buildDayPlans(trip, 8, undefined, { 2: tour })!;
    expect(plans[1].capacity).toBeLessThan(plans[0].capacity);
    expect(plans[1].slots).not.toContain('morning');
    expect(plans[1].slots).toContain('dinner');
  });
});
