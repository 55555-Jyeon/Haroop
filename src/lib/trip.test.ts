import { describe, expect, it } from 'vitest';
import { dayStartMinutes, allocateCapacities, dayHours, flightProblem, splitTrips, toDateString, tripDayCount } from './trip';
import type { Folder, TripInfo } from '../types';

const trip = (over: Partial<TripInfo> = {}): TripInfo => ({
  originCode: 'ICN',
  destinationCode: 'NRT',
  startDate: '2027-03-14',
  endDate: '2027-03-16',
  ...over,
});

describe('flightProblem', () => {
  it('출발·도착 날짜가 시차 범위 안이면 문제없다', () => {
    expect(flightProblem(trip({ outboundDepartDate: '2027-03-14', returnArriveDate: '2027-03-16' }))).toBeNull();
    // 날짜 변경선을 넘으면 도착일이 출발일보다 하루 이를 수 있다
    expect(flightProblem(trip({ outboundDepartDate: '2027-03-15', returnArriveDate: '2027-03-18' }))).toBeNull();
    expect(flightProblem(trip())).toBeNull();
  });

  it('가는 편 출발일이 도착일과 너무 벌어지면 알려 준다', () => {
    expect(flightProblem(trip({ outboundDepartDate: '2027-03-10' }))).toContain('가는 편');
    expect(flightProblem(trip({ outboundDepartDate: '2027-03-17' }))).toContain('가는 편');
  });

  it('오는 편 도착일이 출발일과 너무 벌어지면 알려 준다', () => {
    expect(flightProblem(trip({ returnArriveDate: '2027-03-13' }))).toContain('오는 편');
    expect(flightProblem(trip({ returnArriveDate: '2027-03-20' }))).toContain('오는 편');
  });
});

const folder = (id: string, info?: TripInfo): Folder => ({
  id,
  name: id,
  country: '',
  places: [],
  itinerary: null,
  ...(info ? { trip: info } : {}),
});

describe('tripDayCount', () => {
  it('양 끝 날을 포함해 센다', () => {
    expect(tripDayCount('2027-03-14', '2027-03-16')).toBe(3);
    expect(tripDayCount('2027-03-14', '2027-03-14')).toBe(1);
    expect(tripDayCount('2027-02-28', '2027-03-01')).toBe(2);
  });

  it('순서가 뒤집혔거나 비어 있으면 0', () => {
    expect(tripDayCount('2027-03-16', '2027-03-14')).toBe(0);
    expect(tripDayCount('', '2027-03-14')).toBe(0);
  });
});

describe('dayHours', () => {
  it('시각이 없으면 하루 12시간씩', () => {
    expect(dayHours(trip())).toEqual([12, 12, 12]);
  });

  it('첫날은 도착 1시간 30분 뒤부터, 마지막 날은 출발 3시간 전까지', () => {
    expect(dayHours(trip({ arrivalTime: '13:30', departureTime: '18:00' }))).toEqual([6, 12, 6]);
  });

  it('활동 시간이 없으면 0', () => {
    expect(dayHours(trip({ arrivalTime: '23:00', departureTime: '08:00' }))).toEqual([0, 12, 0]);
  });

  it('당일 여행은 도착과 출발을 함께 적용한다', () => {
    expect(dayHours(trip({ endDate: '2027-03-14', arrivalTime: '08:00', departureTime: '20:00' }))).toEqual([7.5]);
  });
});

describe('allocateCapacities', () => {
  it('활동 시간에 비례해 나누고 합이 장소 수와 같다', () => {
    expect(allocateCapacities([6, 12, 6], 8)).toEqual([2, 4, 2]);
    expect(allocateCapacities([12, 12, 12], 7).reduce((a, b) => a + b, 0)).toBe(7);
  });

  it('활동 시간이 0인 날에는 배정하지 않고, 장소가 적으면 긴 날부터 채운다', () => {
    expect(allocateCapacities([0, 12, 0], 5)).toEqual([0, 5, 0]);
    expect(allocateCapacities([3, 12, 12, 3], 2)).toEqual([0, 1, 1, 0]);
  });

  it('모든 날이 0이면 고르게 나눈다', () => {
    expect(allocateCapacities([0, 0], 4)).toEqual([2, 2]);
  });
});

describe('splitTrips', () => {
  it('오는 날이 지난 여행만 과거로, 계획 중은 가는 날이 빠른 순이고 날짜 없는 폴더는 뒤', () => {
    const folders = [
      folder('undated'),
      folder('later', trip({ startDate: '2027-05-01', endDate: '2027-05-03' })),
      folder('done', trip({ startDate: '2027-01-01', endDate: '2027-01-02' })),
      folder('today', trip({ startDate: '2027-03-09', endDate: '2027-03-10' })),
    ];
    const { upcoming, past } = splitTrips(folders, '2027-03-10');
    expect(upcoming.map((f) => f.id)).toEqual(['today', 'later', 'undated']);
    expect(past.map((f) => f.id)).toEqual(['done']);
  });
});

describe('toDateString', () => {
  it('현지 날짜를 YYYY-MM-DD로 만든다', () => {
    expect(toDateString(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });
});

describe('dayStartMinutes', () => {
  const trip = { originCode: 'ICN', destinationCode: 'CTS', startDate: '2027-03-01', endDate: '2027-03-02', arrivalTime: '10:00' };

  it('원하는 시작 시각을 쓰고, 첫날은 도착 뒤로 미룬다', () => {
    expect(dayStartMinutes(trip, 1, 480)).toBe(480);
    expect(dayStartMinutes(trip, 0, 480)).toBe(690);
    expect(dayStartMinutes(trip, 0, 720)).toBe(720);
    expect(dayStartMinutes(undefined, 0)).toBe(540);
  });
});
