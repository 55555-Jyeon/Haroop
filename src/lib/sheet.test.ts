import { describe, expect, it } from 'vitest';
import { nearestSnap, snapHeight, tapSnap } from './sheet';

describe('sheet', () => {
  it('화면 높이에 맞춰 멈출 높이를 정한다', () => {
    expect(snapHeight('peek', 700)).toBe(132);
    expect(snapHeight('half', 700)).toBe(392);
    expect(snapHeight('full', 700)).toBe(692);
  });

  it('손을 뗀 곳에서 가장 가까운 높이로 간다', () => {
    expect(nearestSnap(100, 700)).toBe('peek');
    expect(nearestSnap(300, 700)).toBe('half');
    expect(nearestSnap(620, 700)).toBe('full');
  });

  it('손잡이를 누르면 반과 가득을 오간다', () => {
    expect(tapSnap('peek')).toBe('half');
    expect(tapSnap('half')).toBe('full');
    expect(tapSnap('full')).toBe('half');
  });
});
