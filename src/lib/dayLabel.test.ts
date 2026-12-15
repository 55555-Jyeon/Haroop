import { describe, expect, it } from 'vitest';
import { dayDate, dayName, dayTitle } from './dayLabel';

describe('dayName', () => {
  it('한국어는 n일차로 적는다', () => {
    expect(dayName(1)).toBe('1일차');
    expect(dayName(12)).toBe('12일차');
  });
});

describe('dayDate', () => {
  it('시작일에 일수를 더해 년·월·일로 적는다', () => {
    expect(dayDate('2026-12-15', 1)).toBe('2026년 12월 15일');
    expect(dayDate('2026-12-15', 3)).toBe('2026년 12월 17일');
  });

  it('달과 해가 넘어가도 맞다', () => {
    expect(dayDate('2026-12-30', 3)).toBe('2027년 1월 1일');
    expect(dayDate('2028-02-28', 2)).toBe('2028년 2월 29일');
  });

  it('시작일이 없거나 잘못되면 빈 문자열', () => {
    expect(dayDate(undefined, 1)).toBe('');
    expect(dayDate('', 1)).toBe('');
    expect(dayDate('abc', 1)).toBe('');
  });
});

describe('dayTitle', () => {
  it('일차와 날짜를 함께 보여 준다', () => {
    expect(dayTitle('2026-12-15', 2)).toBe('2일차 · 2026년 12월 16일');
  });

  it('날짜를 모르면 일차만', () => {
    expect(dayTitle(undefined, 2)).toBe('2일차');
  });
});
