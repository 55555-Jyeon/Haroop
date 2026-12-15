import type { Place } from '../types';
import { formatKm } from './travelTimesApi';
import type { MealType } from './slots';

export interface NearbyRestaurantType {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  address?: string;
  rating: number;
  reviews: number;
  distanceM: number;
}

export type NearbyResultType =
  | { status: 'ok'; restaurants: NearbyRestaurantType[] }
  | { status: 'not-configured' }
  | { status: 'rate-limited' }
  | { status: 'error' };

const isRestaurant = (value: unknown): value is NearbyRestaurantType => {
  const r = value as NearbyRestaurantType | null;
  return (
    !!r &&
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    Number.isFinite(r.lat) &&
    Number.isFinite(r.lng) &&
    Number.isFinite(r.rating) &&
    Number.isFinite(r.reviews) &&
    Number.isFinite(r.distanceM)
  );
};

export function parseRestaurants(raw: unknown): NearbyRestaurantType[] {
  const list = (raw as { restaurants?: unknown })?.restaurants;
  return Array.isArray(list) ? list.filter(isRestaurant) : [];
}

/** 별점·리뷰 수·거리를 note로 달아 일정에 넣을 수 있는 장소로 바꾼다 */
export function toRestaurantPlace(r: NearbyRestaurantType, meal: MealType): Place {
  const distance = r.distanceM < 1000 ? `${r.distanceM}m` : formatKm(r.distanceM / 1000);
  return {
    id: `g-${r.id}`,
    name: r.name,
    category: r.category,
    lat: r.lat,
    lng: r.lng,
    ...(r.address && { address: r.address }),
    slot: meal,
    note: `★${r.rating} · 리뷰 ${r.reviews.toLocaleString('en-US')}개 · ${distance}`,
  };
}

export async function requestNearbyRestaurants(
  lat: number,
  lng: number,
  meal: MealType,
  avoid: string[] = [],
  signal?: AbortSignal,
): Promise<NearbyResultType> {
  try {
    const res = await fetch('/api/restaurants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng, meal, avoid }),
      signal,
    });
    if (res.status === 501) return { status: 'not-configured' };
    if (res.status === 429) return { status: 'rate-limited' };
    if (!res.ok) return { status: 'error' };
    return { status: 'ok', restaurants: parseRestaurants(await res.json()) };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    return { status: 'error' };
  }
}

export type PositionResultType =
  | { status: 'ok'; lat: number; lng: number }
  | { status: 'denied' }
  | { status: 'unavailable' };

/** 브라우저 GPS로 지금 위치를 한 번 받는다 */
export function getCurrentPosition(): Promise<PositionResultType> {
  if (!('geolocation' in navigator)) return Promise.resolve({ status: 'unavailable' });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ status: 'ok', lat: coords.latitude, lng: coords.longitude }),
      (error) => resolve({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}
