// Vercel Serverless Function — 현재 위치 근처에서 별점·리뷰가 좋은 식당 (Google Places API New)
// API 키는 Vercel 환경 변수 GOOGLE_PLACES_API_KEY에만 둔다. 키 없이는 501을 돌려준다.

const PLACES_URL = 'https://places.googleapis.com/v1/places:searchNearby';
const FIELDS = [
  'places.id',
  'places.displayName',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.formattedAddress',
  'places.primaryTypeDisplayName',
  'places.types',
].join(',');
const TYPES_BY_MEAL: Record<string, string[]> = {
  breakfast: ['breakfast_restaurant', 'brunch_restaurant', 'bakery', 'cafe'],
  lunch: ['restaurant'],
  dinner: ['restaurant'],
};
/** 못 먹는 음식(ALLERGENS의 이름) → 주 메뉴일 가능성이 큰 식당 종류. 땅콩·견과류·계란·대두는 종류로 거를 수 없다 */
const AVOID_TYPES: Record<string, string[]> = {
  갑각류: ['seafood_restaurant', 'sushi_restaurant'],
  조개류: ['seafood_restaurant', 'sushi_restaurant'],
  생선: ['seafood_restaurant', 'sushi_restaurant'],
  '우유·유제품': ['ice_cream_shop', 'dessert_shop', 'pizza_restaurant'],
  '밀(글루텐)': ['bakery', 'pizza_restaurant', 'ramen_restaurant', 'italian_restaurant', 'sandwich_shop'],
  돼지고기: ['barbecue_restaurant', 'ramen_restaurant'],
  소고기: ['steak_house', 'barbecue_restaurant', 'hamburger_restaurant'],
};
const RADIUS_M = 1500;
const MIN_RATING = 4.0;
const MIN_REVIEWS = 50;
/** 구글이 한 번에 주는 최대치. 보여 줄 8곳은 화면이 정렬 방식에 따라 고른다 */
const MAX_RESULTS = 20;
/** 리뷰가 적은 곳의 별점을 덜 믿기 위한 기준값(리뷰 50개짜리 평균 3.5점이 있다고 치고 섞는다) */
const PRIOR_COUNT = 50;
const PRIOR_RATING = 3.5;
const TIMEOUT_MS = 10_000;
/**
 * 구글 호출은 과금될 수 있어 횟수를 제한한다. 기록은 함수 인스턴스의 메모리에만 있어
 * 새로 뜨거나 여러 개가 뜨면 따로 센다. 확실한 상한은 Google Cloud 콘솔의 할당량으로 건다
 */
const IP_PER_MINUTE = 10;
const IP_PER_DAY = 50;
const TOTAL_PER_DAY = 300;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export interface NearbyRestaurant {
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

interface Point {
  lat: number;
  lng: number;
}

function parseBody(raw: unknown): any {
  if (typeof raw !== 'string') return raw ?? {};
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function distanceM(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h))));
}

const score = (rating: number, reviews: number) =>
  (rating * reviews + PRIOR_RATING * PRIOR_COUNT) / (reviews + PRIOR_COUNT);

let calls: { ip: string; at: number }[] = [];

/** 제한 안이면 이번 호출을 적고 true. 막힌 호출은 세지 않는다 */
function takeCall(ip: string, now = Date.now()): boolean {
  calls = calls.filter((c) => now - c.at < DAY_MS);
  const mine = calls.filter((c) => c.ip === ip);
  if (calls.length >= TOTAL_PER_DAY || mine.length >= IP_PER_DAY) return false;
  if (mine.filter((c) => now - c.at < MINUTE_MS).length >= IP_PER_MINUTE) return false;
  calls.push({ ip, at: now });
  return true;
}

/** Vercel이 채워 주는 요청자 주소 */
const clientIp = (req: any) => String(req.headers?.['x-forwarded-for'] ?? '').split(',')[0].trim() || 'unknown';

/** Places 응답에서 별점·리뷰 수 기준을 넘는 곳만 골라 점수순으로 */
export function pickRestaurants(data: any, from: Point, avoid: string[] = []): NearbyRestaurant[] {
  const places: unknown[] = Array.isArray(data?.places) ? data.places : [];
  const blocked = new Set(avoid.flatMap((name) => AVOID_TYPES[name] ?? []));
  const found: NearbyRestaurant[] = [];
  for (const p of places as any[]) {
    const lat = p?.location?.latitude;
    const lng = p?.location?.longitude;
    const name = p?.displayName?.text;
    if (typeof p?.id !== 'string' || typeof name !== 'string') continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (!Number.isFinite(p.rating) || !Number.isFinite(p.userRatingCount)) continue;
    if (p.rating < MIN_RATING || p.userRatingCount < MIN_REVIEWS) continue;
    if (Array.isArray(p.types) && p.types.some((type: unknown) => blocked.has(type as string))) continue;
    found.push({
      id: p.id,
      name,
      category: p.primaryTypeDisplayName?.text ?? '음식점',
      lat,
      lng,
      ...(typeof p.formattedAddress === 'string' && { address: p.formattedAddress }),
      rating: p.rating,
      reviews: p.userRatingCount,
      distanceM: distanceM(from, { lat, lng }),
    });
  }
  return found.sort((a, b) => score(b.rating, b.reviews) - score(a.rating, a.reviews)).slice(0, MAX_RESULTS);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return res.status(501).json({ error: 'RESTAURANTS_NOT_CONFIGURED' });

  const body = parseBody(req.body);
  const { lat, lng } = body ?? {};
  const avoid: string[] = Array.isArray(body?.avoid)
    ? body.avoid.filter((v: unknown): v is string => typeof v === 'string').slice(0, 12)
    : [];
  const types = TYPES_BY_MEAL[body?.meal] ?? TYPES_BY_MEAL.lunch;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: 'INVALID_REQUEST' });
  }
  if (!takeCall(clientIp(req))) return res.status(429).json({ error: 'RESTAURANTS_RATE_LIMITED' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const upstream = await fetch(PLACES_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify({
        includedTypes: types,
        maxResultCount: 20,
        rankPreference: 'POPULARITY',
        languageCode: 'ko',
        locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: RADIUS_M } },
      }),
      signal: controller.signal,
    });
    if (upstream.status === 429) return res.status(429).json({ error: 'RESTAURANTS_RATE_LIMITED' });
    if (!upstream.ok) return res.status(502).json({ error: 'RESTAURANTS_UPSTREAM_ERROR', upstreamStatus: upstream.status });
    return res.status(200).json({ restaurants: pickRestaurants(await upstream.json(), { lat, lng }, avoid) });
  } catch (error: any) {
    const timedOut = error?.name === 'AbortError';
    return res.status(timedOut ? 504 : 500).json({ error: timedOut ? 'RESTAURANTS_TIMEOUT' : 'RESTAURANTS_FAILED' });
  } finally {
    clearTimeout(timer);
  }
}
