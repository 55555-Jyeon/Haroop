import type { PaceType, TripPrefs } from '../types';

export const PACES: { value: PaceType; label: string; hint: string; perDay: number }[] = [
  { value: 'relaxed', label: '여유롭게', hint: '쉬엄쉬엄', perDay: 2 },
  { value: 'normal', label: '적당히', hint: '볼 건 보고', perDay: 3 },
  { value: 'packed', label: '알차게', hint: '꽉 채워서', perDay: 4 },
];
export const PER_DAY_OPTIONS = [2, 3, 4, 5];
export const INTERESTS = ['맛집', '카페', '자연', '역사·문화', '미술·전시', '쇼핑', '야경', '액티비티'];
export const COMPANIONS = ['혼자', '친구', '연인', '부모님', '아이와 함께'];

export const DEFAULT_PREFS: TripPrefs = { breakfast: false, pace: 'normal', perDay: 3, interests: [] };
