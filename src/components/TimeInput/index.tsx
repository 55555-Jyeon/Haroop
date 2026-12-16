import { useEffect, useState } from 'react';
import { meridiemTime, toTime } from '../../lib/flight';
import styles from './style.module.scss';

interface TimeInputProps {
  label: string;
  /** HH:mm 또는 '' */
  value: string;
  disabled?: boolean;
  onChange: (time: string) => void;
}

/** 시각을 숫자 네 자리로 바로 친다. 스크롤해서 고르는 기본 선택기는 분이 어긋나기 쉬워서 쓰지 않는다 */
export function TimeInput({ label, value, disabled, onChange }: TimeInputProps) {
  const [text, setText] = useState(value);

  useEffect(
    function syncWithValue() {
      setText(value);
    },
    [value],
  );

  const handleChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    const time = digits.length === 4 ? toTime(digits) : '';
    setText(time || digits);
    if (time || !digits) onChange(time);
  };

  // 세 자리 이하로 치고 벗어나면 채워 주고, 시각이 아니면 이전 값으로 돌린다
  const handleBlur = () => {
    const time = toTime(text.replace(':', ''));
    setText(time || value);
    if (time && time !== value) onChange(time);
  };

  return (
    <span className={styles.wrap}>
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        placeholder="예: 1435"
        disabled={disabled}
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
      />
      {value && <small aria-hidden="true">{meridiemTime(value)}</small>}
    </span>
  );
}
