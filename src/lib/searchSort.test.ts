import { describe, expect, it } from 'vitest';
import { sortByCity } from './searchSort';
import type { Folder, Place } from '../types';

const spot = (id: string, lat: number, lng: number): Place => ({ id, name: id, category: '기타', lat, lng });
const kobe = spot('kobe', 34.69, 135.19);
const biei = spot('biei', 43.59, 142.46);
const sapporo = spot('sapporo', 43.06, 141.35);
const folder: Folder = {
  id: 'f',
  name: '삿포로',
  country: '일본',
  places: [],
  itinerary: null,
  trip: { originCode: 'ICN', destinationCode: 'CTS', startDate: '2027-01-10', endDate: '2027-01-13' },
};

describe('sortByCity', () => {
  it('여행 도시 공항에서 가까운 순으로 놓고, 원래 목록은 두며, 멀어도 빼지 않는다', () => {
    const results = [kobe, biei, sapporo];
    expect(sortByCity(results, folder).map((p) => p.id)).toEqual(['sapporo', 'biei', 'kobe']);
    expect(results.map((p) => p.id)).toEqual(['kobe', 'biei', 'sapporo']);
  });

  it('여행 정보가 없으면 순서를 그대로 둔다', () => {
    const results = [kobe, sapporo];
    expect(sortByCity(results, { ...folder, trip: undefined })).toBe(results);
  });
});
