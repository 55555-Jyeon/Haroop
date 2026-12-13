import styles from './style.module.scss';

interface LoadingProps {
  /** 무엇을 기다리는지. 화면 낭독기에도 읽힌다 */
  label: string;
}

/** 두 고리가 차례로 그려지며 맞물리는 로딩 표시 */
export function Loading({ label }: LoadingProps) {
  return (
    <p className={styles.loading} role="status">
      <svg viewBox="0 0 64 40" width="48" height="30" aria-hidden="true">
        <circle className={styles.first} cx="23" cy="20" r="14" pathLength="100" />
        <circle className={styles.second} cx="41" cy="20" r="14" pathLength="100" />
      </svg>
      {label}
    </p>
  );
}
