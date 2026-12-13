import { useState } from 'react';
import { Clock } from 'lucide-react';
import clsx from 'clsx';
import { formatClock, parseClock, type TimedType } from '../../lib/schedule';
import { formatDuration } from '../../lib/travelTimesApi';
import type { VisitType } from '../../types';
import styles from './style.module.scss';

const STAY_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360];

interface StopTimeProps {
  name: string;
  time: TimedType;
  visit: VisitType | undefined;
  /** 없으면 볼 수만 있다 */
  onChange?: (patch: VisitType) => void;
}

/** 장소의 시간. 누르면 머문 시간이나 나온 시각을 넣는다 */
export function StopTime({ name, time, visit, onChange }: StopTimeProps) {
  const [open, setOpen] = useState(false);
  const stay = time.leave - time.arrive;
  const range = `${formatClock(time.arrive)} – ${formatClock(time.leave)}`;
  const label = (
    <>
      <Clock size={12} /> {range}
      <small>{formatDuration(stay * 60)}</small>
    </>
  );
  if (!onChange) return <span className={styles.time}>{label}</span>;

  const options = STAY_OPTIONS.includes(stay) ? STAY_OPTIONS : [...STAY_OPTIONS, stay].sort((a, b) => a - b);

  return (
    <span className={styles.wrap}>
      <button
        type="button"
        className={clsx(styles.time, { [styles.fixed]: time.fixed })}
        aria-expanded={open}
        aria-label={`${name} 시간 ${range} 바꾸기`}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && (
        <span className={styles.editor}>
          <label>
            머문 시간
            <select value={stay} onChange={(e) => onChange({ stay: Number(e.target.value), leave: undefined })}>
              {options.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes ? formatDuration(minutes * 60) : '0분'}
                </option>
              ))}
            </select>
          </label>
          <label>
            나온 시각
            <input
              type="time"
              value={formatClock(time.leave).slice(-5)}
              onChange={(e) => {
                const leave = parseClock(e.target.value);
                if (leave !== undefined) onChange({ leave, stay: undefined });
              }}
            />
          </label>
          {(visit?.stay !== undefined || visit?.leave !== undefined) && (
            <button type="button" onClick={() => onChange({ stay: undefined, leave: undefined })}>
              원래대로
            </button>
          )}
        </span>
      )}
    </span>
  );
}
