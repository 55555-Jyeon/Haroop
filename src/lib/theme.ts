export type ThemeType = 'system' | 'light' | 'dark';

export const THEME_KEY = 'haroop:theme';
const ORDER: ThemeType[] = ['system', 'light', 'dark'];

export const toTheme = (value: unknown): ThemeType =>
  value === 'light' || value === 'dark' ? value : 'system';

export const nextTheme = (theme: ThemeType): ThemeType => ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];

/** 저장소를 못 쓰는 브라우저에서는 기기 설정을 따른다 */
export function readTheme(): ThemeType {
  try {
    return toTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return 'system';
  }
}

export function applyTheme(theme: ThemeType) {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // 저장하지 못해도 이번 화면에는 적용된다
  }
}
