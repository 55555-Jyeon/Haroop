import { X } from 'lucide-react';
import { useAccountStore } from '../../../store/useAccountStore';
import styles from './style.module.scss';

/** 로그인·저장에서 생긴 문제를 알리는 띠 */
export function AccountMessage() {
  const { message, dismissMessage } = useAccountStore();
  if (!message) return null;
  return (
    <div className={styles.message} role="alert">
      {message}
      <button type="button" className={styles.close} aria-label="알림 닫기" onClick={dismissMessage}>
        <X size={16} />
      </button>
    </div>
  );
}
