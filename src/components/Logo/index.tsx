import { useId } from 'react';
import { MARK_SHAPE, PLANE_SHAPE, SCRIPT_SHAPE } from './shapes';
import styles from './style.module.scss';

/** 맑은 하루 색(노랑 → 민트 → 파랑)이 왼쪽에서 오른쪽으로 흐른다 */
export function BrandGradient({ id, x1, x2 }: { id: string; x1: number; x2: number }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1="0" x2={x2} y2="0">
      <stop offset="0" className={styles.stop1} />
      <stop offset="0.33" className={styles.stop2} />
      <stop offset="0.67" className={styles.stop3} />
      <stop offset="1" className={styles.stop4} />
    </linearGradient>
  );
}

/** 작은 자리용: 종이비행기가 한 바퀴 돌아 날아가는 표시와 이름 */
export function Logo() {
  const id = useId();
  return (
    <span className={styles.logo}>
      <svg className={styles.mark} viewBox="0 14 134 84" aria-hidden="true">
        <defs>
          <BrandGradient id={id} x1={4} x2={122} />
        </defs>
        <path d={MARK_SHAPE} fill={`url(#${id})`} />
        <path className={styles.plane} d={PLANE_SHAPE} transform="translate(116 32) rotate(-54) scale(1.25)" />
      </svg>
      haroop
    </span>
  );
}

/** 첫 화면용 손글씨 로고 */
export function ScriptLogo() {
  const id = useId();
  return (
    <svg className={styles.script} viewBox="0 4 362 146" role="img" aria-label="Haroop">
      <defs>
        <BrandGradient id={id} x1={8} x2={350} />
      </defs>
      <path d={SCRIPT_SHAPE} fill={`url(#${id})`} />
      <path className={styles.plane} d={PLANE_SHAPE} transform="translate(346 57) rotate(-55) scale(0.8)" />
    </svg>
  );
}
