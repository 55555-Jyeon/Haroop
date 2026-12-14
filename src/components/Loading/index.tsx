import { BagMark } from '../Logo';
import styles from './style.module.scss';

interface LoadingProps {
  /** 무엇을 기다리는지. 화면 낭독기에도 읽힌다 */
  label: string;
}

/** 가방이 훌쩍 뛰는 로딩 표시 */
export function Loading({ label }: LoadingProps) {
  return (
    <p className={styles.loading} role="status">
      <BagMark className={styles.hop} />
      {label}
    </p>
  );
}
