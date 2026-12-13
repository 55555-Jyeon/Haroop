import { describe, expect, it } from 'vitest';
import { nextTheme, toTheme } from './theme';

describe('theme', () => {
  it('모르는 값은 기기 설정으로 본다', () => {
    expect(toTheme('dark')).toBe('dark');
    expect(toTheme(null)).toBe('system');
    expect(toTheme('blue')).toBe('system');
  });

  it('자동 → 라이트 → 다크 순서로 돈다', () => {
    expect(nextTheme('system')).toBe('light');
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('system');
  });
});
