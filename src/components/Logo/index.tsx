import styles from './style.module.scss';

/** 글자를 직접 그린 haroop 로고. 가운데 oo가 맞물린 두 고리(하루의 loop)다 */
export function Logo() {
  return (
    <svg className={styles.logo} viewBox="3 1 301 101" role="img" aria-label="Haroop">
      <g className={styles.ink}>
        <path d="M10 8V70M10 47C10 36 16 30 25.5 30S41 36 41 47V70" />
        <circle cx="82" cy="50" r="20" />
        <path d="M102 31V70M125 31V70M125 49C125 37 132 30.5 144 31" />
        <circle cx="184" cy="50" r="20" />
        <path d="M256 31V94" />
        <circle cx="276" cy="50" r="20" />
      </g>
      <circle className={styles.sun} cx="214" cy="50" r="20" />
      {/* 사슬처럼: 위에서는 오른쪽 고리가, 아래에서는 왼쪽 고리가 앞 */}
      <path className={styles.gap} d="M195.38 42.70A20 20 0 0 1 204.43 32.44" />
      <path className={styles.sun} d="M194.17 47.42A20 20 0 0 1 208.96 30.64" />
      <path className={styles.gap} d="M202.62 57.30A20 20 0 0 1 193.57 67.56" />
      <path className={styles.ink} d="M203.83 52.58A20 20 0 0 1 189.04 69.36" />
    </svg>
  );
}
