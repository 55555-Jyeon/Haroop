import { describe, expect, it } from 'vitest';
import type { Place } from '../types';
import { legTime, plannedMode } from './legs';

const place = (id: string, lat: number, lng: number): Place => ({ id, name: id, lat, lng, category: '명소', address: '' });
const near = [place('a', 35.71, 139.8), place('b', 35.712, 139.802)] as const;
const far = [place('a', 35.71, 139.8), place('c', 35.66, 139.7)] as const;

describe('legTime', () => {
  it('대중교통은 받아 온(넣은) 값을 그대로 쓴다', () => {
    expect(legTime(...far, 'transit', { saved: 38 })).toEqual({ mode: 'transit', minutes: 38, source: 'saved' });
  });

  it('값이 없어도 가까우면 도보 시간을 준다', () => {
    expect(legTime(...near, 'transit')).toMatchObject({ mode: 'walking', source: 'walk' });
    expect(legTime(...near, 'transit').minutes).toBeGreaterThan(0);
  });

  it('값이 없고 멀면 어림한 대중교통 시간을 준다', () => {
    expect(legTime(...far, 'transit')).toMatchObject({ mode: 'transit', source: 'estimate' });
    expect(legTime(...far, 'transit').minutes).toBeGreaterThan(0);
  });

  it('도보·차량은 받아 온 도로 이동 시간을 쓰고, 없으면 어림한다', () => {
    const route = { durationSec: 600, distanceM: 3000 };
    expect(legTime(...far, 'driving', { route })).toEqual({ mode: 'driving', minutes: 10, source: 'route' });
    expect(legTime(...far, 'walking')).toMatchObject({ mode: 'walking', source: 'estimate' });
  });

  it('도보를 골라도 공항 구간은 차량이다', () => {
    const airport = { ...place('airport-NRT', 35.77, 140.39), category: '공항' };
    expect(legTime(airport, far[0], 'walking').mode).toBe('driving');
  });

  it('직접 넣은 시간은 도보·차량에서도 도로 경로보다 먼저 쓴다', () => {
    const route = { durationSec: 600, distanceM: 3000 };
    expect(legTime(...far, 'walking', { saved: 25, route })).toEqual({ mode: 'walking', minutes: 25, source: 'saved' });
  });
});

describe('plannedMode', () => {
  const none = { noTransit: true, limit: 20 };

  it('대중교통이 있으면 고른 수단 그대로다', () => {
    expect(plannedMode(...far, 'transit', { noTransit: false, limit: 20 })).toBe('transit');
  });

  it('대중교통이 없고 가까우면 걷고, 멀면 택시(차량)다', () => {
    expect(plannedMode(...near, 'transit', none)).toBe('walking');
    expect(plannedMode(...far, 'transit', none)).toBe('driving');
  });

  it('도보 기준은 고른 값을 따르고, 도로 도보 시간이 있으면 그걸로 판단한다', () => {
    const walkRoute = { durationSec: 25 * 60, distanceM: 1800 };
    expect(plannedMode(...near, 'transit', { ...none, walkRoute })).toBe('driving');
    expect(plannedMode(...near, 'transit', { ...none, walkRoute, limit: 30 })).toBe('walking');
  });

  it('공항을 오가는 길은 걷지 않는다', () => {
    const airport = { ...near[0], category: '공항' };
    expect(plannedMode(airport, near[1], 'transit', none)).toBe('driving');
  });

  it('도보·차량을 골랐으면 대중교통 유무와 상관없다', () => {
    expect(plannedMode(...far, 'walking', none)).toBe('walking');
  });
});
