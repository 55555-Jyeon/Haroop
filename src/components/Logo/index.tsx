import { useId } from 'react';
import clsx from 'clsx';
import styles from './style.module.scss';

/** 고리를 그려 나가는 길: 옅은 끝에서 시작해 위를 돌아 비행기가 있는 아래로 온다 */
const DRAW_PATH = 'M390 495A112 150 0 0 0 389 195A112 150 0 0 0 390 495';

/**
 * 하루의 고리에서 비행기 꼬리가 빠져나간다. 로고 모양은 여기와 public/favicon.svg에만 있다.
 * 핀터레스트에서 가져온 시안을 옮긴 임시 로고라, 직접 만든 것으로 바꿀 예정이다.
 * animated면 고리가 그려진 뒤 비행기가 왼쪽에서 오른쪽으로 나타난다.
 */
export function LoopMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  const id = useId();
  const maskId = `${id}mask`;
  return (
    <svg className={clsx(styles.loop, className)} viewBox="225 167 357 357" aria-hidden="true">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="214" x2="0" y2="476">
          <stop offset="0" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.05" />
        </linearGradient>
        {animated && (
          <mask id={maskId} maskUnits="userSpaceOnUse" x="150" y="100" width="520" height="520">
            <path className={styles.draw} d={DRAW_PATH} pathLength="100" />
          </mask>
        )}
      </defs>
      {/* 좁고 긴 타원을 살짝 기울여 빠른 느낌을 낸다 */}
      <g transform="translate(403 345) skewX(-9) translate(-403 -345)">
        <g mask={animated ? `url(#${maskId})` : undefined}>
          <path className={styles.ring} d="M390 495A112 150 0 0 1 390 195" />
          <path className={styles.ring} d="M389 195A112 150 0 0 1 390 495" style={{ stroke: `url(#${id})` }} />
        </g>
        <g className={clsx({ [styles.fly]: animated })}>
          <path
            transform="translate(8 15)"
            d="M313 351C311 340 328 340 336 346L408 433H418Q424 436 422 462H495C522 462 538 480 547 506H381L355 466Z"
          />
        </g>
      </g>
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
