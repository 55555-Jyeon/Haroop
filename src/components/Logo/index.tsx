import clsx from 'clsx';
import styles from './style.module.scss';

/** 가볍게 메고 떠나는 가방. 왼쪽 선은 훌쩍 나서는 속도감이다 */
export function BagMark({ className }: { className?: string }) {
  return (
    <svg className={clsx(styles.bag, className)} viewBox="0 0 48 48" aria-hidden="true">
      <g transform="rotate(-9 27 27)">
        <rect x="15" y="18" width="24" height="22" rx="8" />
        <path d="M21 18v-2a6 6 0 0 1 12 0v2" />
        <path className={styles.point} d="M22 30h10" />
      </g>
      <path d="M4 24h6M3 32h5" />
    </svg>
  );
}

/** 상단바용: 가방과 이름 */
export function Logo() {
  return (
    <span className={styles.logo}>
      <BagMark className={styles.mark} />
      haroop
    </span>
  );
}

/** 첫 화면용: 남청 타일의 가방 아래에 이름 */
export function HeroLogo() {
  return (
    <span className={styles.hero}>
      <span className={styles.tile}>
        <BagMark />
      </span>
      haroop
    </span>
  );
}
