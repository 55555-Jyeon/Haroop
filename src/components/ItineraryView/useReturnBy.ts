import { useState } from 'react';

const KEY = 'ftp-service:return-by';
export const RETURN_BY_OPTIONS = [20, 21, 22, 23, 24].map((hour) => hour * 60);
const DEFAULT = 22 * 60;

/** 점검에 쓰는 귀가 목표 시각(분). 이 브라우저에 기억해 둔다 */
export function useReturnBy() {
  const [value, setValue] = useState(() => {
    const saved = Number(localStorage.getItem(KEY));
    return RETURN_BY_OPTIONS.includes(saved) ? saved : DEFAULT;
  });
  const change = (next: number) => {
    setValue(next);
    localStorage.setItem(KEY, String(next));
  };
  return [value, change] as const;
}
