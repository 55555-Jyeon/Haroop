import { useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { applyTheme, nextTheme, readTheme, type ThemeType } from '../../lib/theme';
import styles from './style.module.scss';

const THEMES: Record<ThemeType, { label: string; Icon: typeof Sun }> = {
  system: { label: '자동', Icon: Monitor },
  light: { label: '라이트', Icon: Sun },
  dark: { label: '다크', Icon: Moon },
};

/** 누를 때마다 자동 → 라이트 → 다크로 바뀐다 */
export function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);
  const { label, Icon } = THEMES[theme];
  const text = `화면 테마: ${label}`;

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-label={`${text}. 누르면 바뀌어요`}
      title={text}
      onClick={() => {
        const next = nextTheme(theme);
        applyTheme(next);
        setTheme(next);
      }}
    >
      <Icon size={17} />
    </button>
  );
}
