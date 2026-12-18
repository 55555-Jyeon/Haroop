import { describe, expect, it } from 'vitest';
import { splitNames } from './course';

describe('splitNames', () => {
  it('줄바꿈·쉼표·화살표로 나누고 번호를 뗀다', () => {
    expect(splitNames('1. 크리스마스 트리\n2) 비에이 역, 흰수염 폭포 → 청의 호수\n- 비에이 역')).toEqual([
      '크리스마스 트리',
      '비에이 역',
      '흰수염 폭포',
      '청의 호수',
    ]);
  });

  it('빈 글은 빈 목록', () => {
    expect(splitNames('  \n , ')).toEqual([]);
  });
});
