import { useId } from 'react';
import { BrandGradient, PaperPlane } from '../Logo';
import { LOOP_PATH } from '../Logo/shapes';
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
      <svg viewBox="-14 2 162 100" width="65" height="40" aria-hidden="true">
        <defs>
          <BrandGradient id={id} x1={4} x2={122} />
        </defs>
        <path className={still ? undefined : styles.trail} d={LOOP_PATH} pathLength="100" stroke={`url(#${id})`} />
        {still ? (
          <PaperPlane transform="translate(122 24) rotate(-33)" />
        ) : (
          <g>
            <PaperPlane />
            <animateMotion dur="1.8s" repeatCount="indefinite" rotate="auto" path={LOOP_PATH} />
          </g>
        )}
      </svg>
      {label}
    </p>
  );
}
