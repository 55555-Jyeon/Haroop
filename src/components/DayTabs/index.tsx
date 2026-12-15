import type { CSSProperties } from 'react';
import clsx from 'clsx';
import { dayDate, dayName } from '../../lib/dayLabel';
import { dayColor } from '../../lib/mapLayers';
import styles from './style.module.scss';

interface DayTabsProps {
  days: number[];
  /** 보고 있는 날. null이면 전체 */
  value: number | null;
  label: string;
  /** 여행 시작일(YYYY-MM-DD). 있으면 탭에 날짜를 툴팁으로 보여 준다 */
  startDate?: string;
  onChange: (day: number | null) => void;
}

/** 전체 / Day n 고르기. 일정 목록과 지도가 함께 따른다 */
export function DayTabs({ days, value, label, startDate, onChange }: DayTabsProps) {
  return (
    <div className={styles.tabs} role="radiogroup" aria-label={label}>
      <button
        type="button"
        role="radio"
        aria-checked={value === null}
        className={clsx(styles.chip, { [styles.active]: value === null })}
        onClick={() => onChange(null)}
      >
        전체
      </button>
      {days.map((day) => (
        <button
          key={day}
          type="button"
          role="radio"
          aria-checked={value === day}
          className={clsx(styles.chip, { [styles.active]: value === day })}
          title={dayDate(startDate, day) || undefined}
          style={{ '--chip-color': dayColor(day) } as CSSProperties}
          onClick={() => onChange(value === day ? null : day)}
        >
          <span className={styles.dot} />
          {dayName(day)}
        </button>
      ))}
    </div>
  );
}
