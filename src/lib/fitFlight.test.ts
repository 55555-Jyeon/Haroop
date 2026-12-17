import { describe, expect, it } from 'vitest';
import { fitToDeparture } from './fitFlight';
import type { Place } from '../types';

const place = (id: string, extra: Partial<Place> = {}): Place => ({ id, name: id, category: '명소', lat: 0, lng: 0, ...extra });
/** 09:00에 나서서 장소마다 90분, 끼니마다 60분, 공항까지 60분. 장소가 없으면 공항 일정도 없다 */
const arrivalOf = (route: Place[], meals: string[]) =>
  route.length ? 540 + route.length * 90 + meals.length * 60 + 60 : undefined;
const ids = (places: Place[]) => places.map((p) => p.id);

describe('fitToDeparture', () => {
  it('기한 안이면 그대로 둔다', () => {
    const fit = fitToDeparture([place('a')], ['lunch'], arrivalOf, 900);
    expect(ids(fit.route)).toEqual(['a']);
    expect(fit.meals).toEqual(['lunch']);
    expect(fit.dropped).toEqual([]);
  });

  it('빈 끼니 자리부터 뺀다', () => {
    const fit = fitToDeparture([place('a')], ['lunch'], arrivalOf, 700);
    expect(ids(fit.route)).toEqual(['a']);
    expect(fit.meals).toEqual([]);
  });

  it('그래도 늦으면 뒤에서부터 빼고, 식당은 나중에 뺀다', () => {
    const route = [place('a'), place('food', { slot: 'lunch' }), place('c')];
    const fit = fitToDeparture(route, [], arrivalOf, 700);
    expect(ids(fit.route)).toEqual(['food']);
    expect(ids(fit.dropped)).toEqual(['a', 'c']);
  });

  it('장소를 빼서 자리가 나면 끼니는 다시 넣는다', () => {
    const fit = fitToDeparture([place('a'), place('b')], ['lunch'], arrivalOf, 750);
    expect(ids(fit.route)).toEqual(['a']);
    expect(fit.meals).toEqual(['lunch']);
  });

  it('AI가 넣은 곳은 기한이 아주 이르면 모두 뺀다', () => {
    expect(fitToDeparture([place('a'), place('b')], ['lunch'], arrivalOf, 0).route).toEqual([]);
  });

  it('직접 넣은 곳과 꼭 가기는 늦어도 남긴다', () => {
    const route = [place('mine', { byHand: true }), place('ai'), place('pin', { pinned: true })];
    const fit = fitToDeparture(route, ['lunch'], arrivalOf, 0);
    expect(ids(fit.route)).toEqual(['mine', 'pin']);
    expect(fit.meals).toEqual([]);
    expect(ids(fit.dropped)).toEqual(['ai']);
  });
});
