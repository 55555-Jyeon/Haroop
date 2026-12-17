import { describe, expect, it } from 'vitest';
import { checkDay, fatalProblems, type DayFactsType } from './dayCheck';

const fine: DayFactsType = { empty: false, backAt: 21 * 60, returnBy: 22 * 60, sights: 3, longLegs: [], missingMeals: [], droppedCount: 0 };

describe('checkDay', () => {
  it('걸리는 것이 없으면 비어 있다', () => {
    expect(checkDay(fine)).toEqual([]);
  });

  it('귀가 목표를 넘기면 알려 준다', () => {
    expect(checkDay({ ...fine, backAt: 22 * 60 + 30 })[0]).toContain('22:30');
    expect(checkDay({ ...fine, backAt: 22 * 60 })).toEqual([]);
    expect(checkDay({ ...fine, backAt: undefined })).toEqual([]);
  });

  it('장소가 많거나 긴 이동, 빈 끼니, 뺀 곳을 알려 준다', () => {
    const issues = checkDay({ ...fine, sights: 7, longLegs: ['A → B'], missingMeals: ['lunch', 'dinner'], droppedCount: 2 });
    expect(issues).toHaveLength(4);
    expect(issues.join()).toContain('A → B');
    expect(issues.join()).toContain('점심·저녁');
  });

  it('비어 있는 날은 그것만 알려 준다', () => {
    expect(checkDay({ ...fine, empty: true, missingMeals: ['lunch'] })).toEqual(['비어 있는 날이에요.']);
  });
});

describe('fatalProblems', () => {
  it('공항 도착이 출발 2시간 전보다 늦으면 오류다', () => {
    expect(fatalProblems({ airportAt: 13 * 60 + 1, departure: 15 * 60 })).toHaveLength(1);
    expect(fatalProblems({ airportAt: 13 * 60, departure: 15 * 60 })).toEqual([]);
  });

  it('투어가 비행기 시간과 겹치면 오류다', () => {
    expect(fatalProblems({ departure: 15 * 60, tourStart: 8 * 60, tourEnd: 14 * 60 })).toHaveLength(1);
    expect(fatalProblems({ arrival: 11 * 60, tourStart: 8 * 60, tourEnd: 18 * 60 })).toHaveLength(1);
    expect(fatalProblems({ arrival: 7 * 60, departure: 23 * 60, tourStart: 8 * 60, tourEnd: 18 * 60 })).toEqual([]);
  });
});
