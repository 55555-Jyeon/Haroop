import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, TriangleAlert } from 'lucide-react';
import { dayDate, dayName } from '../../lib/dayLabel';
import type { DayStatusType } from '../../lib/dayCheck';
import styles from './style.module.scss';

interface DayTabsProps {
  days: number[];
  /** 보고 있는 날. null이면 전체 */
  value: number | null;
  label: string;
  /** 여행 시작일(YYYY-MM-DD). 있으면 탭에 날짜를 툴팁으로 보여 준다 */
  startDate?: string;
  /** 문제가 있는 날 */
  statuses?: Partial<Record<number, DayStatusType>>;
  /** 확정한 날 */
  confirmed?: number[];
  onChange: (day: number | null) => void;
}

/** 전체 / Day n 고르기. 일정 목록과 지도가 함께 따른다 */
export function DayTabs({ days, value, label, startDate, statuses = {}, confirmed = [], onChange }: DayTabsProps) {
  const ref = useRef<HTMLDivElement>(null);
  /** 왼쪽·오른쪽에 가려진 탭이 있는지 */
  const [more, setMore] = useState({ left: false, right: false });

  useEffect(
    function watchOverflow() {
      const el = ref.current;
      if (!el) return;
      const update = () => {
        const left = el.scrollLeft > 1;
        const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
        setMore((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
      };
      // 스크롤바가 없으니 마우스 휠로도 옆으로 넘긴다. 끝에 닿으면 화면 스크롤에 넘긴다
      const wheel = (event: WheelEvent) => {
        if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        const before = el.scrollLeft;
        el.scrollLeft += event.deltaY;
        if (el.scrollLeft !== before) event.preventDefault();
      };
      update();
      el.addEventListener('scroll', update, { passive: true });
      el.addEventListener('wheel', wheel, { passive: false });
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => {
        el.removeEventListener('scroll', update);
        el.removeEventListener('wheel', wheel);
        observer.disconnect();
      };
    },
    [days.length],
  );

  return (
    <div
      ref={ref}
      className={clsx(styles.tabs, { [styles.moreLeft]: more.left, [styles.moreRight]: more.right })}
      role="radiogroup"
      aria-label={label}
    >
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
          className={clsx(styles.chip, {
            [styles.active]: value === day,
            [styles.error]: statuses[day] === 'error',
            [styles.warn]: statuses[day] === 'warn',
          })}
          title={dayDate(startDate, day) || undefined}
          onClick={() => onChange(value === day ? null : day)}
        >
          {confirmed.includes(day) && <Check size={13} aria-label="확정" />}
          {statuses[day] && (
            <TriangleAlert size={13} aria-label={statuses[day] === 'error' ? '문제 있음' : '확인 필요'} />
          )}
          {dayName(day)}
        </button>
      ))}
    </div>
  );
}
