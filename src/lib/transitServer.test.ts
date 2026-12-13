// api/ 안의 파일은 모두 서버 함수가 되므로 테스트는 여기에 둔다
import { describe, expect, it } from 'vitest';
import { pickRoute } from '../../api/transit';

const walk = (duration: number) => ({ mode: 'WALK', duration });
const ride = (routeShortName: string, agencyName: string) => ({ mode: 'SUBWAY', routeShortName, agencyName });

describe('pickRoute', () => {
  it('가장 짧은 대중교통 경로의 시간과 노선을 고른다', () => {
    const data = {
      itineraries: [
        { duration: 3300, legs: [walk(60), ride('JK', 'JR East')] },
        { duration: 1560, legs: [walk(60), ride('H', 'Tokyo Metro'), walk(60), ride('JA', 'JR East')] },
      ],
    };
    expect(pickRoute(data)).toEqual({ minutes: 26, lines: ['H Tokyo Metro', 'JA JR East'] });
  });

  it('걷는 게 더 빠르면 도보를 준다', () => {
    const data = {
      itineraries: [{ duration: 1200, legs: [ride('H', 'Tokyo Metro')] }],
      direct: [{ duration: 420, legs: [walk(420)] }],
    };
    expect(pickRoute(data)).toEqual({ minutes: 7, lines: [] });
  });

  it('대중교통이 없으면 20분 미만일 때만 도보를 준다', () => {
    const direct = (duration: number) => ({ itineraries: [], direct: [{ duration, legs: [walk(duration)] }] });
    expect(pickRoute(direct(19 * 60))).toEqual({ minutes: 19, lines: [] });
    expect(pickRoute(direct(20 * 60))).toBeNull();
  });

  it('경로가 없으면 null', () => {
    expect(pickRoute({ itineraries: [] })).toBeNull();
    expect(pickRoute(undefined)).toBeNull();
  });
});
