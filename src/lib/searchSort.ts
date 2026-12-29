import { findAirport } from './airports';
import { haversineKm } from './geo';
import type { Folder, Place } from '../types';

/**
 * 검색 결과를 여행 도시(도착 공항)에서 가까운 순으로 놓는다. 같은 이름의 다른 지방 결과를 뒤로 보낸다.
 * 당일 투어처럼 도시에서 먼 곳도 있어 거리로 빼지는 않는다
 */
export function sortByCity(results: Place[], folder: Folder): Place[] {
  const city = folder.trip && findAirport(folder.trip.destinationCode);
  if (!city) return results;
  return [...results].sort((a, b) => haversineKm(city, a) - haversineKm(city, b));
}
