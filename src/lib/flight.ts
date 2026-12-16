import { findAirport } from './airports';
import { haversineKm, type LatLng } from './geo';
import type { TripInfo } from '../types';

const DAY_MIN = 1440;
const DAY_MS = 86_400_000;
/** 비행 시간 어림: 시속 800km에 뜨고 내리는 30분 */
const KM_PER_MIN = 800 / 60;
const TAXI_MIN = 30;
/** 경도 1도는 시차로 약 4분 */
const MIN_PER_LNG = 4;

const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : undefined;
};

/**
 * 출발 일시와 도착 시각으로 도착 날짜를 추정한다. 노선 길이와 경도 차이(시차)로 걸리는 시간을 어림해
 * 가장 가까운 날(-1~+2일)을 고른다. 공항을 모르면 도착 시각이 이를 때만 다음 날. 값이 모자라면 ''
 */
export function arrivalDate(
  from: LatLng | undefined,
  to: LatLng | undefined,
  departDate: string,
  departTime: string,
  arriveTime: string,
): string {
  const day = Date.parse(`${departDate}T00:00:00Z`);
  const depart = toMinutes(departTime);
  const arrive = toMinutes(arriveTime);
  if (!Number.isFinite(day) || depart === undefined || arrive === undefined) return '';
  let offset = arrive < depart ? 1 : 0;
  if (from && to) {
    const expected = haversineKm(from, to) / KM_PER_MIN + TAXI_MIN + (to.lng - from.lng) * MIN_PER_LNG;
    const gap = (d: number) => Math.abs(d * DAY_MIN + arrive - depart - expected);
    offset = [-1, 0, 1, 2].reduce((best, d) => (gap(d) < gap(best) ? d : best), 0);
  }
  return new Date(day + offset * DAY_MS).toISOString().slice(0, 10);
}

type FlightKeyType = keyof TripInfo;

const OUTBOUND_KEYS: FlightKeyType[] = ['originCode', 'destinationCode', 'outboundDepartDate', 'outboundDepartTime', 'arrivalTime'];
const RETURN_KEYS: FlightKeyType[] = ['originCode', 'destinationCode', 'endDate', 'departureTime', 'returnArriveTime'];

/**
 * patch를 적용하고, 출발 쪽 값이 바뀐 편은 도착 날짜를 다시 채운다(시각을 아직 모르면 출발일과 같게).
 * 도착 날짜를 직접 고친 경우는 건드리지 않는다
 */
export function autoArrival<T extends TripInfo>(range: T, patch: Partial<TripInfo>): T {
  const next = { ...range, ...patch };
  const touched = (keys: FlightKeyType[]) => keys.some((key) => key in patch);
  const origin = findAirport(next.originCode);
  const destination = findAirport(next.destinationCode);

  if (touched(OUTBOUND_KEYS) && next.outboundDepartDate) {
    next.startDate =
      arrivalDate(origin, destination, next.outboundDepartDate, next.outboundDepartTime ?? '', next.arrivalTime ?? '') ||
      next.outboundDepartDate;
    if (next.endDate && next.endDate < next.startDate) next.endDate = next.startDate;
  }
  if (touched(RETURN_KEYS) && next.endDate) {
    next.returnArriveDate =
      arrivalDate(destination, origin, next.endDate, next.departureTime ?? '', next.returnArriveTime ?? '') || next.endDate;
  }
  return next;
}

/** "1435" → "14:35", "935" → "09:35", "7" → "07:00". 시각이 아니면 '' */
export function toTime(digits: string): string {
  if (!/^\d{1,4}$/.test(digits)) return '';
  const hour = Number(digits.length <= 2 ? digits : digits.slice(0, -2));
  const minute = digits.length <= 2 ? 0 : Number(digits.slice(-2));
  if (hour > 23 || minute > 59) return '';
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** "14:35" → "오후 2:35". 비어 있으면 '' */
export function meridiemTime(time: string): string {
  const total = toMinutes(time);
  if (total === undefined) return '';
  const hour = Math.floor(total / 60);
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}:${String(total % 60).padStart(2, '0')}`;
}

/** 편명: 대문자 영문과 숫자만 */
export const cleanFlightNo = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "2026-12-19" → "12월 19일 (토)". 날짜가 아니면 '' */
export function flightDate(date: string | undefined): string {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (!date || !Number.isFinite(time)) return '';
  const d = new Date(time);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEKDAYS[d.getUTCDay()]})`;
}

/** 도착일이 출발일보다 며칠 뒤인지. 항공권의 "+1" 표시에 쓴다. 날짜를 모르면 0 */
export function dayOffset(depart: string | undefined, arrive: string | undefined): number {
  const days = (Date.parse(`${arrive}T00:00:00Z`) - Date.parse(`${depart}T00:00:00Z`)) / DAY_MS;
  return Number.isFinite(days) ? days : 0;
}
