import { useId } from 'react';
import clsx from 'clsx';
import styles from './style.module.scss';

/**
 * 하루의 고리를 한 바퀴 돌아 비행기가 날아오른다. 로고 모양은 여기와 public/favicon.svg에만 있다.
 * 핀터레스트 시안의 '고리와 비행기' 발상에서 출발한 임시 로고라, 직접 만든 것으로 바꿀 예정이다.
 */
export function LoopMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={clsx(styles.loop, className)} viewBox="54 -4 400 400" aria-hidden="true">
      <defs>
        {/* 지나온 자국일수록 옅다 */}
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="105" x2="0" y2="350">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.04" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
      </defs>
      {/* 살짝 기울여 빠른 느낌을 낸다 */}
      <g transform="translate(210 215) skewX(-9) translate(-210 -215)">
        <path className={styles.trail} d="M286 96C330 132 336 214 312 274C292 324 248 358 196 354" style={{ stroke: `url(#${id})` }} />
        <path className={styles.trail} d="M202 354L197 354C130 348 94 286 96 214C99 130 152 76 220 76C262 76 292 86 330 70" />
      </g>
      <path
        transform="translate(372 62) rotate(-26)"
        d="M66 0C66-10 52-12 40-12H10L-22-56H-42L-24-12H-44L-58-30H-72L-62 0L-72 30H-58L-44 12H-24L-42 56H-22L10 12H40C52 12 66 10 66 0Z"
      />
    </svg>
  );
}

/** 상단바용: 표시와 이름 */
export function Logo() {
  return (
    <span className={styles.logo}>
      <LoopMark className={styles.mark} />
      haroop
    </span>
  );
}

/** 첫 화면용: 남청 타일의 표시 아래에 이름 */
export function HeroLogo() {
  return (
    <span className={styles.hero}>
      <span className={styles.tile}>
        <LoopMark />
      </span>
      haroop
    </span>
  );
}
