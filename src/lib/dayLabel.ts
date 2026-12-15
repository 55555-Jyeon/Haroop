/** 지원하는 표기 언어. 지금은 한국어만 쓴다 */
export type LabelLocale = 'ko';

export const DEFAULT_LOCALE: LabelLocale = 'ko';

const DAY_MS = 86_400_000;

/** n번째 날 이름. 한국어는 "1일차" */
export function dayName(day: number, locale: LabelLocale = DEFAULT_LOCALE): string {
  switch (locale) {
    case 'ko':
      return `${day}일차`;
  }
}

/** 여행 n번째 날의 실제 날짜. 한국어는 "2026년 12월 15일". 시작일이 없거나 잘못됐으면 빈 문자열 */
export function dayDate(startDate: string | undefined, day: number, locale: LabelLocale = DEFAULT_LOCALE): string {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  if (!startDate || !Number.isFinite(start)) return '';
  const date = new Date(start + (day - 1) * DAY_MS);
  switch (locale) {
    case 'ko':
      return `${date.getUTCFullYear()}년 ${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
  }
}

/** "1일차 · 2026년 12월 15일". 날짜를 모르면 "1일차"만 */
export function dayTitle(startDate: string | undefined, day: number, locale: LabelLocale = DEFAULT_LOCALE): string {
  const date = dayDate(startDate, day, locale);
  return date ? `${dayName(day, locale)} · ${date}` : dayName(day, locale);
}
