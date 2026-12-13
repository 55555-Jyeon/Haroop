import { useId } from 'react';
import { BrandGradient } from '../Logo';
import { LOOP_PATH, PLANE_SHAPE } from '../Logo/shapes';
import styles from './style.module.scss';

interface LoadingProps {
  /** 무엇을 기다리는지. 화면 낭독기에도 읽힌다 */
  label: string;
}

const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 종이비행기가 고리를 그리며 날아가는 로딩 표시 */
export function Loading({ label }: LoadingProps) {
  const id = useId();
  const still = stillMotion();
  return (
    <p className={styles.loading} role="status">
      <svg viewBox="-6 12 140 86" width="62" height="38" aria-hidden="true">
        <defs>
          <BrandGradient id={id} x1={4} x2={122} />
        </defs>
        <path className={still ? undefined : styles.trail} d={LOOP_PATH} pathLength="100" stroke={`url(#${id})`} />
        <path className={styles.plane} d={PLANE_SHAPE} transform={still ? 'translate(114 36) rotate(-54)' : undefined}>
          {!still && <animateMotion dur="1.8s" repeatCount="indefinite" rotate="auto" path={LOOP_PATH} />}
        </path>
      </svg>
      {label}
    </p>
  );
}
