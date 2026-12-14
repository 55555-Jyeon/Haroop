import { useId } from 'react';
import clsx from 'clsx';
import styles from './style.module.scss';

/**
 * 하루의 고리에서 비행기 꼬리가 빠져나간다. 로고 모양은 여기와 public/favicon.svg에만 있다.
 * 핀터레스트에서 가져온 시안을 옮긴 임시 로고라, 직접 만든 것으로 바꿀 예정이다.
 */
export function LoopMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg className={clsx(styles.loop, className)} viewBox="221 180 332 332" aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="230" x2="0" y2="460">
          <stop offset="0" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <path className={styles.ring} d="M390 479A134 134 0 0 1 390 211" />
      <path className={styles.ring} d="M389 211A134 134 0 0 1 390 479" style={{ stroke: `url(#${id})` }} />
      <path d="M313 351C311 340 328 340 336 346L408 433H418Q424 436 422 462H495C522 462 538 480 547 506H390L355 466Z" />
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
