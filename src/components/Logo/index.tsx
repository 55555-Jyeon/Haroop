import { useId } from 'react';
import { MARK_SHAPE, PLANE_KEEL, PLANE_WING, SCRIPT_SHAPE } from './shapes';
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

/** 면 종이비행기. 아래 면을 옅게 해 접힌 것처럼 보인다 */
export function PaperPlane({ transform }: { transform?: string }) {
  return (
    <g className={styles.plane} transform={transform}>
      <path d={PLANE_WING} />
      <path d={PLANE_KEEL} opacity="0.72" />
    </g>
  );
}

/** 작은 자리용: 종이비행기가 한 바퀴 돌아 날아가는 표시와 이름 */
export function Logo() {
  const id = useId();
  return (
    <span className={styles.logo}>
      <svg className={styles.mark} viewBox="0 6 162 92" aria-hidden="true">
        <defs>
          <BrandGradient id={id} x1={4} x2={122} />
        </defs>
        <path d={MARK_SHAPE} fill={`url(#${id})`} />
        <PaperPlane transform="translate(136 25) rotate(-33)" />
      </svg>
      haroop
    </span>
  );
}

/** 첫 화면용 손글씨 로고. 점선 자국을 남기며 종이비행기가 날아간다 */
export function ScriptLogo() {
  const id = useId();
  return (
    <svg className={styles.script} viewBox="0 4 406 146" role="img" aria-label="Haroop">
      <defs>
        <BrandGradient id={id} x1={8} x2={400} />
      </defs>
      <path d={SCRIPT_SHAPE} fill={`url(#${id})`} />
    </svg>
  );
}
